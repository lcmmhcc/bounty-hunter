# 身份 · 签名 · 交易

> **用户身份 = Sui 钱包地址（owner）**。
> **zkLogin / Enoki 只是 session key 的登录/授权方式**，不是用户身份，也不拥有资产。
> 交易：开局 1 笔 `start_run` + 每个 Boss 1 笔 `clear_chapter` + 死亡/退出 1 笔 `end_run`；换遗物 1 笔。

---

## 1. 三个角色

| 角色 | 地址 | 拥有 |
| --- | --- | --- |
| Owner | Sui 钱包地址 | `PlayerProfile`、徽章、遗物、资产 |
| Session | zkLogin ephemeral key 地址 | `SessionCap`；不拥有 profile/资产 |
| SessionCap | 授权对象 | 限定函数、期限、次数；由 owner 创建 |

- `PlayerProfile.owner = owner`；`RunMap.player = owner`。
- `SessionCap.owner = owner`；`SessionCap.session = session`。
- 所有徽章/遗物 mint 给 `owner`，绝不 mint 给 session。
- 换设备/换 session：owner 地址不变，进度仍在。

---

## 2. 流程

```text
连接 Sui 钱包（owner）
  → 读取/创建 PlayerProfile（owner 唯一）
  → owner 签 1 次：创建 SessionCap，转给 session 地址
  → Google zkLogin（Enoki）生成/解锁 session key
  → session key 签 start_run
  → 每 10 层 Boss：session key 签 clear_chapter
  → 里程碑：同一笔 Boss 交易 mint 里程碑遗物给 owner
  → forge_relic：owner 钱包签名（资产操作）
  → 死亡/退出：end_run（session 签名，更新进度）
```

- SessionCap 一次授权，整局/1 小时内不再弹钱包。
- zkLogin 只负责“证明 session 是本人登录”，不决定 `owner`。
- 如果用户直接把 zkLogin 地址当钱包，则 `owner = 该地址`；此时 zkLogin 仍是登录方式，不是额外身份层。

---

## 3. SessionCap

```move
public struct SessionCap has key {
    id: UID,
    owner: address,          // Sui 钱包地址
    session: address,        // zkLogin ephemeral key 地址
    package: ID,             // 只允许本游戏 package
    allowed: u32,            // bitmask: start_run / clear_chapter
    expires_at: u64,         // epoch 或毫秒
    max_uses: u32,
    used: u32,
}
```

- `start_run` / `clear_chapter` / `end_run` 必须带 `&SessionCap`，并校验：
  - `cap.owner == profile.owner == run.player`
  - `cap.session == ctx.sender()`
  - `cap.package == 当前 package`
  - `now < expires_at`、`used < max_uses`、`allowed` 包含当前动作
- 不包含 transfer/withdraw/approve/forge 权限。
- `forge_relic` 必须 owner 钱包签名，不走 session cap。
- 到期/登出/换账号：丢弃 session key；链上 cap 到期自动失效。

---

## 4. 资产与身份

- 徽章、遗物、里程碑遗物、`PlayerProfile` 全部归 `owner`。
- `PlayerProfile` 由 `ProfileRegistry` 按 `(owner, season)` 唯一索引。
- Session 只能推进玩法，不能转移/销毁/授权资产。
- 被封/丢 session 不影响 owner 资产；owner 重新创建 SessionCap 即可继续。
- 不做“session 地址作为用户 ID”；所有进度查询按 owner。

---

## 5. 交易

| 交易 | 签名 | 作用 |
| --- | --- | --- |
| `start_run` | session + SessionCap | 创建/继续 active RunMap |
| 每 10 层 Boss PTB | session + SessionCap | 回放本章、发徽章、checkpoint |
| `forge_relic` | owner 钱包 | burn 100 徽章，mint 遗物给 owner |
| 死亡 / 退出 | session + SessionCap | `end_run` 更新进度、清 active |

- 每个 Boss 1 笔；死亡/退出 1 笔 `end_run`；里程碑里程碑遗物不额外发交易。
- `PlayerProfile` / `RunMap` 更新在同一笔 Boss PTB 内。
- 死亡/退出后 `end_run` 清空 active；下次可开新局。
- 如果玩家直接关闭页面不签 `end_run`：active 保留；下次登录可继续或先 `end_run`。

---

## 6. 安全要求

- session key 是热密钥，只做玩法；expiry ≤ 1 小时或一局。
- scope 只允许 `start_run` / `clear_chapter`；不允许资产操作。
- 不把 owner 私钥放前端。
- session key 用 WebCrypto 非导出密钥；不存明文。
- nonce / 重放保护；cap 的 `used` 递增。
- gas 由 Enoki Gas Pool/赞助承担；session 不付 gas。
- owner 可随时丢弃 session；链上 cap 到期失效。
- v1 不做即时链上撤销；靠短 expiry + 丢弃 session。需要即时撤销时再加 `SessionRegistry`。

---

## 7. 不做的事

- 不把 zkLogin 地址当唯一用户身份（除非它本身就是 owner 钱包）。
- 不让 session 拥有 profile/资产。
- 不做每层 1 笔交易。
- 不做把 owner 私钥交给前端自动签。
- 不做游戏后端；zkLogin 的 salt/prover 用 Enoki 或自建。
