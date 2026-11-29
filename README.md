# 深渊悬赏 · ABYSS BOUNTY

> 设计已定稿；前端为 **5×6 / 20 层 / 回合制**，已接 **Google zkLogin + Sui gRPC + Testnet**；每层 `complete_floor` 仍是 bench 回放，真实动作回放待完成。

基于 SUI 的赏金猎人 Roguelike：**5×6 迷雾探索 + 回合制战斗 + 每层 Move 回放 + 装备 NFT**。

- 战斗：普通攻击才会被反击；技能/法术/物品不反击
- 防御：没有 DEF，只有物抗/魔抗/真实伤害
- 探索：已翻开活怪封锁 8 邻格，4 邻接翻格
- 精英/首领：第 10 层 10 个精英随机；第 20 层 3 个可选副本目标 Boss，玩家指定；每 3 回合特殊技
- 随机：每层 Sui Random seed；静态地图 + 动态路径随机
- 链上：每层一笔 `complete_floor`；每局 21 笔；无后端
- 奖励：Boss 徽章 burn 换 soulbound 装备 NFT；法术卷轴只在本局

---

## 当前状态

| 模块 | 状态 |
| --- | --- |
| 可玩前端 | ✅ 5×6 / 20 层 / 第 10 精英 / 第 20 Boss / 卷轴商店 / 天赋 / 锻造 / 回合制战斗 |
| 战斗表现 | ✅ 技能先选中后指定目标；群伤点任意格；斜斩/箭矢/火焰/冰晶/伤害数字/棋盘震动 |
| UI | ✅ 炉石酒馆风桌面 + 手机响应式；11 张手绘 SVG 怪物原画、生命宝石、待机/命中动画 |
| 本地模拟 | ✅ `npm run sim`：20 层 victory，745 步 |
| Move 合约 | ✅ `run.move` 单层骨架 + `run_map.move` 5×6 地图回放 + `badge/equipment`；单元测试 15/15 |
| zkLogin | ✅ Google zkLogin + Enoki + Sui gRPC；生产站已验证 |
| Testnet 链路 | ✅ 旧包 `start_run` + 20 次楼层交易，共 21 笔；最终 `floor=20, status=1` |
| Devnet 真实回放 | ✅ `run_map` 已发布；`start_run` + 真实 `complete_floor_parts` 成功，链上已到 floor 3 |
| 真实 Move 回放 | 🚧 当前提交 `bench_complete_floor`，尚未回放本地真实 actions；每层新 seed 已回写本地地图；手动提交后不会重复扣一笔 |
| NFT/forge 前端 | 🚧 Move 已在 Devnet 实测；前端 forge 仍以本地属性加成为主 |

---

## 快速开始

```bash
npm install
npm run dev
```

```bash
npm run build
npm run lint
npm run sim
npm run replay
```

合约（含单层回放骨架）：

```bash
cd move && sui move test
```

环境变量见 `.env.example`；当前没有后端 API。

---

## 文档

| 文档 | 内容 |
| --- | --- |
| [DESIGN.md](DESIGN.md) | 总设计：玩法、合约、经济、路线 |
| [COMBAT_TURN_DESIGN.md](COMBAT_TURN_DESIGN.md) | 回合制战斗规则 |
| [MOVE_REPLAY_ARCHITECTURE.md](MOVE_REPLAY_ARCHITECTURE.md) | 无后端、每层 Move 回放、21 笔交易 |
| [NFT_ITEM_DESIGN.md](NFT_ITEM_DESIGN.md) | 徽章 burn、装备 NFT、局内卷轴 |
| [UI_DESIGN.md](UI_DESIGN.md) | WoW-like 原创 UI |
| [EASTER_EGG_DESIGN.md](EASTER_EGG_DESIGN.md) | 每层彩蛋与隐藏事件 |
| [QUEST_BOUNTY_DESIGN.md](QUEST_BOUNTY_DESIGN.md) | 后续草案：层任务/悬赏/委托（未定） |
| [BOSS_CLASS_DESIGN.md](BOSS_CLASS_DESIGN.md) | Boss 路线、职业定位与第 4 职业 |
| [BOSS_ENCOUNTERS.md](BOSS_ENCOUNTERS.md) | 3 个目标副本 Boss + 10 个精英技能表 |
| [TALENT_DESIGN.md](TALENT_DESIGN.md) | 局内天赋三选一、技能强化、永久天赋（二期） |
| [SIGNING_UX.md](SIGNING_UX.md) | 21 笔交易的自动签名/session key 方案 |
| [BENCHMARK.md](BENCHMARK.md) | 单层 Move 回放 gas 结果 |
| [DEVNET_TEST.md](DEVNET_TEST.md) | Devnet 发布、faucet、徽章/forge 实测 |
| [TESTNET_TEST.md](TESTNET_TEST.md) | Testnet 发布、钱包、zkLogin 目标网络 |
| [ZKLOGIN_TEST.md](ZKLOGIN_TEST.md) | Google zkLogin + 浏览器 21 笔 Testnet 交易实测 |
| [SIMULATION.md](SIMULATION.md) | 本地 20 层完整一局模拟结果 |
| [FINAL_TEST.md](FINAL_TEST.md) | 最终验收：构建、模拟、Move 测试、zkLogin、已知限制 |

---

## 已知限制

- **每层 Move 回放仍是 bench 版本**：前端提交 `bench_complete_floor`，Move 内部固定 5 只怪 + 5 次攻击；还不是本地 5×6 地图、4 怪、真实动作的回放。
- `run.move` 只维护层数、seed、HP/MP、击杀数与固定怪物数组；没有地图格、翻格、钥匙、楼梯、商店、卷轴、天赋的链上状态。
- **NFT/forge 前端未接 zkLogin**：Move 的 Badge/Equipment/forge 已在 Devnet 实测，但前端 forge 仍是本地加成，不是 zkLogin 地址上的 NFT 交易。
- 怪物图是程序化 CSS/SVG 头像，不是正式手绘立绘。
- 21 笔交易需要 21 次确认；gas 与移动端体验仍需继续优化。
- 分数/路线公开、可复现；接受离线模拟和 farm。
- 装备 NFT soulbound；赛季淘汰用“赛季使用资格”，不是删除。
