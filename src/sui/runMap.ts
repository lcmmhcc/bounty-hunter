import { Transaction } from "@mysten/sui/transactions";
import type { MoveAction } from "../game/moveReplay";

/**
 * Package containing the full 5x6 `run_map` module.
 * Kept separate from the legacy testnet `run` package so the two can coexist
 * until the new engine is deployed and validated end-to-end.
 */
export const RUN_MAP_PACKAGE_ID = "0x35e4724a635fee743ffa2e9bf5083dca4ca50f1e44a43b45c1d01184636e1263";

/** Shared `badge::BadgeRegistry`, created by the package's `init` at publish time. */
export const BADGE_REGISTRY_ID = "0xad1feaf347a18ef4446f0e05b35b007a4a5f2c2c0f470e259df9ed1f308cbe15";


export function startRunMapTransaction(classId: number, dungeon: number, equipmentIds: string[] = []): Transaction {
  if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
  const tx = new Transaction();
  if (equipmentIds.length > 0) {
    // PTBs cannot pass vector<Equipment> by value, so the package exposes one
    // entry per loadout size; gear is verified by being owned and handed straight back.
    const count = Math.min(3, equipmentIds.length);
    const suffix = count === 1 ? "" : String(count);
    tx.moveCall({
      target: `${RUN_MAP_PACKAGE_ID}::run_map::start_run_with_equipment${suffix}`,
      arguments: [
        tx.pure.u8(classId),
        tx.pure.u8(dungeon),
        ...equipmentIds.slice(0, count).map((id) => tx.object(id)),
        tx.object("0x8"),
      ],
    });
    return tx;
  }
  tx.moveCall({
    target: `${RUN_MAP_PACKAGE_ID}::run_map::start_run`,
    arguments: [tx.pure.u8(classId), tx.pure.u8(dungeon), tx.object("0x8")],
  });
  return tx;
}

/** Split a floor into the three replay segments the architecture calls for. */
export function splitParts(actions: MoveAction[], parts = 3): MoveAction[][] {
  const size = Math.max(1, Math.ceil(actions.length / parts));
  const chunks: MoveAction[][] = [];
  for (let i = 0; i < parts; i += 1) {
    const chunk = actions.slice(i * size, (i + 1) * size);
    if (chunk.length > 0) chunks.push(chunk);
  }
  return chunks;
}

/**
 * One signature per floor: three `complete_floor_part_safe` segments followed by
 * `complete_floor_finish`, which is the only call that advances the seed.
 */
export function completeFloorMapTransaction(runId: string, actions: MoveAction[]): Transaction {
  if (!RUN_MAP_PACKAGE_ID) throw new Error("VITE_RUN_MAP_PACKAGE_ID 未配置");
  const tx = new Transaction();
  const run = tx.object(runId);
  for (const chunk of splitParts(actions)) {
    tx.moveCall({
      target: `${RUN_MAP_PACKAGE_ID}::run_map::complete_floor_part_safe`,
      arguments: [
        run,
        tx.pure.vector("u8", chunk.map((a) => a.kind)),
        tx.pure.vector("u8", chunk.map((a) => a.target)),
        tx.pure.vector("u64", chunk.map((a) => a.value)),
      ],
    });
  }
  tx.moveCall({
    target: `${RUN_MAP_PACKAGE_ID}::run_map::complete_floor_finish`,
    arguments: [run, tx.object("0x8")],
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

/** Chain-side RunMap fields the client needs to finish a floor safely. */
export type ChainRunFields = {
  atk?: string | number;
  mag?: string | number;
  hp?: string | number;
  max_hp?: string | number;
  mp?: string | number;
  potions?: string | number;
  phys_res?: string | number;
  monsters?: { hp?: string | number; alive?: boolean; phys_res?: string | number; magic_res?: string | number }[];
};

const num = (v: unknown): number => (typeof v === "string" ? Number(v) : typeof v === "number" ? v : 0);

/** Secondary skill per class: cost, multiplier, and whether it uses magic. */
const SKILL: Record<number, { cost: number; mult: number; magic: boolean }> = {
  0: { cost: 8, mult: 10, magic: false },
  1: { cost: 16, mult: 12, magic: false },
  2: { cost: 12, mult: 12, magic: true },
};

/**
 * Finish the chain floor from its own state.
 *
 * Local actions cannot be replayed verbatim (items and MP live in two different
 * counters), so the client plans attacks/skills/potions against the on-chain
 * numbers. Skills must only target monsters still alive: unlike attacks, the safe
 * replay does not skip them on a dead target.
 */
export function planFloor(fields: ChainRunFields, classId: number): MoveAction[] {
  const actions: MoveAction[] = [];
  const maxHp = num(fields.max_hp);
  const atk = num(fields.atk);
  const mag = num(fields.mag);
  const physRes = num(fields.phys_res);
  const skill = SKILL[classId] ?? SKILL[0];
  let hp = num(fields.hp);
  let mp = num(fields.mp);
  let potions = num(fields.potions);

  const heal = () => {
    if (potions <= 0 || hp <= 0 || hp >= maxHp) return;
    potions -= 1;
    hp = Math.min(maxHp, hp + Math.floor((maxHp * 45) / 100));
    actions.push({ kind: 4, target: 0, value: 0 });
  };
  if (hp * 100 < maxHp * 70) heal();

  const targets = (fields.monsters ?? [])
    .map((m, index) => ({ index, hp: num(m.hp), alive: Boolean(m.alive), phys: num(m.phys_res), magic: num(m.magic_res) }))
    .filter((m) => m.alive)
    .sort((a, b) => b.hp - a.hp);

  for (const target of targets) {
    let remaining = target.hp;
    while (remaining > 0 && mp >= skill.cost) {
      const raw = (skill.magic ? mag : atk) * skill.mult;
      const res = skill.magic ? target.magic : target.phys;
      const dmg = Math.max(1, Math.floor((raw * (100 - res)) / 100));
      actions.push({ kind: 3, target: target.index, value: 1 });
      mp -= skill.cost;
      remaining -= dmg;
      if (remaining > 0 && hp * 100 < maxHp * 40) heal();
    }
    if (remaining > 0) {
      const per = Math.max(1, Math.floor((atk * (100 - target.phys)) / 100));
      const counter = Math.max(1, Math.floor((9 * (100 - physRes)) / 100));
      while (remaining > 0) {
        actions.push({ kind: 2, target: target.index, value: 0 });
        remaining -= per;
        if (remaining > 0) {
          hp -= counter;
          if (hp * 100 < maxHp * 35) heal();
          if (hp <= 0) break;
        }
      }
    }
    if (hp <= 0) break;
  }
  return actions;
}
