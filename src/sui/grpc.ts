import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Transaction } from "@mysten/sui/transactions";

const suiNetwork = (import.meta.env.VITE_SUI_NETWORK as string | undefined) ?? "testnet";
const grpcUrl =
  (import.meta.env.VITE_SUI_GRPC_URL as string | undefined) ??
  (suiNetwork === "devnet"
    ? "https://fullnode.devnet.sui.io:443"
    : "https://fullnode.testnet.sui.io:443");

export const grpcClient = new SuiGrpcClient({
  network: suiNetwork as "testnet" | "devnet" | "mainnet",
  baseUrl: grpcUrl,
});

export function enokiSigner(keypair: {
  sign: (bytes: Uint8Array) => Promise<Uint8Array>;
  getKeyScheme: () => unknown;
  getPublicKey: () => { toSuiAddress: () => string };
  signTransactionBlock: (bytes: Uint8Array) => Promise<{ signature: string; bytes: string }>;
}) {
  return {
    sign: (bytes: Uint8Array) => keypair.sign(bytes),
    getKeyScheme: () => keypair.getKeyScheme(),
    getPublicKey: () => keypair.getPublicKey(),
    toSuiAddress: () => keypair.getPublicKey().toSuiAddress(),
    signTransaction: (bytes: Uint8Array) => keypair.signTransactionBlock(bytes),
  };
}

export function startRunTransaction(dungeonIndex: number): Transaction {
  const tx = new Transaction();
  tx.moveCall({
    target: `${import.meta.env.VITE_PACKAGE_ID ?? "0x7693729a8ed59015b37d9559ce472b58b6d8eb34e69336e4f03bf725d7834450"}::run::start_run`,
    arguments: [tx.pure.u8(dungeonIndex), tx.object("0x8")],
  });
  return tx;
}

/** One-off helper: move a zkLogin Coin<SUI> object to another address. */
export async function transferCoinObject(coinId: string, recipient: string, amount = 100_000_000) {
  const { getZkLoginKeypair } = await import("../auth/zklogin");
  const keypair = await getZkLoginKeypair();
  if (!keypair) throw new Error("zkLogin keypair unavailable");
  const tx = new Transaction();
  tx.setGasBudget(20_000_000);
  tx.setGasPayment([{ objectId: coinId, version: "200859891", digest: "2fmv199APhsvLJ4UCTDqKhCirCfiWZuwrXFZwN1T8iVy" }]);
  const [part] = tx.splitCoins(tx.gas, [tx.pure.u64(amount)]);
  tx.transferObjects([part], tx.pure.address(recipient));
  const result = await grpcClient.signAndExecuteTransaction({
    transaction: tx,
    signer: enokiSigner(keypair as never) as never,
  });
  return result;
}
