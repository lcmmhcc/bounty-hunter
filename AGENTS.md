# AGENTS.md

本文件是本仓库对 AI 编码代理（以及人类协作者）的开发约定。提交前请先读完。

---

## 1. 核心原则：**不写向后兼容**

这个项目处于设计定稿后的快速重构期。**默认删除旧版本，而不是给它加兼容层。**

具体含义：

- **不要**为「可能还有人在用」保留旧函数、旧参数、旧字段的别名、默认值、重载或 fallback 分支。
- **不要**写 `@deprecated` 的转发函数、双写、双读、`if (oldFormat) {...} else {...}`。
- **不要**保留死的旧文件、旧目录、旧组件、旧 mock、旧截图、旧构建产物。
- **不要**为了兼容旧类型而给新类型加 `| undefined`、可选字段、`any` 兜底。
- **不要**为了「万一以后要用」而提前抽象；需要时再抽。
- 改接口/结构体/事件字段时，**直接改**，同时改掉所有调用点，让编译器和 Move 测试暴露问题。
- 删除前先确认没有引用者：前端用 `tsc`/`eslint` + 导入闭包检查，Move 用 `sui move test`。

### 唯一的例外：链上数据

只有**已经部署在 Testnet/Devnet 上的链上数据**才需要保持兼容。判断标准：

1. **已上链的对象结构**（`RunMap`、`Badge`、`Relic` 的字段）——已有真实对象存在于链上，改字段会破坏已存在的对象。
2. **已上链的模块函数签名**——已被前端或其他交易引用。
3. **Move 包升级**——`Published.toml` 中的 package ID 与 `Move.lock` 的升级策略。

对以上内容：

- 可以**新增**字段/函数；不要**删除或改变**已有字段的顺序与类型。
- `RunMap` 有 VM 的 **32 字段上限**（Testnet 实测 `max_fields_in_struct = 32`；源码现在 34 个字段，已溢出）。新增前先确认余量，必要时打包字段（历史上 `class`/`target_dungeon` 就打包过一次）。**不要用 `dynamic_field` 给 RunMap 挂"新字段"来绕过它**：那样老对象读不到新数据，等于把不兼容藏起来了。
- 内容（怪物、被动、数值）不要塞进 `RunMap`：它容量够（`max_move_object_size = 256,000` B，现约 756 B），但 32 字段是硬墙，且每层回放按字节付费。内容走 §2.5 的 ruleset。
- 如果需要不兼容的变更，**发布新包 / 新对象类型**并迁移前端，而不是写兼容分支。
- 前端的 env（`VITE_PACKAGE_ID`、`VITE_RUN_MAP_PACKAGE_ID` 等）指向已上链的包时，同样视为链上数据。

> 一句话：**链下随便删，链上只增不改。**

---

## 2. 整理代码的规则

### 2.1 删除死代码

- 任何从 `src/main.tsx` 不可达的文件都直接删除，不做保留。
- 导出但无人使用的函数、类型、常量、CSS 类，直接删除。
- 只被死代码引用的样式、图片、文档，一并删除。
- 删除后必须 `npm run build && npm run lint` 通过。

### 2.2 单一真源

- 游戏规则**只有一份权威实现**：`src/game/turn.ts`。`run_map.move` 是它的链上镜像，两边的数值必须能逐项对上。
- 展示数据（职业名、颜色、tagline）放在 `src/game/content.ts`；玩法数值不要写两遍。
- 交易构造统一放 `src/sui/`，不要在组件里手拼 `moveCall`。
- 链上提交必须走 `run_map::start_run` / `clear_chapter_parts`；不要新增并行的提交路径。

### 2.3 无后端

- 不引入服务器、数据库、JWT、oracle 签名结算。这些方向已经废弃。
- 前端只直连 Sui gRPC；局内状态在内存/`localStorage`。

### 2.4 TS ↔ Move 对拍

- 改动 `turn.ts` 的规则时，**同一次提交**内改 `run_map.move`，并补 `move/tests/run_map_tests.move`。
- Move 测试不允许用 `set_monster_hp_for_testing` 之类把怪物改成 1 血来「变绿」；测试必须用真实 seed + 真实 actions。
- `npm run replay` 必须保持 `match: true`。

### 2.5 版本化规则：只换参数，不留分支

线上内容要能继续加（新怪物、新被动、改数值），但**回放引擎的体积必须恒定**。这条约束比"方便"更重要，因为它同时决定了 gas、升级成本和老局能否续玩。

- **引擎函数只读 ruleset 表，禁止版本分支。** 不允许 `if (run.ruleset >= 3) { ... } else { ... }`。版本只改变参数：
  ```move
  // 对：流程不变，参数来自本局 ruleset
  let mult = ruleset::attack_mult(ruleset, run.class);
  // 错：每个版本在 attack() 里留一份旧逻辑
  if (run.ruleset <= 3) { attack_v1(...) } else { attack_v2(...) }
  ```
- **内容表不进 `run_map.move`。** 怪物/被动/技能/装备/商店的数值放独立模块或链上对象；`run_map.move` 只负责流程，不存内容。
- **流程语义确实要改时，整段替换，不留旧函数。** 旧函数删除，入口按 `ruleset.version` 分派；老局要么能走新入口，要么按 §1 的链上规则停掉，而不是给老局保一份旧代码。
- **热数据与冷数据分开。** 每次回放都读的（基础数值、被动参数）按 id 挂子对象精确定位；偶尔才读的（事件权重、遗物模板）放独立对象。**禁止每次回放整表读取**，否则每层 gas 随内容增长。
- 判断标准：**只改数值（L1）→ 老局可继续；改了流程（L2）→ 必须停老局。** 详见 [UPGRADE_PLAN.md](UPGRADE_PLAN.md) 第 5 节。

### 2.6 文件与命名

- 组件放 `src/components/`，一个文件一个主组件；不要保留未被 `App.tsx` 引用的组件。
- 样式按 `global.css`（基础 + `Bar`）/ `turn.css` / `turn-hearth.css` 划分，新增类名后检查旧类是否已失效。
- 不在仓库里留截图、临时脚本、`.bak`、`dist/`、`move/build/`。

### 2.7 注释与文档

- 注释写「为什么」，不写「做了什么」。
- 文档与代码不一致时，以代码为准，**先改文档**再改代码。
- 已知限制集中写在 `README.md` 的「已知限制」，不要分散到各文档。

---

## 3. 改动流程

1. **先读**：`DESIGN.md` 与相关子设计；确认改动是否与设计冲突。
2. **先看现状**：`src/game/turn.ts`、`move/sources/run_map.move`、`README.md` 的已知限制。
3. **改**：遵循「不兼容 + 单一真源」。
4. **验证**（缺一不可）：
   ```bash
   npm run build
   npm run lint
   npm run sim
   npm run replay
   cd move && sui move test
   ```
5. **提交**：一次提交只做一件事；删除类改动在 message 里写清楚删了什么。

---

## 4. 命令速查

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 本地开发服务器 |
| `npm run build` | `tsc` + Vite 构建 |
| `npm run lint` | ESLint，0 warning 门槛 |
| `npm run sim` | 本地自动模拟 |
| `npm run replay` | 同 seed 重放对拍 |
| `cd move && sui move test` | Move 单元测试 |

---

## 5. 禁止事项

- ❌ 写兼容旧版本的代码（链上数据除外）。
- ❌ 保留不再使用的文件、导出、样式、组件、脚本。
- ❌ 在组件里直接拼交易或复制游戏规则。
- ❌ 用改测试数据（如怪物血量）的方式让测试通过。
- ❌ 在前端存明文私钥；zkLogin 密钥只走 Enoki。
- ❌ 引入后端、数据库、oracle 结算。
