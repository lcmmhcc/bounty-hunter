# 无后端 · 每层 Move 回放架构

> 最终方案：前端直连 Sui RPC；每层完成时一笔 `complete_floor`；Move 回放本层、更新状态、生成下一层 seed。
> 每局 **21 笔**（20 层）；没有后端、没有整局回放、没有 ZK。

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

- 无 API、无数据库、无服务器。
- 局内状态在 IndexedDB；每层完成时提交 actions。
- 链上只存 `Run` 对象、当前层 seed、状态、徽章/装备。
- 每层 seed 来自 Sui `Random`（0x8）。

---

## 2. 交易流程

| 交易 | 次数 | 作用 |
| --- | --- | --- |
| `start_run` | 1 | 创建 Run；第 1 层 seed + 初始状态 |
| `complete_floor` | 20 | 回放本层、更新状态、生成下一层 seed；第 20 层 mint 徽章 |
| 合计 | **21 笔/局** | 每层签一次 |

```text
start_run
  → floor = 1, seed = Random, 初始 HP/MP/装备/遗物
  → target_dungeon_id / target_boss_id（3 选 1）

第 N 层打完
  → complete_floor(run, actions, Random)
     - 用 run.seed 回放本层
     - 校验通关/钥匙/楼梯
     - 第 10 层：从 10 个精英随机；胜利后才可下楼（无徽章）
     - 第 20 层：目标副本 Boss；胜利 → mint 徽章
     - 更新 HP/MP/装备/遗物
     - 若 N < 20：seed = Random，floor += 1
     - 若 N = 20：status = finished
```

- 每层只有一次钱包确认。
- 玩家在完成当前层前，不知道下一层地图。
- 退出/回来：当前层 seed/状态在 Run；本地恢复，打完再提交。
- 死亡/放弃：本局结束；不提交没有链上结算。

---

## 3. Run 状态

```move
public struct Run has key {
    id: UID,
    player: address,
    floor: u8,              // 1..20
    seed: u64,              // 当前层 seed
  target_dungeon_id: u64, // 第 20 层目标副本（3 选 1）
  boss_affixes: vector<u64>, // 第 20 层 2 个可见词条
  boss_skill_variant: u64, // 第 20 层技能变体
  talents: vector<u64>,    // 局内天赋
  pending_talent: bool,    // 是否有未选天赋
    hp: u64, max_hp: u64,
    mp: u64, max_mp: u64,
    atk: u64, mag: u64,
    phys_res: u64,          // bps
    magic_res: u64,         // bps
    class: u8,
    inventory: vector<Item>,  // 局内装备/卷轴
    relics: vector<u64>,
    equipped: vector<u64>,    // 永久装备 template_id
    status: u8,               // active/finished/abandoned
    ruleset_hash: vector<u8>,
}
```

- `Run` 是 owned object；只有玩家能推进。
- 每层开始的状态都是上一层 `complete_floor` 验证后的状态。
- 局内装备/卷轴/遗物在链上状态里，Move 回放可复现。
- 永久装备只存 `template_id`；装备 NFT 在玩家钱包。

---

## 4. 静态 + 动态随机

### 4.1 静态层

进层时由 `seed` 生成：

- 5×6 地图
- 怪物位置/类型
- 固定资源、钥匙、楼梯

### 4.2 动态层

触发时计算：

```text
path_hash = H(path_hash, action)
roll = H(seed, path_hash, event_id)
```

- 宝箱内容、卷轴掉落/商店库存、暴击、掉落、事件结果。
- `path_hash` 每层重置。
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
    run.move          # Run, start_run, complete_floor, abandon
    badge.move        # Boss 徽章（soulbound）
    equipment.move    # 模板, EquipmentNFT, forge_equipment
    ruleset.move      # 内容/数值版本
```

### 5.1 `run.move`

```move
public fun start_run(random: &Random, clock: &Clock, ctx: &mut TxContext);
public fun complete_floor(run: &mut Run, actions: vector<Action>, random: &Random, clock: &Clock, ctx: &mut TxContext);
public fun abandon(run: &mut Run, ctx: &mut TxContext);
```

- `complete_floor` 校验 floor/status/seed/ruleset。
- 回放本层；校验钥匙/楼梯/怪物/Boss。
- 更新 Run 状态。
- 第 20 层目标副本 Boss 死亡 → mint Badge。
- 生成下一层 seed。

### 5.2 `equipment.move`

- `EquipmentTemplate`：槽位/稀有度/数值/ruleset。
- `EquipmentNFT`：soulbound；`template_id` + `season`。
- `Badge`：soulbound；`boss_id` + `season` + `value`（5F=1，10F=2）。
- `forge_equipment(badges[5点], template_id)`：
  - burn 徽章
  - 校验模板在当前赛季列表
  - 校验玩家未拥有该模板
  - mint EquipmentNFT

---

## 6. 验证与信任

- 能保证：每层 actions 由 Move 回放；状态逐层上链；Boss 徽章由回放验证。
- 不能保证：玩家是否实时盲打；actions 公开、整局可复现。
- 不能保证：模拟/bot 不参与；固定 seed 可被求解。
- 不做链上分数/排行榜；只有徽章/装备。
- 接受离线模拟和 farm；经济上按 farm 设计。

---

## 7. 成本与体验

- 每局 21 次钱包确认 + gas。
- 单层 30–50 actions；**必须先做单层 gas benchmark**。
- 单层超 gas 时：拆 action chunk 或减少内容；不回到整局回放。
- 移动端较重；建议先桌面端。
- 每层显示“本局还需 N 笔链上交易”。
- 第 10 层从 10 个精英随机；第 20 层是 3 个可选副本中玩家指定的 Boss。

---

## 8. 前端结构

```text
src/
  sui/
    client.ts       Sui gRPC/GraphQL
    run.ts          start_run / complete_floor PTB + 事件
  game/             确定性引擎：5×6、回合、战斗、抗性、控制、掉落
  storage/
    runStore.ts     IndexedDB：当前层 seed/状态/动作
  components/       UI
```

- 钱包 dapp-kit；无登录/JWT。
- 每层：构建 PTB → 签名 → 执行 → 读 `FloorCompleted` → 进入下一层。
- 交易失败/拒绝：停留在当前层；重试。
- 无后端，错误全部前端处理。
- SDK 升级到 `@mysten/sui@3.x`（gRPC）+ `dapp-kit@1.x`。

---

## 9. 待实现的 benchmark

1. 单层 5×6、5–6 怪、30–50 actions 的 Move 回放 gas。
2. 对象大小（inventory/relics/actions）。
3. TS/Move 双引擎对拍。
4. Boss 层 + 徽章 mint。
5. 如果单层 OK，再做 20 层状态机。

---

## 10. 回放与后续统计

- `complete_floor(actions)` 的 actions 在交易里；再加 `FloorCompleted { run_id, floor, actions_hash, stats }` 事件，后续可查。
- 建议 `Run` 里直接累计基础统计：
  - kills / elites / bosses
  - turns / potions_used / damage_taken
  - perfect_floors / floors_cleared
- 这些统计本期只记录，不做任务系统；后续任务/成就直接读统计或从回放计算。
- 复杂条件（路线、特定击杀顺序、彩蛋）从完整 actions 回放计算。
- 任务定义必须带 `ruleset_hash`；旧 run 用旧规则统计。
- 局内任务如果给 buff/卷轴，必须当时就进 Move 回放；纯统计/成就可后置。
