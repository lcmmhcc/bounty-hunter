import {
  startRun, canReveal, currentMonster, revealTile, selectMonster, basicAttack,
  castSkill, drinkPotion, descend, chooseTalent, castScroll, SCROLLS, buyShopItem,
} from '../src/game/turn';
import { toMoveActions } from '../src/game/moveReplay';

const seed = 20261129;
let src = startRun('warlock', 'abyss', seed);
let steps = 0;
while (src.phase === 'explore' && steps < 5000) {
  steps += 1;
  if (src.pendingTalent) { src = chooseTalent(src, src.floor < 12 ? 'vitality' : 'power'); continue; }
  const target = currentMonster(src);
  if (target?.alive) {
    if (src.player.hp < src.player.maxHp * 0.45 && src.player.potions > 0) { src = drinkPotion(src); continue; }
    if (src.player.scrolls.length && target.hp > 60 && src.player.mp >= SCROLLS[src.player.scrolls[0]].mp) { src = castScroll(src, 0); continue; }
    if (src.player.mp >= 12) { src = castSkill(src, 0); continue; }
    src = basicAttack(src); continue;
  }
  if (src.eliteArena) {
    const alive = Object.values(src.monsters).find((m) => m.alive);
    if (alive) { src = selectMonster(src, alive.id); continue; }
    src = descend(src); continue;
  }
  if (src.bossArena) {
    const alive = Object.values(src.monsters).find((m) => m.alive);
    if (alive) { src = selectMonster(src, alive.id); continue; }
  }
  const revealable = src.tiles.find((t) => canReveal(src, t));
  if (revealable) { src = revealTile(src, revealable.index); continue; }
  const alive = Object.values(src.monsters).find((m) => m.alive);
  if (alive) { src = selectMonster(src, alive.id); continue; }
  const stairs = src.tiles.find((t) => t.kind === 'stairs' && t.revealed);
  if (stairs && src.player.keys > 0) { src = descend(src); continue; }
  break;
}

let replay = startRun('warlock', 'abyss', seed);
for (const action of src.actions) {
  switch (action.kind) {
    case 'reveal': replay = revealTile(replay, action.index); break;
    case 'attack': replay = basicAttack({ ...replay, selectedId: action.target }); break;
    case 'skill': replay = castSkill({ ...replay, selectedId: action.target }, action.index); break;
    case 'scroll': replay = castScroll(replay, action.index); break;
    case 'potion': replay = drinkPotion(replay); break;
    case 'descend': replay = descend(replay); break;
    case 'talent': replay = chooseTalent(replay, action.id); break;
    case 'shop': replay = buyShopItem(replay, action.index); break;
  }
}

const summary = {
  source: { phase: src.phase, floor: src.floor, steps, hp: src.player.hp, mp: src.player.mp, actions: src.actions.length },
  replay: { phase: replay.phase, floor: replay.floor, hp: replay.player.hp, mp: replay.player.mp, actions: replay.actions.length },
  match: src.phase === replay.phase && src.floor === replay.floor && src.player.hp === replay.player.hp && src.player.mp === replay.player.mp,
  moveActions: toMoveActions(src.actions).length,
};
console.log(JSON.stringify(summary, null, 2));
if (!summary.match) process.exitCode = 1;
