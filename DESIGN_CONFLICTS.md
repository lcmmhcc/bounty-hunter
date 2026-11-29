# 设计矛盾清单与重新整理（v1.0，已定稿）

> 范围：`bounty-hunter/` 下 18 份设计/实现文档 + `src/game/`、`move/sources/` 的实际实现。
> 目的：把**文档之间、文档与实现之间**的矛盾全部拉出来，给出裁决与修正。
> 状态：**已裁决**。§7 的 5 个阻断级问题按推荐方案已拍板，其余按表中"裁决"执行。
> 标注：🔴 阻断（不解决无法开工/上线会出错） · 🟡 重要（会造成平衡/体验偏差） · 🟢 轻微（文字/口径统一）

---

## 0. 一页结论

| # | 矛盾 | 裁决 |
| --- | --- | --- |
| C1 | Boss 徽章点数 3 还是 2；第 10 层精英是否给徽章 | **3 点**；第 10 层**不给**徽章；`badge.move` 的 2 点分支删除 |
| C2 | 每局总交易 21 / 22 / 81 笔 | **22 次签名**（`start_run` + 20 层 + `finish_run`）；每层签名 1 次 = PTB 内 3 个 `complete_floor_parts` |
| C3 | Boss 层是否有网格/召唤物是否封锁 | **Boss 层无网格**；`BOSS_CLASS_DESIGN` 的"召唤 ADD 封锁 8 格"删除，改为"召唤物存活叠伤" |
| C4 | 第 20 层完成即 mint 徽章，无领取环节、无限量 | 拆两步：`complete_floor(20)` 只置 victory，**新增 `finish_run` 才 mint**；`BadgeRegistry` 按 `(player, boss, season)` 去重 |
| C5 | 彩蛋"可在客户端"与"有数值效果必须进 Move"冲突 | 彩蛋分 **A 档（可回放）/ B 档（纯文本）**，A 档走 `Tile::Egg + egg_rule_id` |
| C6 | 天赋 6 张卡池 + "6 次不重复" = 第 6 次必空 | **方案 A**：每职业扩到 **9 张**（6 基础 + 3 升级卡）；`talents: vector<u16>`（高字节卡 id，低字节等级） |
| C7 | Boss 词条 8 个 vs 实现 6 个且效果不同；未进 `Run` 状态 | 以 `BOSS_ENCOUNTERS` §7.2 **8 个**为准；`RunMap` 增 `boss_affixes_mask`、`boss_variant`，`start_run` 时生成 |
| C8 | "无后端" vs zkLogin 依赖 Enoki | 统一为 **"无游戏后端；认证依赖 Enoki（可替换自建 prover）"** |
| C9 | "每层动作由 Move 校验"但校验规则从未定义 | 补**动作回放规格**（§8），作为 `run_map.move` 验收口径 |
| C10 | 玩家 DPS 与 Boss 血量差约 6 倍 | 先定第 20 层玩家期望属性再回填 Boss 血量；挂进 Monte Carlo 验收 |
| C11 | 第 10 层精英池：设计 10 个 vs 实现 10 个但完全不同 | 以 `BOSS_ENCOUNTERS` §3 为准，实现重写精英（含技能/召唤） |
| C12 | 第 10 层先生成普通层网格、打完再进精英竞技场 | 第 10 层**直接进入精英竞技场**，不生成网格 |
| C13 | 伤害类型表/卷轴"七系 1–5 阶"与实现 4 个卷轴 | "七系 1–5 阶"划为**二期**；第一版 4 卷轴 + 1 商店 |
| C14 | "法术"与"卷轴"时而同一物、时而两种动作 | **统一叫"卷轴"，归入物品**；删除"法术"动作名词 |
| C15 | 迷雾"只能翻已探索区域 4 邻格"规则未进 Move | 写清可翻条件并在 `run_map` 实现 |
| C16 | 第 10 层精英"无控制免疫 CD" → 可无限控 | **所有 Boss/精英统一** 1 次行动 + 3 回合免疫 |
| C17 | 技能栏 2 主动 vs 每职业 3 个主动；天赋卡依赖未选技能 | 明确"3 个主动、局前选 2"；天赋池按已选技能过滤 |
| C18 | 装备数值：文档无，实现有 | `turn.ts` 的 6 个模板写入 `NFT_ITEM_DESIGN` §4 作为固定兑换列表 |
| C19 | 遗物在多处出现但从未定义、实现也没有 | **删除遗物**，并入"临时装备" |
| C20 | 楼梯/钥匙/速通规则分散且互相打架 | 楼梯格被未杀精英封锁时不可用；速通改为"≤ N 次翻格" |
| C21–C54 | 文字/口径问题 | 见 §3 逐条修正 |

---

## 1. 阻断级矛盾（必须先裁决）

### C1 🔴 徽章点数：3 点 vs 2 点；第 10 层精英给不给徽章

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §1、§8、§14 | 目标 Boss 徽章 = **3 点**；第 10 层精英**不给**徽章；6 点 = 1 件 |
| `NFT_ITEM_DESIGN.md` §2 | 目标 Boss = **3 点**，第 10 层精英 = **0 点** |
| `BOSS_ENCOUNTERS.md` §1、§5 | 目标 Boss 徽章 = **3 点**，6 点一件 |
| `MOVE_REPLAY_ARCHITECTURE.md` §5.2 | **`Badge`：`value`（5F=1，10F=2）**；**`forge_equipment(badges[5点])`** |
| `move/sources/badge.move:37` | `forge_points = if kind == FLOOR20_BOSS_KIND { 3 } else { 2 }` |
| `UI_DESIGN.md` §11 | 锻造页显示 **5 点进度** |

- 矛盾点：正典是 3 点 / 6 点 / 只有第 20 层给；架构文档和合约代码还留着一套"5F=1、10F=2、凑 5 点"的旧设计。"5F"指第 5 层 Boss——那是旧版（第 5 层是屠夫 Boss）的残留，20 层结构里早已没有第 5 层 Boss。
- **裁决：3 点 / 6 点 / 第 10 层 0 点。**
- 改动：
  - `badge.move` 删除 `else { 2 }` 分支；第 10 层精英**根本不 mint** 徽章。
  - `MOVE_REPLAY_ARCHITECTURE.md` §5.2 → `Badge: kind + season`、`forge_equipment(badges[总点数=6])`。
  - `UI_DESIGN.md` §11 → "6 点进度"。

### C2 🔴 每局交易数：21 / 22 / 81 笔

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §1、§6、§14 | **每局 21 笔** |
| `MOVE_REPLAY_ARCHITECTURE.md` §2 | **21 笔**（`start_run` ×1 + `complete_floor` ×20） |
| `move/sources/run_map.move:144-180` | 存在 `split_run` / `merge_run` / **`complete_floor_parts`**（3 段），即一局最多 **1 + 20×3 + 1 = 62 笔**，加 `start_run` 再拆分则 **81 笔** |
| `SIGNING_UX.md` | 通篇前提"一局 21 笔""玩家点 21 次钱包" |

- 矛盾点：因为 `RunMap` 有 30 个 `Tile` + N 个 `Monster` + 卷轴/商店状态，单笔交易会超对象/参数上限（`FINAL_TEST.md` 6.2 已记录 32 字段问题），实际实现改成了"**一个 transaction block 里 3 次 `complete_floor_parts`**"，但文档没同步。
- **裁决：以 `run_map` 为准，重写交易模型。**
  - 每局 **22 次签名** = `start_run` ×1 + 每层 1 个 PTB ×20 + `finish_run` ×1（见 C4）。
  - 每个层 PTB 内含 3 次 `complete_floor_parts`（同一 kind，`value` 为 part index 0/1/2）。
  - 一局 move call 总数 = 1 + 20×3 + 1 = **62 笔 move call / 22 次签名**。
- 改动：`MOVE_REPLAY_ARCHITECTURE.md` §2、§7 全部改成新模型；`SIGNING_UX.md` 的"21 次签名"统一改"22 次签名 / 62 笔 move call"；`BENCHMARK.md` 按 3 段 part 重测 gas。

### C3 🔴 Boss 层有没有 5×6 网格 / 召唤物封不封锁

| 出处 | 说法 |
| --- | --- |
| `COMBAT_TURN_DESIGN.md` §8、`MOVE_REPLAY_ARCHITECTURE.md` | 第 10/20 层"**直接战斗，无迷雾/翻格/钥匙**" |
| `BOSS_ENCOUNTERS.md` §1、§6 | 召唤物"**不封锁格子（竞技场无网格）**" |
| `BOSS_CLASS_DESIGN.md` §4 | 召唤 ADD："生成小怪，**封锁 8 格**；优先清" |
| `src/game/turn.ts:362-419` | `createEliteArena` / `createBossArena` 把 `tiles = []`，无网格 |

- 矛盾点：`BOSS_CLASS_DESIGN.md` 的机制模板表直接把"WoW 的 ADD 占位"翻译成"封锁 8 格"，但 Boss 层没有网格，"封锁 8 格"无从谈起；而且"优先清 ADD"在无网格下失去了战略意义。
- **裁决：Boss 层无网格（与实现一致）。**
- 召唤物作用改为：**每存活 1 只召唤物，Boss 特殊技伤害 +10%**（与词条"嗜血"形成镜像：清召唤物 vs 放任）。
- 改动：`BOSS_CLASS_DESIGN.md` §4 "召唤 ADD"一栏改为上述规则；若二期要做网格 Boss，再把"封锁 8 格"作为二期项恢复。

### C4 🔴 第 20 层"完成即拿徽章"——奖励与结局绑定在同一笔交易

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §2、`MOVE_REPLAY_ARCHITECTURE.md` §5.1 | 第 20 层 `complete_floor` 成功后**直接 mint 徽章** |
| `move/sources/run_map.move:662` | `badge::mint_run_badge(3, 1, run.player, ctx)` 在 `complete_floor` 内无条件执行 |
| `DESIGN.md` §10 | "徽章限量、每 Boss/赛季/玩家 1 枚"——限量逻辑不在合约里 |

- 矛盾点：徽章是**唯一的链上奖励**，但"打完第 20 层"和"领取徽章"是同一动作，玩家没有领取环节；"每 Boss/赛季/玩家 1 枚"的限量在合约里没有任何校验（`badge.move` 只有 `mint_*`）。
- **裁决：拆分 + 限量。**
  1. `complete_floor(20)` 只把 `RunMap.phase` 置为 `victory`，**不 mint**。
  2. 新增 `finish_run(run: &mut RunMap, registry: &mut BadgeRegistry)`：
     - 校验 `floor == 20 && phase == victory && run.player == sender`；
     - 校验 `(player, target_dungeon, season)` 未领取过；
     - **burn `RunMap`**，再 mint 徽章并写入 registry。
  3. `badge.move` 增 `BadgeRegistry`，按 `(player, boss_kind, season)` 去重。
- 影响：交易数 +1，与 C2 合并后为"每局 22 次签名"。

### C5 🔴 彩蛋的"可在客户端"与"必须进 Move 回放"互相打架

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §13 | "**纯文字彩蛋可在客户端；有数值效果的必须进 Move 回放**" |
| `EASTER_EGG_DESIGN.md` §3 第 1 层 | "隐藏：先击杀 3 只黏菌再开宝箱 → **金色黏菌出现，掉 1 张卷轴**" |
| `EASTER_EGG_DESIGN.md` §5 | "有数值效果的彩蛋（回血/给卷轴/加 buff）**必须**在 Move 回放里实现" |
| `move/sources/run_map.move` | 只有 `Tile::Egg` 一种类型（`gold` 字段），没有"击杀顺序 → 额外掉落"的逻辑 |

- 矛盾点：设计写得像个彩蛋系统（条件触发、跨层累积、顺序），但合约只支持"翻到 egg 格给钱"。于是"先杀 3 只再开箱"这类彩蛋**要么在客户端实现（可被改，与 §5 冲突），要么做不了**。
- **裁决：彩蛋分 A/B 两档，在合约里显式建模。**
  - **A 档（可回放）**：有数值结果的，统一走 `Tile::Egg` + `egg_rule_id`，条件在 Move 内判定（击杀数、顺序、是否用过某卷轴）。
  - **B 档（纯文本）**：只有文字/称号，客户端实现，`Run` 不记录。
- 改动：`EASTER_EGG_DESIGN.md` §1 表格加"档位/是否进回放"列；§3 每个彩蛋标注 A/B；`DESIGN.md` §13 同步。

### C6 🔴 天赋：6 张卡池 + "6 次不重复" = 第 6 次必空

| 出处 | 说法 |
| --- | --- |
| `TALENT_DESIGN.md` §2.1 | 第 3/6/9/12/15/18 层，**共 6 次**；"已选天赋不会重复出现；最多 6 个" |
| `TALENT_DESIGN.md` §8 | "**每职业 6 个天赋**；一局选 6 次（每次 3 选 1）" |
| `TALENT_DESIGN.md` §2.4 | 每职业确实只列了 6 个 |
| `src/game/turn.ts:124-126` | 实现里天赋只有 **3 个通用卡**（power/vitality/focus），且 `SIMULATION.md` 同一张卡选了 3 次（`vitality ×3`），**与"不重复"矛盾** |

- 矛盾点：选 6 次、不许重复、池子只有 6 张 → 每次可选数 = `6 - 已选数`，第 5 次只剩 2 张、第 6 次只剩 0 张，**第 6 次天赋实际选不了**。实现又允许重复，说明"不重复"从未落地。
- **裁决：方案 A。**
  - 每职业扩到 **9 张**：6 张基础 + 3 张"强化已选卡"（给已选的天赋升 1 级）。
  - 选择规则：池子 = 未选的 6 张基础卡中按职业过滤后的前 3 张 + 已有卡中可升级的前 2 张；**至少 3 个选项**。
  - 存储：`talents: vector<u16>`，高字节 = 卡 id，低字节 = 等级（1–2）。
  - Move 回放校验：层数触发、卡在职业池、基础卡未选过、升级卡已选且未满级。
- 附带：`turn.ts` 的 3 张通用卡替换为职业专属卡，否则"重玩多样性"只是纸面。

### C7 🔴 Boss 词条：设计 8 个 vs 实现 6 个，且未进 `Run` 状态

| 出处 | 说法 |
| --- | --- |
| `BOSS_ENCOUNTERS.md` §7.2 | 词条池 **8 个**：狂暴提前 / 召唤强化 / 护盾核心 / 腐蚀领域 / 反击强化 / 元素亲和 / 嗜血 / 时间压力；"由 `floor_seed` 生成，**写入 `Run`**，Move 回放校验" |
| `DESIGN.md` §7 | "Boss 层：每局 2 个可见词条 + 技能变体" |
| `MOVE_REPLAY_ARCHITECTURE.md` §3 | `Run` 有 `boss_affixes: vector<u64>`、`boss_skill_variant: u64` |
| `src/game/turn.ts:250-257` | 实际是 **6 个**：狂暴/石肤/虚空皮/巨像/迅捷/咒印——**效果完全不同**（纯数值加成） |
| `move/sources/run_map.move` | `RunMap` **没有** `boss_affixes`、**没有** `boss_skill_variant` |

- 矛盾点：三层三套。设计文档最丰富（改变打法优先级的词条），实现退化成"数值词条"，合约层压根没有。由于 `BOSS_ENCOUNTERS` §7.6 明确"70% 固定 + 30% 变体"，实现这套"数值词条"让随机性变成了纯难度浮动，与 §7.1"不让随机决定胜负"相反。
- **裁决：以 `BOSS_ENCOUNTERS.md` §7.2 的 8 个为准**，实现里 6 个数值词条删除。
  - `RunMap` 增 `boss_affixes_mask: u32`（两个 16 位）、`boss_variant: u8`。
  - `start_run` 时由 seed 生成并写入（而不是进 Boss 层时才生成），HUD 可提前显示。
  - `Run` 只存 seed + mask + variant，不存展开后的数值，避免两处漂移。

### C8 🔴 "无后端"的定义 vs zkLogin 依赖 Enoki

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §1、§6、§11 | **无后端**、无服务器、无数据库 |
| `README.md` | "✅ Google zkLogin + Enoki + Sui gRPC；生产站已验证"、"当前没有后端 API" |
| `SIGNING_UX.md` §2 | 方案 A 明确 "**需要 zkLogin 的 salt / prover 服务（Enoki 或自建）**；这不是'完全没有后端'" |

- 矛盾点：口径打架。"无游戏后端"是对的，"无后端"是错的——生产站依赖 Enoki 的 prover + salt。它决定了**开源部署可行性**（别人要自备 `VITE_ENOKI_API_KEY` 和 Google Client ID）和**停机风险**（Enoki 挂了就登录不了）。
- **裁决：统一表述为 "无游戏后端；登录依赖 Enoki（可替换为自建 prover）"。**
- 改动：`DESIGN.md` §1 "链上"行；`README.md` "当前没有后端 API"；`MOVE_REPLAY_ARCHITECTURE.md` §8 "无登录/JWT"。

---

## 2. 重要级矛盾

### C9 🟡 "每层动作由 Move 校验"但校验规则从未定义

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §11、`MOVE_REPLAY_ARCHITECTURE.md` §6 | "能保证：每层 actions 由 Move 回放；状态逐层上链" |
| `MOVE_REPLAY_ARCHITECTURE.md` §5.1 | `complete_floor` "校验 floor/status/seed/ruleset、回放本层；校验钥匙/楼梯/怪物/Boss" |
| `move/sources/run_map.move` | 只校验：`pending_talent`、`kind` 范围、目标存活、`floor_kills`、`keys`。**没有**：动作数/参数上限、MP 足够、消耗品数量、目标已翻开、格子相邻、商店已购、楼梯位置 |
| `README.md` 已知限制 | 承认"没有地图格、翻格、钥匙、楼梯、商店、卷轴、天赋的链上状态"——与 `run_map` 现状矛盾（`run_map` 有 `tiles`/`keys`/`scrolls`/`shop_bought`） |

- **裁决**：补**动作回放规格**（§8），作为 `run_map.move` 验收口径。至少补齐：MP 检查、卷轴拥有检查、翻格 4 邻接 + 8 格封锁检查、动作数量上限（防 DoS）。

### C10 🟡 玩家 DPS 与 Boss 血量相差约 6 倍

| 出处 | 数据 |
| --- | --- |
| `COMBAT_TURN_DESIGN.md` §13 | Boss 12–18 回合，需 1–2 瓶药 |
| `BOSS_ENCOUNTERS.md` §2 | 深渊领主 HP **1000**、山岳之母 **1200**、血帆霸主 **950** |
| `COMBAT_TURN_DESIGN.md` §9.1 + `UI_DESIGN.md` §2（ATK 32） | 普攻约 32，技能约 32×2.2 ≈ 70，按 20 回合平均 50 DPS ≈ **1000 总伤害**——刚好够深渊领主，山岳之母（1200，物抗 55%）几乎打不动 |

- 矛盾点：`MOVE_REPLAY_ARCHITECTURE.md` §9 要求"上线前 Monte Carlo 验证 12–18 回合"，但**玩家侧成长曲线（层数 × 装备 × 天赋）没有定义**，Boss 血量却按终局写。实现 `turn.ts` 的 Boss 血量是 **500–620**，与文档 950–1200 又差一倍。
- **裁决**：先定"第 20 层玩家期望 ATK/MAG/暴击"，再回填三套数值（文档 / 实现 / 目标），`BOSS_ENCOUNTERS.md` 的数值标注"待 Monte Carlo 校准"并挂到验收项。
- 附带：`SIMULATION.md` 的 187/274 HP 通关说明当前不是"1–2 瓶药"难度，而是"近乎满血通关"。

### C11 🟡 第 10 层精英池：设计 10 个 vs 实现 10 个但完全不同

| 出处 | 精英名字 |
| --- | --- |
| `BOSS_ENCOUNTERS.md` §3 | 裂牙督军 / 烛须矿工 / 咕噜先知 / 碎颅暴君 / 织网者 / 腐骨巫医 / 断锚船长 / 裂石领主 / 裂牙狼王 / 潮汐守卫（HP 260–600，有技能表） |
| `src/game/turn.ts:233` | 裂牙狼王 / 烛火监工 / 潮汐守卫 / 碎石魔像 / 腐翼女巫 / 铁钩船长 / 灰烬执事 / 深渊猎犬 / 无面矿工 / 枯木守卫（HP 110，**无技能表**，纯普攻） |
| `src/game/turn.ts:362` | 第 10 层精英"召出"时给玩家回 25% HP + 1 瓶药——设计里没有这条 |

- 矛盾点：名字撞了 2 个（裂牙狼王、潮汐守卫）但数值体系不同；设计的精英有"重击/召唤/毒/护盾"技能，实现里精英只会普攻，**"教学点：控制、清小怪"完全没有落地**。
- **裁决**：以 `BOSS_ENCOUNTERS.md` §3 为准，实现按表重写精英（技能/召唤/属性）；删除"进精英层送药"。

### C12 🟡 普通层怪数 4–6 vs 实现固定 4；第 10 层流程重复

| 出处 | 说法 |
| --- | --- |
| `COMBAT_TURN_DESIGN.md` §4 | "普通层怪物数量建议 **4–6 只 + 1 精英**" |
| `FINAL_TEST.md` §2 | "4 只普通怪 + 钥匙 / 楼梯 / 宝箱 / 彩蛋" |
| `src/game/turn.ts:344` | `monsterCount = floor === 10 ? 5 : 4`；第 10 层也走普通层网格，另有 `createEliteArena` 的竞技场精英 |

- 矛盾点：第 10 层按设计是"**只有** 1 个精英竞技场"，实现里第 10 层先生成 4 只普通怪 + 1 只精英（网格），通过后再进精英竞技场，等于打了两次。
- **裁决**：第 10 层**直接进入精英竞技场**，不生成网格；普通层怪数 4–6 由 seed 决定。

### C13 🟡 伤害类型表 vs 卷轴"七系 1–5 阶" vs 实现 4 个卷轴

| 出处 | 说法 |
| --- | --- |
| `COMBAT_TURN_DESIGN.md` §5.1 | "**物理**：普攻、剑士/游侠技能、弓手"；"**真实**：灼烧、中毒、流血、陷阱、炸弹" |
| `COMBAT_TURN_DESIGN.md` §9.1 | 术士"焚魂：魔法 2.2× + 灼烧 3 回合（真实）" |
| `NFT_ITEM_DESIGN.md` §6.3 | "火/冰/奥术 = 魔法；地刺/飞刀 = 物理；毒/灼烧 = 真实" |
| `DESIGN.md` §9 | 卷轴"七系、1–5 阶" |
| `src/game/turn.ts:111-114` | 卷轴只有 **4 个**（火球/冰锥/治疗/护盾），火球/冰锥都是魔法 |

- **裁决**："七系 1–5 阶"明确划为**二期**；第一版 4 个卷轴 + 1 个商店。`§5.1` 表删掉"弓手"行（远程怪类型由怪物表决定，不由动作表决定）。

### C14 🟡 "法术"和"卷轴"是同一个东西吗？

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §1 | "法术：不做 NFT；**局内卷轴**，掉落/商店" —— 法术 = 卷轴 |
| `COMBAT_TURN_DESIGN.md` §1、§3 | 回合动作里"技能、**法术**、物品"并列三种；"使用物品 = 药水/炸弹/烟雾弹/**卷轴**" |
| `UI_DESIGN.md` §5.1 | 动作条只有 5 格：普攻 / 技能1 / 技能2 / 药剂 / **物品/卷轴** |

- **裁决：统一叫"卷轴"，归入"物品"类**；删除"法术"动作名词（保留"法术伤害"这个伤害类型词）。§3 动作表合并为"使用物品（药水/炸弹/烟雾弹/卷轴）"。

### C15 🟡 迷雾规则：可翻条件未写清、未进 Move

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §3 / `COMBAT_TURN_DESIGN.md` §4 | "入口亮格开始；只能翻已探索区域的 4 邻格" |
| `move/sources/run_map.move` | `start` 格 `revealed = true`，其余 `false`；**没有邻接校验** |
| `src/game/turn.ts:323` | 入口在 `tiles[25]`，初始只有这一格 `revealed` |

- **裁决**：写清"**可翻条件 = 该格未翻开 ∧ 上下左右至少一格已翻开 ∧ 不在活怪 8 邻封锁区 ∧ 不是怪物格**"，并在 `run_map` 实现。

### C16 🟡 控制免疫：第 10 层精英到底有没有 CD？

| 出处 | 说法 |
| --- | --- |
| `BOSS_ENCOUNTERS.md` §1 | "控制：1 次行动；之后 3 回合控制免疫；被控期间不反击（**仅第 20 层 Boss 有 CD**）" |
| `BOSS_ENCOUNTERS.md` §3 | "第 10 层精英……**控制免疫 CD 不适用**" |
| `BOSS_ENCOUNTERS.md` §6 | "第 10 层精英无控制免疫 CD" |
| `COMBAT_TURN_DESIGN.md` §8.1 | 通用表：控制 1 次 + 3 回合免疫，**没有区分**精英/Boss |
| `src/game/turn.ts:307` | 所有怪都有 `controlImmuneUntil`，精英**也有** |

- 矛盾点：若精英没有 CD，玩家可无限眩晕精英（每回合盾击），精英永远不行动。
- **裁决：所有 Boss/精英统一适用"1 次行动 + 3 回合免疫"**；删除"仅第 20 层有 CD"表述。与 `COMBAT_TURN_DESIGN` §1.7、§8.1 及实现一致。

### C17 🟡 技能栏"2 主动"vs 每职业 3 个主动

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §5、`TALENT_DESIGN.md` §1 | "局前选 **2 个**主动技能" |
| `COMBAT_TURN_DESIGN.md` §9 | 每职业 3 个主动，"**上表候选二选二**"（表里却有 3 个） |
| `UI_DESIGN.md` §5.1 | 动作条只有技能 1、技能 2 两格 |

- 矛盾点：`TALENT_DESIGN` 的"裂空斩·强""冰封·强"要求对应技能**已装备**，若玩家没选那个技能，天赋卡就废了——**天赋池与技能选择强耦合，文档没写依赖**。
- **裁决**：明确"每职业 3 个主动，局前选 2 个"；天赋卡池按"已选技能"过滤（`TALENT_DESIGN` §2.4 加注），Move 按 `class + 已选主动` 校验池子。

### C18 🟡 装备数值：文档没有，实现有

| 出处 | 说法 |
| --- | --- |
| `NFT_ITEM_DESIGN.md` §4 | "模板固定：槽位/稀有度/数值/ruleset"——**没有给出任何数值表** |
| `DESIGN.md` §8 | 6 点 1 件，3 槽，固定兑换列表——**没有列表** |
| `src/game/turn.ts:26-31` | 6 个装备模板（锈蚀短刃 +3 ATK … 微光法珠 +3 MAG） |

- **裁决**：把 `turn.ts` 的 6 个模板补进 `NFT_ITEM_DESIGN.md` §4 作为第一版固定兑换列表；每个模板带 `ruleset_hash`；改平衡 = 新模板，不改旧模板。

### C19 🟡 遗物（relic）：反复出现，但从未定义

| 出处 | 说法 |
| --- | --- |
| `DESIGN.md` §6、§13 | "更新 HP/MP/**装备/遗物**"、"彩蛋奖励：金币/卷轴/**遗物**" |
| `MOVE_REPLAY_ARCHITECTURE.md` §3 | `relics: vector<u64>` |
| `NFT_ITEM_DESIGN.md` §1 | 局内物品只有"卷轴、**临时装备**、药水、金币"——**没有遗物** |
| `src/game` | 没有 relic 相关代码 |

- **裁决：删除遗物**，改叫"临时装备"。同步删除文档中的 `relics` 字段与相关奖励描述。

### C20 🟡 楼梯/钥匙/速通规则分散且互相打架

| 出处 | 说法 |
| --- | --- |
| `COMBAT_TURN_DESIGN.md` §3 | "下楼：**否消耗回合**；普通层需要钥匙；Boss 层击败后开放" |
| `COMBAT_TURN_DESIGN.md` §11 | "不杀光直接下楼不获得；**本层不能返回**" |
| `COMBAT_TURN_DESIGN.md` §4 | "精英守钥匙" |
| `QUEST_BOUNTY_DESIGN.md` §2 | "速通：本层 ≤ N 回合完成"——但下楼不消耗回合 |

- 矛盾点：楼梯是唯一出口，下楼不耗回合，但速通按回合算没意义（回合只来自翻格/攻击/用物品）。"精英守钥匙"只在 `COMBAT_TURN_DESIGN` 出现一次，精英表里没写。
- **裁决**：楼梯格若处于未击杀精英的封锁范围内，不可使用；"速通"条件改为"≤ N 次翻格"。

---

## 3. 轻微口径问题

| # | 位置 | 问题 | 修正 |
| --- | --- | --- | --- |
| C21 | `DESIGN.md` §6 架构图 | `complete_floor × 10`，应为 20 | ×20 |
| C22 | `DESIGN.md` §1 vs §2 | "第 10 层 10 个精英**随机**"与"第 20 层 3 个可选目标 Boss"混在同一格 | 拆成两行 |
| C23 | `DESIGN.md` §1 vs §7 | 随机："静态地图 + 动态路径随机" vs "静态层/Boss 层/动态层"三分 | 统一为三分 |
| C24 | `DESIGN.md` §3 vs §11 | "完美击败给分数" vs "不做链上分数" | 明确"分数仅本地展示" |
| C25 | `UI_DESIGN.md` §9 vs §1 | "1 **猎人** + 3 职业"；`TALENT_DESIGN` 提 `Hunter NFT` | 统一：玩家 = 猎人，**第一版不做 Hunter NFT** |
| C26 | `UI_DESIGN.md` §2 | 顶部 HUD 有"**赛季分**"，`DESIGN.md` §1 说"不做链上分数/排行榜" | 删除或标"本地" |
| C27 | `UI_DESIGN.md` §2 vs §10 | 目标框位置描述不一致（§2 图在玩家框右侧、§10 说"在网格上方"） | 以 §10 定稿为准，§2 示意图补"目标框横跨网格上方" |
| C28 | `UI_DESIGN.md` §1 vs `README.md` | "原创暗黑幻想皮肤" vs README"**炉石酒馆风**" | 统一为炉石酒馆风（`turn-hearth.css` 为准） |
| C29 | `QUEST_BOUNTY_DESIGN.md` | 文首"第一版不实现"，正文"**第一版**：层任务 + 局前悬赏" | 全文改为"二期"，与 `DESIGN.md` §12 一致 |
| C30 | `QUEST_BOUNTY_DESIGN.md` §3.2 | "击败第 **5** 层 Boss""击败第 **10** 层 Boss"——20 层结构里都没有 Boss | 改为"第 10 层精英""第 20 层目标 Boss" |
| C31 | `QUEST_BOUNTY_DESIGN.md` §8 | "每层 1 个层任务（**10 个**）"——20 层 | 改为 20 个，或说明只前 10 层 |
| C32 | `EASTER_EGG_DESIGN.md` §3 | 层名/层号错位："第 5 层 屠夫巢穴（Boss）""第 10 层 深渊王座（Boss）" | 对齐 20 层：第 5 层不是 Boss，第 10 层是精英试炼，第 20 层才是 Boss |
| C33 | `EASTER_EGG_DESIGN.md` §4 | "集齐旧硬币 → **第 10 层战前**出现收藏家"——第 10 层是精英，无"战前" | 改为"第 11 层" |
| C34 | `EASTER_EGG_DESIGN.md` §7 | "每层 2 个 + 4 个跨层 = **24 个**"——20×2+4 = 44 | 修正为 44 |
| C35 | `EASTER_EGG_DESIGN.md` §6 vs `COMBAT_TURN_DESIGN` §1 | 彩蛋"调查不耗回合" vs "每次**有效操作** = 1 回合"（调查不在动作表） | 在 §3 动作表加"调查彩蛋"一行，写明消耗规则 |
| C36 | `EASTER_EGG_DESIGN.md` §3 第 8 层 | "点击 **火元素** 3 次"——第 8 层主题是星陨回廊 | 改为"星陨碎片" |
| C37 | `BOSS_CLASS_DESIGN.md` §9 vs `TALENT_DESIGN.md` §4 | "职业资源、**天赋分支**" vs "永久天赋/技能点" | 统一命名"永久天赋分支" |
| C38 | `BOSS_CLASS_DESIGN.md` §8 vs `BOSS_ENCOUNTERS.md` §2 | "抗性 60% 左右" vs 山岳之母 55%、深渊领主 30%/30% | 改为"目标区间 30%–60%" |
| C39 | `NFT_ITEM_DESIGN.md` §3 | "多枚徽章**必须正好 6 点**"——每枚 3 点，永远不可能非 6 点 | 简化为"2 枚" |
| C40 | `NFT_ITEM_DESIGN.md` §4 | "soulbound：只有 key，没有 store"，`EquipmentNFT` 无 `store` 时不能 `public_transfer`，需确认 | 写清实现方式：`transfer::transfer` 到玩家地址（非 `public_transfer`），或登记进 `EquipmentCodex` |
| C41 | `NFT_ITEM_DESIGN.md` §4.1 vs `MOVE_REPLAY` | "`start_run` 只能选 3 件" vs `Run` 只存 `equipped: vector<u64>`——**不能证明玩家真的拥有** | `start_run` 必须传 `&EquipmentNFT` 并校验 `owner == sender`，否则可伪造顶级装备 |
| C42 | `MOVE_REPLAY_ARCHITECTURE.md` §2 vs `run_map.move` | `start_run(equipped[3], class, ...)` vs 实际 `start_run(class, target_dungeon, random)`——**没有装备参数** | 统一签名（结合 C41） |
| C43 | `TALENT_DESIGN.md` §6 vs `MOVE_REPLAY` §3 | `talent_points: u8` 两份 `Run` 结构不一致 | 以 `run_map.move` 为准（无 `talent_points`） |
| C44 | `TALENT_DESIGN.md` §2.2 vs `MOVE_REPLAY` §1 | 天赋"在 `complete_floor` 里提交" vs `run_map` 作为 `ACTION_TALENT` 层内回放 | 统一为层内 action（现状） |
| C45 | `BENCHMARK.md` vs C2 | benchmark 只测单笔 40/200 actions；实际是 3 段 part | 重测 3 段 part 的 gas，更新 BENCHMARK |
| C46 | `DEVNET_TEST.md` vs `FINAL_TEST.md` | Devnet 单测 10/10 vs Testnet 15/15；包 ID v2 `0x5f98…` vs v4 `0x564a…` | 加"最后更新"时间戳，过期记录标"历史" |
| C47 | `FINAL_TEST.md` §6.2 | 同一文件有**两个** "## 6.2" 标题 | 重编号 |
| C48 | `FINAL_TEST.md` §6.2 | "**Devnet 也已发布成功**……完整 20 层已跑通" 与同段 "因此 `run_map` **还未成功部署**" 自相矛盾（旧文本未删） | 删除"因此 run_map 还未成功部署" |
| C49 | `README.md` 状态表 vs `FINAL_TEST` | "Devnet 真实回放 ✅ 链上已到 floor 3" vs "Devnet 完整 20 层已跑通 floor=20" | 统一为 floor=20 |
| C50 | `README.md` 已知限制 | "run.move 只维护层数/seed/HP/MP/击杀数与固定怪物数组"——实际 `run_map` 已有 `tiles`/`keys`/`scrolls`/`shop_bought`/`talents` | 重写"已知限制"，区分 `run.move`（legacy 骨架）与 `run_map`（真实实现） |
| C51 | `README.md` | "单元测试 15/15"；`move/build` 里另含 `hunter/season/settlement/admin` 模块 | 更新模块清单与测试数 |
| C52 | `SIGNING_UX.md` §7 vs `README.md` | 推荐"第一版先不做自动签"，README 已是 zkLogin 生产 | §7 标注"决策记录：已采用方案 A（Enoki）" |
| C53 | `SIMULATION.md` vs `TALENT_DESIGN.md` | 模拟天赋 `vitality ×3`（重复）——违反"不重复" | 见 C6 |
| C54 | `turn.ts:398` 层名 | 只有 8 个层名，循环到 20 层后重复 | 补 10 个层名，或明说"循环使用" |

---

## 4. 矛盾成因归类（为什么会攒出这么多）

1. **世代残留**：文档经历过"第 5 层 Boss 的 10 层版"→"20 层版"切换，`MOVE_REPLAY_ARCHITECTURE`、`NFT_ITEM_DESIGN`、`EASTER_EGG`、`QUEST_BOUNTY` 里仍能看到旧版遗迹（5F=1、第 5 层屠夫、24 个彩蛋、10 个层任务）。
2. **实现先行、文档滞后**：`turn.ts`、`run_map.move` 先写、文档后补，于是出现"实现有、文档无"（装备数值、精英名、词条效果）和"文档有、实现无"（七系卷轴、遗物、彩蛋条件、技能变体）。
3. **缺少单一事实源（SSOT）**：同一条规则在 3–4 份文档里各写一遍，改一处漏三处。例如"控制免疫"出现在 4 处，其中 1 处独树一帜。
4. **"无后端"没有严格定义**：导致 `DESIGN` / `README` / `SIGNING_UX` 三方口径不同。

---

## 5. 建议的文档重组（解决根因）

当前 18 份文档边界不清。建议重排为 **1 份总纲 + 5 份权威分册 + 1 份状态表**，每份有明确的"唯一归属"：

| 新文档 | 取代 | 唯一权威内容 |
| --- | --- | --- |
| `DESIGN.md` | 现状保留 | 1 页决策表 + 一局流程**只保留这里**；其余文档不再复述流程 |
| `RULES_COMBAT.md` | `COMBAT_TURN_DESIGN.md` | 回合、动作表、伤害公式、**动作回放规格**（§8） |
| `RULES_FLOORS.md` | **新**（从 BOSS_CLASS / BOSS_ENCOUNTERS 拆出） | 20 层结构、精英池、Boss 池、掉落、完美击败 |
| `RULES_PROGRESSION.md` | `TALENT_DESIGN.md` + `NFT_ITEM_DESIGN.md` §4 | 天赋、装备模板、技能选择 |
| `RULES_ECONOMY.md` | `NFT_ITEM_DESIGN.md` + `BOSS_ENCOUNTERS.md` §5 | 徽章、锻造、赛季、SUI 手续费 |
| `CHAIN_SPEC.md` | `MOVE_REPLAY_ARCHITECTURE.md` | 交易模型（C2）、`RunMap` 结构、`start_run`/`finish_run`/`forge` 签名、动作规格 |
| `STATUS.md` | `README.md` 状态表 + `DEVNET_TEST`/`TESTNET_TEST`/`FINAL_TEST`/`SIMULATION`/`BENCHMARK` | 只记录"当前状态 + 证据链接 + 日期"，历史放 `docs/history/` |

这样每条规则只有一个出处，矛盾会在下一次修改时立刻暴露。

---

## 6. 解决顺序（按依赖）

```
第 1 步（已拍板，可直接开工）
  C1 徽章点数 → C4 领取流程 → C2 交易模型 → C8 无后端定义
第 2 步（定规则，1 天）
  C7 词条进 Run → C3 Boss 层无网格 → C16 控制免疫统一 → C14 法术=卷轴 → C15 迷雾条件
第 3 步（补规格，2 天）
  C9 动作回放规格 → C41/C42 start_run 签名 → C5 彩蛋 A/B 档 → C6 天赋池
第 4 步（对齐实现，按需）
  C11 精英 → C12 第 10 层流程 → C17 技能选择 → C18/C19 装备/遗物
第 5 步（清文字）
  C21–C54 + 文档重组 + 历史归档
```

---

## 7. 已拍板决策（2026-11-29）

| 问题 | 决策 |
| --- | --- |
| 徽章点数 | **3 点 / 6 点 / 第 10 层不给** |
| 领取流程 | 接受"第 20 层打完后**再点一次领取徽章**"（`finish_run`，多 1 笔交易，每局 22 次签名） |
| Boss 层 | **无网格**；删除 `BOSS_CLASS_DESIGN` 的"召唤 ADD 封锁 8 格"，改为"存活召唤物使特殊技伤害 +10%/只" |
| 天赋池 | **方案 A**：每职业 9 张（6 基础 + 3 升级卡） |
| 遗物 | **删除**，并入临时装备 |

其余条目按 §0 / §1 / §2 / §3 的"裁决/修正"执行。

---

## 8. 附：动作回放规格草案（补 C9，供 `RULES_COMBAT.md` 采用）

> 目标：让"Move 回放"从口头承诺变成可验收契约。每条都是 `run_map.move` 的 abort 条件。

### 8.1 动作类型（`Action { kind: u8, target: u8, value: u8 }`）

| kind | 名称 | target | value | 合法性校验 |
| --- | --- | --- | --- | --- |
| 0 | `reveal` | tile index | — | 未翻开；4 邻接已翻开；不在活怪 8 邻；非怪物格 |
| 1 | `attack` | tile index | — | 目标存活；不耗 MP；触发反击 |
| 2 | `skill` | tile index | skill id | 属于本职业已选 2 个；`mp >= cost`；扣 MP；不反击 |
| 3 | `scroll` | tile index | scroll id | `scrolls` 含该 id；扣 1 张；扣 MP；不反击 |
| 4 | `potion` | — | — | `potions > 0`；HP 未满 |
| 5 | `descend` | — | — | 楼梯已开；楼梯格未被活怪封锁 |
| 6 | `talent` | — | talent id | `pending_talent`；在职业池；基础卡未选过 / 升级卡未满级 |
| 7 | `shop` | — | item id | `gold >= price`；本层未买过 |
| 8 | `egg` | tile index | egg rule id | 格子为 egg；A 档条件满足 |

### 8.2 每层必查

- `actions.len() <= 200`（防 DoS，与 `BENCHMARK` 的 200 上限一致）
- 每个 `kind` 在 `0..=8`
- 动作序列回放后 `phase` 合法（Boss 层必须击杀 Boss 才 `victory`）
- 动态随机只用 `H(seed, path_hash, event_id)`，禁止读 `clock`（除 mint 时间戳）

### 8.3 当前 `run_map` 缺失的校验（反例）

- 翻格不校验邻接/封锁 → 可瞬移全图
- 技能不校验 MP → 无限技能
- 卷轴不校验持有 → 无限卷轴
- 天赋不校验池 → 可刷任意天赋
- 商店不校验金币 → 白嫖

---

## 9. 本次核查覆盖范围

- 文档（18 份）：`DESIGN.md`、`COMBAT_TURN_DESIGN.md`、`MOVE_REPLAY_ARCHITECTURE.md`、`NFT_ITEM_DESIGN.md`、`UI_DESIGN.md`、`EASTER_EGG_DESIGN.md`、`QUEST_BOUNTY_DESIGN.md`、`BOSS_CLASS_DESIGN.md`、`BOSS_ENCOUNTERS.md`、`TALENT_DESIGN.md`、`SIGNING_UX.md`、`BENCHMARK.md`、`DEVNET_TEST.md`、`TESTNET_TEST.md`、`ZKLOGIN_TEST.md`、`FINAL_TEST.md`、`SIMULATION.md`、`README.md`
- 实现：`src/game/turn.ts`（906 行）、`src/game/content.ts`、`move/sources/run_map.move`、`move/sources/badge.move`、`move/sources/equipment.move`
- 未覆盖：`move/sources/hunter.move`、`season.move`、`settlement.move`、`admin.move`、`legacy/`（建议文档重组后单独排查）
