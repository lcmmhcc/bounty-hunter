import * as T from '../src/game/turn';
import type { TurnRun } from '../src/game/turn';

/**
 * The reference player used by `npm run sim` and `npm run replay`: deterministic,
 * greedy, and deliberately exercising every action kind (shop, talent, potion,
 * scroll, skill, attack, reveal, descend).
 */
export function playSim(start: TurnRun): { run: TurnRun; steps: number } {
  let run = start;
  const boughtFloor = new Set<number>();
  let steps = 0;
  while (run.phase === 'explore' && steps < 5000) {
    steps += 1;
    if (run.pendingTalent) {
      run = T.chooseTalent(run, T.talentOffer(run)[0]);
      continue;
    }
    if (!boughtFloor.has(run.floor)) {
      const index = T.shopStock(run).findIndex((s) => !s.bought && run.player.gold >= s.price && run.player.scrolls.length < 4);
      if (index >= 0) {
        boughtFloor.add(run.floor);
        run = T.buyShopItem(run, index);
        continue;
      }
    }
    const target = T.currentMonster(run);
    if (target?.alive) {
      const scroll = run.player.scrolls.findIndex((id) => run.player.mp >= T.SCROLLS[id].mp);
      if (run.player.hp < run.player.maxHp * 0.45 && run.player.potions > 0) {
        run = T.drinkPotion(run);
      } else if (scroll >= 0 && target.hp > 40 && run.player.scrolls.length > 0) {
        run = T.castScroll(run, scroll);
      } else if (T.CLASSES[run.player.classId].skills.some((s) => run.player.mp >= s.mp)) {
        run = T.castSkill(run, T.CLASSES[run.player.classId].skills.findIndex((s) => run.player.mp >= s.mp));
      } else {
        run = T.basicAttack(run);
      }
      continue;
    }
    // Aim at anything still alive, then keep exploring for the rest.
    const alive = Object.values(run.monsters).find((m) => m.alive);
    if (alive) {
      run = T.selectMonster(run, alive.id);
      continue;
    }
    if (run.bossArena || run.floor >= 20) break;
    const next = run.tiles.find((t) => !t.revealed && T.canReveal(run, t));
    if (next) {
      run = T.revealTile(run, next.index);
      continue;
    }
    if (!T.floorCleared(run)) break;
    run = T.descend(run, T.drawNextSeed(run));
  }
  return { run, steps };
}
