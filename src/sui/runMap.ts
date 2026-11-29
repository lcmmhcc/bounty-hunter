import { Transaction } from "@mysten/sui/transactions";
import type { MoveAction } from "../game/moveReplay";

/**
 * Package containing the full 5x6 `run_map` module.
 * Kept separate from the legacy testnet `run` package so the two can coexist
 * until the new engine is deployed and validated end-to-end.
 */
export const RUN_MAP_PACKAGE_ID = "0x1bd88152edf4df5ce2cf51c42dd7a0436e82a968778ce5fbf1a6416d87dcc9c3";

/** Shared `badge::BadgeRegistry`, created by the package's `init` at publish time. */
export const BADGE_REGISTRY_ID = "0x313b92dcbcaeef7e7db1a89ac9202846433ff8fb84fda2a7a8ac5b412f9a44c3";


export function startRunMapTransaction(classId: number, dungeon: number): Transaction {
  if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
  const tx = new Transaction();
  tx.moveCall({
    target: `${RUN_MAP_PACKAGE_ID}::run_map::start_run`,
    arguments: [tx.pure.u8(classId), tx.pure.u8(dungeon), tx.object("0x8")],
  });
  return tx;
}

export function completeFloorMapTransaction(runId: string, actions: MoveAction[]): Transaction {
  if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
  const tx = new Transaction();
  tx.moveCall({
    target: `${RUN_MAP_PACKAGE_ID}::run_map::complete_floor_parts_safe`,
    arguments: [
      tx.object(runId),
      tx.pure.vector("u8", actions.map((a) => a.kind)),
      tx.pure.vector("u8", actions.map((a) => a.target)),
      tx.pure.vector("u64", actions.map((a) => a.value)),
      tx.object("0x8"),
    ],
  });
  return tx;
}

/**
 * Floor 20 only flips the run to FINISHED; the boss badge is claimed separately so
 * the registry can enforce one badge per (player, boss, season) and burn the run.
 */
export function finishRunTransaction(runId: string): Transaction {
  if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
  const tx = new Transaction();
  tx.moveCall({
    target: `${RUN_MAP_PACKAGE_ID}::run_map::finish_run`,
    arguments: [tx.object(runId), tx.object(BADGE_REGISTRY_ID), tx.object("0x6")],
  });
  return tx;
}

/** Chain-side RunMap fields the client needs to finish a floor deterministically. */
export type ChainRunFields = {
  atk?: string | number;
  monsters?: { hp?: string | number; alive?: boolean; phys_res?: string | number }[];
};

const num = (v: unknown): number => (typeof v === "string" ? Number(v) : typeof v === "number" ? v : 0);

/**
 * Attacks needed to finish whatever is still alive on chain after the local
 * action list is replayed. The on-chain RNG rolls damage, so the local count can
 * land one hit short; extras are harmless because the safe replay skips dead
 * targets.
 */
export function topUpAttacks(fields: ChainRunFields): MoveAction[] {
  const atk = num(fields.atk);
  const extra: MoveAction[] = [];
  (fields.monsters ?? []).forEach((monster, index) => {
    if (!monster.alive) return;
    const hp = num(monster.hp);
    const res = num(monster.phys_res);
    const perHit = Math.max(1, Math.floor((atk * (100 - res)) / 100));
    const hits = Math.min(40, Math.ceil(hp / perHit) + 1);
    for (let i = 0; i < hits; i += 1) extra.push({ kind: 2, target: index, value: 0 });
  });
  return extra;
}
