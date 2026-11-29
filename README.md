# 深渊悬赏 · ABYSS BOUNTY

> 基于 SUI 的赏金猎人 Roguelike：**5×6 迷雾探索 + 回合制战斗 + 每层 Move 回放 + 装备 NFT**。
> 设计见 [DESIGN.md](DESIGN.md)；开发约定见 [AGENTS.md](AGENTS.md)。
> 设计文档描述**最终版本**；当前实现差距统一记录在下方「已知限制」。

## 规则要点

- 战斗：普通攻击才会被反击；技能/物品（含卷轴）不反击
- 防御：没有 DEF，只有物抗/魔抗/真实伤害
- 探索：已翻开活怪封锁 8 邻格，4 邻接翻格
- 精英/首领：第 10 层 10 个精英随机（无网格竞技场）；第 20 层 3 个可选副本目标 Boss，玩家指定；每 3 回合特殊技
- 随机：每层 Sui Random seed；静态地图 + 动态路径随机
- 链上：每层 1 个 PTB（3 段 `complete_floor_parts`）；每局 **22 次签名**；无游戏后端（认证走 Enoki）
- 奖励：Boss 徽章由 `finish_run` 领取，burn 换 soulbound 装备 NFT；局内卷轴只在本局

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
| [DESIGN_CONFLICTS.md](DESIGN_CONFLICTS.md) | 历史决策记录；最终设计以 `DESIGN.md` 为准 |
| [DESIGN.md](DESIGN.md) | 总设计：玩法、合约、经济、路线 |
| [COMBAT_TURN_DESIGN.md](COMBAT_TURN_DESIGN.md) | 回合制战斗规则 |
| [MOVE_REPLAY_ARCHITECTURE.md](MOVE_REPLAY_ARCHITECTURE.md) | 无游戏后端、每层 Move 回放、22 次签名、动作回放规格 |
| [NFT_ITEM_DESIGN.md](NFT_ITEM_DESIGN.md) | 徽章、装备模板与兑换列表、局内卷轴 |
| [UI_DESIGN.md](UI_DESIGN.md) | 酒馆式原创 UI |
| [EASTER_EGG_DESIGN.md](EASTER_EGG_DESIGN.md) | 每层彩蛋（A/B 档）与跨层事件 |
| [BOSS_CLASS_DESIGN.md](BOSS_CLASS_DESIGN.md) | Boss 路线与 3 职业定位 |
| [BOSS_ENCOUNTERS.md](BOSS_ENCOUNTERS.md) | 3 个目标副本 Boss + 10 个精英技能表 |
| [TALENT_DESIGN.md](TALENT_DESIGN.md) | 局内天赋（每职业 9 张）与技能强化 |
| [SIGNING_UX.md](SIGNING_UX.md) | 22 次签名：zkLogin + Enoki 无弹窗方案 |
| [BENCHMARK.md](BENCHMARK.md) | 单层 Move 回放 gas 结果 |
| [DEVNET_TEST.md](DEVNET_TEST.md) | Devnet 发布、faucet、徽章/forge 实测 |
| [TESTNET_TEST.md](TESTNET_TEST.md) | Testnet 发布、钱包、zkLogin 目标网络 |
| [ZKLOGIN_TEST.md](ZKLOGIN_TEST.md) | Google zkLogin + 浏览器 Testnet 交易实测 |
| [SIMULATION.md](SIMULATION.md) | 本地 20 层完整一局模拟结果 |
| [FINAL_TEST.md](FINAL_TEST.md) | 历史验收记录（已过期，见已知限制） |

---

## 已知限制

- **职业与天赋仍是占位实现**：职业当前只有 2 个固定主动，最终设计是 3 个主动局前选 2；天赋当前是 9 张通用卡，最终设计是每职业 9 张职业专属卡。
- **精英/Boss 仍是占位模板**：第 10 层精英固定 180 HP；第 20 层 Boss 固定 520 HP，只取一个变体，3 副本的阶段/召唤/8 词条尚未完全分叉。
- **战斗 RNG 已移植到 Move，链上对拍还没全绿**：`turn.ts` 与 `run_map` 的取数顺序一致（MOVE_REPLAY_ARCHITECTURE §6.2），`scripts/replay-check.ts` 产出的逐层动作在链上回放；当前 `replay_check` 第 1 层首次翻格仍被拒，原因未定位。
- **链上清层由客户端规划**：`syncFloor` 读链上 `RunMap` 后调用 `planFloor` 生成攻击/技能/喝药序列，而不是逐条回放玩家操作；翻格、下楼、商店、天赋不进回放。
- **回放校验不完整**：`run_map` 只校验动作合法性与清层，不校验本地记录的动作是否与玩家实际操作一致；接受离线模拟。
- **部分 Boss 词条未生效**：`boss_affixes` 已写入 `RunMap`，但当前只有腐蚀领域/反击强化/元素亲和等少数词条在单阶段战斗中生效；召唤强化、护盾核心、阶段相关词条要等 Boss 阶段/召唤物实装后才可用。
- **装备加成不完整**：`start_run_with_equipment` 已支持 3 件装备并校验所有权，但 `RunMap` 没有暴击字段，猎手印记（暴击 +6%）链上不生效；装备在 `loadout` 里只存槽位与模板号。
- **徽章来源**：前端锻造点仍以 `localStorage` 为主，链上徽章只用于 `equipment::forge`。
- 怪物图是程序化 SVG 头像，不是正式手绘立绘。
- 22 次签名（`start_run` + 20 层 + `finish_run`）；zkLogin 下无弹窗，gas 与移动端体验仍需继续优化。
- 分数/路线公开、可复现；接受离线模拟和 farm。
- 装备 NFT soulbound；赛季淘汰用"赛季使用资格"，不是删除。
