# 深渊悬赏 · ABYSS BOUNTY

> 基于 SUI 的赏金猎人 Roguelike：**5×6 迷雾探索 + 回合制战斗 + 每层 Move 回放 + 装备 NFT**。
> 设计见 [DESIGN.md](DESIGN.md)；开发约定见 [AGENTS.md](AGENTS.md)。

## 规则要点

- 战斗：普通攻击才会被反击；技能/物品（含卷轴）不反击
- 防御：没有 DEF，只有物抗/魔抗/真实伤害
- 探索：已翻开活怪封锁 8 邻格，4 邻接翻格
- 精英/首领：第 10 层 10 个精英随机（无网格竞技场）；第 20 层 3 个可选副本目标 Boss，玩家指定；每 3 回合特殊技
- 随机：每层 Sui Random seed；静态地图 + 动态路径随机
- 链上：每层 1 个 PTB（3 段 `complete_floor_parts`）；每局 **22 次签名**；无游戏后端（认证走 Enoki）
- 奖励：Boss 徽章由 `finish_run` 领取（待实现），burn 换 soulbound 装备 NFT；局内卷轴只在本局

---

## 代码结构

```text
src/
  main.tsx / App.tsx       入口；/auth 回调
  components/
    TurnGame.tsx           唯一游戏界面（标题/战斗/锻造/商店/回放导出）
    Icons.tsx              职业头像与图标
    MonsterArt.tsx         怪物 SVG 原画
    ui.tsx                 共享 Bar
  game/
    turn.ts                唯一游戏引擎（权威规则，确定性）
    moveReplay.ts          TurnAction -> Move Action 编码
    content.ts             职业展示信息
    types.ts               共享展示类型
    sfx.ts                 WebAudio 音效
  sui/
    grpc.ts                Sui gRPC 客户端 + Enoki 签名适配
    runMap.ts              run_map 的 start_run / complete_floor 交易构造
  auth/zklogin.ts          Google zkLogin（Enoki）
  styles/                  global（基础 + Bar）、turn、turn-hearth
move/
  sources/
    run_map.move           5×6 地图 + 动作回放 + 层推进
    badge.move             soulbound Boss 徽章
    equipment.move         soulbound 装备锻造
  tests/                   run_map / equipment 单元测试
scripts/
  sim.ts                   本地 20 层自动模拟
  replay.ts                动作重放一致性对拍（sim 的种子与策略）
```

## 快速开始

```bash
npm install
npm run dev

npm run build     # tsc + vite build
npm run lint
npm run sim       # 20 层本地模拟
npm run replay    # 用同一 seed 重放并校验一致
```

合约：

```bash
cd move && sui move test
```

环境变量见 `.env.example`；**无游戏后端**，登录走 Enoki zkLogin（需要 `VITE_ENOKI_API_KEY` 与 Google Client ID）。

---

## 文档

| 文档 | 内容 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 开发约定：不写向后兼容、删除废弃代码、改动流程 |
| [DESIGN_CONFLICTS.md](DESIGN_CONFLICTS.md) | 设计矛盾清单与裁决（v1.0，已定稿） |
| [DESIGN.md](DESIGN.md) | 总设计：玩法、合约、经济、路线 |
| [COMBAT_TURN_DESIGN.md](COMBAT_TURN_DESIGN.md) | 回合制战斗规则 |
| [MOVE_REPLAY_ARCHITECTURE.md](MOVE_REPLAY_ARCHITECTURE.md) | 无游戏后端、每层 Move 回放、22 次签名、动作回放规格 |
| [NFT_ITEM_DESIGN.md](NFT_ITEM_DESIGN.md) | 徽章、装备模板与兑换列表、局内卷轴 |
| [UI_DESIGN.md](UI_DESIGN.md) | 酒馆式原创 UI |
| [EASTER_EGG_DESIGN.md](EASTER_EGG_DESIGN.md) | 每层彩蛋（A/B 档）与跨层事件 |
| [QUEST_BOUNTY_DESIGN.md](QUEST_BOUNTY_DESIGN.md) | 二期草案：层任务/悬赏/委托（未定） |
| [BOSS_CLASS_DESIGN.md](BOSS_CLASS_DESIGN.md) | Boss 路线、职业定位与第 4 职业 |
| [BOSS_ENCOUNTERS.md](BOSS_ENCOUNTERS.md) | 3 个目标副本 Boss + 10 个精英技能表 |
| [TALENT_DESIGN.md](TALENT_DESIGN.md) | 局内天赋（每职业 9 张）、技能强化、永久天赋（二期） |
| [SIGNING_UX.md](SIGNING_UX.md) | 22 次签名的自动签名/session key 方案 |
| [BENCHMARK.md](BENCHMARK.md) | 单层 Move 回放 gas 结果 |
| [DEVNET_TEST.md](DEVNET_TEST.md) | Devnet 发布、faucet、徽章/forge 实测 |
| [TESTNET_TEST.md](TESTNET_TEST.md) | Testnet 发布、钱包、zkLogin 目标网络 |
| [ZKLOGIN_TEST.md](ZKLOGIN_TEST.md) | Google zkLogin + 浏览器 Testnet 交易实测 |
| [SIMULATION.md](SIMULATION.md) | 本地 20 层完整一局模拟结果 |
| [FINAL_TEST.md](FINAL_TEST.md) | 历史验收记录（已过期，见已知限制） |

---

## 已知限制

- **地图已对齐，战斗 RNG 还没有**：`src/game/moveMap.ts` 与 `run_map::create_tiles` 已逐位对齐（`npm run parity` 对拍 1–7 层指纹），但攻击伤害、反击、掉落的随机数仍在两套引擎里各算各的。
- **链上清层由客户端规划**：`syncFloor` 读链上 `RunMap` 后调用 `planFloor` 生成攻击/技能/喝药序列，而不是逐条回放玩家操作；翻格、下楼、商店、天赋不进回放。
- **回放校验不完整**：`run_map` 只校验动作合法性与清层，不校验本地记录的动作是否与玩家实际操作一致；接受离线模拟。
- **目标 Boss 词条未上链**：设计是 `start_run` 时生成 `boss_affixes_mask` 写入 `RunMap`，当前未实现，第 20 层战斗无法靠回放复现。
- **装备加成不完整**：`start_run_with_equipment` 已支持 3 件装备并校验所有权，但 `RunMap` 没有暴击字段，猎手印记（暴击 +6%）链上不生效；装备在 `loadout` 里只存槽位与模板号。
- **徽章来源**：前端锻造点仍以 `localStorage` 为主，链上徽章只用于 `equipment::forge`。
- 怪物图是程序化 SVG 头像，不是正式手绘立绘。
- 22 次签名（`start_run` + 20 层 + `finish_run`）；zkLogin 下无弹窗，gas 与移动端体验仍需继续优化。
- 分数/路线公开、可复现；接受离线模拟和 farm。
- 装备 NFT soulbound；赛季淘汰用"赛季使用资格"，不是删除。
