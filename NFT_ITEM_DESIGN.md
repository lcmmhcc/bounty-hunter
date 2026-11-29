# 装备 NFT 与局内卷轴

> 最终规则：链上只有装备 NFT；法术/卷轴全部局内；徽章 burn 换装备；装备 soulbound；赛季淘汰。

---

## 1. 两层物品

| 层 | 内容 | NFT | 生命周期 |
| --- | --- | --- | --- |
| 局内 | 卷轴、临时装备、药水、金币、烟雾弹/炸弹 | ❌ | 本局；run 结束清空 |
| 链上 | 永久装备 | ✅ soulbound | 跨局；赛季资格 |

- 局内卷轴：火球/冰锥/治疗/护盾；一次性，本局有效。
- 局内临时装备：Boss/精英/宝箱/彩蛋掉落；只在本局生效。
- 链上装备：Boss 徽章锻造；永久；不可交易。
- **没有独立遗物系统**：历史上的"遗物"统一并入"临时装备"，`RunMap` 不再有 `relics` 字段。

---

## 2. 徽章

- 只有第 20 层目标 Boss 给徽章；第 10 层精英不给。
- 每 Boss/赛季/玩家限 1 枚（`finish_run` 时按 `(player, boss, season)` 去重）。
- 徽章 soulbound，不可交易。
- 点数：
  - 第 20 层目标 Boss 徽章 = **3 点**
  - 第 10 层精英 = 不 mint
- 徽章在 `finish_run` 中领取：`complete_floor_parts` 只把第 20 层置为 victory，**不直接 mint**。

---

## 3. 锻造装备

```text
forge(badges[总点数>=6], slot, item, season)
  → burn 徽章
  → 校验 (slot, item) 在当前赛季列表
  → 校验玩家未拥有该模板
  → mint Equipment（soulbound）
```

- **6 点 = 1 件装备**。
- 例：
  - 2 个第 20 层目标 Boss 徽章（6 点）。
- **固定兑换列表，直接指定**；不随机。
- 1 笔交易；无 offer/choose。
- 每个模板每个地址限 1 件。
- 因为每枚徽章都是 3 点，有效组合就是"2 枚"；不需要通用的凑点逻辑。

---

## 4. 装备

```move
public struct Equipment has key {
    id: UID,
    slot: u8,        // 0 武器 / 1 护甲 / 2 护符
    item: u8,        // 模板内编号
    season: u64,
    forged_at_ms: u64,
}
```

- **soulbound**：只有 `key`，没有 `store`，因此不能被 `public_transfer`；锻造后由 `equipment.move` 内部 `transfer::transfer` 到玩家地址。
- 模板固定：槽位/稀有度/数值/ruleset。
- 随机只决定模板（如果以后做）；当前固定列表，无随机。
- 每个 NFT 有赛季标签。

### 4.0 固定兑换列表

3 槽 × 2 件，与 `src/game/` 的 `TEMP_GEAR` 对齐；链上 `equipment.move` 的 `item_name` 必须与这张表一致。

| 槽位 | 模板 | 效果 |
| --- | --- | --- |
| 武器 | 锈蚀短刃 | 攻击 +3 |
| 武器 | 余烬锋刃 | 攻击 +5，暴击 +2% |
| 护甲 | 拼接甲片 | 最大生命 +10，物抗 +3% |
| 护甲 | 影纹斗篷 | 魔抗 +4% |
| 护符 | 骨制护符 | 暴击 +3% |
| 护符 | 微光法珠 | 魔力 +3，最大魔力 +4 |

- 每个模板带 `ruleset`；改平衡 = 新模板，不改旧模板。

### 4.1 槽位

- 3 槽：**武器 / 护甲 / 护符**。
- 每槽 1 件；最多 3 件带入 run。
- 背包可有多件；`start_run` 只能选 3 件。
- 同模板不能重复装备。
- 装备只给属性/被动；主动技能来自职业 + 局内卷轴。

### 4.2 带入

```text
start_run_with_equipment(class, target_dungeon, equipment_refs[<=3], random, ...)
  → 校验每个 Equipment 的 owner == sender
  → 校验槽位不重复、赛季 == 当前赛季
  → RunMap 保存 equipped 模板
  → Move 回放应用数值
```

- **当前 `start_run(class, target_dungeon)` 还没有装备参数**；接入时必须校验 NFT 所有权，不能只靠前端传入 `template_id`（否则可伪造顶级装备）。
- soulbound，run 期间不会被转走；无需锁仓。
- 模板不可变；改平衡用新 ruleset/新模板。

---

## 5. 赛季淘汰

- 装备带 `season`。
- **赛季模式/赛季排行榜只能带当前赛季装备。**
- 旧装备保留在钱包；可进 legacy/普通模式。
- 旧装备可以：
  - 回收为锻造点/尘（自愿）；
  - 或重铸为当前赛季；成本按赛季配置。
- 不删除、不没收；mint 时明确“永久拥有，但赛季模式仅限当季”。
- 新赛季装备以 sidegrade 为主，避免纯数值膨胀。

---

## 6. 局内卷轴（参考不思议迷宫）

### 6.1 获取

- **宝箱/怪物宝箱**：概率掉落。
- **精英怪**：高概率掉落。
- **Boss**：必掉 1 张（不占用徽章）。
- **卷轴商店**：用金币购买；每层/每店随机库存。
- **事件/祭坛**：少量特殊卷轴。
- 不做“三选一”；G&D 的卷轴主要是随机掉落 + 商店购买。

### 6.2 使用

- 消耗 **1 回合 + 1 张卷轴 + MP**。
- 不触发反击。
- 一次性；本局有效；run 结束清空。
- 使用后进入“已消耗”，不能重复。

### 6.3 类型/阶位

- **4 种卷轴**：火球（魔法 1.6×）、冰锥（魔法 1.2× + 冻结 1 行动）、治疗（35% HP）、护盾（25% HP 护盾）。
- 伤害类型：
  - 火/冰/奥术 = 魔法，吃魔抗；
  - 地刺/飞刀 = 物理，吃物抗；
  - 毒/灼烧 = 真实。
- Buff 类卷轴互相覆盖，不能叠同一类（参考 G&D）。
- 控制类对 Boss/精英：触发控制免疫（1 次行动 + 3 回合免疫）。

### 6.4 背包/商店

- 卷轴栏 4 格；同种可叠 2。
- 满格时购买/拾取要替换或丢弃。
- 商店用金币；价格随阶位/层数。
- 可出售卷轴换金币。

## 7. 经济

- 徽章 = 锻造点；装备 = 产出；卷轴 = 局内消耗。
- 装备 soulbound，无二级市场。
- 每层收少量 SUI 作为手续费/奖池；具体数值按赛季配置。
- 徽章限量；每 Boss/赛季/玩家 1 枚。
- 接受离线模拟/farm；不做反 bot 承诺。
- 不做真钱奖励；兑换物为装备/外观/赛季权益。

---

## 8. 合约

```text
badge.move       Badge（soulbound）+ BadgeRegistry（去重）
equipment.move   EquipmentTemplate + Equipment + forge
run_map.move     RunMap + start_run + complete_floor_parts + finish_run（领取 Badge）
```

- 锻造只能来自徽章 burn；不能管理员随意 mint（或仅受限）。
- 装备 mint 只能由 `forge`。
- 每个模板每地址限 1 件；需要 `EquipmentCodex` 或等价记录。
- 徽章 mint 只能由 `finish_run`；`finish_run` 必须校验第 20 层胜利、销毁 `RunMap`、按 `(player, boss, season)` 去重。
