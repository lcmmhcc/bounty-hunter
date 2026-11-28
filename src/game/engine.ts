import {
  BOSSES,
  CLASS_MAP,
  FLAVORS,
  FLOOR_THEMES,
  MONSTERS,
  RELICS,
  SHRINES,
  TILE_META,
  itemFlavor,
  itemName,
} from "./content";
import { Rng, hashString, nextId } from "./rng";
import type {
  Action,
  BattleState,
  Derived,
  EventState,
  GameState,
  Item,
  LogEntry,
  MetaState,
  Modifier,
  Monster,
  PlayerState,
  Relic,
  RunState,
  ShrineEvent,
  ShopItem,
  Slot,
  Tile,
  TileKind,
} from "./types";

export const GRID_SIZE = 6;
const START_POS = { x: 0, y: GRID_SIZE - 1 };

const rnd = () => Math.random();

/** Deterministic RNG state, advanced by every gameplay roll. */
export function rand(run: RunState): number {
  const a = (run.rngState = (run.rngState + 0x6d2b79f5) >>> 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function shuffle<T>(list: T[], random: () => number = rnd): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ------------------------------------------------------------------ */
/* Derived stats                                                       */
/* ------------------------------------------------------------------ */

export function derive(player: PlayerState): Derived {
  let atk = player.baseAtk;
  let def = player.baseDef;
  let crit = player.baseCrit;
  let hpFlat = 0;
  let hpPct = 0;
  let atkPct = 0;
  let goldPct = player.goldBonus + (player.classId === "ranger" ? 0.25 : 0);
  let lifesteal = 0;
  let thorns = 0;
  let skillPct = 0;
  let potionPct = 0;
  let firstStrike = false;
  let healOnKill = 0;
  let rarityBoost = 0;

  (Object.keys(player.equipment) as Slot[]).forEach((slot) => {
    const item = player.equipment[slot];
    if (!item) return;
    atk += item.atk ?? 0;
    def += item.def ?? 0;
    crit += item.crit ?? 0;
    hpFlat += item.hp ?? 0;
  });

  player.relics.forEach((relic) => {
    const e = relic.effect;
    atkPct += e.atkPct ?? 0;
    hpPct += e.hpPct ?? 0;
    def += e.def ?? 0;
    crit += e.crit ?? 0;
    lifesteal += e.lifesteal ?? 0;
    thorns += e.thorns ?? 0;
    goldPct += e.goldPct ?? 0;
    skillPct += e.skillPct ?? 0;
    potionPct += e.potionPct ?? 0;
    firstStrike = firstStrike || Boolean(e.firstStrike);
    healOnKill += e.healOnKill ?? 0;
    rarityBoost += e.rarityBoost ?? 0;
  });

  const maxHp = Math.max(20, Math.round((player.baseMaxHp + hpFlat) * (1 + hpPct)));
  return {
    maxHp,
    maxMp: player.baseMaxMp,
    atk: Math.max(1, Math.round(atk * (1 + atkPct))),
    def: Math.max(0, def),
    crit: clamp(crit, 0, 0.8),
    goldPct,
    lifesteal,
    thorns,
    skillPct,
    potionPct,
    firstStrike,
    healOnKill,
    rarityBoost,
  };
}

function syncVitals(player: PlayerState): void {
  const d = derive(player);
  player.hp = clamp(Math.round(player.hp), 0, d.maxHp);
  player.mp = clamp(Math.round(player.mp), 0, d.maxMp);
}

function healRun(run: RunState, rawAmount: number): number {
  if (rawAmount <= 0) return 0;
  const modifier = Math.max(0, 1 + run.modifier.healPct);
  const amount = Math.round(rawAmount * modifier);
  const before = run.player.hp;
  run.player.hp = Math.min(derive(run.player).maxHp, run.player.hp + amount);
  return run.player.hp - before;
}

function restoreMp(run: RunState, amount: number): number {
  const before = run.player.mp;
  run.player.mp = Math.min(derive(run.player).maxMp, run.player.mp + Math.round(amount));
  return run.player.mp - before;
}

/* ------------------------------------------------------------------ */
/* Logging                                                             */
/* ------------------------------------------------------------------ */

export function addLog(
  run: RunState,
  text: string,
  tone: LogEntry["tone"] = "info",
  glyph?: LogEntry["glyph"],
): void {
  run.log.unshift({ id: Date.now() + Math.floor(rnd() * 9999), text, tone, glyph });
  if (run.log.length > 48) run.log.length = 48;
}

function pushBattleEvent(
  battle: BattleState,
  side: "player" | "enemy" | "system",
  text: string,
  kind: "hit" | "crit" | "heal" | "info" | "status" | "win" = "hit",
): void {
  battle.events.unshift({ id: Date.now() + Math.floor(rnd() * 9999), side, text, kind });
  if (battle.events.length > 8) battle.events.length = 8;
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

function rollRarity(boost: number, random: () => number): Item["rarity"] {
  const roll = random() * 100;
  const legendary = 2.2 + boost * 9;
  const epic = legendary + 10 + boost * 14;
  const rare = epic + 26 + boost * 10;
  if (roll < legendary) return "legendary";
  if (roll < epic) return "epic";
  if (roll < rare) return "rare";
  return "common";
}

const RARITY_MULT: Record<Item["rarity"], number> = {
  common: 1,
  rare: 1.55,
  epic: 2.2,
  legendary: 3,
};

export function rollItem(floor: number, rarityBoost = 0, random: () => number = rnd): Item {
  const rarity = rollRarity(rarityBoost, random);
  const mult = RARITY_MULT[rarity];
  const slot = shuffle<Slot>(["weapon", "armor", "trinket"], random)[0];
  const rng = new Rng((random() * 0xffffffff) >>> 0);
  const variance = 0.9 + rng.float() * 0.25;
  const item: Item = {
    id: nextId("item"),
    name: itemName(slot, rarity, (list) => rng.pick(list)),
    slot,
    rarity,
    glyph: slot === "weapon" ? "sword" : slot === "armor" ? "shield" : "relic",
    flavor: itemFlavor(rarity, (list) => rng.pick(list)),
  };
  if (slot === "weapon") {
    item.atk = Math.max(1, Math.round((2 + floor * 0.8) * mult * variance));
  } else if (slot === "armor") {
    item.def = Math.max(1, Math.round((1 + floor * 0.32) * mult * variance));
    item.hp = Math.round((8 + floor * 3.2) * mult * variance);
  } else {
    item.crit = Math.round((0.02 + floor * 0.005) * mult * 1000) / 1000;
    item.atk = Math.round(floor * 0.35 * mult * variance);
    item.hp = Math.round((4 + floor * 1.2) * mult);
  }
  return item;
}

function itemPower(item: Item | null): number {
  if (!item) return 0;
  return (item.atk ?? 0) * 3 + (item.def ?? 0) * 3 + (item.hp ?? 0) * 0.25 + (item.crit ?? 0) * 120;
}

function equipIfBetter(run: RunState, item: Item): void {
  const current = run.player.equipment[item.slot];
  if (itemPower(item) <= itemPower(current)) {
    addLog(run, `拾得 ${item.name}，但不如身上的装备，随手丢弃。`, "info", item.glyph);
    return;
  }
  const beforeMax = derive(run.player).maxHp;
  run.player.equipment[item.slot] = item;
  const afterMax = derive(run.player).maxHp;
  if (afterMax > beforeMax) run.player.hp += afterMax - beforeMax;
  syncVitals(run.player);
  const label = item.slot === "weapon" ? "武器" : item.slot === "armor" ? "护甲" : "护符";
  addLog(run, `换上${label}「${item.name}」，战力提升。`, "good", item.glyph);
}

/* ------------------------------------------------------------------ */
/* Monsters                                                            */
/* ------------------------------------------------------------------ */

function scaleMonster(base: Monster, floor: number, modifier: Modifier): Monster {
  const hp = Math.round(base.hp * (1 + (floor - 1) * 0.14) * (1 + modifier.enemyHpPct));
  const atk = Math.round(base.atk * (1 + (floor - 1) * 0.08) * (1 + modifier.enemyAtkPct));
  return {
    ...base,
    hp: Math.max(10, hp),
    atk: Math.max(1, atk),
    def: Math.round(base.def + (floor - 1) * 0.2),
    gold: Math.round(base.gold * (1 + (floor - 1) * 0.2)),
    level: floor,
  };
}

function makeMonster(floor: number, modifier: Modifier, kind: "normal" | "elite", rng: Rng): Monster {
  const eligible = MONSTERS.filter((m) => m.minFloor <= floor);
  const template = rng.pick(eligible.length ? eligible : MONSTERS);
  const base: Monster = {
    id: template.id,
    name: template.name,
    glyph: template.glyph,
    level: floor,
    hp: template.hp,
    atk: template.atk,
    def: template.def,
    gold: template.gold,
    traits: template.traits,
    kind,
    lore: template.lore,
  };
  const scaled = scaleMonster(base, floor, modifier);
  if (kind === "elite") {
    scaled.name = `悬赏 · ${scaled.name}`;
    scaled.title = "钥匙持有者";
    scaled.hp = Math.round(scaled.hp * 1.6);
    scaled.atk = Math.round(scaled.atk * 1.08);
    scaled.gold = Math.round(scaled.gold * 2.4);
    scaled.level = floor + 1;
  }
  return scaled;
}

function makeBoss(floor: number, modifier: Modifier): Monster | null {
  const template = BOSSES[floor];
  if (!template) return null;
  const base: Monster = {
    id: template.id,
    name: template.name,
    glyph: template.glyph,
    level: floor + 1,
    hp: template.hp,
    atk: template.atk,
    def: template.def,
    gold: template.gold,
    traits: template.traits,
    kind: "boss",
    title: template.title,
    lore: template.lore,
  };
  return {
    ...base,
    hp: Math.max(10, Math.round(base.hp * (1 + modifier.enemyHpPct))),
    atk: Math.max(1, Math.round(base.atk * (1 + modifier.enemyAtkPct))),
  };
}

/* ------------------------------------------------------------------ */
/* Floor generation                                                    */
/* ------------------------------------------------------------------ */

function makeTile(
  kind: TileKind,
  x: number,
  y: number,
  floor: number,
  modifier: Modifier,
  rng: Rng,
): Tile {
  const meta = TILE_META[kind];
  const tile: Tile = {
    id: `${floor}-${x}-${y}`,
    x,
    y,
    kind,
    revealed: false,
    cleared: false,
    glyph: meta.glyph,
    label: meta.label,
  };

  switch (kind) {
    case "monster": {
      tile.monster = makeMonster(floor, modifier, "normal", rng);
      tile.glyph = tile.monster.glyph;
      tile.label = tile.monster.name;
      break;
    }
    case "elite": {
      tile.monster = makeMonster(floor, modifier, "elite", rng);
      tile.glyph = "crown";
      tile.label = "悬赏目标";
      break;
    }
    case "boss": {
      const boss = makeBoss(floor, modifier);
      if (boss) {
        tile.monster = boss;
        tile.glyph = boss.glyph;
        tile.label = boss.name;
      }
      break;
    }
    case "chest": {
      tile.gold = Math.round((22 + floor * 9) * (0.8 + rng.float() * 0.6));
      tile.label = "尘封的宝箱";
      break;
    }
    case "shop": {
      tile.label = "黑市商人";
      tile.flavor = "一个没有影子的商人，摊位上摆着你正需要的东西。";
      break;
    }
    case "shrine": {
      tile.label = "低语祭坛";
      break;
    }
    case "fountain": {
      tile.label = "幽光泉水";
      break;
    }
    case "trap": {
      tile.label = "锈蚀陷阱";
      break;
    }
    case "relic": {
      tile.label = "远古遗物";
      break;
    }
    case "stairs": {
      tile.label = "向下的楼梯";
      break;
    }
    case "start": {
      tile.label = "入口";
      tile.cleared = true;
      tile.revealed = true;
      break;
    }
    case "empty": {
      tile.flavor = rng.pick(FLAVORS);
      tile.label = "空无";
      if (rng.chance(0.22)) {
        tile.gold = 5 + floor * 4 + rng.int(0, 10);
      }
      tile.cleared = true;
      break;
    }
  }
  return tile;
}

export function generateFloor(floor: number, seed: number, modifier: Modifier): Tile[] {
  const rng = new Rng(hashString(`${seed}:${floor}:maze`));
  const tiles: Tile[] = [];
  const positions: { x: number; y: number }[] = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      positions.push({ x, y });
      tiles.push(makeTile("empty", x, y, floor, modifier, rng));
    }
  }
  const idx = (x: number, y: number) => y * GRID_SIZE + x;
  const isBoss = floor === 5 || floor === 10;
  const pool = rng.shuffle(
    positions.filter((p) => !(p.x === START_POS.x && p.y === START_POS.y)),
  );

  const start = tiles[idx(START_POS.x, START_POS.y)];
  start.kind = "start";
  start.revealed = true;
  start.cleared = true;
  start.glyph = "compass";
  start.label = "入口";

  const dist = (p: { x: number; y: number }) =>
    Math.abs(p.x - START_POS.x) + Math.abs(p.y - START_POS.y);

  let stairsPos: { x: number; y: number } | null = null;
  if (floor !== 10) {
    const far = pool.filter((p) => dist(p) >= 6);
    stairsPos = far[rng.int(0, Math.max(0, far.length - 1))] ?? pool[0];
    pool.splice(pool.indexOf(stairsPos), 1);
  }

  const place = (kind: TileKind): Tile => {
    const pos = pool.pop() ?? { x: 0, y: 0 };
    const tile = makeTile(kind, pos.x, pos.y, floor, modifier, rng);
    tiles[idx(pos.x, pos.y)] = tile;
    return tile;
  };

  if (isBoss) {
    place("boss");
    place("elite");
    for (let i = 0; i < 4; i += 1) place("monster");
    place("chest");
    place("fountain");
    place("shrine");
    place("trap");
    if (floor === 5) {
      const stairs = stairsPos ?? pool.pop();
      if (stairs) tiles[idx(stairs.x, stairs.y)] = makeTile("stairs", stairs.x, stairs.y, floor, modifier, rng);
    }
  } else {
    const monsterCount = 5 + Math.min(4, Math.floor(floor / 2));
    for (let i = 0; i < monsterCount; i += 1) place("monster");
    place("elite");
    place("chest");
    place("chest");
    place("shrine");
    place("fountain");
    place("trap");
    place("trap");
    if (floor >= 2) place("shop");
    if (floor % 3 === 0) place("relic");
    if (stairsPos) {
      tiles[idx(stairsPos.x, stairsPos.y)] = makeTile(
        "stairs",
        stairsPos.x,
        stairsPos.y,
        floor,
        modifier,
        rng,
      );
    }
  }

  return tiles;
}

/* ------------------------------------------------------------------ */
/* Run creation                                                        */
/* ------------------------------------------------------------------ */

export interface StartOptions {
  classId: PlayerState["classId"];
  name: string;
  seed: number;
  runSalt?: number;
  seedLabel: string;
  chainSource: "sui" | "local";
  address?: string;
  modifier: Modifier;
  meta: MetaState;
}

export function createRun(options: StartOptions): RunState {
  const klass = CLASS_MAP[options.classId];
  const talents = options.meta.talents;
  const runSalt = options.runSalt ?? ((Math.random() * 0xffffffff) >>> 0);
  const maxHp = klass.baseHp + talents.vitality * 8;
  const player: PlayerState = {
    name: options.name.trim() || "无名猎人",
    classId: options.classId,
    hp: maxHp,
    baseMaxHp: maxHp,
    mp: klass.baseMp,
    baseMaxMp: klass.baseMp,
    baseAtk: klass.baseAtk + talents.might,
    baseDef: klass.baseDef,
    baseCrit: klass.baseCrit + talents.instinct * 0.02,
    gold: 60,
    goldBonus: talents.greed * 0.08,
    potions: 2,
    keys: 0,
    equipment: { weapon: null, armor: null, trinket: null },
    relics: [],
  };

  const run: RunState = {
    id: nextId("run"),
    seed: options.seed,
    runSalt,
    rngState: hashString(`${options.seed}:${runSalt}:run`),
    seedLabel: options.seedLabel,
    chainSource: options.chainSource,
    address: options.address,
    modifier: options.modifier,
    floor: 1,
    tiles: generateFloor(1, options.seed, options.modifier),
    pos: { ...START_POS },
    player,
    phase: "explore",
    battle: null,
    shop: null,
    event: null,
    relicOffer: null,
    log: [],
    kills: 0,
    elites: 0,
    bossDown: false,
    floorsCleared: 0,
    score: 0,
    turns: 0,
    actions: [],
    startedAt: Date.now(),
  };

  addLog(run, `${player.name} 踏入深渊，悬赏目标位于第 5 层与第 10 层。`, "system", "rune");
  addLog(run, `${FLOOR_THEMES[0].name}——${FLOOR_THEMES[0].hint}`, "info", "compass");
  addLog(run, `今日深渊：${options.modifier.name} · ${options.modifier.desc}`, "epic", "flame");
  return run;
}

/* ------------------------------------------------------------------ */
/* Score & meta                                                        */
/* ------------------------------------------------------------------ */

export function scoreOf(run: RunState): number {
  const victory = run.phase === "victory" ? 5000 : 0;
  return Math.max(
    0,
    run.floor * 1200 +
      run.kills * 120 +
      run.elites * 250 +
      run.floorsCleared * 400 +
      run.player.gold +
      victory,
  );
}

export function finalizeRun(meta: MetaState, run: RunState, victory: boolean): MetaState {
  const score = scoreOf(run);
  const marks = Math.max(1, run.floor * 2 - 1) + (victory ? 12 : 0);
  const entry = {
    id: nextId("entry"),
    name: run.player.name,
    classId: run.player.classId,
    floor: run.floor,
    score,
    kills: run.kills,
    victory,
    date: Date.now(),
    address: run.address,
  };
  const leaderboard = [...meta.leaderboard, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  return {
    ...meta,
    hunterName: run.player.name,
    marks: meta.marks + marks,
    bestFloor: Math.max(meta.bestFloor, run.floor),
    totalRuns: meta.totalRuns + 1,
    totalKills: meta.totalKills + run.kills,
    victories: meta.victories + (victory ? 1 : 0),
    lastClass: run.player.classId,
    leaderboard,
  };
}

/* ------------------------------------------------------------------ */
/* Combat                                                              */
/* ------------------------------------------------------------------ */

function critMultiplier(player: PlayerState): number {
  return player.classId === "ranger" ? 1.95 : 1.8;
}

function playerDamage(run: RunState, battle: BattleState, forceCrit = false, ignoreDef = false): {
  amount: number;
  crit: boolean;
} {
  const d = derive(run.player);
  const crit = forceCrit || rand(run) < d.crit;
  const base = Math.max(1, d.atk - (ignoreDef ? 0 : battle.enemyDef));
  const amount = Math.max(1, Math.round(base * (crit ? critMultiplier(run.player) : 1)));
  return { amount, crit };
}

function applyPlayerStrike(run: RunState, battle: BattleState, forceCrit = false, ignoreDef = false): void {
  const { amount, crit } = playerDamage(run, battle, forceCrit, ignoreDef);
  battle.enemyHp = Math.max(0, battle.enemyHp - amount);
  battle.lastHit = { side: "player", amount, crit, seq: battle.round };
  pushBattleEvent(
    battle,
    "player",
    crit ? `暴击！你造成 ${amount} 点伤害` : `你造成 ${amount} 点伤害`,
    crit ? "crit" : "hit",
  );
  const d = derive(run.player);
  if (d.lifesteal > 0) {
    const healed = healRun(run, Math.round(amount * d.lifesteal));
    if (healed > 0) {
      pushBattleEvent(battle, "player", `血饮回复 ${healed} 点生命`, "heal");
    }
  }
}

function applyBurn(run: RunState, battle: BattleState): void {
  if (battle.burnTurns <= 0 || battle.status !== "active") return;
  const dmg = Math.max(2, Math.round(derive(run.player).atk * 0.25));
  battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
  battle.burnTurns -= 1;
  pushBattleEvent(battle, "player", `灼烧造成 ${dmg} 点伤害`, "status");
  if (battle.enemyHp <= 0) winBattle(run, battle);
}

function enemyStrike(run: RunState, battle: BattleState): void {
  if (battle.status !== "active") return;
  if (battle.traits.includes("enrage") && !battle.enraged && battle.enemyHp / battle.enemyMaxHp < 0.3) {
    battle.enraged = true;
    battle.enemyAtk = Math.round(battle.enemyAtk * 1.45);
    pushBattleEvent(battle, "enemy", "猎物被逼入绝境，攻击力飙升！", "status");
  }
  const d = derive(run.player);
  if (run.player.classId === "ranger" && rand(run) < 0.15) {
    pushBattleEvent(battle, "player", "你侧身闪开了攻击", "status");
    return;
  }
  const crit = rand(run) < 0.07;
  const heavy = battle.kind === "boss" && battle.round % 3 === 0;
  let amount = Math.max(1, battle.enemyAtk - d.def);
  if (heavy) amount = Math.round(amount * 1.65);
  if (crit) amount = Math.round(amount * 1.5);
  if (battle.bulwark) {
    amount = Math.max(1, Math.round(amount / 2));
    battle.bulwark = false;
  }
  if (battle.barrier > 0) {
    const absorbed = Math.min(battle.barrier, amount);
    battle.barrier -= absorbed;
    amount -= absorbed;
    pushBattleEvent(battle, "player", `灰烬护盾吸收 ${absorbed} 点伤害`, "heal");
  }
  if (amount <= 0) return;
  run.player.hp = Math.max(0, run.player.hp - amount);
  battle.lastHit = { side: "enemy", amount, crit, seq: battle.round };
  pushBattleEvent(
    battle,
    "enemy",
    heavy
      ? `${battle.name}发动重击！你受到 ${amount} 点伤害`
      : crit
        ? `暴击！你受到 ${amount} 点伤害`
        : `你受到 ${amount} 点伤害`,
    heavy || crit ? "crit" : "hit",
  );

  if (battle.traits.includes("lifesteal")) {
    const heal = Math.round(amount * 0.35);
    battle.enemyHp = Math.min(battle.enemyMaxHp, battle.enemyHp + heal);
    pushBattleEvent(battle, "enemy", `怨灵吸取了 ${heal} 点生命`, "heal");
  }

  if (battle.traits.includes("poison") && battle.poisonTurns === 0 && rand(run) < 0.4) {
    battle.poisonTurns = 3;
    pushBattleEvent(battle, "enemy", "你中毒了，持续 3 回合", "status");
  }

  if (d.thorns > 0) {
    const reflected = Math.max(1, Math.round(amount * d.thorns));
    battle.enemyHp = Math.max(0, battle.enemyHp - reflected);
    pushBattleEvent(battle, "player", `荆棘反弹 ${reflected} 点伤害`, "status");
    if (battle.enemyHp <= 0) {
      winBattle(run, battle);
      return;
    }
  }

  if (run.player.hp <= 0) {
    loseBattle(run, battle);
  }
}

function startBattle(run: RunState, tile: Tile): void {
  const monster = tile.monster;
  if (!monster) return;
  const battle: BattleState = {
    tileId: tile.id,
    kind: monster.kind,
    name: monster.name,
    title: monster.title,
    glyph: monster.glyph,
    level: monster.level,
    lore: monster.lore,
    enemyHp: monster.hp,
    enemyMaxHp: monster.hp,
    enemyAtk: monster.atk,
    enemyDef: monster.def,
    traits: monster.traits,
    bulwark: run.player.classId === "blade",
    barrier: run.player.classId === "warlock" ? Math.round(derive(run.player).maxHp * 0.18) : 0,
    poisonTurns: 0,
    burnTurns: 0,
    round: 1,
    status: "active",
    events: [],
    speed: 1,
    goldReward: monster.gold,
    keyReward: monster.kind === "elite" || monster.kind === "boss",
    isFinalBoss: monster.kind === "boss" && run.floor === 10,
    lastHit: null,
    enraged: false,
  };
  run.battle = battle;
  tile.revealed = true;
  run.pos = { x: tile.x, y: tile.y };
  pushBattleEvent(battle, "system", monster.lore, "info");
  addLog(run, `遭遇 ${monster.name}（Lv.${monster.level}）`, monster.kind === "boss" ? "epic" : "bad", monster.glyph);

  const d = derive(run.player);
  if (d.firstStrike) {
    pushBattleEvent(battle, "system", "深渊之眼先制发动！", "status");
    applyPlayerStrike(run, battle);
    if (battle.enemyHp <= 0) winBattle(run, battle);
  }
}

function winBattle(run: RunState, battle: BattleState): void {
  if (battle.status !== "active") return;
  battle.status = "won";
  pushBattleEvent(battle, "system", "猎物倒下了。", "win");

  const d = derive(run.player);
  const gold = Math.round(
    battle.goldReward * (1 + d.goldPct + run.modifier.goldPct) * (0.9 + rand(run) * 0.25),
  );
  run.player.gold += gold;
  addLog(run, `击败 ${battle.name}，获得 ${gold} 金币。`, "good", "coin");
  run.kills += 1;
  const tile = run.tiles.find((t) => t.id === battle.tileId);
  if (tile) tile.cleared = true;

  if (battle.kind === "elite") run.elites += 1;
  if (battle.keyReward) {
    run.player.keys += 1;
    addLog(run, "从战利品中找到了通往下一层的钥匙。", "good", "key");
  }

  if (d.healOnKill > 0) {
    const healed = healRun(run, Math.round(d.maxHp * d.healOnKill));
    if (healed > 0) addLog(run, `亡者低语回复 ${healed} 点生命。`, "good", "potion");
  }
  if (run.player.classId === "warlock") {
    const healed = healRun(run, Math.round(derive(run.player).maxHp * 0.12));
    if (healed > 0) addLog(run, `余烬回响回复 ${healed} 点生命。`, "good", "flame");
  }

  const dropChance = battle.kind === "boss" ? 1 : battle.kind === "elite" ? 0.85 : 0.32;
  if (rand(run) < dropChance) {
    equipIfBetter(run, rollItem(run.floor, d.rarityBoost, () => rand(run)));
  }

  if (battle.kind === "boss") {
    run.bossDown = true;
    if (run.floor === 10) {
      run.phase = "victory";
      addLog(run, "深渊领主倒下了。迷宫的呼吸声，第一次安静下来。", "epic", "crown");
      return;
    }
    const offer = rollRelicOffer(run, 3);
    run.relicOffer = offer.length ? offer : null;
    if (offer.length) {
      addLog(run, "屠夫的尸体下压着一件仍在发光的遗物。", "epic", "relic");
    }
  }
}

function loseBattle(run: RunState, battle: BattleState): void {
  if (battle.status !== "active") return;
  battle.status = "lost";
  run.player.hp = 0;
  run.phase = "dead";
  pushBattleEvent(battle, "system", "你的视野暗了下去。", "info");
  addLog(run, `${run.player.name} 倒在了第 ${run.floor} 层。`, "bad", "skull");
}

export function battleTick(run: RunState): void {
  const battle = run.battle;
  if (!battle || battle.status !== "active" || run.phase !== "explore") return;

  if (battle.poisonTurns > 0) {
    const poison = 3 + run.floor;
    run.player.hp = Math.max(0, run.player.hp - poison);
    battle.poisonTurns -= 1;
    pushBattleEvent(battle, "enemy", `毒素侵蚀，失去 ${poison} 点生命`, "status");
    if (run.player.hp <= 0) {
      loseBattle(run, battle);
      return;
    }
  }

  applyPlayerStrike(run, battle);
  if (battle.enemyHp <= 0) {
    winBattle(run, battle);
    return;
  }

  applyBurn(run, battle);
  if (battle.status !== "active") return;

  enemyStrike(run, battle);
  battle.round += 1;
}

export function castSkill(run: RunState): void {
  const battle = run.battle;
  if (!battle || battle.status !== "active" || run.phase !== "explore") return;
  const klass = CLASS_MAP[run.player.classId];
  const skill = klass.skill;
  if (run.player.mp < skill.mp) {
    addLog(run, "魔力不足，无法施放技能。", "bad", "staff");
    return;
  }
  run.player.mp -= skill.mp;
  const d = derive(run.player);
  const crit = Boolean(skill.alwaysCrit) || rand(run) < d.crit;
  const raw = Math.round(d.atk * skill.mult * (1 + d.skillPct));
  const base = skill.magic ? raw : Math.max(1, raw - battle.enemyDef);
  const amount = crit ? Math.round(base * critMultiplier(run.player)) : base;
  battle.enemyHp = Math.max(0, battle.enemyHp - amount);
  battle.lastHit = { side: "player", amount, crit, seq: battle.round };
  pushBattleEvent(
    battle,
    "player",
    `${skill.name}${crit ? "暴击" : ""}！造成 ${amount} 点伤害`,
    crit ? "crit" : "hit",
  );
  if (skill.burn) {
    battle.burnTurns = Math.max(battle.burnTurns, skill.burn);
  }
  if (run.player.classId === "warlock") {
    const healed = healRun(run, Math.round(derive(run.player).maxHp * 0.1));
    if (healed > 0) pushBattleEvent(battle, "player", `余烬回响回复 ${healed} 点生命`, "heal");
  }
  if (d.lifesteal > 0) {
    healRun(run, Math.round(amount * d.lifesteal));
  }
  if (battle.enemyHp <= 0) {
    winBattle(run, battle);
    return;
  }
  enemyStrike(run, battle);
  battle.round += 1;
}

export function drinkPotion(run: RunState): void {
  if (run.player.potions <= 0) {
    addLog(run, "药水已经用完了。", "bad", "potion");
    return;
  }
  run.player.potions -= 1;
  const d = derive(run.player);
  const amount = Math.round(d.maxHp * 0.4 * (1 + d.potionPct));
  const healed = healRun(run, amount);
  addLog(run, `饮下治疗药剂，回复 ${healed} 点生命。`, "good", "potion");
  if (run.battle && run.battle.status === "active") {
    pushBattleEvent(run.battle, "player", `药剂回复 ${healed} 点生命`, "heal");
    enemyStrike(run, run.battle);
    if (run.battle.status === "active") run.battle.round += 1;
  }
}

export function fleeBattle(run: RunState): void {
  const battle = run.battle;
  if (!battle || battle.status !== "active") return;
  if (battle.kind === "boss") {
    addLog(run, "悬赏目标封锁了退路，无法撤退。", "bad", "skull");
    return;
  }
  if (rand(run) < 0.55) {
    battle.status = "fled";
    addLog(run, "你退回阴影中，暂时脱离了战斗。", "info", "rune");
    return;
  }
  pushBattleEvent(battle, "system", "撤退失败！", "status");
  enemyStrike(run, battle);
  if (battle.status === "active") battle.round += 1;
}

/* ------------------------------------------------------------------ */
/* Shops, events, relics                                               */
/* ------------------------------------------------------------------ */

export function makeShop(floor: number): { items: ShopItem[] } {
  const items: ShopItem[] = [
    {
      id: "potion",
      name: "治疗药剂",
      desc: "回复 40% 最大生命",
      price: 36,
      glyph: "potion",
      sold: false,
      effect: { type: "potion", amount: 1 },
    },
    {
      id: "whetstone",
      name: "淬火石",
      desc: "永久 +3 攻击",
      price: 82 + floor * 8,
      glyph: "sword",
      sold: false,
      effect: { type: "atk", amount: 3 },
    },
    {
      id: "key",
      name: "猎人之钥",
      desc: "获得 1 把楼梯钥匙",
      price: 120,
      glyph: "key",
      sold: false,
      effect: { type: "key", amount: 1 },
    },
    {
      id: "charm",
      name: "秘银护符",
      desc: "最大生命 +18 并回复等量生命",
      price: 85,
      glyph: "relic",
      sold: false,
      effect: { type: "maxHp", amount: 18 },
    },
  ];
  return { items };
}

export function buyShopItem(run: RunState, id: string): void {
  const item = run.shop?.items.find((entry) => entry.id === id);
  if (!item || item.sold) return;
  if (run.player.gold < item.price) {
    addLog(run, "金币不够。深渊从不赊账。", "bad", "coin");
    return;
  }
  run.player.gold -= item.price;
  item.sold = true;
  switch (item.effect.type) {
    case "potion":
      run.player.potions += item.effect.amount;
      break;
    case "atk":
      run.player.baseAtk += item.effect.amount;
      break;
    case "key":
      run.player.keys += item.effect.amount;
      break;
    case "maxHp": {
      const before = derive(run.player).maxHp;
      run.player.baseMaxHp += item.effect.amount;
      run.player.hp += Math.max(0, derive(run.player).maxHp - before);
      break;
    }
    case "maxMp": {
      run.player.baseMaxMp += item.effect.amount;
      run.player.mp += item.effect.amount;
      break;
    }
  }
  addLog(run, `购入「${item.name}」。`, "good", item.glyph);
}

export function makeShrine(random: () => number = rnd): EventState {
  const source = SHRINES[Math.floor(random() * SHRINES.length)];
  const event: ShrineEvent = {
    ...source,
    options: source.options.map((option) => ({ ...option, effect: { ...option.effect } })),
  };
  return { event, resolved: false, result: "" };
}

export function applyEventOption(run: RunState, optionId: string): void {
  const state = run.event;
  if (!state || state.resolved) return;
  const option = state.event.options.find((entry) => entry.id === optionId);
  if (!option) return;
  const d = derive(run.player);
  const effect = option.effect;
  const notes: string[] = [];

  if (effect.gamble !== undefined) {
    if (effect.gamble > 0) {
      if (rand(run) < 0.65) {
        run.player.gold += effect.gamble;
        notes.push(`获得 ${effect.gamble} 金币`);
      } else {
        const loss = Math.round(d.maxHp * 0.18);
        run.player.hp = Math.max(1, run.player.hp - loss);
        notes.push(`损失 ${loss} 点生命`);
      }
    } else if (rand(run) < 0.5) {
      run.player.baseAtk += effect.atk ?? 7;
      notes.push(`攻击 +${effect.atk ?? 7}`);
    } else {
      run.player.baseAtk = Math.max(1, run.player.baseAtk - 2);
      notes.push("攻击 -2");
    }
  }

  if (effect.gold) {
    run.player.gold = Math.max(0, run.player.gold + effect.gold);
    notes.push(`${effect.gold > 0 ? "获得" : "失去"} ${Math.abs(effect.gold)} 金币`);
  }
  if (effect.hpPct) {
    if (effect.hpPct > 0) {
      const healed = healRun(run, Math.round(d.maxHp * effect.hpPct));
      notes.push(`回复 ${healed} 点生命`);
    } else {
      const loss = Math.round(d.maxHp * Math.abs(effect.hpPct));
      run.player.hp = Math.max(1, run.player.hp - loss);
      notes.push(`失去 ${loss} 点生命`);
    }
  }
  if (effect.mpPct) {
    const restored = restoreMp(run, d.maxMp * effect.mpPct);
    notes.push(`回复 ${restored} 点魔力`);
  }
  if (effect.atk) {
    run.player.baseAtk = Math.max(1, run.player.baseAtk + effect.atk);
    notes.push(`攻击 ${effect.atk > 0 ? "+" : ""}${effect.atk}`);
  }
  if (effect.maxHp) {
    const before = derive(run.player).maxHp;
    run.player.baseMaxHp = Math.max(10, run.player.baseMaxHp + effect.maxHp);
    const after = derive(run.player).maxHp;
    if (after > before) run.player.hp += after - before;
    notes.push(`最大生命 ${effect.maxHp > 0 ? "+" : ""}${effect.maxHp}`);
  }
  if (effect.maxMp) {
    run.player.baseMaxMp = Math.max(1, run.player.baseMaxMp + effect.maxMp);
    notes.push(`最大魔力 ${effect.maxMp > 0 ? "+" : ""}${effect.maxMp}`);
  }
  if (effect.crit) {
    run.player.baseCrit = clamp(run.player.baseCrit + effect.crit, 0, 0.75);
    notes.push(`暴击率 +${Math.round(effect.crit * 100)}%`);
  }

  state.resolved = true;
  state.result = notes.length ? notes.join("，") + "。" : "什么也没有发生。";
  addLog(run, `${state.event.title}：${state.result}`, option.tone === "bad" ? "bad" : "good", "shrine");
}

export function rollRelicOffer(run: RunState, count = 3): Relic[] {
  const owned = new Set(run.player.relics.map((relic) => relic.id));
  const pool = shuffle(RELICS.filter((relic) => !owned.has(relic.id)), () => rand(run));
  const offer = pool.slice(0, count);
  if (!offer.length) {
    // all relics owned: offer a heal instead
    healRun(run, derive(run.player).maxHp * 0.3);
    return [];
  }
  return offer;
}

export function takeRelic(run: RunState, relicId: string): void {
  const relic = RELICS.find((entry) => entry.id === relicId);
  if (!relic) return;
  if (run.player.relics.some((entry) => entry.id === relicId)) return;
  const before = derive(run.player).maxHp;
  run.player.relics.push(relic);
  const after = derive(run.player).maxHp;
  if (after > before) run.player.hp += after - before;
  addLog(run, `获得遗物「${relic.name}」：${relic.desc}`, "epic", relic.glyph);
  run.relicOffer = null;
  const relicTile = run.tiles.find((tile) => tile.kind === "relic" && tile.revealed && !tile.cleared);
  if (relicTile) relicTile.cleared = true;
  syncVitals(run.player);
}

/* ------------------------------------------------------------------ */
/* Exploration                                                         */
/* ------------------------------------------------------------------ */

function isAdjacent(run: RunState, x: number, y: number): boolean {
  return (
    run.tiles.some(
      (tile) => tile.revealed && Math.abs(tile.x - x) + Math.abs(tile.y - y) === 1,
    )
  );
}

function findTile(run: RunState, x: number, y: number): Tile | undefined {
  return run.tiles.find((tile) => tile.x === x && tile.y === y);
}

function openEmpty(run: RunState, tile: Tile): void {
  if (tile.gold) {
    const bonus = 1 + derive(run.player).goldPct + run.modifier.goldPct;
    const gold = Math.round(tile.gold * bonus);
    run.player.gold += gold;
    addLog(run, `${tile.flavor ?? "你在角落里翻找。"} 拾得 ${gold} 金币。`, "good", "coin");
  } else {
    addLog(run, tile.flavor ?? "这里什么也没有。", "info", "rune");
  }
}

export function revealTile(run: RunState, x: number, y: number): void {
  if (run.phase !== "explore" || run.battle || run.shop || run.event || run.relicOffer) return;
  const tile = findTile(run, x, y);
  if (!tile) return;

  if (tile.revealed) {
    if (tile.kind === "stairs") {
      descend(run);
      return;
    }
    if (tile.kind === "shop" && !tile.cleared) {
      run.shop = makeShop(run.floor);
      return;
    }
    if ((tile.kind === "monster" || tile.kind === "elite" || tile.kind === "boss") && !tile.cleared) {
      startBattle(run, tile);
      return;
    }
    return;
  }

  if (!isAdjacent(run, x, y)) {
    addLog(run, "只能从已经照亮的地方向外探索。", "info", "rune");
    return;
  }

  tile.revealed = true;
  run.pos = { x, y };
  run.turns += 1;

  switch (tile.kind) {
    case "empty":
      openEmpty(run, tile);
      break;
    case "trap": {
      const d = derive(run.player);
      const damage = Math.max(4, Math.round(d.maxHp * 0.09) - d.def);
      run.player.hp = Math.max(0, run.player.hp - damage);
      addLog(run, `锈蚀的刀刃从墙里弹出，你受到 ${damage} 点伤害。`, "bad", "trap");
      tile.cleared = true;
      if (run.player.hp <= 0) {
        run.phase = "dead";
        addLog(run, `${run.player.name} 倒在了第 ${run.floor} 层。`, "bad", "skull");
      }
      break;
    }
    case "fountain": {
      const healed = healRun(run, derive(run.player).maxHp * 0.35);
      const mp = restoreMp(run, derive(run.player).maxMp * 0.3);
      addLog(run, `幽光泉水没过手腕。回复 ${healed} 点生命、${mp} 点魔力。`, "good", "fountain");
      tile.cleared = true;
      break;
    }
    case "chest": {
      const bonus = 1 + derive(run.player).goldPct + run.modifier.goldPct;
      const gold = Math.round((tile.gold ?? 0) * bonus);
      run.player.gold += gold;
      addLog(run, `撬开尘封的宝箱，获得 ${gold} 金币。`, "good", "chest");
      if (rand(run) < 0.45) {
        equipIfBetter(run, rollItem(run.floor, derive(run.player).rarityBoost, () => rand(run)));
      }
      if (rand(run) < 0.3) {
        run.player.potions += 1;
        addLog(run, "箱底还有一瓶还能用的治疗药剂。", "good", "potion");
      }
      if (rand(run) < 0.25) {
        run.player.keys += 1;
        addLog(run, "一把青铜钥匙滚落到你脚边。", "good", "key");
      }
      tile.cleared = true;
      break;
    }
    case "shop": {
      run.shop = makeShop(run.floor);
      addLog(run, "一个没有影子的商人向你摊开手掌。", "info", "shop");
      break;
    }
    case "shrine": {
      run.event = makeShrine(() => rand(run));
      addLog(run, "低语从石缝里渗出来。", "info", "shrine");
      break;
    }
    case "relic": {
      const offer = rollRelicOffer(run, 3);
      run.relicOffer = offer.length ? offer : null;
      if (offer.length) {
        addLog(run, "一件远古遗物在石台上等待认领。", "epic", "relic");
      } else {
        addLog(run, "石台上空无一物，只留下一股温热的力量。", "good", "relic");
        tile.cleared = true;
      }
      break;
    }
    case "monster":
    case "elite":
    case "boss":
      startBattle(run, tile);
      break;
    case "stairs":
      addLog(run, "向下的楼梯。需要一把钥匙才能解开封印。", "info", "stairs");
      break;
    case "start":
      break;
  }
}

export function descend(run: RunState): void {
  if (run.phase !== "explore" || run.battle) return;
  if (run.player.keys < 1) {
    addLog(run, "楼梯被深渊封印，需要一把钥匙。", "bad", "key");
    return;
  }
  if ((run.floor === 5 || run.floor === 10) && !run.bossDown) {
    addLog(run, "悬赏目标的血还未流干，封印不会打开。", "bad", "skull");
    return;
  }
  if (run.floor >= 10) return;

  run.player.keys = 0;
  run.floor += 1;
  run.floorsCleared += 1;
  run.bossDown = false;
  run.tiles = generateFloor(run.floor, run.seed, run.modifier);
  run.pos = { ...START_POS };
  run.shop = null;
  run.event = null;
  run.relicOffer = null;

  const healed = healRun(run, derive(run.player).maxHp * 0.16);
  const mp = restoreMp(run, derive(run.player).maxMp * 0.25);
  const theme = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, run.floor - 1)];
  addLog(run, `钥匙转动，石阶向下延伸。进入第 ${run.floor} 层 · ${theme.name}。`, "system", "stairs");
  addLog(run, theme.hint, "info", "rune");
  if (healed || mp) addLog(run, `短暂休整：生命 +${healed}，魔力 +${mp}。`, "good", "fountain");
  if (run.floor === 5 || run.floor === 10) {
    addLog(run, "空气骤然变重。悬赏目标就在附近。", "epic", "skull");
  }
}

/* ------------------------------------------------------------------ */
/* Reducer                                                             */
/* ------------------------------------------------------------------ */

const NOT_RECORDED = new Set<Action["type"]>([
  "START",
  "SET_SPEED",
  "RETURN_CAMP",
  "SPEND_TALENT",
  "SET_NAME",
  "SET_CLASS",
  "TOGGLE_MUTE",
  "SYNC_META",
]);

function cloneRunFor(state: GameState, action: Action): RunState {
  const run = structuredClone(state.run as RunState);
  if (!NOT_RECORDED.has(action.type)) {
    run.actions.push(structuredClone(action));
  }
  return run;
}

function finishIfNeeded(run: RunState, meta: MetaState): MetaState {
  if (run.phase === "explore" || run.endedAt) return meta;
  run.endedAt = Date.now();
  run.score = scoreOf(run);
  return finalizeRun(meta, run, run.phase === "victory");
}

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "START": {
      const run = createRun({
        classId: action.classId,
        name: action.name,
        seed: action.seed,
        seedLabel: action.seedLabel,
        chainSource: action.chainSource,
        address: action.address,
        modifier: action.modifier,
        meta: state.meta,
      });
      return {
        screen: "run",
        run,
        meta: { ...state.meta, hunterName: run.player.name, lastClass: action.classId },
      };
    }

    case "REVEAL": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      revealTile(run, action.x, action.y);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "DESCEND": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      descend(run);
      return { ...state, run };
    }

    case "TICK": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      battleTick(run);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "SKILL": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      castSkill(run);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "POTION": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      drinkPotion(run);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "FLEE": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      fleeBattle(run);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "CLOSE_BATTLE": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      run.battle = null;
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "SET_SPEED": {
      if (!state.run?.battle) return state;
      const run = cloneRunFor(state, action);
      if (run.battle) run.battle.speed = action.speed;
      return { ...state, run };
    }

    case "SHOP_BUY": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      buyShopItem(run, action.id);
      return { ...state, run };
    }

    case "CLOSE_SHOP": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      run.shop = null;
      const tile = run.tiles.find((t) => t.kind === "shop" && t.revealed);
      if (tile) tile.cleared = true;
      return { ...state, run };
    }

    case "EVENT_CHOOSE": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      applyEventOption(run, action.optionId);
      return { ...state, run, meta: finishIfNeeded(run, state.meta) };
    }

    case "CLOSE_EVENT": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      run.event = null;
      const tile = run.tiles.find((t) => t.kind === "shrine" && t.revealed);
      if (tile) tile.cleared = true;
      return { ...state, run };
    }

    case "PICK_RELIC": {
      if (!state.run) return state;
      const run = cloneRunFor(state, action);
      takeRelic(run, action.relicId);
      return { ...state, run };
    }

    case "RETURN_CAMP": {
      return { ...state, screen: "title", run: null };
    }

    case "SPEND_TALENT": {
      const current = state.meta.talents[action.talent];
      if (current >= 5) return state;
      const cost = current + 1;
      if (state.meta.marks < cost) return state;
      return {
        ...state,
        meta: {
          ...state.meta,
          marks: state.meta.marks - cost,
          talents: { ...state.meta.talents, [action.talent]: current + 1 },
        },
      };
    }

    case "SET_NAME": {
      return { ...state, meta: { ...state.meta, hunterName: action.name.slice(0, 16) } };
    }

    case "SET_CLASS": {
      return { ...state, meta: { ...state.meta, lastClass: action.classId } };
    }

    case "TOGGLE_MUTE": {
      return { ...state, meta: { ...state.meta, muted: !state.meta.muted } };
    }

    case "SYNC_META": {
      return { ...state, meta: action.meta };
    }

    default:
      return state;
  }
}
