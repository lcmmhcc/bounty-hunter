/**
 * Deterministic 5x6 floor generator mirroring `move/sources/run_map.move`.
 *
 * The chain is the authority for a floor's layout, so this module reproduces the
 * Move generator bit-for-bit: same LCG, same integer flooring in `pick`, same
 * retry order. It exists so the client can build actions whose tile and monster
 * indices mean the same thing on chain.
 */

export const TILE_COUNT = 30;
export const MONSTER_COUNT = 4;
export const TILE_EMPTY = 0;
export const TILE_START = 1;
export const TILE_STAIRS = 2;
export const TILE_CHEST = 3;
export const TILE_EGG = 4;
export const TILE_MONSTER = 5;

export type MoveTile = {
  index: number;
  kind: number;
  revealed: boolean;
  monster: number;
  gold: number;
};

export type MoveMonster = {
  index: number;
  hp: number;
  maxHp: number;
  atk: number;
  physRes: number;
  magicRes: number;
  kind: number;
  hasKey: boolean;
  interval: number;
  counterRate: number;
  attackType: number;
};

export type MoveFloor = {
  tiles: MoveTile[];
  monsters: MoveMonster[];
  /** The rng state after generation, i.e. what `RunMap.rng` holds entering the floor. */
  rng: number;
};

const U32 = 0xffffffff;

/** `run_map::next_u32` — 32-bit LCG, identical to the Move implementation. */
export class MoveRng {
  state: number;

  constructor(state: number) {
    this.state = state >>> 0;
  }

  nextU32(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state;
  }

  /** `next_u32 * 1e6 / 2^32` with integer truncation, as Move does. */
  nextFloatScaled(): number {
    return Math.floor((this.nextU32() * 1000000) / 4294967296);
  }

  pick(len: number): number {
    return Math.floor((this.nextFloatScaled() * len) / 1000000);
  }
}

/** `run_map::floor_seed` — xor/multiply mix of (seed, floor) in 32 bits. */
export function floorSeed(seed: number, floor: number): number {
  const mask = 0xffffffffn;
  let h = (BigInt(seed >>> 0) ^ (BigInt(floor) * 0x9e3779b1n)) & mask;
  h = ((h ^ (h >> 16n)) * 0x85ebca6bn) & mask;
  h = ((h ^ (h >> 13n)) * 0xc2b2ae35n) & mask;
  h = (h ^ (h >> 16n)) & mask;
  return Number(h);
}

function chebyshev(a: number, b: number): number {
  const ax = a % 5;
  const ay = Math.floor(a / 5);
  const bx = b % 5;
  const by = Math.floor(b / 5);
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return Math.max(dx, dy);
}

/**
 * Generate one floor exactly as `run_map::create_tiles` does for the same seed.
 * `seed` is the run seed; the floor's rng is derived from it and the floor number.
 */
export function genFloor(seed: number, floor: number): MoveFloor {
  const rng = new MoveRng(floorSeed(seed, floor));
  const tiles: MoveTile[] = Array.from({ length: TILE_COUNT }, (_, index) => ({
    index,
    kind: TILE_EMPTY,
    revealed: false,
    monster: 255,
    gold: 0,
  }));

  const start = 25;
  tiles[start].kind = TILE_START;
  tiles[start].revealed = true;

  const pickFree = (used: number[]): number => {
    let idx = rng.pick(TILE_COUNT);
    let tries = 0;
    while (used.includes(idx) && tries < 1000) {
      idx = rng.pick(TILE_COUNT);
      tries += 1;
    }
    return idx;
  };

  const stairs = pickFree([start]);
  tiles[stairs].kind = TILE_STAIRS;

  const chest = pickFree([start, stairs]);
  tiles[chest].kind = TILE_CHEST;
  tiles[chest].gold = 12 + floor * 2;

  const egg = pickFree([start, stairs, chest]);
  tiles[egg].kind = TILE_EGG;
  tiles[egg].gold = 8 + floor * 3;

  const monsters: MoveMonster[] = [];
  // `m` is the monster index, and it advances even when placement gives up: the
  // chain pushes nothing in that case, so the next monster takes index `m + 1`.
  for (let m = 0; m < MONSTER_COUNT; m += 1) {
    let idx = rng.pick(TILE_COUNT);
    let tries = 0;
    while (
      (idx === start || idx === stairs || idx === chest || idx === egg
        || tiles[idx].kind !== TILE_EMPTY
        || chebyshev(idx, start) <= 2)
      && tries < 200
    ) {
      idx = rng.pick(TILE_COUNT);
      tries += 1;
    }
    if (tries >= 200) continue;
    const kind = floor === 10 && m === 0 ? 2 : m === 1 ? 1 : 0;
    const hp = kind === 2 ? 110 + floor * 6 : 40 + (floor % 4) * 12;
    monsters.push({
      index: m,
      hp,
      maxHp: hp,
      atk: kind === 2 ? 18 + floor : 12 + Math.floor((floor * 7) / 10),
      physRes: kind === 2 ? 35 : (m % 3) * 15,
      magicRes: kind === 2 ? 15 : ((m + 1) % 3) * 15,
      kind,
      hasKey: m === 0 || (kind === 1 && floor % 3 === 0),
      interval: kind === 1 ? 2 : 0,
      counterRate: kind === 2 ? 75 : 55,
      attackType: m % 4 === 1 ? 1 : 0,
    });
    tiles[idx].monster = m;
    tiles[idx].kind = TILE_MONSTER;
  }

  return { tiles, monsters, rng: rng.state };
}

/**
 * Digest of the generated floor, byte-for-byte compatible with
 * `run_map::floor_digest_for_testing`. Keep both in sync; the parity test fails
 * loudly when they drift.
 */
/**
 * Floor digest plus the run state a replay ends on (rng, hp/mp, kills, turns).
 * The Move test `replay_check` asserts the same numbers, so any rule change on
 * one side alone fails `npm run replay:chain`.
 */
export function stateDigest(floor: MoveFloor, state: { rng: number; hp: number; mp: number; kills: number; turns: number }): string {
  const mask = 0xffffffffffffffffn;
  const mix = (h: bigint, v: number): bigint => ((h * 1099511628211n) + BigInt(v >>> 0)) & mask;
  let h = BigInt(floorDigest(floor));
  h = mix(h, state.rng);
  h = mix(h, state.hp);
  h = mix(h, state.mp);
  h = mix(h, state.kills);
  h = mix(h, state.turns);
  return h.toString();
}

export function floorDigest(floor: MoveFloor): string {
  const mask = 0xffffffffffffffffn;
  const mix = (h: bigint, v: number): bigint => ((h * 1099511628211n) + BigInt(v >>> 0)) & mask;
  let h = 1469598103934665603n;
  for (const t of floor.tiles) {
    const v = (t.kind << 16) | ((t.revealed ? 1 : 0) << 15) | (t.monster << 8) | (t.gold & 0xff);
    h = mix(h, v);
  }
  for (const m of floor.monsters) {
    h = mix(h, m.hp);
    h = mix(h, m.atk);
    h = mix(h, m.physRes * 16 + m.magicRes);
    h = mix(h, m.kind * 4 + m.interval);
  }
  return h.toString();
}

export { chebyshev, U32 };
