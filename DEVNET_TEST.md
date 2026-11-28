# Sui Devnet 部署与测试记录

> 目的：验证 Sui Move 包能在真实网络发布，并用生成的测试钱包完成登记、领 faucet、开一局、连续 20 层回放。
> 这不是完整游戏合约：`run.move` 目前仍是单层回放/基准骨架，完整 5×6 地图、怪物池、Boss、卷轴和天赋还没有全部搬进 Move。
> 已新增 `equipment` 模块：徽章烧毁、6 点锻造、绑定装备（无 store）。

## 测试钱包

- 网络：Sui Devnet
- 地址：`0x919dc4df43f0d216716c320b8bff3ed280e49a0442749eea59feb1111a72645d`
- Faucet：10 SUI
- Faucet tx：`CPs9vLLTKgyRosHdcUvq3qHUfp6seHF8qSERfmMzB2T7`
- 私钥/助记词没有写入仓库。

## Move 包

- Original package ID：`0x5e6c77fd1360a6b40eb4e00877bc8331b0c7beee9c897c2f5d5492ca5690f025`
- 最新升级后包 ID：`0x5f98353783ec3a1c8072fd3b1ef5ed1a258df3849ed33a14b96a65a5d25e73e8`（version 2，新增 equipment/forge）
- Publish digest：`7C9kpRupGEt7aCYLqSMKr8XYEyB19z1f6DGmDWWN6q5z`
- Upgrade digest：`9RJHvBSdqTcWig7sBbdN7pQXLvSFL55FBBLDoVY9Zypn`
- 构建环境：`devnet`（`Move.toml` 的 `[environments]` 使用 chain id `0c71c159`）

## 链上执行

- `start_run(target_dungeon=0, random=0x8)`
  - digest：`G3dzUTnuq1vz9XYm2ucCA64KDqDVXaVTyJqhPbfBFfru`
  - Run object：`0xacfbaaa20e615b91a83cd665af30d2964bc4b647d499b207a690b36ad81f2fd2`
- 第 1 层 `bench_complete_floor`：
  - digest：`E3YXas23tTmh6bbvmdeUt6u9FbbPw2CLeWnsXFgGEMPw`
  - gas 净成本约 `0.001000310 SUI`（devnet 当次）
- 连续 20 层 `bench_complete_floor`：
  - 最后一笔 digest：`8grZHJ88AnfzG6RrcPSieJrnZQkBKgo3aqQLRrLDSFXZ`
  - 最终 Run 状态：`floor=20`、`status=1`、`kills=100`、`perfect_floors=20`、`turns=100`
  - 20 笔全部 `success`。

## 前端 Devnet 接线

- 新前端默认 Devnet；
- 标题页/锻造页有 `Connect Wallet`；
- 锻造页会读取钱包里的 `badge::Badge`；
- 有 ≥6 点时，可点“链上锻造”调用 v2 `equipment::forge`；
- 该交易会烧毁徽章并 mint soulbound 装备。

## 已验证

- 生成 ed25519 测试钱包；
- Devnet faucet 到账 10 SUI；
- `sui client publish` 成功；
- `start_run` 成功；
- 20 层连续回放成功；
- Move 单测 10/10 通过（含 equipment forge 6 点、3 点不足、非法槽位）。

## 未验证/未完成

- 前端还没有把本地回合制状态接到 `start_run`/`complete_floor`；
- zkLogin 未接（需要 OAuth client、salt/prover 服务，如 Enoki）；
- `run.move` 仍不是完整 5×6/20 层/卷轴/天赋/Boss 的 Move 复刻；
- 装备 NFT、Boss 徽章、forge 还没有接到前端；
- 这次是 CLI 测试，不是从浏览器钱包签名的一局。

## 复现命令

```bash
export HOME=/Users/liu/workspace/mygame/.sui-devnet
cd move
/tmp/sui-bin/sui client switch --env devnet
/tmp/sui-bin/sui client faucet
/tmp/sui-bin/sui client publish --gas-budget 3000000000 --skip-dependency-verification
```

```bash
PKG=0x5e6c77fd1360a6b40eb4e00877bc8331b0c7beee9c897c2f5d5492ca5690f025
/tmp/sui-bin/sui client call \
  --package "$PKG" --module run --function start_run \
  --args 0 0x8 --gas-budget 100000000
```

## 徽章与锻造实测

为了测试 `equipment::forge`，在 Devnet 创建了 Season 和 Hunter，并用 oracle 私钥签了两份 `SettlementReceipt`：

- Season：`0x7acc5f80fd5d5d86858d5d9d047c6c7a55e9b867aff8631b2f11754659ccb040`
- Hunter：`0x035b7463d9e3260efaa71b73c95b5da14c315ddb164c0a746ed2a6747d1d2651`
- 第一次结算：`APk3FfAxLChrJPK5xXbFT5vUxoyzPMJBrRYgrVA3EMCY`
- 第二次结算：`GvqxhZkDm4X6j3bM8NcAg3zY2SBXxuxr5XLqGwa4yT3X`
- 徽章 1：`0x8f98db5c4e8e9bfbc8974aa43afaf012ad32bf57f858be6ea4e90e9a8da46374`
- 徽章 2：`0x20f4731a73b9050a7172a40022dd5e054ba7d4e04e91f524651b50be566c7ed4`

两枚 Boss 徽章 = 6 点，调用 v2：

- 交易：`CRPQRQYHJidcodQtK1FAYXq1HVnVP4TRgNbC5q1SA7UX`
- 结果：徽章被烧毁，mint 绑定装备
- Equipment：`0xb18e5a57fd25a49c42ff124e96562e19886bbfdc03a63b63b9bb74978578f039`
- `sui client objects` 已确认只剩 `Equipment`，Badge 已消失。

这证明 `equipment::forge` 的 6 点、烧徽章、mint soulbound 装备在真实 Devnet 上跑通。
