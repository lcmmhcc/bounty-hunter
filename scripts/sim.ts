import { startRun, canReveal, currentMonster, revealTile, selectMonster, basicAttack, castSkill, drinkPotion, descend, chooseTalent, castScroll, SCROLLS } from '../src/game/turn';

let run = startRun('warlock', 'abyss', 20261129);
let steps = 0;
while (run.phase === 'explore' && steps < 5000) {
  steps++;
  if (run.pendingTalent) { run = chooseTalent(run, run.floor < 12 ? 'vitality' : 'power'); continue; }
  const target = currentMonster(run);
  if (target?.alive) {
    if (run.player.hp < run.player.maxHp * 0.45 && run.player.potions > 0) { run = drinkPotion(run); continue; }
    if (run.player.scrolls.length && target.hp > 60 && run.player.mp >= SCROLLS[run.player.scrolls[0]].mp) { run = castScroll(run, 0); continue; }
    if (run.player.mp >= 12) { run = castSkill(run, 0); continue; }
    run = basicAttack(run); continue;
  }
  if (run.eliteArena) {
    const alive = Object.values(run.monsters).find(m => m.alive);
    if (alive) { run = selectMonster(run, alive.id); continue; }
    run = descend(run); continue;
  }
  if (run.bossArena) {
    const alive = Object.values(run.monsters).find(m => m.alive);
    if (alive) { run = selectMonster(run, alive.id); continue; }
  }
  const revealable = run.tiles.find(t => canReveal(run, t));
  if (revealable) { run = revealTile(run, revealable.index); continue; }
  const alive = Object.values(run.monsters).find(m => m.alive);
  if (alive) { run = selectMonster(run, alive.id); continue; }
  const stairs = run.tiles.find(t => t.kind === 'stairs' && t.revealed);
  if (stairs && run.player.keys > 0) { run = descend(run); continue; }
  break;
}
console.log(run.log.slice(0,18)); console.log(JSON.stringify({ phase: run.phase, floor: run.floor, steps, hp: run.player.hp, maxHp: run.player.maxHp, mp: run.player.mp, keys: run.player.keys, scrolls: run.player.scrolls, talents: run.player.talents, alive: Object.values(run.monsters).filter(m=>m.alive).length, actions: run.actions.length, lastActions: run.actions.slice(-5), logs: run.log.slice(0,5) }, null, 2));
