# 无限下潜 · 每 10 层 Move 回放

> 最终方案：无游戏后端；每 10 层的 Boss 击败后提交 **1 个 PTB**（内含 3 段 `clear_chapter_parts`）；回放本章、发徽章、checkpoint、生成下一章 seed。
> 每局交易：开局 `start_run` 1 笔 + 每个 Boss 1 笔 + 死亡/退出 `end_run` 1 笔；换遗物 1 笔。
> 登录走 zkLogin/Enoki；无游戏后端 ≠ 无认证服务。

---

## 1. 架构

```mermaid
flowchart LR
  U[玩家] --> W[Web<br/>React + dapp-kit]
  W -->|gRPC| S[(Sui)]
  W -->|wallet sign| S
  W --> IDB[(IndexedDB<br/>当前章状态/动作)]
  S -->|RunMap / ChapterCleared| W
```

- 无游戏 API、无数据库、无自建服务器；认证走 zkLogin/Enoki。
- 局内状态在客户端内存/`localStorage`；每个 Boss 结算时提交本章 actions。
- 链上只存 `RunMap`、当前章 seed、状态、徽章/遗物。

---

## 2. 交易流程

| 交易 | 次数 | 作用 |
| --- | --- | --- |
| `start_run` | 1 | 创建 `RunMap`；第 1 层 seed + 初始状态 + 副本/Boss |
| 每 10 层 Boss 结算 PTB | 每 Boss 1 | 3 段 `clear_chapter_parts`；回放本章、发徽章、checkpoint、下一章 seed |
| `end_run` | 死亡/主动退出 1 | 更新 profile：最高层/总次数/active 清空；不发资产 |
| `forge_relic` | 按需 1 | burn 100 徽章，mint 遗物 |

```text
start_run
  → depth = 1, chapter = 1, seed = Random
  → dungeon + class
  → 第 1 章开始

第 10/20/30… 层 Boss 击败
  → PTB: clear_chapter_parts(0) → (1) → (2)
     - 用 run.seed 回放本章
     - 校验通关/Boss 击杀
     - mint 徽章（徽章 = chapter；主线 +1）
     - depth += 10, chapter += 1
     - seed = Random
  → 第 11/21/31… 层

死亡/退出
  → end_run（session + SessionCap）
     - 更新 profile：本局深度、总次数、active_run = none
     - 当前章未结算部分作废
     - 不发徽章/遗物；之前 Boss 奖励保留
```

- 每个 Boss 1 次钱包确认；3 段 part 在同一个 PTB 里。
- 拆 3 段的原因：`RunMap` 有 30 个 `Tile` + N 个 `Monster` + 背包状态，单次调用会超参数/对象上限。
- Boss 交易失败/拒绝：停在结算页重试；不推进下一章。
- 玩家在 Boss 前死亡/退出：本章奖励丢失；之前 Boss 的徽章保留；`end_run` 1 笔更新进度。
- 玩家在 Boss 击败后退出：Boss 交易已发，徽章已到账；退出仍需 `end_run` 1 笔清 active。


### 2.1 不是每个副本一个合约

**不按副本拆合约。** 13 个副本共用**一套回放引擎**，不同之处放在副本配置里。

```text
move/sources/
  run_map.move      # 唯一回放引擎：翻格/回合/战斗/被动/结算
  content.move      # 13 个 DungeonConfig：Boss、被动、里程碑、遗物、权重
  badge.move
  relic.move
```

```move
public struct DungeonConfig has store {
    id: u8,
    version: u16,            // 配置版本；只增不改
    active: bool,            // 新局是否可选
    boss_template: u16,
    boss_passives: vector<u16>,
    milestone: u32,          // 主线 50 / 挑战 30
    relic_template: u16,     // 副本专属遗物
    tile_weights: vector<u16>,
    ruleset: u16,
}
```

- `RunMap` 用 `dungeon_config` 打包 `dungeon` + `config_version`；`start_run` 读当前 active 配置并写入版本；`clear_chapter` 用该版本配置回放。
- 新副本 = 新 `DungeonConfig` + 新 Boss/被动数据，不是新合约。
- 配置变更 = **新 version**，不原地改旧配置；旧局继续用旧 version。
- 如果某个副本只是内容不同，仍然走同一合约；只有在**规则本身不同**（不同网格/不同回合制）时才新增模块/版本。
- 如果为了代码组织想每个副本一个 `dungeon_xxx.move` 常量模块，可以；它们仍在同一个 package 里，不是独立合约。

**不按副本拆的原因：**

- 回放逻辑 99% 相同，拆 13 份会出现 13 份 bug/13 次升级/13 套测试。
- `Badge` / `Relic` / `RunMap` 是共享类型，跨 package 会造成版本依赖。
- 前端只配置一个 package id；13 个 package 会让 zkLogin/PTB/索引器都变复杂。
- 新副本用配置表就能上线，不需要重新发布合约。
- 只有在“这个副本是另一套规则引擎”时，才值得单独模块/包，并以 `ruleset` 版本区分。


### 2.2 配置版本与兼容性

**会有兼容性问题，如果原地改配置；不会，如果版本化并让 RunMap 固定版本。**

| 做法 | 结果 |
| --- | --- |
| 直接改 `content.move` 常量，升级 package | 旧 `RunMap` 回放会用新数值 → 旧动作可能不再成立；不推荐 |
| 直接改共享 `DungeonConfig` 对象 | 进行中的局会读到新配置 → 回放分叉 |
| 新增 `DungeonConfig` 版本，旧版本保留 | 旧局继续用旧版本；新局用新版本；推荐 |
| 只新增字段/副本 | 追加式变更，兼容 |

规则：

1. `DungeonConfig` 按 `(dungeon_id, version)` 不可变；改平衡/掉率/里程碑/遗物 = 新 version。
2. `RunMap` 在 `start_run` 时写入 `config_version`；`clear_chapter` 只读该版本。
3. 旧 version 不删除；回放、徽章、排行榜、测试都能复现。
4. 新增字段只追加，不改旧字段顺序/类型；不兼容变更 = 新配置类型/新版本。
5. `FloorCompleted` / `ChapterCleared` 事件带 `config_version`，索引器可按版本统计。
6. 赛季切换是天然的配置版本边界；可以不强制，但推荐。

**存放方式：**

- 频繁调平衡：`DungeonConfig` 作为链上不可变对象/版本表，`ConfigRegistry` 按 id+version 索引；新版本用 admin/ops 交易创建，旧版本永久保留。
- 改动很少：也可以放 `content.move` 常量，但每次改都是 package 升级，且必须保证旧 version 仍可回放；不如对象表干净。

无游戏后端不等于无内容管理：配置版本对象可以由 CLI/运维交易创建，前端只读。


### 2.3 用户进度与单活跃局

每个 **Sui 钱包地址（owner）** 每赛季有 **1 个 `PlayerProfile`**；同一时间只能有 **1 个 active `RunMap`**。zkLogin/Enoki 只提供 session key，不作为身份。

```move
public struct PlayerProfile has key {
    id: UID,
    owner: address,
    season: u16,
    active_run: Option<ID>,      // 只能有一个
    active_dungeon: u8,
    active_config: u32,          // dungeon + config_version 打包
    best_depth: vector<u32>,     // 13 个副本各自最高层
    best_chapter: vector<u16>,   // 13 个副本各自最高章
    total_runs: u32,
    total_kills: u64,
    bosses_killed: u64,
    milestones: u16,             // 13 个里程碑领取位图
    badges_earned: u64,
    created_at: u64,
}
```

- `ProfileRegistry`（shared，按赛季）：`Table<address, ID>`；key 是 owner 钱包地址，每个 owner 每赛季只有一个 profile。`init_profile` 首次连接钱包创建。
- `RunMap` 仍是 owned object；`RunMap.player = profile.owner`；`PlayerProfile.active_run` 指向它。
- `SessionCap` 见 [SIGNING_UX.md](SIGNING_UX.md)：`cap.owner == profile.owner`，`cap.session == ctx.sender()`；session 不拥有 profile/资产。
- `start_run` 必须带 `&mut PlayerProfile` + `&SessionCap`；若 `active_run` 非空，直接 abort，必须先 `end_run`。
- `clear_chapter` 必须同时带 `&SessionCap`、`&PlayerProfile` 和 `&mut RunMap`；校验 `profile.active_run == run.id`、`run.player == cap.owner`，否则旧局不能继续推进。
- 这样即使旧 `RunMap` 还在链上，也只有 profile 指向的那一局算 active；不可能同时推进两个副本。
- 死亡/退出发 1 笔 `end_run`：更新 profile 的精确深度、总次数，清空 `active_run`；不发资产。
- 如果玩家直接关闭页面不签 `end_run`：active 局保留；下次登录可继续或先 `end_run`；不能开新局。
- 每个 Boss 结算时更新 `best_depth` / `best_chapter` / `total_kills` / `bosses_killed` / `milestones`。
- 徽章/遗物仍是独立 object，全部 mint 给 `owner`；profile 只记计数和里程碑，不托管资产。session 不能 mint 给自己。
- 同一地址换设备：读 profile + active run 即可继续；本地缓存不是权威。


---

## 3. Run 状态

以 `move/sources/run_map.move` 的 `RunMap` 为准（注意 VM 32 字段上限，新增字段前先确认余量）。

```move
public struct RunMap has key {
    id: UID,
    player: address,
    depth: u32,             // 1..∞
    chapter: u16,           // 1..∞
    seed: u64,              // 当前章 seed
    rng: u64,               // 当前章动态随机状态
    class: u8,
    dungeon_config: u32,    // 低 8 位 dungeon id；高 16 位 config_version（开局固定）
    hp: u64, max_hp: u64,
    mp: u64, max_mp: u64,
    atk: u64, mag: u64,
    resists: u32,           // 低 16 位物抗；高 16 位魔抗

    gold: u64,
    shield: u64,
    flags: u8,              // boss_floor / passive_used / dead / exited
    tiles: vector<Tile>,    // 30 格
    monsters: vector<Monster>,
    selected: u8,
    kills: u64,
    chapter_kills: u64,
    turns: u64,
    scrolls: vector<u8>,
    shop_bought: vector<u8>,
    boss_affixes: u16,      // 8 词条位掩码；start_run 生成
    heat: u8,
    poison: u8,
    crit: u64,
    basic_count: u8,
    relic_loadout: u64,     // 5 槽 × 8 位遗物模板 id（+1，0=空）；不区分来源/种类
}
```

- `Tile.kind`：start / stairs / monster / gold / hp_bottle / mp_bottle / shop / scroll / event。
- `Tile` 另有 `revealed`、`looted`、`reward_kind`、`reward_value`：翻格只写内容，拾取才结算。

### 3.1 怪物 / 被动

```move
public struct Monster has store {
    id: u8,
    name: vector<u8>,       // 或 content id
    kind: u8,               // 仅 UI：normal/ranged/boss
    hp: u64, max_hp: u64,
    atk: u64,
    dodge: u16,             // 默认 0
    phys_res: u16,          // 默认 0
    spell_res: vector<u16>, // 7 系：火/水/土/气/光/暗/特殊，默认全 0
    passives: vector<Passive>,
}

public struct Passive has store {
    id: u16,
    trigger: u8,            // interval/on_hit_taken/on_attack/on_phase/on_death/on_reveal/aura
    interval: u8,           // 0 = 非计时
    next_turn: u16,         // 计时状态
    condition: u64,         // 血量阈值/阶段等
    value: u64,             // 效果参数
    flags: u8,              // 是否显示漏斗/是否已触发
}
```

- 基础模型：HP/ATK + `dodge` / `phys_res` / `spell_res[7]`（后三者默认 0）；基础攻击默认物理；反击、闪避/抗性加成、魔法攻击等全部是 `Passive`。
- 反击率 / 反伤率是 `Monster` 的基础字段（被平砍必反击是基础规则）；`magic_attack` 改变攻击/反击类型与学派；`noCounterChance` / `counterRate +n%` / `reflectRate +n%` 这类被动只做修正。
- 远程攻击 = `ranged_attack`（interval 3）；Boss 特殊技 = `special_every_3`；阶段/狂暴/召唤/护盾/抗性也都是被动。
- 没有 `if kind == boss` 的行为分支；`kind` 只决定 UI 皮肤。
- 被动触发顺序固定：回合开始 → 玩家动作 → 反击 → 回合结束 → 被动计时；所有带随机的被动走 `run.rng`。
- 新增怪物/ Boss = 新基础数值 + 新被动组合，不改主循环。

- `RunMap` 是 owned object；只有玩家能推进（`clear_chapter` 校验 sender）。
- 每章开始的状态都是上一个 Boss 结算后的状态。
- 背包/卷轴在链上状态里，Move 回放可复现。
- 局内只有卷轴；遗物（通用/副本）在 `RunMap` 里存模板 id，NFT 在玩家钱包。

---

## 4. 随机

### 4.1 静态层

进层时由 `seed` 生成：

- 5×6 地图
- 普通怪/远程怪位置与类型
- 固定资源、隐藏楼梯、商店、扩展

### 4.2 动态层

触发时计算，**只取 `run.rng`**：

```text
rng      = LCG(rng)
roll     = next_u32()
float    = next_u32 * 1e6 / 2^32
pick(n)  = float * n / 1e6
```

- 普通格内容（金币/血瓶/MP 瓶/卷轴/商店/扩展）在翻格时取数并写入 Tile；拾取不再取数。商店购买耗 1 回合；打开/关闭不耗回合；商店库存、反击、暴击、灼烧也走这一条流。
- 每个动作按固定顺序消耗固定次数；TS 与 Move 必须一致。
- 局内无 `Math.random`、无服务器时间、无中途链上随机。

---

## 5. 合约模块

```text
move/
  sources/
    run_map.move      # RunMap, start_run, clear_chapter_parts（唯一回放引擎）
    content.move      # 13 个 DungeonConfig / Boss / 被动常量
    profile.move      # PlayerProfile + ProfileRegistry
    session.move      # SessionCap（owner 授权 session）
    badge.move        # Boss 徽章（soulbound）
    relic.move    # RelicTemplate / Relic（source 字段）、forge_relic
```

### 5.1 `run_map`

```move
public fun start_run_with_relics(profile: &mut PlayerProfile, cap: &SessionCap, class: u8, dungeon: u8, relics: vector<u16>, random: &Random, ctx: &mut TxContext);
public fun end_run(cap: &SessionCap, profile: &mut PlayerProfile, run: RunMap, ctx: &mut TxContext);
public fun clear_chapter_part(cap: &SessionCap, profile: &PlayerProfile, run: &mut RunMap, kinds: vector<u8>, targets: vector<u8>, values: vector<u64>, ctx: &mut TxContext);
public fun clear_chapter_finish(cap: &SessionCap, profile: &mut PlayerProfile, run: &mut RunMap, random: &Random, clock: &Clock, ctx: &mut TxContext);
```

- 每个 Boss 1 个 PTB：3 段 `clear_chapter_part` + 1 个 `clear_chapter_finish`（带 Random，生成下一章 seed）。
- `clear_chapter_part` 校验 depth/chapter/phase/sender，逐段执行动作；错一个动作整层 abort。
- `start_run` 校验 `cap.owner == profile.owner`、`cap.session == ctx.sender()`、cap 权限/期限；校验 profile season/active 为空；`relics` 最多 5 个、模板不重复、owner/赛季/模板合法；打包写入 `relic_loadout`。
- `end_run` 校验 cap、`profile.active_run == run.id`、`run.player == cap.owner`；写入精确 depth、`total_runs += 1`、`active_run = none`；不发徽章/遗物。
- `clear_chapter_finish` 校验 cap、`profile.active_run == run.id`、`run.player == cap.owner`；解包 `run.dungeon_config` 读取配置；校验 Boss 已击杀、本章清层；mint 徽章；若当前 `depth == milestone` 且首次，mint 里程碑遗物；更新 profile 的 best/milestones/kills；回复 25% HP/MP；`depth += 10`、`chapter += 1`；生成下一章 seed。
- 没有固定终点；死亡/退出由 `end_run` 结束；`end_run` 不发资产，只更新 profile。
- `forge_relic` 必须由 owner 钱包签名（不走 session cap），不属于 `RunMap`；里程碑遗物由里程碑 Boss 结算 mint 给 owner。

### 5.2 `badge` / `relic`

- `Badge`：soulbound；`kind` + `season`；`amount` 或可叠加；由 Boss 结算 mint。
- `RelicTemplate`：source（badge/milestone）、效果/ruleset；效果可以是属性/机制/被动技能。
- `Relic`：soulbound；`template` + `source` + `season`；5 个遗物槽任意装备。
- `Relic` 由 owner 钱包签名的 `forge_relic` burn 100 徽章 mint；里程碑遗物由里程碑 Boss 结算 mint；均 mint 给 owner，按 `(owner,template,season)` 去重。
- 每个模板每地址限 1 个；旧装备保留，赛季模式只用当季。

---

## 6. 动作回放规格

`Action { kind: u8, target: u8, value: u64 }`：

| kind | 名称 | target | value | 校验 |
| --- | --- | --- | --- | --- |
| 1 | `reveal` | tile index | — | 未翻开；4 邻接；不在活怪 8 邻；只揭示/取内容；普通格 1 回合，商店格 0 回合 |
| 2 | `attack` | monster index | — | 目标存活；不耗 MP；触发反击 |
| 3 | `skill` | monster index | skill index | 本职业已选 2 个主动之一；`mp >= cost`；不反击 |
| 4 | `item` | — | 卷轴下标 | 卷轴持有；卷轴 MP 足够 |
| 5 | `descend` | — | — | 楼梯已翻开；1 回合；30 格全开 + 小怪全清则发清理奖励 |
| 6 | `shop` | — | 库存下标 | 金币足够；未买过；卷轴栏未满；每件 1 回合 |
| 7 | `pickup` | tile index | — | 已翻开、未拾取、非怪物格；拾取/交互 1 回合，商店格 0 回合 |

- `actions.len() <= MAX_ACTIONS`（以 `run_map.move` 为准）。
- 每个动作执行后 `hp > 0`。
- 每个 Boss 结算时本章必须击杀 Boss；普通层必须清层。
- 动态随机只用 `run.rng`，禁止读 `clock`（除 mint 时间戳）。

---

## 7. TS ↔ Move 对拍

1. `scripts/replay-check.ts` 用 TS 引擎打通 N 章（`startRun` → 真实动作），按章切出动作序列，写出 `drop.json`。
2. `move/tests/replay_check.move` 用同一份 `drop.json` 在 Move 里逐章 `clear_chapter_part ×3` + `clear_chapter_finish` 回放，逐项断言状态指纹。
3. 任一侧改了规则而没同步：指纹或断言会红。

---

## 8. 成本与体验

- 每个 Boss 1 笔交易；50 层 = 5 笔 Boss 交易 + 1 笔开局。
- zkLogin 下无弹窗；gas 可由 Enoki 赞助。
- 单章 gas 必须先 benchmark；超限时拆 action chunk，不回到整局回放。
- 移动端较重；先桌面端。
- HUD 显示"下一个 Boss 还有 N 层 / 本局已结算 N 次"。

---

## 9. 信任边界

- 能保证：每个 Boss 结算由 Move 回放本章；状态逐章上链；徽章由回放验证。
- 不能保证：玩家是否实时盲打；actions 公开、整局可复现。
- 不能保证：模拟/bot 不参与；固定 seed 可被求解。
- 不做链上分数/排行榜；只有徽章/遗物。
- 接受离线模拟和 farm；经济上按 farm 设计。
