# 签名 / Session Key 方案

> 目标：20 层一局 22 次签名（`start_run` + 20 层 + `finish_run`），不想让玩家点 22 次钱包。
> **现状：已采用方案 A（zkLogin + Enoki）**，链路已在 Testnet 实测；第 7 节保留为决策记录。
> 结论：Sui 没有"通用钱包 session key"标准；可行路线是 zkLogin 临时密钥，或自建链上 Smart Account + Session Key。
> 两者都不是"零成本自动签名"。

---

## 1. 为什么不能直接“自动签”

- Sui 的交易必须由 sender 的私钥签名。
- 普通钱包不会把私钥交给 dApp；每笔交易都要用户确认。
- “Agent 自动签”= 把热私钥放在客户端；能自动签，但也能被盗。
- 自动签名只解决弹窗，不解决 gas；22 次签名对应的 gas 仍在。

---

## 2. 方案 A：zkLogin 临时密钥（推荐， pragmatic）

Sui 的 zkLogin 本身就用 **ephemeral key pair**：

- 用户 OAuth 登录一次（Google/Apple 等）；
- 应用生成短期 ephemeral key；
- 之后每笔交易用 ephemeral key 签，附 zk proof；
- 不需要每笔弹钱包。

优点：

- Sui 原生支持；
- 最适合“登录一次，连续玩一局”；
- 移动端体验最好；
- 可以配合 gas sponsorship。

缺点：

- 需要 zkLogin 的 **salt / prover 服务**（Enoki 或自建）；
- 这不是“完全没有后端”，而是“没有游戏后端，但有认证服务”；
- ephemeral key 在客户端，仍是热密钥；
- 需要 scope/过期/登出/撤销。

适合：接受一个认证/证明服务，换取 22 次无弹窗签名。

---

## 3. 方案 B：链上 Smart Account + Session Key（完全链上，但复杂）

思路：

```text
用户主钱包
  → 创建 SmartAccount（共享/owned）
  → 授权 SessionKey：作用域、过期、gas 上限
  → SessionKey 签每层 complete_floor
  → SmartAccount 合约校验后执行
```

- `Run`/资产由 SmartAccount 持有，或由主账户授权；
- SessionKey 只能调用白名单函数（start_run/complete_floor），不能转资产；
- 过期/撤销/次数限制在合约里；
- 可做到无后端。

难点：

- Sui 没有原生 ERC-4337；要自己实现账户抽象；
- 交易 sender 仍是 SessionKey 地址，gas 要它出；
- `Run` 是 owned object，SessionKey 不能直接改主账户拥有的对象；
- 资产托管/提取/撤销/重放保护/审计；
- 签名次数不变（22 次），只是改成自动签。

适合：绝对不能有认证服务、且愿意投入合约审计。

---

## 4. 方案 C：钱包 auto-approve / 第三方 Session SDK

- 部分钱包/游戏 SDK 提供 session key（如 `sui-game-sdk` 声称支持）；
- 不是 Sui 协议标准，依赖钱包/第三方；
- 需要确认审计、资产权限、撤销、支持的钱包范围；
- 可以作为快速方案，但不能假设所有钱包都支持。

---

## 5. 方案 D：Gas Sponsorship（只解决 gas，不解决签名）

- Enoki Gas Pool / 赞助交易；
- 玩家不付 gas，但每笔仍要签名（除非配合 zkLogin/session）；
- 需要赞助方/后端预算。

---

## 6. 安全要求（无论哪种）

- SessionKey 只允许调用游戏合约的特定函数；
- 禁止 transfer/withdraw/approve；
- 过期时间：一局/1 小时；
- 最大 gas/次数；
- 可撤销；
- nonce/重放保护；
- 不把主钱包私钥放前端；
- 不在 localStorage 存明文私钥；用 WebCrypto 非导出密钥（仍不能防 XSS）；
- 资产/NFT 不由 SessionKey 直接控制。

---

## 7. 推荐

### 如果接受认证服务
用 **zkLogin ephemeral key**：

- 一次 OAuth；
- 一局 22 次自动签；
- 可加 gas sponsorship；
- 开发量最小、体验最好。

### 如果绝对无后端
用 **Smart Account + Session Key**：

- 完全链上；
- 但需要账户抽象、资产托管、审计；
- 不是第一版能轻松做的。

### 第一版最稳
先不做自动签：

- 桌面端 22 次签名可接受；
- 移动端再上 zkLogin；
- 不要用“AI agent 拿主私钥”这种方案。

---

## 8. 结论

- “自动签名”能做到，但不是免费：
  - zkLogin：需要认证/prover 服务；
  - Smart Account：需要复杂合约和审计；
  - 第三方 SDK：需要信任/兼容性。
- 如果目标是“一局只登录一次、22 次签名不弹窗”，**zkLogin 是 Sui 上最现实的路线**。
- 如果目标是“完全无后端”，**Smart Account + Session Key** 可行，但工作量和风险都高。
