import { bcs } from "@mysten/sui/bcs";
import { Transaction } from "@mysten/sui/transactions";
import type { MoveAction } from "../game/moveReplay";

/**
 * Package containing the full 5x6 `run_map` module.
 * Kept separate from the legacy testnet `run` package so the two can coexist
 * until the new engine is deployed and validated end-to-end.
 */
export const RUN_MAP_PACKAGE_ID = import.meta.env.VITE_RUN_MAP_PACKAGE_ID ?? "";

const Action = bcs.struct("Action", {
  kind: bcs.u8(),
  target: bcs.u8(),
  value: bcs.u64(),
});

const ActionVec = bcs.vector(Action);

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
    target: `${RUN_MAP_PACKAGE_ID}::run_map::complete_floor`,
    arguments: [tx.object(runId), tx.pure(ActionVec.serialize(actions)), tx.object("0x8")],
  });
  return tx;
}
