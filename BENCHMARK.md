# 单层 Move 回放 Gas Benchmark（历史记录）

> 环境：Sui localnet，Sui CLI 1.85.1，旧 `run.move` 单层骨架。
> 当前实现是 `run_map` 的 3 段 PTB；本文件只保留旧骨架的 gas 记录。
> 这不是完整 5×6 / 20 层内容；只测“回放 + 状态更新 + 下一层 seed”的 Move 成本。

## 测试内容

- `start_run`：创建 `Run`，Sui Random 生成第 1 层 seed。
- `bench_complete_floor_40`：40 个 actions（35 个 reveal + 5 个 attack），5 个怪物。
- `bench_complete_floor_200`：200 个 actions（195 个 reveal + 5 个 attack）。
- 每次 `complete_floor`：
  - 回放 actions；
  - 更新 HP/MP/怪物 HP/击杀/回合；
  - 生成下一层 seed；
  - emit `FloorCompleted`。

## 结果

| 交易 | computationCost | storageCost | storageRebate | 净成本 |
| --- | ---: | ---: | ---: | ---: |
| `start_run` | 1,000,000 | 4,088,800 | 987,901 | **4,100,899 MIST = 0.004100899 SUI** |
| `complete_floor`（40 actions） | 1,000,000 | 4,088,800 | 4,088,391 | **1,000,409 MIST = 0.001000409 SUI** |
| `complete_floor`（200 actions） | 1,000,000 | 4,088,800 | 4,088,391 | **1,000,409 MIST = 0.001000409 SUI** |

- 40/200 actions 的 computationCost 都是 1,000,000 MIST，说明当前 localnet 下这部分落在最低计费档，没随 action 数明显上升。
- 单层净成本约 **0.001 SUI**。
- 20 层估算：
  `0.0041 + 20 × 0.0010004 ≈ 0.0241 SUI/局`（不含 publish、priority fee、失败重试）。
- 按 SUI 价格换算：SUI $2 时约 **$0.05/局**；$3 时约 **$0.07/局**。
- 22 笔交易的 **gas 本身很便宜**；体验瓶颈仍是签名/确认，不是 gas。

## 交易 digest

- publish：`0x52e6a91dc24c257917f4ce26edd664d245193befc3eca13e886e31c7cc3d5557`
- start_run：`/tmp/bh-start3.json`
- complete_floor 200 actions：`/tmp/bh-floor200.json`

## 重要限制

1. **只是骨架**
   - 不是 5×6 地图；
   - 没有 8 格封锁/钥匙/楼梯；
   - 没有第 10 层精英/第 20 层 Boss；
   - 没有卷轴/天赋/装备 NFT；
   - 没有完整 200+ actions 的真实战斗。
2. **localnet 与 testnet/mainnet 不同**
   - gas price、对象大小、storage rebate 可能不同；
   - 需在 testnet 复测。
3. **computationCost 可能被最低档主导**
   - 40/200 actions 结果相同，不能据此断言“完整 5×6 也一样便宜”；
   - 需要把 map/monster/boss 内容加进去再测。
4. **未包含**
   - package publish gas；
   - priority fee；
   - 失败/重试；
   - 22 次签名的 UX 成本。

## 结论

- Sui 单层 Move 回放 gas 很低，20 层大约 **0.02–0.03 SUI**。
- 这不是瓶颈；瓶颈是 **22 次钱包确认**（zkLogin 可解决）和 **Move 引擎完整性**。
- 下一步：把 5×6 地图/8 格封锁/第 10 精英/第 20 Boss 加进 `run.move`，再复测。
