# 内容调整与升级方案（兼容性）

> 本文回答一个问题：**上线之后，改内容（新物品、新事件、改数值、改/删被动、改怪物、调角色）怎么改才不砸掉已上链的东西。**
> 依据：[AGENTS.md §1](AGENTS.md)「链下随便删，链上只增不改」；[MOVE_REPLAY_ARCHITECTURE.md §2.2](MOVE_REPLAY_ARCHITECTURE.md) 配置版本化。
> 未特别说明，路径相对 `bounty-hunter/`。

---

## 0. 结论先行

1. **没有任何改法能做到「无限下潜 + 每 10 层回放 + 老局继续用新数值」同时成立。** 回放是确定性的：同一个 seed + 同一串动作，用新数值重放会得出不同状态。所以「改规则」必然与「老局」冲突，兼容性只能靠**版本隔离**，不能靠补丁分支。
2. 能天然的只有一种：**老局按开局时的版本跑完，新版本只对新局生效。** 这是本方案的主干。
3. 版本边界放在**开局**，粒度是**整个规则集**（不是单个数值项），存储载体是**链上配置对象**（`ConfigRegistry` + 不可变 `Ruleset`），`RunMap` 里存一个 `ruleset` id。
4. 真正的原子性缺口在**同层内**：玩家在「新规则已生效」和「发着旧规则的本层」之间无法被告知。用 **`begin_floor` 锁层**解决（第 3 节）。
5. 现在一次都还没发过正式版本，**最好把地基在这周做完**（第 2–5 节），否则以后每加一个新怪物都要写一堆 `_v2` 函数。
6. **老局一律不跨版本续玩**：玩家手里如果有 `ruleset < 当前最低可玩版本` 的进行中老局，打开即**提示更新 → 自动结束本局 → 只能选择退出**，不存在「按旧规则继续打完」的路径（见 §5.4 与 §6）。

---

## 1. 什么能兼容，什么不能

### 1.1 三种状态

| 状态 | 变更方式 | 谁在依赖 |
| --- | --- | --- |
| **代码**（`turn.ts`、`run_map.move`） | 直接改，链下不留兼容 | 只有构建产物和测试 |
| **对象布局**（`RunMap`/`Badge`/`Relic` 的字段） | 不能改字段顺序/类型；只能加**新类型**或**新模块** | 链上已存在的对象 |
| **内容数值**（怪物 HP、被动效果、职业属性…） | 走**版本**：新版本给新局用，旧版本冻结 | 进行中的老局、历史回放/审计 |

### 1.2 硬约束（写进 AGENTS.md）

- 升级策略目前是 **`compatible`（policy 0）**，因此以下操作会直接导致升级被拒，**只能发新包并迁移**（[Sui 升级要求](https://docs.sui.io/develop/publish-upgrade-packages/upgrade)、[Move Book](https://move-book.com/programmability/package-upgrades/)）：
  - 改已有 struct 的字段（增、删、改序、改类型）；
  - 改 `public` 函数签名（改名、参数、返回）。
- 内容数值**不是**对象字段：它们要么是常量函数（`class_stats`、`monster_template`）里的字面量，要么是 `DungeonConfig` 对象的字段。前者改起来升级兼容但语义破坏（见 1.3）；后者原地改对象即破坏（见 §3）。
- `RunMap` 当前 **34 个字段**，`sui-verifier` 的 32 字段上限**其实已经超了**（主网/测试网上那些 `pub structs > 32` 报错就是这个）。任何情况下别再加字段，新增状态一律走（a）位掩码（b）`Table`/`Option<ID>` 外的链下存储。见 §8 待办。

### 1.3 「兼容」的四个层次

| 层次 | 问题 | 本方案回答 |
| --- | --- | --- |
| **二进制** | 包升级不被拒？ | §1.2 |
| **语义** | 老对象在新代码下还能正确执行？ | §5：老局按 `run.ruleset` 分派；所有影响回放的参数都进 `Ruleset` |
| **回放** | 老局提交的动作在新代码下还能重现？ | §3：`begin_floor` 快照 + 本层内绑定 |
| **前端** | 加载了旧 `RunMap` 的浏览器还能继续玩？ | §6：`ruleset` 不认识就只读 |

### 1.4 常见误区

- ❌ 「加一个新怪物只是加 `if` 分支，不算破坏兼容。」——新怪物实例只进 **新局**；如果它进了老局的层生成，老局回放立刻分叉。
- ❌ 「被动删掉就是删个数字。」——老局里**已经拥有该被动**的怪物/角色会失去行为；正确做法是让旧 passive id 在旧版本里**继续有定义**，新版本里停止发放。
- ❌ 「改 `class_stats` 就改一个 `if`。」——老局继续用新数值 = 规则分叉；必须在 `Ruleset` 里分派。
- ❌ 「用 `balance()` / `math` 算随机，少一次 draw。」——任何改变 draw **次数或顺序**的改动都是回放破坏；改动必须以「整段替换」的形式放进新 `ruleset`。

---

## 2. 地基：版本化内容模型

### 2.1 核心状态都带一个 `ruleset`

| 对象 | 现有 | 新增 | 说明 |
| --- | --- | --- | --- |
| `RunMap` | `class` 打包 `class + dungeon*16` | `ruleset: u16`（用位掩码腾字段，见 §8） | 开局时**冻结**；`per_floor` 永远读 `run.ruleset` |
| `PlayerProfile` | `best_depth`/`badges_earned`… | `enabled_ruleset: u16` | 该账号**下一次开局**默认使用哪个版本 |
| `Badge` / `Relic` | 无 | — | 资产不参与回放，不加字段；旧赛季资产按 `season` 过滤 |
| `content::DungeonConfig` | 文档定义 | `ruleset: u16` 或字段进 `Ruleset` | 副本特定内容也随版本冻结 |

`RunMap` 的每一条回放路径都只接受一个「当前 ruleset」，**不允许跨版本取数据**。

### 2.2 链上 `Ruleset`（不可变）

```move
// move/sources/ruleset.move（新）
public struct Ruleset has key {
    id: UID,
    version: u16,
    parent: Option<u16>,          // 从哪个版本派生；null = 初版
    status: u8,                   // 1 drafting / 2 active / 3 retired
    min_client: u16,              // 前端最低协议版本；防止旧前端发错动作
    created_at_ms: u64,
    // 数据放在动态字段里，主体保持小对象
}

// 以 Table/Bag 挂在 registry 上的子表，id 统一 u16/u32：
// monsters   : id -> MonsterTemplate { base stats, passives[], kind_presentation, drop_table }
// passives   : id -> PassiveDef { trigger, interval, condition, value, params }
// classes    : id -> ClassDef { stats, passive, skills[2] }
// scrolls    : id -> ScrollDef
// classes    : id -> ClassDef { base stats, skills[2], passive }
// events     : id -> EventDef { trigger_tile, weight, payload_kind, params }
// dungeons   : id -> DungeonConfig { boss_template, boss_passives, milestones, … }
// knobs      : u16 -> u64（散的小常量：商店价、掉落率、全局倍率）
```

- **只增不改**：发布后任何字段不可变；改数值 = 新建 version，`parent` 指向旧版，只填 diff。
- **ID 永不复用**：`monster_id`、`passive_id`、`event_id` 单调递增；删除 = 新版本里不再引用，而不是把 id 让给别的东西。
- 每个 ruleset 带一个 **指纹**：`hash(all tables)`，`RunMap.ruleset_hash` 或前端启动时校验；链下 JSON 与链上不一致 = 直接拒绝开局。

### 2.3 链下（TS）如何保证不是两份真源

现在的做法是「`turn.ts` 手写一遍数值，`run_map.move` 再抄一遍，`npm run replay` 对拍」。加内容以后，手写两份必然飘。方案：

```text
content/ruleset_v3.json          ← 唯一数据源（人类可读，PR 里 diff）
        │  scripts/compile-content.ts
        ├── src/game/content.gen.ts      （TS 引擎只读，不手改）
        └── move/sources/ruleset_v3.move （生成：常量表 + 指纹 <hash>）
                    │
             npm run content:check        ← CI：重新生成 + diff 为空 + 指纹一致
```

- 数值进 JSON；行为（trigger 如何解释）留在代码里，**每个 `PassiveDef.trigger` 必须已有对应实现**，新 trigger = 新代码 + 新 ruleset。
- `npm run replay` / `npm run replay:chain` 仍是最后一道门：任何一侧漏同步，指纹或断言会红。

---

## 3. 逐类改动方案

下表是核心：每一行给出「能不能老局生效」「是否要新版本」「改哪些文件」「如何验证」。

| # | 改动 | 老局（进行中） | 需要新 ruleset？ | 升级兼容 | 主要文件 | 验证 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **新怪物（模板）** | 不生效（只出现在新局） | ✅ 是 | ✅ compatible | `ruleset_vN.move`、`turn.ts` 的 `monster_stats`、`moveMap.ts` | 新 seed 回放；`floor_digest` 只对新版本换基线 |
| 2 | **新事件（tile）** | 不生效 | ✅ 是 | ✅（新 `Tile.kind` 取值 + 动作） | `Tile.kind` 常量、`ACTION_*` 新 kind、`event` 表 | 事件 walkthrough + 回放 |
| 3 | **改怪物基础属性（HP/ATK/抗性）** | 按旧值跑完 | ✅ 是 | ✅ | `monster_stats` / `MonsterTemplate` | 同 #1 |
| 4 | **改/加被动（新 id 或同 id 改参数）** | 按旧定义 | ✅ 是 | ✅ | `passive` 表 + 引擎实现 | 单测 + 回放 |
| 5 | **删被动** | 旧局仍解析该 id | ✅ 是（新版本不再发放） | ✅ | 同上 | 断言「旧版本表仍含该 id」 |
| 6 | **改角色基础属性 / 技能数值** | 按旧值 | ✅ 是 | ✅ | `class_stats`、`skills` | 回放 |
| 7 | **改职业被动（行为）** | 按旧实现 | ✅ 是 | ✅ | `damage_player` 中的被动判定 | 回放 |
| 8 | **加/改技能、卷轴、天赋卡** | 按旧表 | ✅ 是 | ✅ | 表 + 索引 | 回放 |
| 9 | **改掉落率 / 商店价 / 金币公式** | 按旧值 | ✅ 是 | ✅ | `knobs` | 回放 |
| 10 | **改 Boss 词条集合** | 旧局 `boss_affixes` 位已冻结 | ✅ 是（新版本词条表） | ✅ | 词条表 | 开局断言 |
| 11 | **新增 `RunMap` 字段** | — | — | ❌ **禁止**（已 32 字段且布局不可改） | 用位掩码 / 外部表 | `sui move build` 无 verifier 报错 |
| 12 | **改 `public` 函数签名** | — | — | ❌ **禁止**（新包） | 发 v2 包 | — |
| 13 | **无需回放的部分**（UI、展示名、立绘、音效） | 立即生效 | ❌ | ✅ | `content.ts`、组件、样式 | `npm run build` |

### 3.1 新物品

现在局内只有卷轴 + 金币（DESIGN §4.1、§7）。新物品按「是否改变回放」分两类：

- **改变回放的**（新卷轴、新消耗品、新装备模板、新天赋卡）：
  - 数据：`scrolls` / `classes` 表新增一条，带全新 id；
  - 动作：卷轴走现有 `use_item(value = index+1)`，**槽位编码不动**；新品种若要新语义（例如「延迟结算」），加新 `ACTION_*` kind 而不是挤进现有 kind；
  - 老局：`RunMap.scrolls: vector<u8>` 按 id 存，**新 id 不会出现在老局**（掉落表来自规则集），但老客户端可能解码失败 → 用 `min_client` 拒绝；
  - 新增物品若需要新的玩家状态（如「持续效果层数」），**不要加 `RunMap` 字段**，用 `heat` 式的打包位或新对象。
- **不改变回放的**（纯展示、图鉴、成就）：链下 `content.ts` 直接加，不需要版本。

### 3.2 新事件

`DESIGN §4.1` 已预留「扩展事件」和 `event_id` 通用钩子，但落地方案要现在定：

1. **`Tile.kind` 用足**：`Tile.kind` 是 `u8`，现有 0–5；事件用 `kind = EVENT_BASE + n`，其中 `n` 来自**本局规则集的 `events` 表**，`Tile.gold`/`potion` 复用为事件参数（不够时 `Tile` 布局不能改，方案是把事件参数当**事件发生时现取的 rng 结果**）。
2. **动作**：进事件 = `reveal`；选择分支 = 新动作 `ACTION_EVENT_CHOICE { target: 事件id, value: 选项index }` —— 新增 kind 对老局无影响（老局永不产生它）。
3. **随机**：事件内的所有随机必须在**固定位置、固定次数**地 draw，或整体走独立的 `event_rng = floor_seed(seed, floor ^ 0xE0E0)` —— 推荐后者，理由：事件表增删不会影响普通层的 draw 序列，从而把「新事件」的成本降到最低。
4. **结算**：事件奖励直接作用在 `RunMap` 现有字段（gold/hp/mp/scrolls），新事件不得引入新玩家状态；必须引入时，先做 §8 的字段整理。
5. **权重**：`events` 表里 `{id, weight}`，由 ruleset 决定哪种事件在哪个章节出现。

### 3.3 修改怪物基本属性

- 现在：`create_tiles` 里直接算 `hp = 40 + (floor%4)*12`，`class_stats` 里写死七元组，都不可版本化。
- 改为：`monster_stats(ruleset, monster_id, floor) -> Monster`，其中 `monster_id` 由 `pick_monster(ruleset.pool, chapter)` 决定，**池子和权重也来自规则集**。
- **兼容的硬要求**：新 `ruleset` 的 `create_tiles` 必须**逐 draw 等价**于旧版结构（同样的 pick 顺序），或**整体换一个新函数**并让 `floor_seed` 的域也换（`floor_seed_v2(seed, floor, ruleset)`）。推荐后者：**规则集 id 参与 seed 派生**，这样新老版本的层天然不同、互不干扰，也不需要对拍旧版。
- `npm run parity` 的 `MOVE_DIGESTS` 只能**按版本**保存基线，不要期望一个数字跨版本不变。

### 3.4 修改/删除被动

- 被动是内容，不是代码分支：`passive` 表里 `id -> PassiveDef { trigger, interval, condition, value, params }`；
- **修改**：新 id（`passive_id + 1`）或同 id 但**只在新 ruleset 生效**（旧 ruleset 表里保留旧定义）；
- **删除**：新 ruleset 的 `monsters` / `classes` 不再引用它；旧表**永久保留**；
- 引擎：`apply_passives` 必须对所有未知 trigger **abort**（而不是忽略），否则链上悄悄少算一次 draw；
- 不允许出现：`if (passive == COUNTER && ruleset >= 3) …` 这种分支——参数全在 `PassiveDef.value` 里。

### 3.5 调角色属性 / 能力

| 改什么 | 放哪 | 说明 |
| --- | --- | --- |
| HP/MP/ATK/MAG/暴击/抗性 | `classes[id].base` | `class_stats` 读表 |
| 职业被动（剑士护盾阈值、游侠每 3 次必暴、术士施法护盾） | `classes[id].passive = {passive_id, params}` | 走通用被动触发器（`on_hit_taken`、`on_attack_n`、`on_spell_cast`），删掉 `if (class == CLASS_BLADE)` |
| 技能数值 | `classes[id].skills[]` | 索引不变则回放兼容 |
| 新职业技能 / 新职业 | 表追加 | 新职业 id 只在新局可选；老 `RunMap.class` 位宽 4 位（`class + dungeon*16`）→ **最多 16 个职业**，注意上限 |
| 变体职业（同一职业的不同 build） | 新 `class` id / 新 `ruleset` | 不用临时装备/loadout；位宽不够就新 ruleset |

### 3.6 不需要回放的内容（直接改）

`content.ts` 里的名字、颜色、tagline、怪物立绘映射、`*.css`、音效、文档。**不进 ruleset**，改完 `npm run build` 即可，已上链数据不受影响。

---

## 4. 分层：哪些变更要发交易、要不要发新包

| 层级 | 变更内容 | 操作 | 玩家/资产影响 |
| --- | --- | --- | --- |
| **L0 UI/展示** | 文本、颜色、立绘、音效、图鉴说明 | 前端发版 | 无 |
| **L1 内容数值（同一 ruleset 语义）** | 怪物表、被动表、职业表、掉落、商店、事件权重 | **新 `Ruleset` 版本**（CLI 交易，`status=active`） | 老局跑完再更新；新局自动用新版 |
| **L2 规则语义变化** | 新动作 kind、新 `Tile.kind`、新被动 trigger、新玩家状态 | 新 `Ruleset` + **代码升级**（`compatible`）+ `min_client` 提升 | 老局若无法用新代码回放 → 见 §5 兜底 |
| **L3 对象布局变化** | 新字段、删字段、改字段顺序/类型 | **禁止直接升级**；发新包 + 新对象类型 | 旧局只读；提供「结束旧局」出口 |

L2/L3 是高风险区，能用 L1 表达的就不要上 L2/L3。

---

## 5. 老局与新版本并存（§3 的最大漏洞）

### 5.1 问题

回放发生在**层结束时**。如果玩家在本层进行中时新版本上线：

- 本层的动作是按旧规则产生的；
- 提交时链上代码是新代码，读的是新 ruleset → **回放分叉 / abort**；
- 而且客户端在局内**无法得知**自己这一层是不是「已过期」。

### 5.2 方案：`begin_floor`（锁层）

```move
// 首次进入某层前由前端调用一次（每层 1 笔，只有开局/下楼时发生）
public fun begin_floor(run: &mut RunMap, ruleset: &Ruleset, clock: &Clock, ctx: &mut TxContext) {
    assert!(run.player == tx_context::sender(ctx), EWrongPlayer);
    // 本层锁定：记录「这一层属于哪个 ruleset」
    run.floor_ruleset = ruleset::version(ruleset);   // 位掩码字段（§8）
    event::emit(FloorStarted { run_id: object::id(run), floor: run.floor, ruleset: ruleset::version(ruleset) });
}
```

- `per_floor` / `finish_floor` 校验 `run.floor_ruleset == run.ruleset`，不一致 → `ERulesetChanged`（可读错误），前端提示「本局已过期，请结清或放弃」。
- 代价：每层 1 笔交易（可进现有下楼流程的同一 PTB，不需要额外签名）。
- 备选（成本更低但不够严）：只在**每章/每 10 层**锁版本 → 漏洞窗口最大 10 层。

### 5.3 老局「无法在新代码下回放」的兜底

如果 L2 改动让老局不可能正确回放（例如动作语义变了）：

1. **老局作废**：链上 `run.status = STALE`；玩家无法 `begin_floor` / `per_floor`，只能 `abandon_stale_run` 退出（§6.3）。
2. 明令禁止：为老局保留一份旧代码分支（AGENTS §1）；老局无重放能力是**接受的损失**（§6.1 的三条护栏兜底）。
3. 上线纪律：L2 升级应在**公告窗口**发，窗口前先 `retire` 旧 ruleset（禁止新开旧版局），窗口内没有新的进行中老局，剩下的按 §6 处理。

### 5.4 版本窗口与老局处置（最终规则）

**一句话：老局不能跨版本续玩。玩家打开老局 → 提示更新 → 本局自动结束 → 只能退出。**

- 是否「过期」由 **`ruleset.status`** 决定，不由客户端猜：

  | ruleset 状态 | 老局能否继续 |
  | --- | --- |
  | `active` | 能 |
  | `grace`（新版本刚上线、旧版本仍可结算） | 能，但前端顶部常驻「本版本将于 X 时间后关闭」横幅 |
  | `closed`（宽限期结束） | **不能**：提示更新 → 自动结束 → 退出 |

- 默认**不设宽限期**（`grace` 过期时间 = 新版本上线时刻）：新版本一上线，老局即 `closed`，符合「更新后就提示/结束」。
  `grace` 只是运营可选的缓冲（例如白天发版、给当天在打的人一晚上），需要时用链上交易把旧 ruleset 从 `active` 改成 `grace` 并写入 `close_at_ms`。
- 老局被结束**不重放本层**：没结算的本章作废（与 `DESIGN §10`「死亡/退出不发交易」一致），已入账的徽章/装备不受影响。
- 老局不能「自己选留在旧版本」：客户端没有选择旧版本的入口，只有「更新 / 退出」。

---

## 6. 老局强制结束：提示 → 自动结束 → 只能退出

### 6.1 设计原则

1. **不能让玩家卡死**，也不能让玩家白占一个 `active_run` 槽位：结束本局必须是一个**可离线完成、幂等、只签名一次**的动作。
2. **不做「自动领奖」**：给老局发补偿奖章，会让「先囤老局、等版本更新」变成刷分手段（回放本来就可模拟），所以默认**不补偿**；确需安抚时作为 `grace` 的运营选项（§6.6），且必须**按存档点判定**，不能重放。
3. **三种情况必须区分**：本地有存档但链上没有局 / 链上有局但本地存档丢了 / 链上局已过期。三者都不能让玩家看到「出错了」。

### 6.2 过期判定（单一真源，链上）

```move
// move/sources/ruleset.move
public fun is_closed(registry: &RulesetRegistry, version: u16, clock: &Clock): bool {
    let r = registry.borrow_version(version);
    match (ruleset::status(r)) {
        STATUS_CLOSED => true,
        STATUS_GRACE  => clock::timestamp_ms(clock) >= ruleset::close_at_ms(r),
        STATUS_ACTIVE => false,
        _ => true,                      // 未知状态一律视为已关闭
    }
}
```

- 前端进入局内时读 `RunMap.ruleset` + `Ruleset.status` → 调 `is_closed`（本地同构实现，输入只有 `status`/`close_at_ms`/`clock`，逻辑可以逐字对齐）。
- 本地 `localStorage` 存档里的 `run` **也带 `ruleset`**，离线时先用本地档判决；联网后以链上为准（本地档比链上旧时直接判过期）。
- **不信任本地时钟**：`close_at_ms` 的比较只在 `grace` 模式下用，联网时取链上 Clock；离线时用本地时钟只做「提示更新」，不做「已结束」的终态。

### 6.3 「自动结束」的三种实现

| 场景 | 触发 | 动作 | 是否需要交易 |
| --- | --- | --- | --- |
| **A. 联网且链上有本局** | 进入局内 / 恢复存档时 | `begin_floor` 或 `per_floor` 返回 `ERulesetClosed` | 否 |
| **B. 链上没有本局**（从未 `start_run`，或已被结束） | 恢复存档时读不到 `chainRunId` | 纯本地：清存档、标记「本局已结束」 | 否 |
| **C. 需要释放槽位**（`PlayerProfile.active_run` 指向老局） | 玩家点「退出」 | `abandon_stale_run(run)`：只校验 `is_closed(run.ruleset)` 和 `sender == run.player`，然后销毁 `RunMap` 并清 `active_run` | **1 笔，仅一次** |

规则：

- **不自动发交易**。老局结束的「终态」在本地即可确认（清存档 + 标记），链上对象只在**必须释放 active 槽位**时清理。
- 如果 `start_run` 已实现「开新局时传入旧 `RunMap` 一并放弃」（`MOVE_REPLAY_ARCHITECTURE §2.3`），那么玩家**直接开新局**就能顺带清掉老局，`abandon_stale_run` 只是不想开新局时的出口。**推荐保留这个模式，玩家只需要签 1 次（开新局）而不是 2 次。**
- `abandon_stale_run` 的条件必须**极窄**：`is_closed(run.ruleset)` 且 `run.player == sender`，且**不读取、不回放**任何动作。它不能变成通用的 `abandon`，否则玩家可以在任意时刻烧掉自己的局来规避失败记录。

### 6.4 提示文案（玩家看到的唯一选项是「退出」）

```text
本局已结束
游戏已更新到新版本，这一局无法继续。
本局进度：第 7 层 · 已获得徽章 3 枚（已入账，不受影响）
[ 退出本局 ]          ← 唯一按钮，点击即清存档 + 回营地
[ 查看新版本 ]        ← 可选：打开更新说明，不代表能继续
```

- 局内 HUD 同位置显示红色提示条「本局已过期」，**屏蔽全部操作按钮**（攻击/技能/卷轴/商店/天赋/下楼），杜绝玩家在过期局里继续消耗动作。
- 营地（标题页）显示「你有 1 局已结束的旧版本游戏」+ 一个「退出」入口，避免玩家以为还在进行中。
- 恢复存档的入口（`resumeRun`）在判定过期后**直接进结束页**，不先加载局内 UI，避免玩家看到牌面再被踢出。

### 6.5 幂等与边界

- `abandon_stale_run` 对已被销毁的 `RunMap` 无感（对象不存在 → 前端视为已结束），不会重复弹交易。
- 老局被结束后 `localStorage` 的 `SAVE_KEY` 立即清除；`savedAt` 更旧的存档一律忽略（防止旧标签页写回）。
- 多标签页：一页退出后另一页下次读取时若 `chainRunId` 已失效 → 走 B 场景。
- **不 blocking 营地**：结束老局不影响开新局、徽章、锻造等任何其它功能。

### 6.6 （可选）安抚机制：`grace` 窗口与结算奖章

只在运营确认「影响面大」时才开，默认关闭：

- `grace` 窗口：给当天正在打的人一段时间打完本层，窗口结束前 30 分钟前端横幅提示。
- **结算奖章**：老局可按「最后存档点」发 1 枚纪念徽章（`claim_stale_badge`），只能按 `run.ruleset` 版本号领取且每版本每地址限 1 枚，**不重放、不计入 100 徽章遗物进度**。理由与 §6.1-2 相同：不能变成刷分路径。

### 6.7 验收

- [ ] 发版后立即把旧 ruleset 置 `closed`，用「旧版本进行中的局」测试：进入 → 只看到结束页 → 只有「退出」按钮 → 点击后回到营地，本地存档清空。
- [ ] 结束老局的过程中**没有任何交易被自动发出**；若需要释放槽位，玩家点「退出」只签 1 笔，或者直接开新局只签 1 笔。
- [ ] 老局结束不影响已入账徽章/装备的查询与使用。
- [ ] 离线打开过期档：先提示更新，联网后确认结束；不会出现「一直在加载」。
- [ ] 老局结束后再刷新页面：不会再被拉回过期局（存档已清 + 旧 `savedAt` 被忽略）。
- [ ] 局内所有会推进回合的按钮在过期时都不可用（UI 与 `turn.ts` 双重拦截）。

---

## 7. 前端 / 协议兼容（`min_client` / `content_rev`）

- 前端读取 `RunMap.ruleset` → 请求 `/ruleset/{version}`（或链上读 `Ruleset` 对象）→ 只渲染该版本的表。
- 本地 `ruleset_vN.json` 的指纹必须与链上一致；不一致 → 拒绝发交易（避免分叉）。
- **`min_client`**：ruleset 里写「低于此版本的前端不许提交动作」。老前端打开时提示刷新，而不是静默 abort。
- 客户端要先 `sim` 后提交：模拟用的是本局 `ruleset`，与链上同一套流程（`turn.ts` 只接受一个 ruleset 参数，全局唯一真源不变）。
- 静态资源（立绘）与内容版本分开部署；`content.ts` 的展示映射只增不减。

---

## 8. 执行流程（每次改动）

```text
1. 选层级（L0-L3）
2. L1/L2：
   a. content/ruleset_vN+1.json        （只写 diff + 新表）
   b. scripts/compile-content.ts 生成  （TS 常量 + Move 常量 + 指纹）
   c. 新 RuleSet 版本 move/sources/ruleset_vN+1.move（只增不改）
3. 验证（缺一不可）
   npm run content:check       # 指纹一致、生成物无 diff
   npm run build && npm run lint
   npm run sim && npm run replay
   npm run parity              # 对新版本生成新基线；旧基线保留
   cd move && sui move test
   sui client upgrade …        # 仅在 L2/L3 代码有变时
   sui client call ruleset::publish_vN …  # 新版本 status=active，旧版 status=retired
4. 上线公告 + min_client 提升
5. 观察：旧版本局数量归零后，旧版本 status=retired → 只读
```

**回滚**：`Ruleset` 不可变，但可以**把 `active` 指针改回旧版本**（新版本状态改成 `draft`），因为老版本数据永远在链上；这不需要回滚代码。

---

## 9. 现在就要补的地基（否则以后每加一条内容都很痛）

按优先级：

1. **`RunMap` 字段超限**：当前 34 个字段，已高于 32 上限；先合并：
   - `heat/poison/crit/basic_count/flags` → 打包 `status: u32`；
   - `kills/floor_kills/turns` → 打包 `counters: u128` 或 `u64,u64,u64` 三元组；
   - 给 `ruleset`、`floor_ruleset` 腾出位置。
   这是**一次性的**，越晚越贵（已有对象无法改布局 → 只能发新包）。
2. **数值外置**：`class_stats` / `create_tiles` / `relic_bonus` / `scroll_stats` / `skill_stats` 里所有字面量进表；先做 TS+Move 的 **JSON → 常量** 生成链路，再谈版本。
3. **`begin_floor` 锁层**：字段和函数都依赖第 1 项，尽早加。
4. **`Ruleset` 骨架**：先做一个只含 `knobs` + `monsters` 的最小版本，跑通「新版本只对新局生效」的完整流程。
5. **`parity` 基线按版本保存**；`replay` 全链路跑「两个版本并存」：v1 老局 + v2 新局同时回放通过。

---

## 10. 验收标准

- [ ] L1 内容改动（新怪物/新被动/改数值）**不动合约代码**即可上线，新局生效、老局不受影响。
- [ ] 任意进行中的老局在 L1 上线后，用旧 ruleset 能完整回放到最后一次提交，`replay:chain` 通过。
- [ ] 删除的被动/怪物/事件在旧版本表中仍可解析；新版本不再产出。
- [ ] L2 上线后，老局一律进入 `closed`：打开即提示更新、本局自动结束、只能退出，**没有 abort 卡死，也没有「按旧规则继续打完」的入口**（§6）。
- [ ] `npm run content:check` 能抓住「只改了 JSON 没重新生成 / 只改了常量没改 JSON」。
- [ ] `sui move build` 无 verifier 报错（字段 ≤ 32）。
- [ ] 前端 `min_client` 生效：旧前端被友好拦截，而不是发了一笔会 abort 的交易。

---

## 11. 本轮仍存在的差异（文档 vs 代码）

为避免「方案看起来已经落地」，列出当前代码与本文的差距：

| 文档描述 | 当前代码（`bounty-hunter/`） | 影响 |
| --- | --- | --- |
| 13 副本、无限下潜、每 10 层 Boss | `run_map.move` 仍是 20 层、第 10 层精英 | 版本化前先把规则模型定下来，否则规则集换一次就要重做 |
| `content.move` / `profile.move` / `session.move` / `relic.move` | 尚未存在（只有 `run_map` / `badge` / `equipment`） | `Ruleset` 需要和 `content.move` 一起设计 |
| 客户端逐动作回放 | `TurnGame.syncFloor` 仍用 `planFloor` 生成动作 | 回放不忠实 → 版本兼容的验收没有意义 |
| 升级策略 `compatible` | 已确认 Testnet `UpgradeCap` policy = 0 | 1.2 的约束成立 |
| 老局版本判定 | 现有存档（`abyss:run`）**不含 ruleset**，`readSave` 只校验 `phase === "explore"` | §6 的判定需要先让存档带上 `ruleset`；老存档没有字段 → 一律视为过期（这正是期望行为） |
| 局内「退出」按钮 | `TurnGame.newRun()` 无条件可点，且 `victory` 时还会在**本地** `saveMeta(badgePoints + 3)` | 过期局必须屏蔽该加分路径，否则本地徽章点可以被刷 |

> 若本轮只允许一件改动：先把 **§8-1 字段合并 + `ruleset` 字段** 加上，因为它决定了后面所有内容能否以 L1 成本上线。
> 若只允许一件「玩家能感知」的改动：先做 **§6 老局过期提示 → 自动结束 → 只能退出** 的完整闭环，它不依赖字段合并也能先用本地存档的 `ruleset` 兜底。
