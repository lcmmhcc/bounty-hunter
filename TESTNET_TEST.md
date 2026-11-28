# Sui Testnet 部署记录（zkLogin 目标网络）

Enoki 的 zkLogin 通常面向 Testnet/Mainnet，因此把前端和合约切到 Testnet。

## 测试钱包

- 地址：`0x48b256592d4c83c6dfc975f81a24a3a726f2e9c4a859d11ca78a2c6d6f0b75d8`
- Faucet：约 1.9 SUI
- 私钥/助记词未写入仓库。

## Move 包

- Package ID：`0x7693729a8ed59015b37d9559ce472b58b6d8eb34e69336e4f03bf725d7834450`
- Publish digest：`8XrYs7yeeKPLXnwNXam3jPRKTFrHq1d1aHCtwH2oEHK3`

## 链上测试

- `start_run(target_dungeon=0, random=0x8)`
  - digest：`H6m6QSqyCRZBSVB7W86GXfG8vtsBkAkftT3NUz9X58Wo`
  - Run：`0x0232ed1574062ebf61c8e940a0e9306d368a684e5a07380838390c30ecc7fb7e`
- 第 1 层 `bench_complete_floor`
  - digest：`AmYjnFL6iqMsWtUKxe7eSK5R14oukoRik6z6G2YoZKrZ`
  - gas 净成本约 `0.001000310 SUI`

## 前端

- 默认网络：Testnet；
- 默认 `PACKAGE_ID`：上面的 Testnet 包；
- 已接钱包连接、Badge 查询、`equipment::forge` 交易入口；
- 标题页新增“链上开局 · Sui Random seed”：签名 `run::start_run`，读回链上 seed 后用同一 seed 启动本地局；
- Enoki zkLogin 仍需用户提供 Public API Key、Google Client ID、Redirect URI。

## zkLogin 代码

已加：

- `src/auth/zklogin.ts`：EnokiFlow 封装；
- `/auth` 回调路由（Vercel rewrite 已配置）；
- 标题页 `Google zkLogin` 按钮（未配置时显示“zkLogin 未配置”）；
- zkLogin keypair 签名路径（链上 forge 优先使用 zkLogin 地址）。

需要 Vercel 环境变量：

```text
VITE_ENOKI_API_KEY
VITE_GOOGLE_CLIENT_ID
VITE_ZKLOGIN_REDIRECT_URI=https://bounty-hunter-lcmmhccs-projects.vercel.app/auth
```

## 未完成

- zkLogin 端到端登录/自动签名（等 Enoki/Google 公开凭证）；
- 完整 Move 20 层回放；
- 浏览器钱包完整一局 21 笔交易。
