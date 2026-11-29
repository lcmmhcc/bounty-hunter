/**
 * Combat-RNG parity check: plays a whole run in the TypeScript engine and writes,
 * for every floor, the exact actions the client would submit plus the state the
 * floor ended on. `npm test:chain` embeds that file into `move/tests/replay_check.move`,
 * which replays every floor on chain and asserts the same state.
 *
 * Stdout is the JSON document only; progress goes to stderr.
 */
import { splitFloors } from '../src/game/floorLog';
import { genFloor } from '../src/game/moveMap';
import { toMoveActions } from '../src/game/moveReplay';
import {
  CLASSES, SCROLLS, TALENTS, basicAttack, buyShopItem, canReveal, castScroll, castSkill,
  chooseTalent, currentMonster, descend, drawNextSeed, drinkPotion, floorCleared,
  revealTile, shopStock, startRun, talentOffer, type TalentId, type TurnAction, type TurnRun,
} from '../src/game/turn';

const SEED = 20261129;
/** `warlock` covers skills, burns, shields and the MP passive; `abyss` is the default boss. */
const CLASS_ID = 'warlock' as const;
const CLASS_INDEX = 2;
const DUNGEON = 0;

const boughtFloor = new Set<number>();

/** Apply one logged action. `select` is pure aiming, so it never touches the rng. */
function applyStep(run: TurnRun, action: TurnAction): TurnRun {
  switch (action.kind) {
    case 'reveal': return revealTile(run, action.index);
    case 'attack': return basicAttack(run);
    case 'skill': return castSkill(run, action.index);
    case 'scroll': return castScroll(run, action.index);
    case 'potion': return drinkPotion(run);
    case 'talent': return chooseTalent(run, action.id as TalentId);
    case 'shop': return buyShopItem(run, action.index);
    case 'select': return { ...run, selectedId: action.target, actions: [...run.actions, action] };
    case 'descend': return descend(run, drawNextSeed(run));
  }
}

/** Greedy, deterministic player that exercises every action kind. */
function play(start: TurnRun): TurnRun {
  let run = start;
  for (let step = 0; step < 20000; step += 1) {
    if (run.phase !== 'explore') break;
    if (run.pendingTalent) {
      run = chooseTalent(run, talentOffer(run)[0]);
      continue;
    }
    // One shop purchase per floor.
    if (!boughtFloor.has(run.floor)) {
      const index = shopStock(run).findIndex((s) => !s.bought && run.player.gold >= s.price && run.player.scrolls.length < 4);
      if (index >= 0) {
        boughtFloor.add(run.floor);
        run = buyShopItem(run, index);
        continue;
      }
    }
    const target = currentMonster(run);
    if (target?.alive) {
      if (run.player.hp < run.player.maxHp * 0.45 && run.player.potions > 0) {
        run = drinkPotion(run);
      } else if (run.player.scrolls.findIndex((id) => run.player.mp >= SCROLLS[id].mp) >= 0 && target.hp > 40) {
        run = castScroll(run, run.player.scrolls.findIndex((id) => run.player.mp >= SCROLLS[id].mp));
      } else if (CLASSES[run.player.classId].skills.some((s) => run.player.mp >= s.mp)) {
        run = castSkill(run, CLASSES[run.player.classId].skills.findIndex((s) => run.player.mp >= s.mp));
      } else {
        run = basicAttack(run);
      }
      continue;
    }
    // No live target: aim at one, or keep exploring.
    const alive = Object.values(run.monsters).find((m) => m.alive);
    if (alive) {
      run = { ...run, selectedId: alive.id, actions: [...run.actions, { kind: 'select', target: alive.id }] };
      continue;
    }
    const next = run.tiles.find((t) => !t.revealed && canReveal(run, t));
    if (next) {
      run = revealTile(run, next.index);
      continue;
    }
    if (!floorCleared(run) || run.bossArena || run.floor >= 20) break;
    run = descend(run, drawNextSeed(run));
  }
  return run;
}

const u64 = (value: number): string => BigInt(value).toString();

/** State the chain must reproduce at the end of a floor, as strings. */
function expectation(run: TurnRun, floor: number) {
  const layout = genFloor(run.seed, floor);
  const monsters = Object.values(run.monsters)
    .map((m) => ({ index: m.id === 'boss' ? 0 : Number(m.id.split('-').at(-1)), m }))
    .sort((a, b) => a.index - b.index);
  if (!run.bossArena && !run.eliteArena) {
    const generated = layout.monsters.map((m) => m.index).join(',');
    const present = monsters.map((x) => x.index).join(',');
    if (generated !== present) throw new Error(`floor ${floor}: monster ids ${present} != generated ${generated}`);
  }
  const selected = run.selectedId === null ? 255 : monsters.findIndex((x) => x.m.id === run.selectedId);
  return {
    Floor: String(floor),
    Seed: u64(run.seed),
    Rng: u64(run.rng),
    Hp: u64(run.player.hp),
    MaxHp: u64(run.player.maxHp),
    Mp: u64(run.player.mp),
    MaxMp: u64(run.player.maxMp),
    Atk: u64(run.player.atk),
    Mag: u64(run.player.mag),
    PhysRes: u64(run.player.physRes),
    MagicRes: u64(run.player.magicRes),
    Gold: u64(run.player.gold),
    Potions: u64(run.player.potions),
    Keys: u64(run.player.keys),
    Shield: u64(run.player.shield),
    Kills: u64(run.kills),
    FloorKills: u64(monsters.filter((x) => !x.m.alive).length),
    Turns: u64(run.turn),
    Crit: u64(run.player.crit),
    Heat: u64(run.heat),
    BasicCount: u64(run.player.basicCount),
    Selected: u64(selected),
    BossAffixes: u64(BOSS_AFFIX_MASK(run)),
    Gear: run.player.gear.join(','),
    Scrolls: run.player.scrolls.map((id) => ({ fire: 0, frost: 1, heal: 2, ward: 3 } as Record<string, number>)[id]).join(','),
    Talents: run.player.talents.map((id) => TALENTS[id].index).join(','),
    MonsterHp: monsters.map((x) => u64(x.m.hp)).join(','),
    Tiles: run.tiles.map((t) => `${t.revealed ? 1 : 0}${layout.tiles[t.index].kind}${layout.tiles[t.index].monster ?? 255}`).join(','),
  };
}

const AFFIX_BITS = ['enrage', 'summon', 'shieldcore', 'corrosion', 'counter', 'element', 'bloodthirst', 'pressure'];

function BOSS_AFFIX_MASK(run: TurnRun): number {
  return run.bossAffixes.reduce((mask, id) => mask | (1 << AFFIX_BITS.indexOf(id)), 0);
}

const run = play(startRun(CLASS_ID, 'abyss', SEED));

// The log must replay to the same state, otherwise the expectations are not stable.
let replay = startRun(CLASS_ID, 'abyss', SEED);
for (const action of run.actions) replay = applyStep(replay, action);
if (replay.phase !== run.phase || replay.floor !== run.floor || replay.player.hp !== run.player.hp
  || replay.player.mp !== run.player.mp || replay.rng !== run.rng) {
  console.error('TS replay diverged from the live run');
  process.exit(1);
}

// Snapshot each floor's end state while re-walking the log.
const floorRuns: TurnRun[] = [];
{
  let walk = startRun(CLASS_ID, 'abyss', SEED);
  floorRuns.push(walk);
  for (const action of run.actions) {
    walk = applyStep(walk, action);
    if (action.kind === 'descend') floorRuns.push(walk);
  }
}

const drop = {
  seed: u64(SEED),
  classId: CLASS_INDEX,
  dungeon: DUNGEON,
  floors: splitFloors(run.actions).map((actions, index) => {
    const segment = toMoveActions(actions.filter((a) => a.kind !== 'descend'));
    return {
      floor: index + 1,
      kinds: segment.map((a) => a.kind),
      targets: segment.map((a) => a.target),
      values: segment.map((a) => a.value),
      descend: actions.some((a) => a.kind === 'descend'),
      expect: expectation(floorRuns[index], index + 1),
    };
  }),
};

process.stdout.write(`${JSON.stringify(drop)}\n`);
console.error(`run: ${run.phase} on floor ${run.floor}, ${run.actions.length} actions in ${drop.floors.length} floors`);
