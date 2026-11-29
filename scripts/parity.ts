/**
 * Compares the TS floor generator against the Move one.
 *
 * `sui move test prints_floor_digest` prints the Move digest for seed 20261129;
 * this script must print the same number for floor 1, and uses the extra floors
 * as a sanity check that later floors keep the same RNG discipline.
 */
import { genFloor, floorDigest } from '../src/game/moveMap';

const SEED = 20261129;
const MOVE_DIGESTS: Record<number, string> = {
  1: '6757756921365612852',
  2: '4175099869094992839',
  3: '6577178312378544046',
  4: '6480175755315481941',
  5: '191014904611507636',
  6: '2696220909477040123',
  7: '4824751483858331210',
};

let failed = false;
for (const [floor, expected] of Object.entries(MOVE_DIGESTS)) {
  const actual = floorDigest(genFloor(SEED, Number(floor)));
  const ok = actual === expected;
  if (!ok) failed = true;
  console.log(`floor ${floor}: ts=${actual} move=${expected} ${ok ? 'OK' : 'MISMATCH'}`);
}
if (failed) process.exitCode = 1;
