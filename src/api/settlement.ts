import { TransactionBlock } from "@mysten/sui.js/transactions";

import type { CompleteRunResponse } from "./types";

function hexToBytes(hex: string): number[] {
  const normalized = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (normalized.length % 2 !== 0) throw new Error("invalid hex");
  return Array.from({ length: normalized.length / 2 }, (_, index) =>
    Number.parseInt(normalized.slice(index * 2, index * 2 + 2), 16),
  );
}

/**
 * Builds the player-signed `settle_run` transaction.
 * `signature` is the backend oracle's ed25519 attestation over
 * keccak256("ABYSS_BOUNTY_SETTLEMENT_V1" || bcs(receipt)).
 */
export function buildSettleTransaction(result: CompleteRunResponse): TransactionBlock {
  const { receipt, signature } = result;
  const txb = new TransactionBlock();

  txb.moveCall({
    target: `${result.package_id}::settlement::settle_run`,
    arguments: [
      txb.object(result.season_object_id),
      txb.object(result.hunter_object_id),
      txb.object(result.oracle_object_id),
      txb.pure.u64(BigInt(receipt.run_id)),
      txb.pure.u64(BigInt(receipt.score)),
      txb.pure.u8(receipt.floor),
      txb.pure.u16(receipt.kills),
      txb.pure.bool(receipt.victory),
      txb.pure(hexToBytes(receipt.actions_hash)),
      txb.pure.u64(BigInt(receipt.issued_at_ms)),
      txb.pure.u64(BigInt(receipt.expires_at_ms)),
      txb.pure(hexToBytes(signature)),
      txb.object("0x6"),
    ],
  });

  return txb;
}
