# 签名 / Session Key 方案

> 最终方案：**zkLogin ephemeral key + Enoki**。
> 目标：一局 22 次签名（`start_run` + 20 层 + `finish_run`）不弹钱包，玩家只在开局登录一次。
> 口径：**无游戏后端**；登录依赖 Enoki 的 salt/prover（可替换为自建 prover）。

---

## 1. 最终流程

```text
玩家打开游戏
  → Google zkLogin（一次 OAuth）
  → 生成短期 ephemeral key pair
  → start_run：ephemeral key 签名 + zk proof
  → 每层 complete_floor_parts ×3：同一 PTB，ephemeral key 签名
  → finish_run：领取徽章
  → 退出/下局：ephemeral key 过期或撤销
```

- 每层 1 个 PTB，玩家感知是"每层签一次"，不是 22 次钱包弹窗。
- zkLogin 下无钱包弹窗；gas 可由 Enoki Gas Pool/赞助交易承担。
- 交易失败/拒绝：停留在当前层，重试；不推进状态。

---

## 2. 为什么用 zkLogin

- Sui 原生支持 zkLogin；ephemeral key 是标准机制，不是自建账户抽象。
- 移动端体验最好：登录一次，连续玩一局。
- 可与 gas sponsorship 组合。
- 不需要把主钱包私钥放在前端。

代价：

- 需要 zkLogin 的 salt/prover 服务（Enoki 或自建）；
- ephemeral key 仍在客户端，是热密钥；
- 需要 scope/过期/登出/撤销；
- 不是"没有认证服务"，只是"没有游戏后端"。

---

## 3. 安全要求

- ephemeral key 只用于游戏合约的 `start_run` / `complete_floor_parts` / `finish_run`。
- 禁止 transfer/withdraw/approve 等资产操作。
- 过期时间：一局 / 1 小时；可提前撤销。
- 最大 gas/次数限制；异常交易拒绝。
- nonce/重放保护。
- 不在 `localStorage` 存明文私钥；使用 WebCrypto 非导出密钥。
- 资产/NFT 不由 ephemeral key 直接控制；徽章/装备仍在玩家地址。
- 登出/换账号时清除 ephemeral key 与本地局内状态。

---

## 4. Gas

- 每局 22 次签名 = 22 笔交易；每层 PTB 内含 3 段 `complete_floor_parts`。
- 优先用 Enoki Gas Pool / 赞助交易；玩家不付 gas。
- 如果没有赞助：在开局显示本局预估 gas，让玩家确认。
- 单层 gas 必须先做 benchmark；超限时拆 action chunk，或减少单层内容。

---

## 5. 失败与恢复

- 交易失败/用户拒绝：当前层状态保留在本地，重试；不提交半层。
- 每层完成前，下一层 seed 不可见；提交成功后才进入下一层。
- 玩家关闭页面：当前层状态保存在本地；下次从当前层继续。
- 死亡/退出：本局结束；未提交的层没有链上结算。
- 22 次签名对应 22 个明确 checkpoint；不会出现"打到一半链上状态对不上"。

---

## 6. 不做的事

- 不做"把主钱包私钥交给前端自动签"。
- 不做自建 Smart Account / Session Key 账户抽象。
- 不做第三方钱包 session SDK 依赖。
- 不做"零成本完全无认证服务"的方案。
