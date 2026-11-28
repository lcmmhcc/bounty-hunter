# 深渊悬赏 · ABYSS BOUNTY

> 设计已定稿；前端已换成 **5×6 / 20 层 / 回合制** 本地原型，链上回放与 zkLogin 尚未接入。

基于 SUI 的赏金猎人 Roguelike：**5×6 迷雾探索 + 回合制战斗 + 每层 Move 回放 + 装备 NFT**。

- 战斗：普通攻击才会被反击；技能/法术/物品不反击
- 防御：没有 DEF，只有物抗/魔抗/真实伤害
- 探索：8 邻格封锁，4 邻接翻格
- 精英/首领：第 10 层 10 个精英随机；第 20 层 3 个可选副本目标 Boss，玩家指定；每 3 回合特殊技
- 随机：每层 Sui Random seed；静态地图 + 动态路径随机
- 链上：每层一笔 `complete_floor`；每局 21 笔；无后端
- 奖励：Boss 徽章 burn 换 soulbound 装备 NFT；法术卷轴只在本局

---

## 当前状态

| 模块 | 状态 |
| --- | --- |
| 可玩前端 | ✅ 5×6 / 20 层 / 第 10 精英 / 第 20 Boss / 卷轴商店 / 天赋 / 锻造；本地完整一局模拟通过 |
| 回合制引擎 | ✅ 本地版：4 邻接翻格、8 格封锁、普攻反击/技能不反击、物抗/魔抗 |
| Move 合约 | 🚧 `run.move` 单层回放骨架已加；`equipment.move` 待实现 |
| 每层 Move 回放 | 🚧 骨架编译通过、3 个单测通过；localnet 单层约 0.001 SUI |
| 测试网部署 | ✅ Testnet 包 + Google zkLogin + 浏览器 21 笔交易通过 |

---

## 快速开始

```bash
npm install
npm run dev
```

```bash
npm run build
npm run lint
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

---

## 已知限制

- 前端已实现 5×6/20 层/回合制本地原型；已接 Devnet 钱包读取与 `equipment::forge` 交易入口，但尚未接 Sui 每层 seed、zkLogin 和完整 Move 回放。
- `run.move` 只是单层回放骨架，不是完整 20 层内容。
- 每局 21 笔交易、21 次钱包确认；gas 需要单层 benchmark。
- 分数/路线公开、可复现；接受离线模拟和 farm。
- 装备 NFT soulbound；赛季淘汰用“赛季使用资格”，不是删除。
- SDK 仍是旧版 `@mysten/sui.js` / dapp-kit；上生产前升级到 gRPC 版本。
