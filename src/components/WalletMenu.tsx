import { useState } from "react";
import { createPortal } from "react-dom";
import {
  useConnectWallet,
  useCurrentAccount,
  useDisconnectWallet,
  useWallets,
} from "@mysten/dapp-kit";
import { Modal } from "./ui";
import { Icon } from "./Icons";

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletMenu({ compact = false }: { compact?: boolean }) {
  const account = useCurrentAccount();
  const wallets = useWallets();
  const { mutate: connect, isPending, error } = useConnectWallet();
  const { mutate: disconnect } = useDisconnectWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`wallet-trigger ${compact ? "is-compact" : ""} ${account ? "is-connected" : ""}`}
        onClick={() => setOpen(true)}
        title={account ? "猎人钱包" : "连接 SUI 钱包"}
      >
        <span className={`wallet-dot ${account ? "is-live" : ""}`} />
        <span className="wallet-label">
          {account ? shortAddress(account.address) : "连接钱包"}
        </span>
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <Modal open={open} onClose={() => setOpen(false)} className="wallet-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">HUNTER IDENTITY</p>
            <h2>{account ? "猎人钱包" : "连接 SUI 钱包"}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="关闭">
            ✕
          </button>
        </header>

        {account ? (
          <div className="wallet-connected">
            <div className="wallet-address-box">
              <span className="label">地址</span>
              <code>{account.address}</code>
              <button type="button" className="text-btn" onClick={handleCopy}>
                {copied ? "已复制" : "复制"}
              </button>
            </div>
            <div className="wallet-meta-grid">
              <div>
                <span className="label">网络</span>
                <strong>SUI Testnet</strong>
              </div>
              <div>
                <span className="label">链上用途</span>
                <strong>每日迷宫印记 · 战绩署名</strong>
              </div>
            </div>
            <p className="wallet-note">
              登录只验证地址；正式结算时需要用钱包签名提交，游戏不托管你的资产。
            </p>
            <div className="wallet-actions">
              <a
                className="btn btn-ghost"
                href={`https://suiscan.xyz/testnet/account/${account.address}`}
                target="_blank"
                rel="noreferrer"
              >
                在 SuiScan 查看
              </a>
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => {
                  disconnect();
                  setOpen(false);
                }}
              >
                断开连接
              </button>
            </div>
          </div>
        ) : (
          <div className="wallet-list">
            {wallets.length === 0 && (
              <div className="wallet-empty">
                <Icon name="eye" size={30} />
                <p>未检测到 SUI 钱包扩展。</p>
                <span>安装 Slush / Sui Wallet 后刷新页面即可连接。</span>
              </div>
            )}
            {wallets.map((wallet) => (
              <button
                key={wallet.name}
                type="button"
                className="wallet-option"
                disabled={isPending}
                onClick={() =>
                  connect(
                    { wallet },
                    { onSuccess: () => setOpen(false) },
                  )
                }
              >
                {wallet.icon ? <img src={wallet.icon} alt="" width={26} height={26} /> : <Icon name="key" />}
                <span>{wallet.name}</span>
                <em>连接</em>
              </button>
            ))}
            {error && <p className="form-error">{error.message}</p>}
            <p className="wallet-note">
              钱包用于身份与结算签名。不连接也可以游客试玩，成绩会保存在本地。
            </p>
          </div>
        )}
      </Modal>,
        document.body,
      )}
    </>
  );
}
