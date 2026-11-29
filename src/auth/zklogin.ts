import { EnokiFlow } from "@mysten/enoki";
import type { SuiClient } from "@mysten/sui.js/client";
import type { TransactionBlock } from "@mysten/sui.js/transactions";
import { fromB64, toB64 } from "@mysten/sui.js/utils";

const apiKey = import.meta.env.VITE_ENOKI_API_KEY as string | undefined;
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const redirectUri =
  (import.meta.env.VITE_ZKLOGIN_REDIRECT_URI as string | undefined) ??
  `${window.location.origin}/auth`;

export const zkLoginConfigured = Boolean(apiKey && clientId);

let flow: EnokiFlow | null = null;
let cachedKeypair: Awaited<ReturnType<EnokiFlow["getKeypair"]>> | null = null;

function getFlow(): EnokiFlow {
  if (!apiKey) throw new Error("VITE_ENOKI_API_KEY is not configured");
  if (!flow) {
    flow = new EnokiFlow({ apiKey });
    // @mysten/enoki 0.1.2 omits the network on nonce/zkp calls; Enoki's API
    // defaults to mainnet, which fails for a Testnet-only public key.
    const client = flow.enokiClient as unknown as {
      createZkLoginNonce: (input: Record<string, unknown>) => Promise<unknown>;
      createZkLoginZkp: (input: Record<string, unknown>) => Promise<unknown>;
    };
    const nonce = client.createZkLoginNonce.bind(client);
    const zkp = client.createZkLoginZkp.bind(client);
    client.createZkLoginNonce = (input) => nonce({ ...input, network: "testnet" });
    client.createZkLoginZkp = (input) => zkp({ ...input, network: "testnet" });
  }
  return flow;
}

export async function beginGoogleLogin(): Promise<void> {
  cachedKeypair = null;
  if (!apiKey || !clientId) {
    throw new Error("zkLogin is not configured");
  }
  const url = await getFlow().createAuthorizationURL({
    provider: "google",
    clientId,
    redirectUrl: redirectUri,
  });
  window.location.assign(url);
}

export async function finishGoogleLogin(): Promise<string | null> {
  cachedKeypair = null;
  if (!zkLoginConfigured) return null;
  const address = await getFlow().handleAuthCallback(window.location.hash);
  return address;
}

export async function getZkLoginKeypair() {
  if (!zkLoginConfigured) return null;
  if (cachedKeypair) return cachedKeypair;
  try {
    cachedKeypair = await getFlow().getKeypair();
    return cachedKeypair;
  } catch {
    return null;
  }
}

/**
 * Sponsor a raw transaction-kind payload through Enoki and sign it with the
 * zkLogin keypair. This path works even when the user has no SUI Coin object,
 * because Enoki pays gas.
 */
export async function sponsorAndExecuteKind(kindBytes: Uint8Array): Promise<string> {
  const session = await getFlow().getSession();
  if (!session?.jwt) throw new Error("Enoki session/JWT 不可用");
  const sponsored = await getFlow().enokiClient.createSponsoredTransactionBlock({
    jwt: session.jwt,
    network: "testnet",
    transactionBlockKindBytes: toB64(kindBytes),
  });
  const keypair = await getZkLoginKeypair();
  if (!keypair) throw new Error("zkLogin keypair 不可用");
  const signed = await keypair.signTransactionBlock(fromB64(sponsored.bytes));
  await getFlow().enokiClient.executeSponsoredTransactionBlock({
    digest: sponsored.digest,
    signature: signed.signature,
  });
  return sponsored.digest;
}

export async function sponsorAndExecute(tx: TransactionBlock, client: SuiClient) {
  return getFlow().sponsorAndExecuteTransactionBlock({
    network: "testnet",
    transactionBlock: tx,
    client,
  });
}

export async function getZkLoginAddress(): Promise<string | null> {
  const keypair = await getZkLoginKeypair();
  return keypair?.getPublicKey().toSuiAddress() ?? null;
}
