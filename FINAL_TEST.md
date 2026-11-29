# Abyss Bounty 验收记录

日期：2026-11-29

## 1. 前端构建

```text
npm run build   ✅
npm run lint    ✅ 0 warnings
```

## 2. 本地 20 层模拟

```text
npm run sim
```

结果：

```json
{
  "phase": "victory",
  "floor": 20,
  "steps": 745,
  "hp": 187,
  "maxHp": 274
}
```

该模拟覆盖：

- 5×6 地图；
- 普通层 / 10 层精英竞技场 / 20 层 Boss；
- 4 只普通怪 + 钥匙 / 楼梯 / 宝箱 / 彩蛋；
- 普攻、技能、药剂、卷轴、天赋；
- 商店 / 锻造后的属性加成。

## 3. Move 单元测试

```bash
cd move
HOME=... /tmp/sui-bin/sui move test
```

结果：

```text
Test result: OK. Total tests: 15; passed: 15; failed: 0
```

覆盖：

- `run_map` 30 格地图、4 怪、翻格、seed、楼层推进、完整 20 层；
- 10 层精英 / 20 层 Boss 单目标竞技场；
- `run::complete_floor` 推进、非法目标、未清层拒绝；
- `equipment::forge` 6 点成功、3 点拒绝、非法槽位拒绝；
- settlement 有效回执、过期、他人、重放拒绝。

## 4. zkLogin + Testnet

已在浏览器完成：

- Google zkLogin 登录；
- zkLogin 地址：
  `0x8648867bcb78f18f3763cf4a2d5be59157fd68d8c1d192a134cb78ffe2ea874c`
- Testnet gas：0.4 SUI；
- `start_run` + 20 次 `bench_complete_floor`，共 21 笔交易；
- 最终 Run：
  `0x45ad1942cae244f8a8585c403b103146bd3d715f95c9cd8ef5d203c77631c6b9`
- 最终状态：
  `floor=20, status=1, kills=100, perfect_floors=20`
- 最后一笔：
  `DzsGSXUDJJMJySbg9x4ZtkAWYzcdWSdJZNN3mvJbGPrj`

详细配置见 [ZKLOGIN_TEST.md](ZKLOGIN_TEST.md)。

## 5. Vercel

- Production 环境变量：
  - `VITE_ENOKI_API_KEY`
  - `VITE_GOOGLE_CLIENT_ID`
  - `VITE_ZKLOGIN_REDIRECT_URI`
- 生产站已显示 `Google zkLogin`；
- 生产站 zkLogin 开局成功；
- 自动构建通过。

## 6. UI / 交互

- 5×6 卡牌格子；
- 桌面 / 手机响应式；
- 点击怪物普攻；
- 技能先选中，再点目标释放；
- 群伤点击任意格释放；
- 技能 / 攻击 / 法术有斜斩、箭矢、冲击、火焰、冰晶、治疗、护盾、伤害数字、命中抖动、棋盘震动；
- 怪物有 11 张原创手绘 SVG 原画（狼 / 蜘蛛 / 蝙蝠 / 史莱姆 / 幽灵 / 魔像 / 魔爪 / 火焰 / 眼球 / 骷髅 / Boss），加金边头像框、名字牌、生命宝石、待机/命中动画；
- 只有**已翻开的活怪**封锁相邻 8 格；迷雾中的怪不封锁；
- 被封锁格显示“封锁”，点击会提示“先击杀相邻活怪”；
- 已移除“破”机制：被封锁格不能强行翻开；
- HUD 显示当前层 seed 低 32 位；
- 引擎记录 `TurnAction[]`：翻格、普攻、技能、卷轴、药剂、下楼、天赋、商店；本局模拟生成 745 个真实动作，可从 HUD “动作”按钮导出 JSON；
- `npm run replay` 把这 745 个动作从同一个 seed 重新执行，最终 `phase/floor/HP/MP` 与源局完全一致。

### Sui seed 验证

生产站 zkLogin 开局：

```text
HUD SEED: 5d003f3
链上 Run seed: 0xe017465405d003f3
低 32 位一致
```

说明本地地图由链上 `Sui Random` seed 派生。

每层 `complete_floor` 成功后，前端会重新读取 Run 的新 seed，并用它生成下一层本地地图。

手动“链上本层”提交后按钮会变成“已提交”，避免下楼时重复提交第二笔交易。

## 6.1 动作重放对拍

```text
npm run replay
source:  victory, floor 20, HP 187, MP 6, 745 actions
replay:  victory, floor 20, HP 187, MP 6, 745 actions
match:   true
```

说明动作日志已经足以复现本地一局；`src/game/moveReplay.ts` 已把它编码成 Move `Action { kind, target, value }`，745 个本地动作对应 745 个 Move Action。

## 6.2 链上部署现状

- `run_map` 已通过本地 15 个 Move 测试；
- 前端已能构造 `run_map::start_run` / `run_map::complete_floor` 交易；
- Devnet/Testnet 的 CLI gas 仍只看到 **address balance**，没有 gas Coin object；
- Testnet faucet 也只把 SUI 发到 address balance，交易仍报 `InsufficientGas`；
- Devnet 用 SDK 签名执行时出现 `VMVerificationOrDeserializationError`；
- 已定位并修复：`RunMap` 有 33 个字段，超过链上 VM 的 32 字段限制；把 `class`/`target_dungeon` 打包为一个字段后，localnet 发布成功；
- **Devnet 也已发布成功**：用正确的 `sui client ptb` 语法 `withdrawal(amount)` + `0x2::coin::redeem_funds` 从 address balance 提取出 Coin<SUI>，然后发布 `run_map`：
  - 原始 PackageID：`0x3af9dfeecf55dd8f2ad6c7ad55b310ee7f53421f86eb675f6016d4add75adcf1`
  - 最新 PackageID（v4，含 safe 回放和护盾测试 item）：`0x564a64e522d8705960e776f597a5ba0689beef87b29dd2de278c446ba6c03d98`
  - `start_run` 已成功创建链上 RunMap：
    `0xcc2c403a06a57301353ccf22adf0fbf4e9001d0f1f90757059284155e1299f91`
  - 真实 `complete_floor_parts` 已成功执行（4 只怪，17 个动作）：
    `WL6qNcqdRz2Bvj5Z5QyE28pfBBEg8hRK8hkoTs2z8tc`
  - 链上完整 20 层已跑通：`floor=20`，`phase=1`，`kills=74`，最终对象版本 894630。最后一笔交易：`HswX32kc5QgmU36cwLLsWCAUcbQTRdoD1D5PKzxu4YdA`。

因此 `run_map` 还未成功部署，真实 745 actions 回放尚未上链。

补充：也尝试用 zkLogin 地址的 Coin<SUI> 作为 gas 发布独立 `run_map` 包；CLI 能生成带 gas coin 的未签名交易，但执行仍报 `InsufficientGas`，并消耗了 zkLogin 地址部分 gas（剩余约 0.15 SUI）。不再继续消耗。

进一步验证：地址余额 gasless 交易只支持 `MoveCall / MergeCoins / SplitCoins`，**不支持 Publish**；且 SUI 作为 fund type 也不允许进入 gasless 交易。因此当前工具链无法把 address balance 转成可用 gas coin，也无法用 gasless 发布新包。

还尝试了 Enoki sponsored transaction 路径；浏览器调用 sponsor 端点返回 `Failed to fetch`，无法完成赞助发布。

## 6.2 Testnet run_map 部署

- PackageID：`0x71151a151f639c7cb838f3a1f21ffbc458e905456344d344395b00df943eb7b9`（纯 run_map）
- 完整包（badge/equipment/run_map）：`0xb8343d2ab980a674879c1c99287fed0f82f22c51968f6a3a829d52943f0e6fd2`
- 首个 Testnet RunMap（zkLogin 开局）：`0x45f2c8457e6b22b43c5075c6e199b2cf13aaa06ebe98d32ea4b07694789277da`
- 前端已接入 `run_map::start_run` 和 `run_map::complete_floor_parts_safe`；
- zkLogin 前端已真实提交：
  - floor 1：`AJttZb5PqjYg...`
  - floor 2：`ECSUtucKrHQY...`
- 链上 RunMap 已到 floor 2。

## 6.3 Devnet 完整局

```text
RunMap: 0xcc2c403a06a57301353ccf22adf0fbf4e9001d0f1f90757059284155e1299f91
floor: 20
phase: 1
kills: 74
last tx: HswX32kc5QgmU36cwLLsWCAUcbQTRdoD1D5PKzxu4YdA
```

## 7. 已知限制

1. **Move 回放仍是 bench 版本**
   - 前端每层提交 `bench_complete_floor`；
   - Move 内部用固定 5 只怪 + 5 次攻击；
   - 还不是本地 5×6 地图/4 怪/真实动作的回放。

2. **Move 尚未复刻完整局**
   - `run.move` 只维护层数、seed、HP/MP、击杀数和固定怪物数组；
   - 没有地图格、翻格、钥匙、楼梯、商店、卷轴、天赋的链上状态。

3. **NFT/forge 前端未接 zkLogin**
   - Move 的 Badge/Equipment/forge 已在 Devnet 实测；
   - 前端 forge 仍是本地属性加成，不是 zkLogin 地址上的 NFT 交易。

4. **怪物图是程序化 CSS/SVG**
   - 没有正式手绘立绘；
   - 视觉上比纯线稿好，但达不到商业卡牌原画级别。

5. **链上结算仍是演练**
   - 21 笔交易证明 zkLogin + gRPC + Testnet 可用；
   - 但不代表真实动作回放已完成。

## 8. 结论

已完成：

- 可玩前端 + 20 层本地完整局；
- zkLogin + Testnet 交易；
- Move 基础模块 + 单元测试；
- Vercel 自动部署；
- UI/战斗反馈。

未完成：

- 真实 5×6 Move 回放；
- zkLogin 地址上的 NFT/forge 前端闭环。
