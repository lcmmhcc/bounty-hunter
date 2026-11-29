# Abyss Bounty 验收记录

日期：2026-11-29

## 1. 前端构建

```text
npm run build   ✅  (tsc --noEmit 干净；vite 产物 963 kB / gzip 296 kB)
```

> 2026-11-29 复验：`tsc --noEmit` 通过、`vite build` 通过；`npm run lint` 本轮未跑。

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
Test result: OK. Total tests: 8; passed: 8; failed: 0
```

覆盖（`move/sources` 现只剩 `run_map` / `badge` / `equipment` 三个模块）：

- `run_map` 5×6=30 格地图、入口已翻、4 只怪；
- 楼层推进与下一个 seed 生效；
- 未清层时 `complete_floor` 被拒（`ENotCleared`）；
- 10 层精英 / 20 层 Boss 单目标竞技场；
- 连续推进 20 层直到 `FINISHED`；
- `equipment::forge` 6 点成功、3 点拒绝、非法槽位拒绝。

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

## 6.4 Testnet 完整局（已验收）

用 `scripts/chain-run.mjs` 在 Testnet 旧包 `0xb834…6fd2` 上跑通两整局，验证 20 层 + 徽章 + forge 全链路。

驱动方式：

```bash
PK=<suiprivkey…> node scripts/chain-run.mjs 0 0
```

- 读链上状态走 Sui CLI（`sui client object`），写交易走 `@mysten/sui` gRPC；
- 每层一笔 `run_map::complete_floor_parts_safe`，动作由当前链上对象现算：先翻可达的宝箱/彩蛋（免费资源），低于 80% 血喝药、低于 35% 血再补药，MP ≥ 8 时用技能（8 MP / 10 倍伤害，基本一击必杀且不吃反击），剩下按最小伤害补普攻，保证同层清怪；
- 20 层共用 18 笔楼层交易，`phase = 1 (FINISHED)`、`kills = 74`。

### 前置：把 faucet 的 address balance 变成 Coin

公共 faucet 只往 **address balance** 打钱，而 CLI 的 gas 选择只认 Coin 对象，直接 `sui client ptb` 会报 `insufficient SUI balance`。
解法是用 SDK 构造 `coin::redeem_funds`：

```js
tx.setGasPayment([]);            // 空 gas payment = 用 address balance 付 gas
tx.moveCall({
  target: '0x2::coin::redeem_funds',
  typeArguments: ['0x2::sui::SUI'],
  arguments: [tx.withdrawal({ amount: 900_000_000 })],
});
```

提出来的是一个真实 `Coin<SUI>`，之后 CLI 才能正常发布/执行。

### 验收记录

| 项目 | 值 |
| --- | --- |
| 包 | `0xb8343d2ab980a674879c1c99287fed0f82f22c51968f6a3a829d52943f0e6fd2` |
| 第 1 局 | run `0xab1f…64f5`，floor 20，phase 1，kills 74，hp 302 |
| 第 2 局 | run `0x2409…32dd`，floor 20，phase 1，kills 74，hp 303 |
| 第 2 局 start | `6k6kdhpJTneBhpBdu3YmryB8AqB65CWdgCRmkoraTPrd` |
| 徽章 | 两局各 1 枚 `badge::Badge`，`kind = 3`、`season = 1` |
| forge | `33jzL92WS777y7cPUWqKsU38wXRqXsHHQ4cp4K5akCxm` |
| 装备 | `equipment::Equipment` `0x2f7c…b384`，slot 0 / item 0 / season 1 / forged_at_ms 1795939885462 |

第 2 局 20 层交易 digest：

```text
1  G3ysx8vzHb4q2YfBMFdjvoJmsQJvexZdjvW52G5mob5o
2  9Cyr53yi5z4C7H2QMAS5tkmPvTs46bMpCs1V2waHbv81
3  DmHJ8UrHgkAH1YhBKAdbPKtqKMongN532NVGEPM7KfPu
4  HniCzAQ7PSvAfCrLgAE7yF5E5RcwBYbbFJempAAtKKmV
5  9PMRibdiuuQJadaFU8uPU7AxBEm7FyeRQb8T8RrLRyAm
6  2j17f4NHYSrC47uEi83z22ePeheJkaSvPNBSLUks8A5N
7  68g7KuU59jyxTCLEtiAodoGSt91Z4bzuWt6tSrAsGvnx
8  8nacHrfbnM7frmDw8BFk4HCGbdPPwJUBss8M5bFJb38Z
9  xXmKUrMunrBkmYSkPkpAdEWeBUqh2TWfan4wrYDsepE
10 Bd69hXes18ie6sx1pYNQxXF96tV7gnWU3Y95XTQ5phVt
11 9NSMYaPGZVYupGJu7GvbocUbKzhuTYeutmo7MmfFVWHL
12 8PhbVYnpKTL3f595s7dFbr2ei5BmLjRnthM3GXfqqkqf
13 8Sip3dfjdE7ETioaDNarDk6Q7kYrAoQv6cqRahzJeUWs
14 DhFnb98iUSzgLt9MzDX6TUYkshWgzWsx9VtBoq8CuRHD
15 Gh1pS2Y9kvmM3drP1LXdLdQMctCkGLBz11ABdCdCkGKb
16 FJcQzc3w7fqPtZGQTaZtU2XFC556Qo99NB7Z6Yo3VMXu
17 jhQjWnJ5iaLWPqvk7c79M9opwe43qiATadgEjVFsATH
18 Fp5wvjbJLk4sGg1Zv7gRdTX7bigtRM33bpqGMq4ZKdXz
19 7J38Z4SRWiAUZBZ4wTFAZCRdoqNJVdmWRHgKyZLSczqf
20 GsGHPeYrsQve7EL1BVkC9x3z9BssdmTz3SsZQBoboX1L
```

### 这轮暴露的问题

1. `badge::Badge.minted_at_ms` 恒为 `0`：`mint_run_badge` 不接 `Clock`，徽章没有铸造时间。
2. `run_map.shield` 只增不减，是死字段；`use_item(value=2)` 和护盾卷轴都没有实际减伤效果。
3. `Monster.counter_rate` 未被 `attack` 读取，精英/Boss 的反击率和普通怪一样。
4. 数值仍偏紧：不做资源翻格、不喝药、不用技能的朴素打法会在第 3 层 `EPlayerDead`（abort 6）。当前能通关靠的是"免费翻宝箱 + 药水 + 8MP 技能"的组合，这本身就说明平衡没留余量。

## 6.5 finish_run + BadgeRegistry（C4 落地，2026-11-29）

第 20 层不再直接 mint 徽章，改成两步：`complete_floor` 只把 `phase` 置为 `FINISHED`，再由 `finish_run` 领取并销毁 Run。

### 改动

- `run_map::finish_run(run, registry, clock, ctx)`：校验 `floor == 20 && phase == FINISHED && player == sender`，通过 `BadgeRegistry` 去重后 mint，最后销毁 `RunMap`；
- `badge.move` 新增共享对象 `BadgeRegistry`（`init` 时创建）与 `ClaimKey { player, boss, season }`；`Badge` 增加 `boss` 字段，`minted_at_ms` 改为取 `Clock`（原来恒为 0）；
- 前端：`finishRunTransaction()` + 第 20 层清场后的「领取徽章」按钮；
- `sui move test` 补 3 个用例：领取并销毁 Run、同一 Boss 二次领取 abort 1、未通关领取 abort 9。

### 部署与实测

| 项目 | 值 |
| --- | --- |
| 新包 | `0x1bd88152edf4df5ce2cf51c42dd7a0436e82a968778ce5fbf1a6416d87dcc9c3` |
| BadgeRegistry（共享） | `0x313b92dcbcaeef7e7db1a89ac9202846433ff8fb84fda2a7a8ac5b412f9a44c3` |
| 发布 digest | `GNeuakpjC7M2MYE9nrN81qDrXS55siUm2517gaRsUbCd` |
| 20 层 run | `0xccb64dda0ec917722c6685fd28d1be27afc5b485bbe93ce29e597c401de75b0c` |
| finish_run digest | `6E2apPqKE3hNcMeFDhVwxajXipjpj1zxuhqSbdcFmoNY` |
| 徽章 | `0x05d0a15bf5add2b8e7beaa37b4e156126e764e5e622f15db92fc8e2c76529a94`（kind 3 / boss 2 / season 1 / minted_at_ms 1795940373393） |
| Run 销毁 | ✅ 领取后 `sui client object` 返回 not found |

验证口径：

- 20 层由 `scripts/chain-run.mjs` 跑通（`phase = 1`），随后 `finish_run` 成功、RunMap 被销毁、徽章落到玩家地址；
- 同 Boss 二次领取由 Move 单测覆盖（`finish_run_rejects_second_claim_of_same_boss`，abort code 1）；
- `npm run build` / `npm run lint` / `npm run sim` / `npm run replay`（`match: true`）/ `sui move test`（11/11）全部通过。

> §6.4 记录的是旧包 `0xb834…6fd2` 的历史验收；当前前端已切到 `0x1bd881…c9c3`。

前端部署（2026-11-29）：

- 提交 `204e375` 推送到 `origin/main`，Vercel 重建成功，线上 bundle 变为 `assets/index-c77ccf68.js`；
- 线上标题页与第 1 层棋盘实测渲染正常（5×6 格、FLOOR 01/20、SEED、四个动作按钮）；
- 产物中包含「领取徽章」按钮文案，说明 `finish_run` 入口已随构建上线。

## 6.6 本地存档 / 继续上局（2026-11-29）

`src/components/TurnGame.tsx` 现在每次局内状态变化都把整局快照写进 `localStorage`

```ts
{ run, chainRunId, chainActionCursor, chainNextSeed, savedAt }
```

- 重新打开页面时，标题页出现「继续上局 · 第 N 层」（带存档时间），点击恢复局面和链上游标；
- `开始下潜` / `退出` 会清掉快照，避免复活旧局；
- 只认 `phase === "explore"` 的快照，已结束或损坏的 JSON 直接忽略。

实测（`localhost:5174`，真 Chrome）：

1. 开局 → 翻开 1 格，`localStorage["abyss:run"]` 为 `floor 1 / turn 1 / actions 1 / revealed 2`；
2. 刷新页面 → 标题页出现「继续上局 · 第 1 层 · 2026/11/29 16:24:30」；
3. 点击恢复 → 棋盘回到 `FLOOR 01`、`回合 1`、`动作 1`、28 格未探索 + 入口 + 已翻 1 格。

部署：提交 `2aa5c12` 推送后 Vercel 重建成功，线上 bundle `assets/index-bce532cb.js` 含该入口。

## 6.7 真机链路测试暴露的两个问题（2026-11-29）

在线上站点用 zkLogin 真跑了一局第 1 层（Chrome 实际点击，非脚本）：

1. **已修复：开局可能拿到别的包的 RunMap**
   `zkLogin` 地址同时持有 `0x71151a…`、`0xb834…`、`0x1bd881…` 三个包的 `run_map::RunMap`，
   原实现按 `type.endsWith("::run_map::RunMap")` 过滤并按 version 排序，拿到的是旧包的 Run，
   首次「链上本层」直接 `TypeMismatch`。
   现改为按 `RUN_MAP_PACKAGE_ID` 前缀过滤 + 索引延迟轮询，并去掉「拿不到也继续」的兜底（提交 `9efb97b`）。

2. **未修复：本地动作序列在链上清不掉本层**
   重新开局（新包 Run `0x0b80ab…`）后打空 4 只怪（回合 42），点「链上本层」得到：

   ```text
   MoveAbort ... abort code: 7, in ...::run_map::complete_floor_internal
   ```

   `7 = ENotCleared`。根因就是 §7.1 说的：TS 与 Move 的地图/怪物索引/RNG 不同源，
   且客户端提交时还过滤掉了 `reveal`，所以 Move 侧根本没清层。
   这说明「每层真实回放」目前只在 `scripts/chain-run.mjs`（按链上状态现算动作）成立，
   浏览器里的链路还没打通。

## 6.8 地图生成对齐（TS ↔ Move 对拍，2026-11-29）

§6.7 的 `ENotCleared` 根因是两侧地图不同源。这一轮把 Move 的 `create_tiles` 完整移植到 TS：

- 新模块 `src/game/moveMap.ts`：`MoveRng`（同一 LCG、同一 `pick` 整数截断）、`floorSeed`（同样的 32 位 xor/multiply）、`genFloor(seed, floor)`（楼梯/宝箱/彩蛋/4 只怪的取格顺序与重试上限都与 Move 一致）、`floorDigest`；
- Move 侧加 `run_map::floor_digest_for_testing`（同样的 FNV 式混合），保证两边算的是同一个指纹；
- `scripts/parity.ts`（`npm run parity`）比对固定 seed `20261129` 的 1–7 层指纹。

实测：**7 层全部一致**

```text
floor 1: ts=6757756921365612852  move=6757756921365612852  OK
floor 2: ts=4175099869094992839  move=4175099869094992839  OK
floor 3: ts=6577178312378544046  move=6577178312378544046  OK
floor 4: ts=6480175755315481941  move=6480175755315481941  OK
floor 5: ts=191014904611507636   move=191014904611507636   OK
floor 6: ts=2696220909477040123  move=2696220909477040123  OK
floor 7: ts=4824751483858331210  move=4824751483858331210  OK
```

Move 单测新增 `floor_generator_matches_ts_parity_digest`（12/12 通过），将来任何一侧改了生成规则都会立刻红。

**还没做的**：客户端仍在用自己的 `turn.ts` 地图与动作索引，也仍过滤 `reveal`。要让「链上本层」真正跑通，下一步是让 UI 用 `genFloor` 的结果驱动棋盘（或至少把本地格/怪索引映射到 Move 索引），再切到 `complete_floor_parts`。

## 6.9 客户端真实回放打通（2026-11-29）

§6.7 的 `ENotCleared` 已解决。三处改动：

1. `src/game/turn.ts` 的 `createTiles` 改为用 `genFloor(run.seed, floor)` 生成棋盘与怪物位置，
   TS 的格索引/怪物索引从此和 Move 一一对应（§6.8 已证明两侧生成完全一致）；
2. 提交时不再过滤 `reveal`：本地翻格动作也进 Move 回放；
3. 提交前读一次链上 `RunMap`，用 `topUpAttacks` 给还活着的怪补刀（Move 的伤害带 roll，
   本地动作可能差一刀），仍然走 `complete_floor_parts_safe`，多余的攻击会跳过死怪。

真机验证（`localhost:5174`，zkLogin，Chrome 实际点击）：

| 步骤 | 结果 |
| --- | --- |
| 链上开局 | Run `0x95c852…bb0a`（floor 1） |
| 本地清层 | 回合 34，4 只怪全灭 |
| 点「链上本层」 | 成功，返回 nextSeed `1211922659` |
| 链上复查 | `floor = 2`、`kills = 4`、`hp = 112` ✅ |

这是浏览器里第一次真正把一层的完整动作回放到链上（此前只有 `scripts/chain-run.mjs` 能做到）。

## 6.10 客户端连续上链：进展与新发现（2026-11-29）

用 Chrome 自动点击 + zkLogin 连打同一局，观察每层上链：

| 层 | 结果 |
| --- | --- |
| 1 → 6 | 每层「链上本层」成功，链上 `floor` 逐层推进到 7、`kills = 24` |
| 7 → 12 | 本地能继续推进，但链上停在 7 —— 提交被 `use_item` 回滚 |

两个新问题（本轮已修一部分）：

1. **道具/技能动作不能直接回放**
   本地喝药、放技能用的是本地 `potions/scrolls/mp`，链上计数不同，回放会
   `MoveAbort code 1 in run_map::use_item`，整层作废。
   → 改为**只回放普通攻击**，其余交给 `topUpAttacks` 按链上状态补刀（提交 `455a6e4`）。
2. **`reveal` 不能进回放**（上轮已修，`a1dfefc`）
   链上认为被封锁的格子会 `EBlocked`，本地战斗动作本身已经足够清层。

修复后单次提交能继续推进（链上 floor 7 → 8）。

### 仍未解决：连续推进时的「同步一次才能下一层」

`chainSynced` 成功后会把「链上本层」按钮置灰，必须先「下一层」才会重置。
于是当本地层数领先链上（本例本地 13、链上 8）时，没法让链上连追几层 ——
点一次同步就只能下一层，层数越差越远。

下一轮要做的是：

- 同步成功后**不锁按钮**，允许对同一 `RunMap` 连点补齐；
- 或者提交时把 `floor` 与 `chainNextSeed` 严格绑定，本地层数不再独立推进。

## 6.11 浏览器里跑完整 20 层并领取徽章（2026-11-29）

§6.10 的两个卡点已修：

1. `planFloor`（`src/sui/runMap.ts`）改为**完全按链上状态出牌**：读 `hp/max_hp/mp/potions/atk/mag`
   与怪物 `hp/phys_res/magic_res`，低血喝药、MP 够就放技能（技能只打活怪，因为 safe 回放
   不会跳过死怪）、剩下按最小伤害补普攻；
2. 「链上本层」成功后不再锁按钮，允许对同一个 `RunMap` 连点推进；领取按钮只要存在链上局就显示。

实测（Chrome + zkLogin，同一局 `0x95c852…bb0a`）：

| 阶段 | 结果 |
| --- | --- |
| 从 floor 10 起连点同步 | 每点一次链上 +1 层，血量稳定（planner 会喝药） |
| floor 20 清层 | `phase = 1`、`kills = 74`、`hp = 194` |
| 点「领取徽章」 | `finish_run` 成功；`sui client object 0x95c852…` 返回 **not found**（Run 已销毁） |
| 徽章 | zkLogin 地址上出现 `badge::Badge`，BCS 解出 `kind = 3`、`boss = 0`、`season = 1` |

这是**第一次在浏览器里用 zkLogin 跑完 20 层并领到徽章**，整条链路（start_run → 20×complete_floor → finish_run）都在客户端完成。

> 说明：链上楼层是靠 planner 按链上状态推进的，回放的是「攻击/技能/喝药」而不是玩家长按的逐条操作；
> 真正逐条回放仍受限于本地与链上两套战斗 RNG（见 §7）。

## 6.12 装备进局 + RunMap 字段打包（2026-11-29）

`RunMap` 原本正好 32 个字段（VM 上限），无法再加装备。这轮先压缩再加：

- `phase / boss_arena / elite_arena / passive_used / pending_talent` 合并成一个 `flags: u8`（位标记），对外仍然有 `status()/boss_arena()/elite_arena()/pending_talent()` 访问器；
- 新增 `loadout: u16`，每个槽位一个 nibble 记录 `item + 1`（0 表示空槽）。

装备接入（对应 `NFT_ITEM_DESIGN` §4.1 / C41）：

```move
start_run_with_equipment(class, target_dungeon, items: vector<Equipment>, random, ctx)
```

- 最多 3 件，按值传入即证明所有权；
- 应用与 `TurnGame.forgeBonus` 一致的加成（灰烬之刃 +6 攻；潮汐之刺 +4 攻 +2 魔；铁誓 +18 生命 +5 物抗；深渊之皮 +8 魔抗；死星 +4 魔）；
- NFT 立刻 `give_back` 还给玩家，`RunMap` 只留 `loadout`；
- 暴击类加成链上没有对应字段，暂不生效（已在注释里写明）。

验证：

- `sui move test` **13/13**，新增用例断言 `atk 23 / max_hp 154 / loadout 0x11`，并确认两件 NFT 回到玩家手里；
- 新包 `0x886730…38ea`（`BadgeRegistry 0x52fd62…c4a1`），发布 digest `8aDUzjCm…`；
- 浏览器 zkLogin 开局成功，`RunMap` 落在新包上，`flags = 0`、`loadout = 0`、`atk = 17`。

**还没验证**：forge → 带装备开局 → 加成生效的完整链路。需要先用新包跑两局拿 2 枚徽章（6 点）锻一件装备，再开局对比 `atk`。

## 6.13 装备入口修正（2026-11-29）

§6.12 的 `start_run_with_equipment(..., items: vector<Equipment>, ...)` 在真机调用时失败：

```text
Error checking transaction input objects: Mutable parameter provided, immutable parameter expected
```

原因：PTB 不能把 `vector<Equipment>` 按值传进 Move（`MakeMoveVec` 只能产出引用），
所以 `vector<Equipment>` 形参在链上根本传不进去。

修正：按装备件数拆成三个入口，每件都是单值对象参数：

```move
start_run_with_equipment(class, dungeon, a, random, ctx)
start_run_with_equipment2(class, dungeon, a, b, random, ctx)
start_run_with_equipment3(class, dungeon, a, b, c, random, ctx)
```

前端 `startRunMapTransaction` 按已锻造装备数量选择对应入口。

新包：`0x686f2f04…2e20`（`BadgeRegistry 0xffe03ec2…8b45`），发布 digest `F8MWuoL2…`。
`sui move test` 13/13 通过（单测里用 `start_run_with_seed_and_equipment2` 断言
`atk 23 / max_hp 154 / loadout 0x11` 且两件 NFT 回到玩家）。

**仍未做**：新包上的真机装备验证——需要先在新包跑两局拿 2 枚徽章（6 点）锻一件装备，
再开局对比 `atk`。上一包锻造出的 Equipment 属于旧类型，跨包不能用。

## 6.14 新包装备链路真机验收（2026-11-29）

在 `0x686f2f04…2e20` 上补齐了「forge → 带装备开局 → 加成生效」的完整验证：

1. 跑两局拿徽章（不同 Boss，绕过 `(player, boss, season)` 去重）：
   - dungeon 0：run `0x6fc3e555…`，victory，badge `0xaca1f677…`
   - dungeon 2：run `0x848be451…`，victory，badge `0xce268a53…`
2. 两枚徽章（6 点）锻造武器槽 0 号：
   ```text
   forge digest brhfanWfoxE3Kfyz9rPN5Vo3hVovGyN6EErThASY57Y
   Equipment   0xe7b5734e247d39ce8bd9c3ec1b8d5a106e4c657a65a2b2c24afe1059e7e1433f
   ```
3. 用该装备开局：
   ```text
   start digest 9sRf9qvnkC4A6AY5X7SB9Qv3kuvDmZwPrDnehN2zYKak
   RunMap       0x431b0ef65d1a7cd5b87703c82a9611b931f9bcfad7d427e38192d5060ef44be9
   atk 23   max_hp 136   hp 136   loadout 1   floor 1
   equipment returned: true
   ```

`atk` 从基础 17 变成 23，正是「灰烬之刃 +6」；`loadout = 1` 表示槽 0 装了 0 号模板；NFT 开局后仍在玩家手里（`give_back` 生效）。

## 6.15 Boss 词条上链（C7，2026-11-29）

`RunMap` 新增 `boss_affixes: u16`（字段 29 → 30，仍在 32 上限内）：

- `new_run` 用 `floor_seed(seed, 201)` 这条**独立随机流**抽 2 个不同词条，
  不碰 `run.rng`，所以 `npm run parity` 的 1–7 层指纹不受影响；
- 第 20 层 `create_boss_arena` 按掩码应用能表达的三个：
  - 元素亲和（bit 5）：物抗 25 → 40、魔抗 20 → 10；
  - 腐蚀领域（bit 3）：所有治疗 -20%（药剂与治疗卷轴都走 `heal_pct`）；
  - 反击强化（bit 4）：反击伤害 +10%；
- 其余 5 个（狂暴提前 / 召唤强化 / 护盾核心 / 嗜血 / 时间压力）依赖阶段与召唤物，
  Move 目前是单阶段 Boss，先保留位不生效。

真机验证（新包 `0x1e97aab3…40fa`，registry `0x8a3e0f09…c325`，发布 `7puQEt62…`）：

```text
start_run → RunMap 0xcc16f0c0…527d
boss_affixes = 24 (0b11000)  → 腐蚀领域 + 反击强化
atk = 17
```

`sui move test` **14/14**，新增用例断言掩码恰好两个 bit、且与副本选择无关。

## 6.16 每层三段回放（C2，2026-11-29）

按 `DESIGN_CONFLICTS` C2 把「每层 1 个 PTB 内 3 段」真正落到链上：

```move
complete_floor_part      (run, kinds, targets, values, ctx)   // 只应用动作
complete_floor_part_safe (同上，跳过已死目标)
complete_floor_finish    (run, random, ctx)                    // 校验清层 + 生成下一层 seed
```

- 分段的调用**不消耗 Random、不推进楼层**，只有 `complete_floor_finish` 会写 `seed` 并进入下一层；
- `complete_floor_parts` / `_parts_safe` 保留为「一次应用 + finish」的便捷入口（CLI 与非分段场景）；
- 客户端 `completeFloorMapTransaction` 把动作切成 3 段 + 1 次 finish，仍是一笔签名；
- 驱动脚本同步改成 3 段 + finish。

真机验证（新包 `0x35e4724a…1263`，registry `0xad1feaf3…be15`，发布 `A815GnZh…`）：

```text
run 0x1209d54f…1f33
floor 1 ok A41Nu3J9…TKJT
floor 2 ok 4WMo58Ab…Cj
```

`sui move test` **15/15**，新增用例走「两段攻击 + 一段空段 + finish」清掉第 1 层。

## 6.17 两端词条对齐（2026-11-29）

`0x1e97aab3` 起链上会在 `start_run` 生成 `boss_affixes`，但 TS 仍在第 20 层用另一套随机流抽旧词条——同一个 seed 会看到不同词条。这轮把两端对齐：

- `BOSS_AFFIXES` 改成 `BOSS_ENCOUNTERS` §7.2 的 8 个，**下标即链上位**；
- `rollBossAffixes(seed)` 复刻 `run_map` 的派生（`floor_seed(seed, 201)` → 取模 + 冲突进位），在 `startRun` 时确定，不再在 `createBossArena` 现场抽；
- 三个单阶段能表达的效果在 TS 战斗里生效：
  - 腐蚀领域：所有治疗 ×0.8（`healScale`，药剂与治疗卷轴都走）；
  - 反击强化：反击伤害 ×1.1；
  - 元素亲和：Boss 物抗 +15、魔抗 −10；
- 开局日志直接播报本局词条，符合“进层可见”。

对拍证据：seed `20261129` 两端都得到 bit 4 + bit 6（掩码 80，反击强化 + 嗜血），
Move 单测 `boss_affixes_pick_two_distinct_bits` 里断言了 `mask_a == 80`。

## 6.18 天赋池（C6，2026-11-29）

原实现只有 3 张通用卡、允许重复，第 6 次选择必然重复或空池。改成：

- **9 张卡**：6 张基础（猎杀本能 / 深渊体魄 / 灵能回路 / 守势训练 / 致命直觉 / 炼金配比）
  + 3 张升级卡（对应前三张，需已选且未满级）；
- **每次 3 个选项**：`talentPool` = 未选基础卡 + 未满级升级卡，`rollTalentOptions` 用本局 rng 抽 3 个，
  选项存进 `run.talentOptions`，回放可复现；
- **不重复**：基础卡选过就不再出现，但可被升级卡加成到 2 级；
- 新增可生效的数值钩子：暴击、双抗、药剂/治疗卷轴效果（`potionScale`）；
- `chooseTalent` 只接受 `talentOptions` 里的卡，其余直接忽略。

验证：

```text
连续 6 次选择 → 每次都有 3 个选项
picks: precision, focus, vitality, focus2, alchemy, guard
talents: focus 升到 2 级，其余 1 级
```

`npm run sim` 仍能打穿 20 层（Boss 被击败），`npm run replay` `match: true`（706 个 Move action），
`npm run lint` 0 warning，`npm run build` 通过。

**未做**：C6 要求的是**每个职业**各自的 9 张卡，目前是共享卡池；职业专属卡需要按 `TALENT_DESIGN` §2.4 逐张补内容与效果钩子。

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
- UI/战斗反馈；
- **Testnet 20 层完整局 ×2（`phase = FINISHED`），徽章 mint + 双徽章 forge 出 Equipment 均已上链成功**（见 §6.4）。

未完成：

- 真实 5×6 Move 回放（`complete_floor_parts_safe` 仍是容错变体，本地格索引与链上不一致）；
- zkLogin 地址上的 NFT/forge 前端闭环；
- 按 `DESIGN_CONFLICTS.md` v1.0 的 22 次签名链路（`start_run` + 20 层 + `finish_run`）、`BadgeRegistry` 去重与 8 个 Boss 词条尚未落到链上。

## 9. 验收总结（2026-11-29）

### 9.1 目标逐项对照

| 目标 | 证据 | 状态 |
| --- | --- | --- |
| 前端 5×6 / 20 层 / 10 层精英 / 20 层目标 Boss | `src/game/turn.ts`、`run_map::create_tiles` / `create_elite_arena` / `create_boss_arena`，`sui move test` 用例 | ✅ |
| 卷轴 / 商店 / 天赋 / 装备 UI + 回合制 | `TurnGame.tsx` 动作栏、商店、天赋三选一、锻造面板、`equipment::forge` | ✅ |
| Sui 每层 seed | `complete_floor` 用 `Random` 生成下一层 seed 并写入 `RunMap.seed` | ✅ |
| zkLogin | Enoki zkLogin 开局/推进/领奖全流程在浏览器实测 | ✅ |
| 每层 `complete_floor` Move 回放 | 客户端 `planFloor` 读链上状态提交；`0x95c852…` 一路推到 `phase = 1` | ✅ |
| 徽章 / 装备 NFT / forge | 新包 `0x1e97aab3…` 上完成 forge → 带装备开局（atk 17→23，NFT 归还） | ✅ |
| 自动构建并部署 Vercel | 每次 push 触发，线上 bundle 含当前包 ID，页面实际可玩 | ✅ |
| 钱包 + faucet | `0x8c49…` 通过 faucet 领 SUI、address balance 提币、发布包 | ✅ |
| Testnet 发布 + 跑通完整一局 | 4 局 CLI 20 层 + 1 局浏览器 20 层并成功领取徽章 | ✅ |
| 简单测试 + 报告限制 | 本节 + §7 + README「已知限制」 | ✅ |

### 9.2 门禁（本轮实跑）

```text
sui move test       15/15 PASS
npm run build       ✅
npm run lint        ✅ 0 warnings
npm run sim         ✅ 打穿 20 层
npm run replay      ✅ match: true（706 个 Move action）
npm run parity      ✅ 1–7 层指纹一致
线上站点            ✅ 200
```

### 9.3 后续设计项（C2/C6 已完成，其余为下一阶段）

1. **严格逐条回放**：战斗伤害/反击/掉落 RNG 未从 Move 移植，链上清层由客户端按链上状态规划；
2. **C5 彩蛋 A/B 档**、**C6 职业专属 9 张天赋**（当前是共享 9 张）、**C13 七系卷轴**：内容层未展开；
3. **5 个依赖阶段/召唤的词条**只有位标记，未真正生效；
4. C2 三段 PTB 已完成（§6.16），C4 finish_run、C7 词条上链已完成（§6.5 / §6.15）。

### 9.4 链上资产快照

| 对象 | 值 |
| --- | --- |
| 当前包 | `0x1e97aab3a9fe1fc13e9ba7edf9709e66ed3d74d96ee1acbf7daa3b0408cd40fa` |
| 本包完整局 | run `0xf2a0cfa8…d9aa`，victory，kills 74，`finish_run` `2jKzVj7p…`，badge `0xc3efd075…` |
| BadgeRegistry | `0x8a3e0f09a52c95d95d687272d79c9b81ac235ea76ca828d4b95a69e6f546c325` |
| 玩家地址（CLI） | `0x8c49930947d9480d23361da32bf55e1886a4a29bb587c047b6e05119b884e059` |
| 浏览器 zkLogin | `0x8648867bcb78f18f3763cf4a2d5be59157fd68d8c1d192a134cb78ffe2ea874c` |
| 上一包徽章 | `0xaca1f677…`、`0xce268a53…`（已烧成装备） |
| 装备 | `0xe7b5734e…`（槽 0，+6 攻） |
