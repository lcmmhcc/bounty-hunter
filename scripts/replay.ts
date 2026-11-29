/**
 * Replays the sim's action log through the engine again and compares the states.
 * A mismatch means some rule depended on something the log does not carry.
 */
import { startRun, basicAttack, buyShopItem, castScroll, castSkill, chooseTalent, descend,
  drawNextSeed, drinkPotion, revealTile, selectMonster, type TurnAction, type TurnRun } from '../src/game/turn';
import { toMoveActions } from '../src/game/moveReplay';
import { playSim } from './sim-policy';

function apply(run: TurnRun, action: TurnAction): TurnRun {
  switch (action.kind) {
    case 'reveal': return revealTile(run, action.index);
    case 'attack': return basicAttack(run);
    case 'skill': return castSkill(run, action.index);
    case 'scroll': return castScroll(run, action.index);
    case 'potion': return drinkPotion(run);
    case 'talent': return chooseTalent(run, action.id);
    case 'shop': return buyShopItem(run, action.index);
    case 'select': return selectMonster(run, action.target);
    case 'descend': return descend(run, drawNextSeed(run));
  }
}

const { run: src, steps } = playSim(startRun('warlock', 'abyss', 20261129));
let replay = startRun('warlock', 'abyss', 20261129);
for (const action of src.actions) replay = apply(replay, action);

const summary = {
  source: { phase: src.phase, floor: src.floor, steps, hp: src.player.hp, mp: src.player.mp, actions: src.actions.length },
  replay: { phase: replay.phase, floor: replay.floor, hp: replay.player.hp, mp: replay.player.mp, actions: replay.actions.length },
  match: src.phase === replay.phase && src.floor === replay.floor && src.player.hp === replay.player.hp
    && src.player.mp === replay.player.mp && src.rng === replay.rng,
  moveActions: toMoveActions(src.actions).length,
};
console.log(JSON.stringify(summary, null, 2));
if (!summary.match) process.exitCode = 1;
