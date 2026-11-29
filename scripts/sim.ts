import { startRun } from '../src/game/turn';
import { playSim } from './sim-policy';

const { run, steps } = playSim(startRun('warlock', 'abyss', 20261129));
console.log(run.log.slice(0, 18));
console.log(JSON.stringify({
  phase: run.phase,
  floor: run.floor,
  steps,
  hp: run.player.hp,
  maxHp: run.player.maxHp,
  mp: run.player.mp,
  keys: run.player.keys,
  scrolls: run.player.scrolls,
  talents: run.player.talents,
  alive: Object.values(run.monsters).filter((m) => m.alive).length,
  actions: run.actions.length,
  lastActions: run.actions.slice(-5),
  logs: run.log.slice(0, 5),
}, null, 2));
