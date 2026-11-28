# zkLogin + Testnet 实测记录

## 配置

- Enoki App：`bounty hunter`
- Enoki Public API Key：`enoki_public_62a8dd64be3b6d1b740649acaec0d0cb`
- Google OAuth Client ID：
  `118747927011-n122llolho7l1afmr65adakubr3kgss9.apps.googleusercontent.com`
- Redirect URI：
  - `https://bounty-hunter-lcmmhccs-projects.vercel.app/auth`
  - `http://localhost:5174/auth`
- Enoki Allowed Origins：
  - `https://bounty-hunter-lcmmhccs-projects.vercel.app`
  - `http://localhost:5174`

> Public API Key、Client ID 和 Redirect URI 都是公开值；没有把私钥/Client Secret 写入仓库。

## zkLogin 地址

```text
0x8648867bcb78f18f3763cf4a2d5be59157fd68d8c1d192a134cb78ffe2ea874c
```

- 通过 Google 登录获得；
- 已在 Testnet 转入 0.4 SUI 作为 gas。

## 浏览器实测

前端默认 Testnet，点击 `Google zkLogin` → Google 账号授权 → 回调 `/auth` → 显示 zkLogin 地址。

点击 `链上开局 · Sui Random seed`：

- 使用 Enoki zkLogin keypair；
- 通过 Sui gRPC `ExecuteTransaction`；
- 创建 Testnet `Run`；
- 成功生成链上 Run 对象。

随后点击 `链上本层` 连续 20 次：

- 每次调用 `run::bench_complete_floor`；
- 全部通过 zkLogin + gRPC 签名/执行。

## 结果

- Run：`0x45ad1942cae244f8a8585c403b103146bd3d715f95c9cd8ef5d203c77631c6b9`
- 最终：`floor=20`、`status=1`、`kills=100`、`perfect_floors=20`
- 最后一笔交易：`DzsGSXUDJJMJySbg9x4ZtkAWYzcdWSdJZNN3mvJbGPrj`

这证明：

- Google zkLogin 登录可用；
- Enoki zkLogin 地址可签名；
- gRPC 交易可执行；
- 浏览器内 21 笔交易成功（1 次 start + 20 次 floor）。

## Production 验证

Vercel Production 已配置：

- `VITE_ENOKI_API_KEY`
- `VITE_GOOGLE_CLIENT_ID`
- `VITE_ZKLOGIN_REDIRECT_URI=https://bounty-hunter-lcmmhccs-projects.vercel.app/auth`

生产站已显示 `Google zkLogin`，登录后显示 zkLogin 地址；
点击“链上开局 · Sui Random seed”成功创建 Testnet Run，并显示“链上本层”按钮。

## 限制

- 每层提交的是 `bench_complete_floor`，不是本地真实 actions；
- `run.move` 仍是单层回放骨架；
- 还没有把 zkLogin 地址的装备/徽章与 forge UI 做成完整账号流程。
