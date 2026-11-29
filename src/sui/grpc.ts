import { SuiGrpcClient } from "@mysten/sui/grpc";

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
