# 深渊悬赏 · ABYSS BOUNTY

> 基于 SUI 的赏金猎人 Roguelike：**5×6 迷雾探索 + 回合制战斗 + 无限下潜 + 每 10 层 Boss**。
> 设计见 [DESIGN.md](DESIGN.md)；卷轴数据见 [SCROLLS.md](SCROLLS.md)；开发约定见 [AGENTS.md](AGENTS.md)。
> 设计文档描述**最终版本**；当前实现差距统一记录在下方「已知限制」。

## 规则要点

- 副本：**13 个副本**，每个 1 个 Boss；点击副本即开局；Boss 在选副本时可见。
- 层数：**无限下潜**；每 10 层 1 个 Boss；没有精英。
- 成长：每 10 层一章；Boss/小怪每章增强一次；玩家靠商店格/卷轴/遗物成长。
- 普通格：金币/血瓶/MP 瓶/商店/卷轴/怪物/扩展；翻格 1 回合，拾取/交互再 1 回合；商店打开/关闭 0 回合，每次购买 1 回合。
- 楼梯隐藏，翻出后才能下楼；本次下楼时 30 格全开 + 小怪全清 → 清理奖励。
- 怪物：统一模型 = HP/ATK/闪避/物抗/七系法术抗性（后三默认 0）+ 被动列表；反击/攻击类型/远程/特殊技/召唤/阶段/狂暴都是被动。
- 战斗：普通攻击才会被反击；技能/卷轴不反击；被控期间不反击。
- 防御：没有 DEF，只有物抗/魔抗/真实伤害。
- 卷轴：直接使用《不思议迷宫》全量卷轴（7 系 × 1–6 阶 + 特殊）；见 [SCROLLS.md](SCROLLS.md)。
- 商店：每章随机商店格，库存随机，使用游戏内金币购买；每次购买 1 回合，打开/关闭 0 回合。
- 徽章：每击败 1 个 Boss 掉徽章；越深越多；**100 徽章 = 1 遗物**。
- 遗物：5 槽，所有遗物通用；100 徽章 / 主线 50 层、挑战 30 层首通。
- 交易：`start_run` 1 笔 + 每个 Boss 1 笔 + 死亡/退出 `end_run` 1 笔；换遗物 1 笔。
- 身份：**Sui 钱包地址（owner）**；zkLogin/Enoki 只做 session key，不是用户身份。
- 链上：无游戏后端；只有 PlayerProfile/active RunMap/徽章/遗物，全部归 owner。
- 每个地址每赛季 1 个 profile；同一时间只能有 1 个 active 副本；开新局必须放弃旧局。

---

## 代码结构

```text
src/
  main.tsx / App.tsx       入口；/auth 回调
  components/
    TurnGame.tsx           唯一游戏界面（标题/战斗/商店/回放导出）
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
    runMap.ts              run_map 的交易构造
  auth/zklogin.ts          Google zkLogin（Enoki）
  styles/                  global（基础 + Bar）、turn、turn-hearth
move/
  sources/
    run_map.move           5×6 地图 + 动作回放 + 章节推进（唯一回放引擎）
    profile.move           PlayerProfile + ProfileRegistry（单活跃局/进度）
    session.move           SessionCap（owner 授权 session）
    content.move           13 个 DungeonConfig / Boss / 被动常量
    badge.move             soulbound Boss 徽章
    relic.move         soulbound 遗物（通用/副本）
  tests/                   run_map / badge / relic 单元测试
scripts/
  sim.ts                   本地自动模拟
  replay.ts                动作重放一致性对拍
```

## 快速开始

```bash
npm install
npm run dev

npm run build     # tsc + vite build
npm run lint
npm run sim       # 本地自动模拟
npm run replay    # 同 seed 重放并校验一致
```

合约：

```bash
cd move && sui move test
```

环境变量见 `.env.example`；**无游戏后端**；身份是 Sui 钱包地址，zkLogin/Enoki 只做 session key（需要 `VITE_ENOKI_API_KEY` 与 Google Client ID）。

---

## 文档

| 文档 | 内容 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | 开发约定：不写向后兼容、删除废弃代码、改动流程 |
| [DESIGN.md](DESIGN.md) | **设计总纲（唯一权威）**：定位/循环/探索/战斗/成长/经济/架构/边界/验收 + 文档索引 |
| [GAME_DESIGN_SUMMARY.md](GAME_DESIGN_SUMMARY.md) | 一页版总览：给新读者的 90 秒介绍 + 现状差距 |
| [SCROLLS.md](SCROLLS.md) | 卷轴唯一数据源：7 系 × 1–6 阶 + 特殊 |
| [COMBAT_RESOLUTION_SPEC.md](COMBAT_RESOLUTION_SPEC.md) | **详细战斗逻辑（权威）**：状态/回合/伤害链/原语/随机/边界/原作对照 |
| [COMBAT_TURN_DESIGN.md](COMBAT_TURN_DESIGN.md) | 回合制战斗规则（叙述版，冲突以结算规格为准） |
| [ORIGIN_BORROW.md](ORIGIN_BORROW.md) | 从《不思议迷宫》反推：可借鉴与不可照抄的战斗逻辑 |
| [ORIGIN_EVALUATION.md](ORIGIN_EVALUATION.md) | 「完全复刻 + 改名」的可行性评估：法律/数据结构/回放成本 |
| [MOVE_REPLAY_ARCHITECTURE.md](MOVE_REPLAY_ARCHITECTURE.md) | 无游戏后端、每 10 层 Move 回放、动作规格 |
| [NFT_ITEM_DESIGN.md](NFT_ITEM_DESIGN.md) | 徽章、遗物（通用/副本）、局内卷轴、随机商店 |
| [UI_DESIGN.md](UI_DESIGN.md) | 酒馆式 UI：标题/副本/战斗/商店 |
| [BOSS_CLASS_DESIGN.md](BOSS_CLASS_DESIGN.md) | 13 副本与 3 职业定位 |
| [BOSS_ENCOUNTERS.md](BOSS_ENCOUNTERS.md) | 13 个副本 Boss、词条、章节形态 |
| [SIGNING_UX.md](SIGNING_UX.md) | 身份/zkLogin session 与每 10 层交易 |
| [UPGRADE_PLAN.md](UPGRADE_PLAN.md) | 内容版本化与老局处置（L1/L2/L3） |
| [CONSISTENCY_AUDIT.md](CONSISTENCY_AUDIT.md) | 前端 ↔ 回放引擎一致性审计（实测结论） |

---

## 已知限制

- **当前代码仍是旧结构**：20 层、精英、3 个目标 Boss、4 种卷轴、固定商店、3 点徽章/6 点装备；最终设计是无限下潜、13 副本、无精英、全量卷轴、随机商店、100 徽章遗物。重构进行中。
- **战斗 RNG 对拍未完成**：`moveMap.ts` 与 `run_map::create_tiles` 已逐位对齐，但攻击/反击/掉落的随机数仍在两套引擎里各算各的；最新提交在做 TS→Move 战斗 RNG 对拍。
- **链上清层仍由客户端规划**：`syncFloor` 读链上 `RunMap` 后调用 `planFloor` 生成攻击/技能/喝药序列，而不是逐条回放玩家操作；翻格、下楼、商店不进回放。
- **Boss 词条部分生效**：`boss_affixes` 已写入 `RunMap`，但召唤强化/护盾核心/阶段相关词条要等 Boss 阶段/召唤物完全实装。
- **遗物/13 副本未实现**：当前链上只有徽章/旧装备模块；遗物、里程碑遗物、50/30 层里程碑、13 副本、每 10 层结算仍是设计。
- 怪物图是程序化 SVG 头像，不是正式手绘立绘。
- 交易次数：`start_run` + 每 10 层 1 笔 + `end_run`；session key 下无弹窗，gas 与移动端体验仍需继续优化。
- 分数/路线公开、可复现；接受离线模拟和 farm。
- 遗物 soulbound；旧遗物保留但赛季模式只用当季。
