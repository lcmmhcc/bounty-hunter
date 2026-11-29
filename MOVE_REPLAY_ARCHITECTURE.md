# 无游戏后端 · 每层 Move 回放架构

> 最终方案：前端直连 Sui gRPC；每层完成时 1 个 PTB（内含 3 段 `complete_floor_parts`）；Move 回放本层、更新状态、生成下一层 seed；第 20 层打完后由 `finish_run` 领取徽章。
> 每局 **22 次签名**（`start_run` + 20 层 + `finish_run`）；没有游戏后端、没有整局回放、没有 ZK。
> 登录走 zkLogin（Enoki 提供 salt/prover，可替换为自建）——**无游戏后端 ≠ 无认证服务**。

---

## 1. 架构

```mermaid
flowchart LR
  U[玩家] --> W[Web<br/>React + dapp-kit]
  W -->|gRPC / GraphQL| S[(Sui)]
  W -->|wallet sign| S
  W --> IDB[(IndexedDB<br/>当前层状态/动作)]
  S -->|Run / FloorStarted| W
```

- 无游戏 API、无数据库、无自建服务器；认证走 zkLogin（Enoki）。
- 局内状态在客户端内存/`localStorage`；每层完成时提交 actions。
- 链上只存 `RunMap` 对象、当前层 seed、状态、徽章/装备。
- 每层 seed 来自 Sui `Random`（0x8）。

---

## 2. 交易流程

| 交易 | 次数 | 作用 |
| --- | --- | --- |
| `start_run` | 1 | 创建 `RunMap`；第 1 层 seed + 初始状态 + 目标副本 + Boss 词条 |
| 每层 1 个 PTB | 20 | 内含 3 段 `complete_floor_parts`；回放本层、更新状态、生成下一层 seed |
| `finish_run` | 1 | 第 20 层胜利后领取徽章；校验后销毁 `RunMap` |
| 合计 | **22 次签名 / 62 个 move call** | 每层签一次 |

```text
start_run
  → floor = 1, seed = Random, 初始 HP/MP/装备/天赋
  → target_dungeon（3 选 1）
  → boss_affixes / boss_variant（由 seed 生成，进层可见）

第 N 层打完
  → PTB: complete_floor_parts(part 0) → (part 1) → (part 2)
     - 用 run.seed 回放本层（同一 PTB 内连续 3 段，中间状态不外泄）
     - 校验通关/钥匙/楼梯
     - 第 10 层：从 10 个精英随机（无网格竞技场）；胜利才可推进（无徽章）
     - 第 20 层：目标副本 Boss；胜利 → phase = victory（此处**不 mint 徽章**）
     - 更新 HP/MP/背包/天赋
     - 若 N < 20：seed = Random，floor += 1
  → 第 20 层后：finish_run → mint 徽章 + 销毁 RunMap
```

- 每层只有一次钱包确认；3 段 part 在同一个交易里，玩家感知仍是"签一次"。
- 拆 3 段的原因：`RunMap` 有 30 个 `Tile` + N 个 `Monster` + 背包状态，单次调用会超参数/对象上限。
- 玩家在完成当前层前，不知道下一层地图。
- 退出/回来：当前层 seed/状态在 `RunMap`；本地恢复，打完再提交。
- 死亡/放弃：本局结束；不提交没有链上结算。

---

## 3. Run 状态

以 `move/sources/run_map.move` 的 `RunMap` 为准（注意 VM 32 字段上限，新增字段前先确认余量）。

```move
public struct RunMap has key {
    id: UID,
    player: address,
    floor: u8,              // 1..20
    seed: u64,              // 当前层 seed
    rng: u64,               // 当前层动态随机状态
    class: u8,              // 低 4 位职业，高 4 位 target_dungeon
    hp: u64, max_hp: u64,
    mp: u64, max_mp: u64,
    atk: u64, mag: u64,
    phys_res: u64,          // 百分比
    magic_res: u64,         // 百分比
    gold: u64,
    potions: u64,
    keys: u64,
    shield: u64,
    flags: u8,              // 位：victory/defeat/boss/elite/passive_used/pending_talent
    tiles: vector<Tile>,    // 30 格
    monsters: vector<Monster>,
    selected: u8,
    kills: u64,
    floor_kills: u64,
    turns: u64,
    talents: vector<u8>,    // 已选天赋卡 id（0..8）
    scrolls: vector<u8>,
    shop_bought: vector<u8>,
    loadout: u16,           // 每 4 位一个槽位：item + 1
    boss_affixes: u16,      // 8 个词条的位掩码；start_run 生成
    heat: u8,               // 反击伤害 +1 的计数（暴击计数）
    poison: u8,             // 灼烧：每回合末固定伤害
    crit: u64,              // 暴击率 bps（10000 = 100%）
    gear: u32,              // 4 个槽位，每槽 8 位 = 本局临时装备 id + 1
    basic_count: u8,        // 普通攻击计数（游侠每 3 次必暴）
}
```

- `RunMap` 是 owned object；只有玩家能推进（`complete_floor` 校验 sender）。
- 每层开始的状态都是上一层 `complete_floor_parts` 验证后的状态。
- 背包/卷轴/天赋在链上状态里，Move 回放可复现。
- 永久装备只存 `template_id`；装备 NFT 在玩家钱包。
- **目标 Boss 词条尚未进 `RunMap`**：第 20 层的 2 个词条目前由前端 seed 派生，未写入链上状态（见 README「已知限制」）。补齐时新增 `boss_affixes_mask: u32` + `boss_variant: u8`，在 `start_run` 时生成。
- **没有 `relics` 字段**：遗物已并入"临时装备"，即 `gear` 的 4 个槽位，来源是精英/Boss 击杀掉落与彩蛋。
- **没有独立随机流**：所有局内随机（战斗、反击、掉落、暴击、天赋三选一）都取 `run.rng` 这一个 LCG。
  进层时 `rng = floor_seed(seed, floor)`；每个动作按执行顺序消耗固定次数。因此「本地按同一规则执行同一动作序列」
  与「链上回放」逐步得到同一个状态——这是 §6.2 对拍成立的基础，**不要加只在一侧消耗随机数的分支**。

---

## 4. 静态 + 动态随机

### 4.1 静态层

进层时由 `seed` 生成：

- 5×6 地图
- 怪物位置/类型
- 固定资源、钥匙、楼梯

### 4.2 动态层

触发时计算，**只取 `run.rng`**：

```text
rng      = LCG(rng)                       # 每次取数推进一次
roll     = next_u32()
float    = next_u32 * 1e6 / 2^32          # 与 pick 相同的整数截断
pick(n)  = float * n / 1e6
```

- 宝箱内容、彩蛋、反击、暴击、灼烧、临时装备掉落、精英名、天赋三选一，全部走这一条流。
- `path_hash` 方案（H(seed, path_hash, event_id)）已废弃：它无法表达「每动作消耗固定次数」，
  回放时无法证明链上与本地的取数顺序一致。改用顺序 LCG，见 §6.3 的逐动作规格。
- 同一路径 + 动作 = 同一结果；不同路径 = 不同随机。
- 局内不调用 `Math.random`、服务器时间、中途链上随机。

### 4.3 回放

- Move 用同一 seed、actions、ruleset 重放。
- 动作必须按顺序；每个动作记录类型/目标/参数。
- 任何不一致都会 abort。
- 动态奖励在触发时结算；不能进层预生成。

---

## 5. 合约模块

```text
move/
  sources/
    run_map.move      # RunMap, start_run, complete_floor_parts, finish_run
    badge.move        # Boss 徽章（soulbound）
    equipment.move    # 模板, Equipment, forge
```

### 5.1 `run.move`

```move
public fun start_run(class: u8, target_dungeon: u8, random: &Random, ctx: &mut TxContext);
public fun complete_floor_part(run: &mut RunMap, kinds: vector<u8>, targets: vector<u8>, values: vector<u64>, ctx: &mut TxContext);
public fun complete_floor_finish(run: &mut RunMap, random: &Random, ctx: &mut TxContext);
public fun finish_run(run: RunMap, registry: &mut BadgeRegistry, clock: &Clock, ctx: &mut TxContext);
```

- 每层一个 PTB：3 段 `complete_floor_part` + 1 个 `complete_floor_finish`（带 `Random`，生成本层 next seed）。
- `complete_floor_part` 校验 floor/phase/sender，逐段执行动作；**没有 safe 变体**——错一个动作整层 abort，不存在「跳过死怪」这类容错，否则链上状态会和本地分叉。
- 第 20 层胜利只置 `flags` 的 victory 位，**不 mint 徽章**；`finish_run` 校验 `floor == 20 && victory && player == sender`，按 `(player, target_dungeon, season)` 查 `BadgeRegistry` 去重，然后销毁 `RunMap` 并 mint 徽章。
- 生成下一层 seed。
- `start_run` 有 3 个按装备件数拆分的入口（`start_run_with_equipment{,2,3}`，PTB 不能按值传 `vector<Equipment>`）。
- **升级已上链的包只能新增字段**：`crit / gear / basic_count / heat / poison` 是本次新增的字段，因此新逻辑必须在**新发布的包**上生效；旧包上的 `RunMap` 仍按旧规则回放（没有这些字段就无法逐条对拍）。

### 5.2 `equipment.move`

- `EquipmentTemplate`：槽位/稀有度/数值/ruleset。
- `Equipment`：soulbound；`slot` + `item` + `season`。
- `Badge`：soulbound；`kind` + `season`；`forge_points = 3`（只有第 20 层 Boss 徽章，第 10 层精英不 mint）。
- `forge(badges: vector<Badge>, slot: u8, item: u8, season: u64, clock: &Clock, ctx: &mut TxContext)`：
  - burn 徽章（总点数 ≥ 6）
  - 校验模板在当前赛季列表
  - 校验玩家未拥有该模板
  - mint `Equipment`

---

## 6. 验证与信任

- 能保证：每层 actions 由 Move 回放；状态逐层上链；Boss 徽章由回放验证。
- 不能保证：玩家是否实时盲打；actions 公开、整局可复现。
- 不能保证：模拟/bot 不参与；固定 seed 可被求解。
- 不做链上分数/排行榜；只有徽章/装备。
- 接受离线模拟和 farm；经济上按 farm 设计。

---

## 7. 成本与体验

- 每局 22 次钱包确认（zkLogin 下无弹窗）+ 62 个 move call 的 gas。
- 单层 30–50 actions；**必须先做单层 gas benchmark**（`BENCHMARK.md` 目前只测单笔，需按 3 段 part 复测）。
- 单层超 gas 时：拆 action chunk 或减少内容；不回到整局回放。
- 移动端较重；建议先桌面端。
- 每层显示"本局还需 N 次签名（含最后领取）"。
- 第 10 层从 10 个精英随机；第 20 层是 3 个可选副本中玩家指定的 Boss。

---

## 6.1 动作回放规格（`run_map` 验收口径）

> 这是"每层由 Move 回放"的可执行定义。每条都是 `complete_floor_part` 的 abort 条件。

### 动作类型（`Action { kind: u8, target: u8, value: u64 }`）

| kind | 名称 | target | value | 合法性校验 |
| --- | --- | --- | --- | --- |
| 1 | `reveal` | tile index | — | 未翻开；4 邻接已翻开；不在活怪 8 邻 |
| 2 | `attack` | monster index | — | 目标存活；不耗 MP；触发反击 |
| 3 | `skill` | monster index | skill index | 本职业 2 个主动之一；`mp >= cost`；扣 MP；不反击 |
| 4 | `item` | — | 0 药剂 / 1..N 卷轴下标 | 药剂 `potions > 0`；卷轴 `idx < scrolls.len && mp >= cost` |
| 5 | `descend` | — | — | 本层已清；楼梯已开（普通层） |
| 6 | `talent` | talent id | — | `pending_talent`；在 `talent_pool`（§6.2）里 |
| 7 | `shop` | — | 库存下标 0..2 | `gold >= 18`；本层未买过；卷轴栏未满 |

### 每层必查

- `actions.len() <= MAX_ACTIONS`（当前 `run_map.move` 为 1024）。
- 每个 `kind` 在允许集合内。
- 每个动作执行后 `hp > 0`。
- 层结束 `floor_kills == required`（竞技场 1，普通层 `MONSTER_COUNT`）。
- 动态随机只用 `run.rng`（§4.2），禁止读 `clock`（除 mint 时间戳）。

### 已补齐的校验（原「仍缺的校验」）

- 翻格校验 4 邻接与 8 格封锁（`EBlocked`）——一直都有，旧文档写错。
- 技能校验 MP；卷轴校验 MP 与持有数量；药剂校验持有数量。
- 天赋校验卡池与上级卡前置（§6.2），并校验 `pending_talent`。
- 商店校验金币、本层未买过、卷轴栏未满。
- 目标 Boss 词条写入 `RunMap.boss_affixes`，第 20 层按掩码应用。

---

## 6.2 战斗 RNG 规格（逐动作消耗表）

> TS（`src/game/turn.ts`）与 Move（`move/sources/run_map.move`）必须逐动作、逐次取数一致。
> 任何一侧多取或少取一次，`npm run replay:chain` 会立刻红。

### 基础取数

| 函数 | 定义 |
| --- | --- |
| `next(run)` | `rng = rng * 1664525 + 1013904223 mod 2^32`；返回 `rng / 2^32` |
| `pick(n)` | `floor(next(run) * n)` |
| `ratio(roll)` | `roll % 100 < 35` 这类写法统一为 `pick_bps(roll, 3500)`，即 `roll % 10000 < pct*100` |

### 结算公式

```text
damage(raw, res)   = max(1, floor(raw * (100 - res) / 100))
crit(bps)          = floor(next * 10000) < bps
热(heat)           = 每触发一次暴击 heat + 1（上限 255）
反击               = raw = 8 + heat + roll % 4；词条「反击强化」→ raw = raw * 110 / 100
暴击               = 非反击伤害 × 1.8（`raw * 180 / 100`）
```

### 逐动作消耗

| 动作 | 取数顺序 |
| --- | --- |
| `reveal`（普通格/楼梯/怪物） | 0 次 |
| `reveal`（宝箱） | `next` → 药剂；若卷轴栏未满，`next` → 卷轴，`pick(4)` 抽卷轴 |
| `reveal`（彩蛋） | `next` → 回魔：`pick(4)` 点；卷轴栏未满时 `next` → 卷轴，`pick(4)` |
| `attack` | `roll = pick(10000)`；暴击判定 `pick(10000) < crit`；伤后若触发精英/Boss 掉落走「掉落」 |
| `skill` | 每个命中目标各 `pick(10000)` 暴击 + 一次伤害结算；技能总能击败目标时不进「反击」，也就不取反击随机数 |
| 卷轴伤害 | 同 `skill`，但卷轴伤害不参与暴击（只 `pick(10000)` 一次） |
| `item` 药剂 | 0 次 |
| `talent` | 0 次 |
| `shop` | 0 次 |
| `descend` | 0 次（层间不消耗：下层 `rng = floor_seed(next_seed, floor)`） |
| 掉落（精英/Boss 击杀） | `heat = 0`；槽位 `pick(4)`；`pick(len(candidates))`；若卷轴栏未满，`pick(4)` 抽卷轴 |
| 精英竞技场（第 10 层） | 进场 `pick(10)` 选精英名 |
| Boss 竞技场（第 20 层） | 进场 `pick(3)` 选 Boss 变体（本轮链上不生效，但必须取数以保持流对齐） |
| 天赋三选一（每层开始） | 池子未空时每次 `pick(pool.len)`，取 3 次 |

### 资源结算（不取随机数）

- 击杀：金币 `+8 + floor`；Boss 击杀额外 `+10 + floor`（见 `kill_monster`）。
- 完美击败（本层活怪清零）：金币 `+20 + floor * 2`，回血 10%（Boss 层改回满血 +1 药剂）。
- 进下一层：回血 28%（`heal_pct` 受腐蚀领域影响）、`max_hp +6`、`max_mp +2`、`atk +2`、`mag +2`。
- 药剂：回 `max_hp * 45% * heal_pct * potion_scale`；`potion_scale` = 1 + 炼金等级 × 10%。
- 不屈之躯（剑士）：每次受伤后若 `hp < 35% max_hp` 且本层未用过，获得 25% 最大生命护盾，本层标记一次。

### 术语与数值来源

- 暴击率 `crit`（bps）：职业基础（剑士 8% / 游侠 20% / 术士 10%）+ 天赋（致命直觉 +4%）+ 临时装备（余烬锋刃 +2%、骨制护符 +3%）。
- 游侠被动：每第 3 次普通攻击必暴（`basic_count`）。
- 术士被动：每次主动技能后获得 10% 最大生命护盾。
- 火焰卷轴：魔法 1.6×；可额外打最大生命 6% 的真实伤害（不消耗随机数）。

---

## 6.3 TS ↔ Move 对拍（`npm run replay:chain`）

1. `scripts/replay-check.ts` 用 TS 引擎打穿 20 层（`startRun` → 真实动作），按层切出动作序列，
   写出 `drop.json`：`{ seed, class, dungeon, floors: [{ floor, kinds, targets, values, expect: {...} }] }`；
   `expect` 是 TS 侧本层结束后的状态指纹（Seed / Rng / HP / MP / 金币 / 击杀 / 回合 / 目标 / 装备 / 卷轴 / 暴击率 …）。
2. `move/tests/replay_check.move` 用 `include_str!` 读同一份 `drop.json`，在 Move 里逐层
   `complete_floor_part × 3` + `complete_floor_finish` 回放，逐项断言 `expect`。
3. 任一侧改了规则而没同步：第一步的指纹或第二步的断言会红。

> 旧方案（`npm run parity` 比对地图生成指纹）保留，但它只覆盖 `create_tiles`；`replay:chain` 覆盖战斗。

---

## 8. 前端结构

```text
src/
  sui/
    grpc.ts         Sui gRPC 客户端
    runMap.ts       start_run / complete_floor_part PTB + 事件
  game/
    turn.ts         唯一权威规则引擎（与 Move 逐动作一致）
    moveReplay.ts   TurnAction → Move Action（严格：本地动作就是回放动作）
    floorLog.ts     每层动作切片 + 导出 drop.json
  components/       UI
```

- 钱包 dapp-kit + zkLogin（Enoki；**无游戏后端，但有认证服务**）。
- 每层：构建 PTB（3 段 part + finish）→ 签名 → 执行 → 读 `FloorCompleted` → 进入下一层。
- **不再有 `planFloor`**：客户端提交的就是玩家实际打出的动作序列，`complete_floor_part` 逐条回放。
- 交易失败/拒绝：停留在当前层；重试。
- 错误全部前端处理。
- SDK：`@mysten/sui`（gRPC）+ `dapp-kit@1.x`。

---

## 9. 待做的 benchmark

1. 单层 5×6、4–6 怪、30–50 actions 的 Move 回放 gas（按 3 段 part + finish 复测）。
2. 对象大小（tiles/monsters/scrolls/gear）。
3. TS/Move 双引擎对拍 —— **已完成**（§6.3）。
4. Boss 层 + `finish_run` 徽章 mint —— 已完成。
5. 20 层状态机 —— 已完成。

---

## 10. 回放与后续统计

- `complete_floor_part` 的 actions 在交易里；`FloorCompleted { run_id, floor, kills, turns, next_floor, seed }` 事件，后续可查。
- `RunMap` 里直接累计基础统计：
  - kills / elites / bosses
  - turns / potions_used / damage_taken
  - perfect_floors / floors_cleared
- 这些统计本期只记录，不做任务系统；后续任务/成就直接读统计或从回放计算。
- 复杂条件（路线、特定击杀顺序、彩蛋）从完整 actions 回放计算。
- 任务定义必须带 `ruleset_hash`；旧 run 用旧规则统计。
- 局内任务如果给 buff/卷轴，必须当时就进 Move 回放；纯统计/成就可后置。
