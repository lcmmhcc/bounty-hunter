import { genFloor, TILE_CHEST, TILE_EGG, TILE_START, TILE_STAIRS, type MoveMonster } from "./moveMap";
import type { ClassId, Glyph } from "./types";

export type DungeonId = "abyss" | "stone" | "pirate";
export type RunPhase = "explore" | "victory" | "defeat";
export type DamageType = "physical" | "magic" | "true";
export type MonsterKind = "normal" | "ranged" | "elite" | "boss";
export type TileKind = "start" | "empty" | "monster" | "chest" | "stairs" | "egg";
export type ScrollId = "fire" | "frost" | "heal" | "ward";
export type TalentId =
  | "power" | "vitality" | "focus" | "guard" | "precision" | "alchemy"
  | "power2" | "vitality2" | "focus2";
export type GearSlot = "weapon" | "armor" | "trinket";

export interface TempGear {
  id: string;
  name: string;
  slot: GearSlot;
  desc: string;
  atk?: number;
  mag?: number;
  hp?: number;
  physRes?: number;
  magicRes?: number;
  maxMp?: number;
  /** Crit in basis points. */
  crit: number;
}

/**
 * Temporary gear, two templates per slot. The pair is positional: `applyGear`
 * reads `TEMP_GEAR[slot][template]` and stores `template + 1` in `player.gear`, so
 * 0 means "slot empty". `run_map::drop_gear` rolls the same slot and template.
 */
export const TEMP_GEAR: TempGear[][] = [
  [
    { id: "rusty-blade", name: "锈蚀短刃", slot: "weapon", desc: "攻击 +3", atk: 3, crit: 0 },
    { id: "ember-edge", name: "余烬锋刃", slot: "weapon", desc: "攻击 +5，暴击 +2%", atk: 5, crit: 200 },
  ],
  [
    { id: "scrap-plate", name: "拼接甲片", slot: "armor", desc: "最大生命 +10，物抗 +3%", hp: 10, physRes: 3, crit: 0 },
    { id: "shadow-cloak", name: "影纹斗篷", slot: "armor", desc: "魔抗 +4%", magicRes: 4, crit: 0 },
  ],
  [
    { id: "bone-charm", name: "骨制护符", slot: "trinket", desc: "暴击 +3%", crit: 300 },
    { id: "mana-orb", name: "微光法珠", slot: "trinket", desc: "魔力 +3，最大魔力 +4", mag: 3, maxMp: 4, crit: 0 },
  ],
];

export interface TurnSkill {
  id: string;
  name: string;
  mp: number;
  desc: string;
  kind: "damage" | "aoe" | "heal" | "shield" | "control";
  mult: number;
  damageType: DamageType;
  alwaysCrit?: boolean;
  burn?: number;
  stun?: number;
}

export interface TurnClass {
  id: ClassId;
  name: string;
  en: string;
  glyph: Glyph;
  tagline: string;
  hp: number;
  mp: number;
  atk: number;
  mag: number;
  /** Crit chance in basis points; shares the unit with `RunMap.crit`. */
  crit: number;
  physRes: number;
  magicRes: number;
  passive: string;
  skills: TurnSkill[];
  color: string;
}

export interface TurnMonster {
  id: string;
  name: string;
  glyph: Glyph;
  kind: MonsterKind;
  hp: number;
  maxHp: number;
  atk: number;
  physRes: number;
  magicRes: number;
  interval: number;
  nextTurn: number;
  counterRate: number;
  attackType: DamageType;
  hasKey: boolean;
  stunned: number;
  /** 焚魂 stacks; each tick is 6% of the monster's max HP. */
  burn: number;
  active: boolean;
  alive: boolean;
  lore: string;
}

export interface TurnTile {
  index: number;
  x: number;
  y: number;
  kind: TileKind;
  revealed: boolean;
  monsterId?: string;
  gold?: number;
  potion?: boolean;
  flavor: string;
}

export interface ScrollDef {
  id: ScrollId;
  name: string;
  desc: string;
  kind: "damage" | "heal" | "shield";
  mult: number;
  mp: number;
  damageType: DamageType;
}

export const SCROLLS: Record<ScrollId, ScrollDef> = {
  fire: { id: "fire", name: "火球卷轴", desc: "魔法 1.6×，造成魔法伤害。", kind: "damage", mult: 1.6, mp: 6, damageType: "magic" },
  frost: { id: "frost", name: "冰锥卷轴", desc: "魔法 1.2×，冻结 1 次行动。", kind: "damage", mult: 1.2, mp: 6, damageType: "magic" },
  heal: { id: "heal", name: "治疗卷轴", desc: "恢复 35% 最大生命。", kind: "heal", mult: 0.35, mp: 4, damageType: "true" },
  ward: { id: "ward", name: "护盾卷轴", desc: "获得 25% 最大生命护盾。", kind: "shield", mult: 0.25, mp: 4, damageType: "true" },
};

/**
 * Six base cards plus three upgrades. The pool never runs dry: by the sixth pick
 * there are always at least three legal options (unpicked base cards or upgrades
 * of cards already taken), which is what C6 settles.
 */
export interface TalentEffect {
  atk?: number;
  mag?: number;
  maxHp?: number;
  maxMp?: number;
  /** Crit in basis points, same unit as `RunMap.crit`. */
  crit?: number;
  physRes?: number;
  magicRes?: number;
}

export interface TalentDef {
  id: TalentId;
  name: string;
  desc: string;
  /** The card id on chain (`run_map::TALENT_*`). */
  index: number;
  /** Upgrade cards only appear once the base card named here has been taken. */
  upgradeOf?: TalentId;
  effect: TalentEffect;
}

export const TALENTS: Record<TalentId, TalentDef> = {
  power: { id: "power", index: 0, name: "猎杀本能", desc: "攻击 +2，魔力 +2。", effect: { atk: 2, mag: 2 } },
  vitality: { id: "vitality", index: 1, name: "深渊体魄", desc: "最大生命 +18，并回复等量生命。", effect: { maxHp: 18 } },
  focus: { id: "focus", index: 2, name: "灵能回路", desc: "最大魔力 +10，并回复等量魔力。", effect: { maxMp: 10 } },
  guard: { id: "guard", index: 3, name: "守势训练", desc: "物抗 +3%，魔抗 +3%。", effect: { physRes: 3, magicRes: 3 } },
  precision: { id: "precision", index: 4, name: "致命直觉", desc: "暴击 +4%。", effect: { crit: 400 } },
  alchemy: { id: "alchemy", index: 5, name: "炼金配比", desc: "药剂与治疗卷轴效果 +10%。", effect: {} },
  power2: { id: "power2", index: 6, name: "猎杀本能·精", desc: "猎杀本能再 +1 攻 +1 魔。", upgradeOf: "power", effect: { atk: 1, mag: 1 } },
  vitality2: { id: "vitality2", index: 7, name: "深渊体魄·精", desc: "深渊体魄再 +10 最大生命。", upgradeOf: "vitality", effect: { maxHp: 10 } },
  focus2: { id: "focus2", index: 8, name: "灵能回路·精", desc: "灵能回路再 +6 最大魔力。", upgradeOf: "focus", effect: { maxMp: 6 } },
};

/** Card id -> card, for replaying a Move action that only carries the id. */
export const TALENT_BY_INDEX: TalentDef[] = Object.values(TALENTS);

export interface TurnLog {
  id: number;
  text: string;
  tone: "info" | "good" | "bad" | "epic" | "system";
}

export type TurnAction =
  | { kind: "reveal"; index: number }
  | { kind: "attack"; target: string }
  | { kind: "skill"; index: number; target: string | null }
  | { kind: "scroll"; index: number; scroll: ScrollId }
  | { kind: "potion" }
  | { kind: "descend" }
  | { kind: "talent"; id: TalentId }
  | { kind: "shop"; index: number }
  | { kind: "select"; target: string };

export interface TurnPlayer {
  classId: ClassId;
  name: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  mag: number;
  crit: number;
  physRes: number;
  magicRes: number;
  gold: number;
  potions: number;
  keys: number;
  shield: number;
  basicCount: number;
  passiveUsed: boolean;
  scrolls: ScrollId[];
  talents: TalentId[];
  /** `gear[slot]` is the template id + 1; 0 is an empty slot. */
  gear: [number, number, number, number];
}

export interface TurnRun {
  seed: number;
  rng: number;
  floor: number;
  turn: number;
  dungeon: DungeonId;
  player: TurnPlayer;
  tiles: TurnTile[];
  monsters: Record<string, TurnMonster>;
  selectedId: string | null;
  phase: RunPhase;
  log: TurnLog[];
  bossArena: boolean;
  eliteArena: boolean;
  pendingTalent: boolean;
  /**
   * The three cards offered while `pendingTalent` is set. They are not stored
   * state: `talentOptions` re-derives them from the run rng at the moment the
   * floor starts, exactly like `run_map` does, so the offer is identical on chain.
   */
  talentOptions: TalentId[];
  bossAffixes: string[];
  bossVariant: string;
  shopBought: number[];
  actions: TurnAction[];
  /** Crit counter for the counterattack damage, reset by loot drops. */
  heat: number;
  /** Monsters killed during the whole run (`RunMap.kills`). */
  kills: number;
}

export const DUNGEONS: Record<DungeonId, { id: DungeonId; name: string; boss: string; desc: string; color: string }> = {
  abyss: { id: "abyss", name: "深渊王座", boss: "深渊领主·瓦洛斯", desc: "魔法、腐蚀、召唤。魔抗高，考验爆发。", color: "#a487d8" },
  stone: { id: "stone", name: "裂石王座", boss: "山岳之母·瑟拉", desc: "物理、护盾、地震。物抗高，考验破甲。", color: "#c9a36a" },
  pirate: { id: "pirate", name: "血帆海湾", boss: "血帆霸主·德雷克", desc: "混合、召唤、炮击。节奏快，考验清场。", color: "#6fb2a6" },
};

export const CLASSES: Record<ClassId, TurnClass> = {
  blade: {
    id: "blade", name: "铁誓剑士", en: "IRONSWORN", glyph: "sword",
    tagline: "以血为誓，以剑为墙", hp: 136, mp: 32, atk: 17, mag: 8, crit: 800,
    physRes: 10, magicRes: 5,
    passive: "不屈之躯：每层第一次低于 35% 生命时，获得 25% 最大生命护盾。",
    color: "#d8a453",
    skills: [
      { id: "cleave", name: "裂空斩", mp: 12, desc: "物理 2.2×，自身物抗 +15% 1 回合。", kind: "damage", mult: 2.2, damageType: "physical" },
      { id: "shieldbash", name: "盾击", mp: 8, desc: "物理 1.0×，眩晕 1 次行动。", kind: "control", mult: 1, damageType: "physical", stun: 1 },
    ],
  },
  ranger: {
    id: "ranger", name: "夜行游侠", en: "NIGHTSTALKER", glyph: "bow",
    tagline: "猎物从不知道箭从何来", hp: 110, mp: 38, atk: 14, mag: 10, crit: 2000,
    physRes: 6, magicRes: 5,
    passive: "猎手直觉：每第 3 次普通攻击必定暴击。",
    color: "#6fb2a6",
    skills: [
      { id: "pierce", name: "穿心箭", mp: 10, desc: "物理 1.8×，必定暴击。", kind: "damage", mult: 1.8, damageType: "physical", alwaysCrit: true },
      { id: "rain", name: "箭雨", mp: 16, desc: "物理 1.2×，命中全部已翻开怪物。", kind: "aoe", mult: 1.2, damageType: "physical" },
    ],
  },
  warlock: {
    id: "warlock", name: "灰烬术士", en: "ASHBOUND", glyph: "staff",
    tagline: "烧尽一切，包括自己", hp: 106, mp: 66, atk: 12, mag: 18, crit: 1000,
    physRes: 4, magicRes: 10,
    passive: "余烬回响：每次施放主动技能后获得 10% 最大生命护盾。",
    color: "#a487d8",
    skills: [
      { id: "immolate", name: "焚魂", mp: 12, desc: "魔法 2.2×，灼烧 3 回合（真实）。", kind: "damage", mult: 2.2, damageType: "magic", burn: 3 },
      { id: "frost", name: "冰封", mp: 12, desc: "魔法 1.2×，冻结 1 次行动。", kind: "control", mult: 1.2, damageType: "magic", stun: 1 },
    ],
  },
};

const NORMAL_NAMES = ["腐化黏菌", "穴居蝠", "豺狼人斥候", "骷髅矿工", "织网幼蛛", "游荡怨灵", "石肤魔像", "灰烬小鬼"];
const NORMAL_GLYPHS: Glyph[] = ["slime", "bat", "claw", "skull", "spider", "ghost", "golem", "flame"];
const ELITE_NAMES = ["裂牙狼王", "烛火监工", "潮汐守卫", "碎石魔像", "腐翼女巫", "铁钩船长", "灰烬执事", "深渊猎犬", "无面矿工", "枯木守卫"];
const ELITE_GLYPHS: Glyph[] = ["wolf", "flame", "eye", "golem", "ghost", "claw", "skull", "wolf", "golem", "spider"];
export const BOSS_VARIANTS: Record<DungeonId, { id: string; name: string; desc: string }[]> = {
  abyss: [
    { id: "rift", name: "裂隙震荡", desc: "特殊技造成额外魔法伤害。" },
    { id: "drain", name: "生命虹吸", desc: "特殊技命中时回复自身生命。" },
  ],
  stone: [
    { id: "quake", name: "山崩", desc: "特殊技造成高额物理伤害。" },
    { id: "ward", name: "岩壁", desc: "特殊技命中后获得护盾。" },
  ],
  pirate: [
    { id: "barrage", name: "炮击", desc: "特殊技造成高额物理伤害。" },
    { id: "powder", name: "火药", desc: "特殊技命中后点燃灼烧。" },
  ],
};

/** Boss affixes, indexed to match `run_map::boss_affixes` bit positions. */
export const BOSS_AFFIXES: { id: string; name: string; desc: string; applied: boolean }[] = [
  { id: "enrage", name: "狂暴提前", desc: "40% 血进入狂暴（单阶段暂不生效）", applied: false },
  { id: "summon", name: "召唤强化", desc: "召唤物 HP/ATK +20%（无召唤物，暂不生效）", applied: false },
  { id: "shieldcore", name: "护盾核心", desc: "每阶段开始获得护盾（单阶段暂不生效）", applied: false },
  { id: "corrosion", name: "腐蚀领域", desc: "玩家治疗 -20%", applied: true },
  { id: "counter", name: "反击强化", desc: "反击伤害 +10%", applied: true },
  { id: "element", name: "元素亲和", desc: "物抗 +15%、魔抗 -10%", applied: true },
  { id: "bloodthirst", name: "嗜血", desc: "击杀召唤物回血（无召唤物，暂不生效）", applied: false },
  { id: "pressure", name: "时间压力", desc: "第 2 阶段特殊技更快（单阶段暂不生效）", applied: false },
];

/** Two distinct affixes from the same seed-derived stream `run_map` uses. */
export function rollBossAffixes(seed: number): number[] {
  const raw = floorSeed(seed, 201);
  const first = raw % 8;
  let second = Math.floor(raw / 8) % 8;
  while (second === first) second = (second + 1) % 8;
  return [first, second];
}

function floorSeed(seed: number, floor: number): number {
  let h = (seed ^ Math.imul(floor, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

// All in-run randomness runs through this one LCG, in exactly the order
// `run_map` draws (MOVE_REPLAY_ARCHITECTURE §6.2). A draw added on one side only
// makes the on-chain replay abort or diverge, which `npm run replay:chain` catches.
function next(run: TurnRun): number {
  run.rng = (Math.imul(run.rng, 1664525) + 1013904223) >>> 0;
  return run.rng / 4294967296;
}

/**
 * `pick(10000) < bps`; the chain compares the raw u32 modulo, which is the same
 * partition for every threshold that is not zero or full.
 */
export function rollBps(run: TurnRun, bps: number): boolean {
  if (bps <= 0) return false;
  if (bps >= 10000) return true;
  run.rng = (Math.imul(run.rng, 1664525) + 1013904223) >>> 0;
  return run.rng % 10000 < bps * 1;
}

function pick(run: TurnRun, len: number): number {
  return Math.floor(next(run) * len);
}

/** `damage(raw, res)` from `run_map`: floored, never below 1. */
function damage(raw: number, res: number): number {
  return Math.max(1, Math.floor((raw * (100 - Math.max(0, Math.min(100, res)))) / 100));
}

export function log(run: TurnRun, text: string, tone: TurnLog["tone"] = "info") {
  run.log = [{ id: run.log.length + 1, text, tone }, ...run.log].slice(0, 40);
}

/**
 * Stats come straight from `genFloor` (i.e. from `run_map::create_tiles`); the
 * name and glyph are presentation and the only thing drawn here.
 */
function makeMonster(run: TurnRun, stat: MoveMonster, floor: number, index: number, hasKey: boolean, kind: MonsterKind): TurnMonster {
  const elite = kind === "elite";
  const eliteIndex = kind === "normal" || kind === "ranged" ? -1 : pick(run, ELITE_NAMES.length);
  const flavor = kind === "boss" ? -1 : kind === "normal" || kind === "ranged" ? (floor + index) % NORMAL_NAMES.length : eliteIndex;
  const name = kind === "boss" ? "深渊领主·瓦洛斯" : elite ? `${ELITE_NAMES[flavor]}（精英）` : NORMAL_NAMES[flavor];
  const glyph: Glyph = kind === "boss" ? "crown" : elite ? ELITE_GLYPHS[flavor] : NORMAL_GLYPHS[flavor];
  return {
    id: `m-${floor}-${index}`,
    name,
    glyph,
    kind,
    hp: stat.hp,
    maxHp: stat.maxHp,
    atk: stat.atk,
    physRes: stat.physRes,
    magicRes: stat.magicRes,
    interval: stat.interval,
    nextTurn: 0,
    counterRate: stat.kind === 2 ? 75 : 55,
    attackType: stat.attackType === 1 ? "magic" : "physical",
    hasKey,
    stunned: 0,
    burn: 0,
    active: false,
    alive: true,
    lore: kind === "elite" ? "它守着这一层的钥匙。" : "深渊里最常见的东西。",
  };
}

const TILE_FLAVOR: Partial<Record<TileKind, string>> = {
  start: "你从这里进入深渊。",
  stairs: "向下的石阶。需要钥匙才能打开。",
  chest: "一只上锁的箱子。",
  egg: "墙缝里有什么东西在发光。",
};

/**
 * Board for a floor. The layout comes from the Move generator, run off the same
 * rng stream the chain uses (`run_map::create_tiles` reseeds from `(seed, floor)`
 * and draws from `run.rng`), so tile and monster indices and every later roll
 * line up.
 */
function createTiles(run: TurnRun, floor: number): TurnTile[] {
  const layout = genFloor(run.seed, floor);
  run.rng = layout.rng;
  const tiles: TurnTile[] = layout.tiles.map((t) => {
    const kind: TileKind = t.kind === TILE_START ? "start"
      : t.kind === TILE_STAIRS ? "stairs"
      : t.kind === TILE_CHEST ? "chest"
      : t.kind === TILE_EGG ? "egg"
      : "empty";
    return {
      index: t.index,
      x: t.index % 5,
      y: Math.floor(t.index / 5),
      kind,
      revealed: t.revealed,
      flavor: TILE_FLAVOR[kind] ?? "",
      ...(t.gold ? { gold: t.gold } : {}),
    };
  });

  for (const mt of layout.monsters) {
    const tile = tiles.find((t) => layout.tiles[t.index].monster === mt.index);
    if (!tile) continue;
    const kind: MonsterKind = mt.kind === 2 ? "elite" : mt.kind === 1 ? "ranged" : "normal";
    const monster = makeMonster(run, mt, floor, mt.index, mt.hasKey, kind);
    run.monsters[monster.id] = monster;
    tile.kind = "monster";
    tile.monsterId = monster.id;
    tile.flavor = monster.lore;
  }
  return tiles;
}

function createEliteArena(run: TurnRun): void {
  run.bossArena = false;
  run.eliteArena = true;
  run.tiles = [];
  run.monsters = {};
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + Math.round(run.player.maxHp * 0.25));
  run.player.potions += 1;
  const elite = makeMonster(run, { index: 0, hp: 180, maxHp: 180, atk: 28, physRes: 35, magicRes: 15, kind: 2, hasKey: false, interval: 3, counterRate: 75, attackType: 0 }, 10, 0, false, "elite");
  elite.active = true;
  elite.nextTurn = 3;
  run.monsters[elite.id] = elite;
  run.selectedId = elite.id;
  log(run, `${elite.name} 挡住了通往第 11 层的路。`, "epic");
}

function createBossArena(run: TurnRun): void {
  const dungeon = DUNGEONS[run.dungeon];
  run.bossArena = true;
  run.eliteArena = false;
  run.tiles = [];
  run.monsters = {};
  run.player.hp = run.player.maxHp;
  run.player.potions += 1;
  let physRes = 25;
  let magicRes = 20;
  if (run.bossAffixes.includes("element")) {
    physRes += 15;
    magicRes -= 10;
  }
  const variants = BOSS_VARIANTS[run.dungeon];
  run.bossVariant = variants[0].id;
  const boss = makeMonster(run, { index: 0, hp: 520, maxHp: 520, atk: 34, physRes, magicRes, kind: 3, hasKey: false, interval: 3, counterRate: 100, attackType: 1 }, 20, 0, false, "boss");
  boss.active = true;
  boss.nextTurn = 3;
  run.monsters[boss.id] = boss;
  run.selectedId = "boss";
  const affixNames = BOSS_AFFIXES.filter((a) => run.bossAffixes.includes(a.id)).map((a) => a.name).join(" / ");
  log(run, `${dungeon.boss} 出现在你面前。词条：${affixNames}；技能：${variants[0].name}。`, "epic");
}

export interface EquipmentBonus {
  atk?: number;
  mag?: number;
  maxHp?: number;
  crit?: number;
  physRes?: number;
  magicRes?: number;
}

export function startRun(classId: ClassId, dungeon: DungeonId, seed = Date.now(), bonus: EquipmentBonus = {}): TurnRun {
  const klass = CLASSES[classId];
  const affixIds = rollBossAffixes(seed).map((bit) => BOSS_AFFIXES[bit].id);
  const run: TurnRun = {
    seed,
    rng: floorSeed(seed, 1),
    floor: 1,
    turn: 0,
    dungeon,
    player: {
      classId, name: "无名猎人", hp: klass.hp, maxHp: klass.hp, mp: klass.mp, maxMp: klass.mp,
      atk: klass.atk, mag: klass.mag, crit: klass.crit, physRes: klass.physRes, magicRes: klass.magicRes,
      gold: 40, potions: 3, keys: 0, shield: 0, basicCount: 0, passiveUsed: false, scrolls: [], talents: [], gear: [0, 0, 0, 0],
    },
    tiles: [],
    monsters: {},
    selectedId: null,
    phase: "explore",
    log: [],
    bossArena: false,
    eliteArena: false,
    pendingTalent: false,
    talentOptions: [],
    bossAffixes: affixIds,
    bossVariant: "",
    shopBought: [],
    actions: [],
    heat: 0,
    kills: 0,
  };
  run.player.atk += bonus.atk ?? 0;
  run.player.mag += bonus.mag ?? 0;
  run.player.maxHp += bonus.maxHp ?? 0;
  run.player.hp = run.player.maxHp;
  run.player.crit += bonus.crit ?? 0;
  run.player.physRes += bonus.physRes ?? 0;
  run.player.magicRes += bonus.magicRes ?? 0;
  run.tiles = createTiles(run, 1);
  log(run, "无名猎人踏入深渊。第 10 层有精英，第 20 层是目标 Boss。", "system");
  const rollNames = BOSS_AFFIXES.filter((a) => run.bossAffixes.includes(a.id)).map((a) => a.name).join(" / ");
  log(run, `本局 Boss 词条：${rollNames}。`, "info");
  return run;
}

function clone(run: TurnRun): TurnRun {
  return {
    ...run,
    player: { ...run.player, scrolls: [...run.player.scrolls], talents: [...run.player.talents], gear: [...run.player.gear] as TurnPlayer["gear"] },
    tiles: run.tiles.map((t) => ({ ...t })),
    monsters: Object.fromEntries(Object.entries(run.monsters).map(([id, m]) => [id, { ...m }])),
    log: [...run.log],
    talentOptions: [...run.talentOptions],
    bossAffixes: [...run.bossAffixes],
    bossVariant: run.bossVariant,
    shopBought: [...run.shopBought],
    actions: [...run.actions],
  };
}

/** 炼金配比：每张炼金卡让药剂与治疗卷轴效果 +10%（`potion_scale` in Move）。 */
export function potionScale(run: TurnRun): number {
  return run.player.talents.includes("alchemy") ? 1.1 : 1;
}

/** 腐蚀领域：本局所有治疗 -20%。 */
export function healScale(run: TurnRun): number {
  return run.bossAffixes.includes("corrosion") ? 0.8 : 1;
}

export function isBlocked(run: TurnRun, x: number, y: number): boolean {
  return Object.values(run.monsters).some((m) => {
    if (!m.alive) return false;
    const tile = run.tiles.find((t) => t.monsterId === m.id);
    // Fog of war: only a revealed living monster seals adjacent tiles.
    if (!tile || !tile.revealed) return false;
    return Math.max(Math.abs(tile.x - x), Math.abs(tile.y - y)) === 1;
  });
}

function hasRevealedNeighbor(run: TurnRun, tile: TurnTile): boolean {
  return run.tiles.some((t) => t.revealed && Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y) === 1);
}

export function canReveal(run: TurnRun, tile: TurnTile): boolean {
  if (tile.revealed || !hasRevealedNeighbor(run, tile)) return false;
  return !isBlocked(run, tile.x, tile.y);
}

function damagePlayer(run: TurnRun, raw: number, type: DamageType): boolean {
  const p = run.player;
  const res = type === "magic" ? p.magicRes : type === "physical" ? p.physRes : 0;
  let dmg = damage(raw, res);
  if (p.shield > 0) {
    const absorbed = Math.min(p.shield, dmg);
    p.shield -= absorbed;
    dmg -= absorbed;
  }
  p.hp = Math.max(0, p.hp - dmg);
  log(run, `造成 ${dmg} 点${type === "magic" ? "魔法" : "物理"}伤害。`, "bad");
  if (p.hp <= 0) {
    run.phase = "defeat";
    return false;
  }
  // The blade passive is checked after the killing blow, so it cannot save you.
  if (p.classId === "blade" && !p.passiveUsed && p.hp * 100 < p.maxHp * 35) {
    p.passiveUsed = true;
    p.shield += Math.round(p.maxHp * 0.25);
    log(run, "不屈之躯触发：获得护盾。", "good");
  }
  return true;
}

/** End of an action: burn ticks, then ranged/elite/boss attacks, then passives. */
function advanceTurn(run: TurnRun) {
  if (run.phase !== "explore") return;
  run.turn += 1;
  if (run.player.classId === "warlock") run.player.mp = Math.min(run.player.maxMp, run.player.mp + 1);
  for (const m of Object.values(run.monsters)) {
    if (m.burn > 0 && m.alive) {
      const burn = Math.floor((m.maxHp * 6) / 100);
      m.hp = Math.max(0, m.hp - burn);
      m.burn -= 1;
      log(run, `${m.name} 受到 ${burn} 点灼烧伤害。`, "good");
      if (m.hp <= 0) killMonster(run, m);
    }
    if (!m.alive || !m.active || m.kind === "normal") continue;
    if (run.turn < m.nextTurn) continue;
    const special = m.kind === "boss" && run.turn % 3 === 0;
    const alive = damagePlayer(run, special ? m.atk * 2.1 : m.atk, m.attackType);
    log(run, `${m.name} ${special ? "释放特殊技" : "出手"}。`, special ? "epic" : "bad");
    m.nextTurn = run.turn + (m.kind === "boss" ? 3 : 2);
    if (!alive) return;
  }
}

/**
 * Apply temporary gear, mirroring `run_map::apply_gear`. Slot and template were
 * already drawn by the caller, because the draw order is part of the replay.
 */
function applyGear(run: TurnRun, slot: number, template: number): void {
  const gear = TEMP_GEAR[slot][template];
  if (!gear) return;
  const p = run.player;
  p.gear[slot as 0 | 1 | 2] = template + 1;
  p.atk += gear.atk ?? 0;
  p.mag += gear.mag ?? 0;
  p.maxHp += gear.hp ?? 0;
  if (gear.hp) p.hp += gear.hp;
  p.physRes += gear.physRes ?? 0;
  p.magicRes += gear.magicRes ?? 0;
  if (gear.maxMp) {
    p.maxMp += gear.maxMp;
    p.mp = Math.min(p.maxMp, p.mp + gear.maxMp);
  }
  p.crit += gear.crit;
  log(run, `装备 ${gear.name}（${gear.desc}）。`, "good");
}

/** Scroll templates in `run_map::scroll_stats` order; the shop rotates through them. */
const SCROLL_ORDER: ScrollId[] = ["fire", "frost", "heal", "ward"];

/**
 * Elite/boss loot, mirroring `run_map::drop_gear`: the counter is reset, then the
 * slot, the template and the scroll chance are drawn in that order regardless of
 * whether the slot happens to be full.
 */
function dropGear(run: TurnRun): void {
  run.heat = 0;
  const slot = pick(run, 3);
  if (!run.player.gear[slot]) applyGear(run, slot, pick(run, 2));
  if (rollBps(run, 5000) && run.player.scrolls.length < 4) {
    const scroll = pick(run, 4);
    run.player.scrolls.push(SCROLL_ORDER[scroll]);
    log(run, `拾得 ${SCROLLS[SCROLL_ORDER[scroll]].name}。`, "good");
  }
}

function killMonster(run: TurnRun, m: TurnMonster) {
  m.alive = false;
  m.hp = 0;
  run.kills += 1;
  // `run_map::kill_monster` drops the selection, so the client does too.
  if (run.selectedId === m.id) run.selectedId = null;
  const tile = run.tiles.find((t) => t.monsterId === m.id);
  if (tile) tile.flavor = `${m.name} 已倒下。`;
  if (m.hasKey) {
    run.player.keys += 1;
    log(run, `${m.name} 掉落了钥匙。`, "good");
  }
  run.player.gold += 8 + run.floor;
  if (m.kind === "elite" || m.kind === "boss") dropGear(run);
  if (m.kind === "boss") run.player.gold += 10 + run.floor;
  log(run, `${m.name} 被击败。`, "good");
  if (Object.values(run.monsters).some((x) => x.alive)) return;
  if (run.bossArena) {
    run.phase = "victory";
    return;
  }
  run.player.gold += 20 + run.floor * 2;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + Math.round(run.player.maxHp * 0.1));
  log(run, "完美击败：获得额外金币，恢复少量生命。", "epic");
  if (run.eliteArena) log(run, "精英倒下，通往第 11 层的路打开了。", "good");
}

export function revealTile(run: TurnRun, index: number): TurnRun {
  const nextRun = clone(run);
  const tile = nextRun.tiles[index];
  if (!tile || !canReveal(nextRun, tile)) return run;
  tile.revealed = true;
  nextRun.actions.push({ kind: "reveal", index });
  log(nextRun, `翻开 (${tile.x + 1}, ${tile.y + 1})。`);
  if (tile.kind === "monster" && tile.monsterId) {
    const m = nextRun.monsters[tile.monsterId];
    if (m) {
      m.nextTurn = nextRun.turn + m.interval;
      m.active = true;
      nextRun.selectedId = m.id;
      log(nextRun, `遭遇 ${m.name}（Lv.${nextRun.floor}）。`, "bad");
    }
  } else if (tile.kind === "chest") {
    nextRun.player.gold += tile.gold ?? 0;
    // The scroll chance is drawn even with a full bar; the index is drawn only
    // when a scroll actually drops, exactly as `run_map::reveal` does.
    const potion = rollBps(nextRun, 3500);
    if (potion) nextRun.player.potions += 1;
    let foundScroll: ScrollId | null = null;
    if (rollBps(nextRun, 4500) && nextRun.player.scrolls.length < 4) {
      foundScroll = SCROLL_ORDER[pick(nextRun, 4)];
      nextRun.player.scrolls.push(foundScroll);
    }
    log(nextRun, `打开宝箱：${tile.gold ?? 0} 金币${potion ? "，1 瓶药剂" : ""}${foundScroll ? `，${SCROLLS[foundScroll].name}` : ""}。`, "good");
    tile.kind = "empty";
  } else if (tile.kind === "egg") {
    nextRun.player.gold += tile.gold ?? 0;
    let foundScroll: ScrollId | null = null;
    if (rollBps(nextRun, 5000)) nextRun.player.mp = Math.min(nextRun.player.maxMp, nextRun.player.mp + pick(nextRun, 4));
    if (rollBps(nextRun, 5000) && nextRun.player.scrolls.length < 4) {
      foundScroll = SCROLL_ORDER[pick(nextRun, 4)];
      nextRun.player.scrolls.push(foundScroll);
    }
    log(nextRun, `彩蛋：${tile.gold ?? 0} 金币${foundScroll ? ` + ${SCROLLS[foundScroll].name}` : ""}。`, "epic");
    tile.kind = "empty";
  } else if (tile.kind === "stairs") {
    log(nextRun, "发现向下的石阶。需要钥匙。", "good");
  }
  advanceTurn(nextRun);
  return nextRun;
}

/**
 * Hit one monster. Draws the crit roll first, then (if lethal) the loot stream;
 * a lethal hit never draws a counter roll. Mirrors `run_map::player_hit`.
 */
function hitMonster(run: TurnRun, m: TurnMonster, raw: number, type: DamageType, forceCrit = false, canCrit = true): void {
  const crit = forceCrit || (canCrit && rollBps(run, run.player.crit));
  const res = type === "magic" ? m.magicRes : type === "physical" ? m.physRes : 0;
  const dmg = damage(crit ? raw * 1.8 : raw, res);
  if (crit) run.heat = Math.min(255, run.heat + 1);
  if (dmg >= m.hp) {
    killMonster(run, m);
  } else {
    m.hp -= dmg;
  }
  if (crit) log(run, `${m.name} 暴击！造成 ${dmg} 点伤害。`, "epic");
  else log(run, `对 ${m.name} 造成 ${dmg} 点伤害。`, "info");
}

/** The skill's multiplier in tenths, e.g. `裂空斩 2.2x` is `22`. */
function skillMult(skill: TurnSkill): number {
  return Math.round(skill.mult * 10);
}

export function basicAttack(run: TurnRun): TurnRun {
  const nextRun = clone(run);
  const m = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  if (!m || !m.alive || nextRun.phase !== "explore") return run;
  const p = nextRun.player;
  nextRun.actions.push({ kind: "attack", target: m.id });
  // Counter jitter comes from the raw draw `run_map::attack` takes up front; the
  // crit roll is a second draw right after it.
  nextRun.rng = (Math.imul(nextRun.rng, 1664525) + 1013904223) >>> 0;
  const jitter = nextRun.rng % 4;
  p.basicCount += 1;
  const forceCrit = p.classId === "ranger" && p.basicCount % 3 === 0;
  hitMonster(nextRun, m, p.atk, "physical", forceCrit);
  if (m.alive) {
    let counter = 8 + nextRun.heat + jitter;
    if (nextRun.bossAffixes.includes("counter")) counter = Math.floor((counter * 110) / 100);
    damagePlayer(nextRun, counter, "physical");
    log(nextRun, `${m.name} 反击。`, "bad");
  }
  advanceTurn(nextRun);
  return nextRun;
}

export function castSkill(run: TurnRun, index: number): TurnRun {
  const nextRun = clone(run);
  const p = nextRun.player;
  const klass = CLASSES[p.classId];
  const skill = klass.skills[index];
  if (!skill || nextRun.phase !== "explore" || p.mp < skill.mp) return run;
  const target = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  if (!target || !target.alive) {
    log(nextRun, "没有可选目标。", "bad");
    return run;
  }
  nextRun.actions.push({ kind: "skill", index, target: target.id });
  p.mp -= skill.mp;
  const raw = Math.floor(((skill.damageType === "magic" ? p.mag : p.atk) * skillMult(skill)) / 10);
  hitMonster(nextRun, target, raw, skill.damageType);
  // 焚魂 burns the target; 冰封 / 盾击 stun it for one of its actions.
  if (skill.id === "immolate" && target.alive) {
    target.burn = 3;
  } else if (skill.stun && target.alive) {
    applyControl(nextRun, target, skill.stun);
  }
  if (p.classId === "warlock") {
    p.shield += Math.round(p.maxHp * 0.1);
    log(nextRun, "余烬回响：获得护盾。", "good");
  }
  advanceTurn(nextRun);
  return nextRun;
}

/** The new selection is logged so the chain can follow it (see `moveReplay`). */
export function selectMonster(run: TurnRun, id: string): TurnRun {
  if (!run.monsters[id]) return run;
  return { ...run, selectedId: id, actions: [...run.actions, { kind: "select", target: id }] };
}

/** Healing as a percentage of max HP, scaled by every modifier the chain applies. */
function healPlayer(run: TurnRun, pct: number): void {
  const p = run.player;
  p.hp = Math.min(p.maxHp, p.hp + Math.floor((p.maxHp * healScale(run) * pct) / 100 * potionScale(run)));
}

export function drinkPotion(run: TurnRun): TurnRun {
  if (run.player.potions <= 0 || run.phase !== "explore") return run;
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "potion" });
  nextRun.player.potions -= 1;
  healPlayer(nextRun, 45);
  log(nextRun, "饮用药剂，恢复生命。", "good");
  advanceTurn(nextRun);
  return nextRun;
}

/**
 * Take the stairs. The floor's actions are finished, so this is local convenience:
 * the chain only advances the floor in `complete_floor_finish`, with its own seed.
 */
export function descend(run: TurnRun, nextSeed: number): TurnRun {
  if (run.phase !== "explore" || run.floor >= 20) return run;
  if (!floorCleared(run)) return run;
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "descend" });
  nextRun.turn = 0;
  for (const m of Object.values(nextRun.monsters)) m.alive = false;
  enterFloor(nextRun, run.floor + 1, nextSeed);
  return nextRun;
}

/**
 * Move into a new floor: between-floor growth, then the floor itself. `run_map`
 * does the same inside `finish_floor`, so the order of draws is identical. The
 * seed is the Sui `Random` one, so it must come from the caller.
 */
function enterFloor(run: TurnRun, floor: number, nextSeed: number): void {
  const p = run.player;
  run.seed = nextSeed;
  run.rng = floorSeed(run.seed, floor);
  run.floor = floor;
  p.hp = Math.min(p.maxHp, p.hp + Math.floor((p.maxHp * healScale(run) * 28) / 100));
  p.maxHp += 6;
  p.maxMp += 2;
  p.atk += 2;
  p.mag += 2;
  p.passiveUsed = false;
  p.keys = 0;
  p.shield = 0;
  p.basicCount = 0;
  run.heat = 0;
  run.shopBought = [];
  run.monsters = {};
  run.selectedId = null;
  run.eliteArena = false;
  run.bossArena = false;
  run.pendingTalent = [3, 6, 9, 12, 15, 18].includes(floor);
  run.talentOptions = run.pendingTalent ? rollTalentOptions(run) : [];
  log(run, `进入第 ${floor} 层。`, "system");
  if (floor === 20) {
    createBossArena(run);
  } else if (floor === 10) {
    createEliteArena(run);
  } else {
    run.tiles = createTiles(run, floor);
  }
}

/** Whether the floor's monsters are all dead (arena floors need their single target). */
export function floorCleared(run: TurnRun): boolean {
  const monsters = Object.values(run.monsters);
  if (monsters.length === 0) return false;
  return monsters.every((m) => !m.alive);
}

function applyControl(run: TurnRun, target: TurnMonster, turns: number): void {
  target.stunned = Math.max(target.stunned, turns);
  log(run, `${target.name} 被控制 ${turns} 次行动。`, "good");
}

export function castScroll(run: TurnRun, index: number): TurnRun {
  const scrollId = run.player.scrolls[index];
  if (!scrollId || run.phase !== "explore") return run;
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "scroll", index, scroll: scrollId });
  const scroll = SCROLLS[scrollId];
  const target = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  // A damage scroll needs a live target; `run_map::use_item` aborts otherwise, so
  // the action must never be recorded without one.
  if (scroll.kind === "damage") {
    if (!target?.alive) {
      log(nextRun, "没有可选目标。", "bad");
      return run;
    }
  }
  // A failed cast still burns the scroll. Keeping it would let a broke caster
  // re-click forever; `run_map::use_item` removes it the same way.
  nextRun.player.scrolls.splice(index, 1);
  if (nextRun.player.mp < scroll.mp) {
    log(nextRun, `魔力不足，${scroll.name} 碎裂了。`, "bad");
    return nextRun;
  }
  nextRun.player.mp -= scroll.mp;
  if (scroll.kind === "heal") {
    healPlayer(nextRun, Math.round(scroll.mult * 100));
    log(nextRun, `${scroll.name}：恢复生命。`, "good");
  } else if (scroll.kind === "shield") {
    nextRun.player.shield += Math.round(nextRun.player.maxHp * scroll.mult);
    log(nextRun, `${scroll.name}：获得护盾。`, "good");
  } else if (target?.alive) {
    // Scroll damage never crits, but the draw happens so the streams line up.
    hitMonster(nextRun, target, Math.floor(nextRun.player.mag * scroll.mult), scroll.damageType, false, false);
    if (scroll.id === "frost" && target.alive) applyControl(nextRun, target, 1);
    if (scroll.id === "fire" && target.alive) {
      const burn = Math.floor((nextRun.player.maxHp * 6) / 100);
      if (burn >= target.hp) killMonster(nextRun, target);
      else target.hp -= burn;
      log(nextRun, `火球灼烧 ${burn} 点。`, "good");
    }
  } else {
    log(nextRun, "没有可选目标。", "bad");
    return run;
  }
  advanceTurn(nextRun);
  return nextRun;
}

/** Flat price: `run_map::shop_buy` only knows one price and the rotation is `(index + floor) % 4`. */
const SHOP_PRICE = 18;

export function shopStock(run: TurnRun): { id: ScrollId; price: number; bought: boolean }[] {
  return [0, 1, 2].map((index) => ({
    id: SCROLL_ORDER[(index + run.floor) % SCROLL_ORDER.length],
    price: SHOP_PRICE,
    bought: run.shopBought.includes(index),
  }));
}

export function buyShopItem(run: TurnRun, index: number): TurnRun {
  const stock = shopStock(run)[index];
  if (!stock || stock.bought || run.phase !== "explore" || run.player.gold < stock.price) return run;
  if (run.player.scrolls.length >= 4) {
    log(run, "卷轴栏已满。", "bad");
    return run;
  }
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "shop", index });
  nextRun.player.gold -= stock.price;
  nextRun.player.scrolls.push(stock.id);
  nextRun.shopBought.push(index);
  log(nextRun, `商店购入 ${SCROLLS[stock.id].name}，花费 ${stock.price} 金币。`, "good");
  return nextRun;
}

/** Base cards not taken yet, plus the upgrade of each base card taken so far. */
export function talentPool(run: TurnRun): TalentId[] {
  const pool: TalentId[] = [];
  for (const card of Object.values(TALENTS)) {
    if (card.upgradeOf) {
      if (run.player.talents.includes(card.upgradeOf)) pool.push(card.id);
    } else if (!run.player.talents.includes(card.id)) {
      pool.push(card.id);
    }
  }
  return pool;
}

/**
 * The three-card offer. Pure derivation from the run rng: the same run state gives
 * the same offer every time, which is exactly how `run_map` proves the pick legal
 * without storing it.
 */
export function rollTalentOptions(run: TurnRun): TalentId[] {
  const probe = clone(run);
  const pool = talentPool(probe);
  const picks: TalentId[] = [];
  while (picks.length < 3 && pool.length > 0) {
    picks.push(pool.splice(pick(probe, pool.length), 1)[0]);
  }
  return picks;
}

/** The offer for the run's current state; draws nothing, so it is safe in render. */
export function talentOffer(run: TurnRun): TalentId[] {
  return rollTalentOptions(run);
}

/**
 * Next floor's seed, drawn from the same LCG the chain uses: replaying a floor's
 * actions in order reproduces exactly the seed `complete_floor_finish` would get
 * from Sui `Random`, so the local run and the chain run follow the same floors.
 */
export function drawNextSeed(run: TurnRun): number {
  const probe = clone(run);
  return ((Math.imul(probe.rng, 1664525) + 1013904223) >>> 0) >>> 0;
}

export function chooseTalent(run: TurnRun, id: TalentId): TurnRun {
  if (!run.pendingTalent) return run;
  if (!talentOffer(run).includes(id)) return run;
  const card = TALENTS[id];
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "talent", id });
  nextRun.pendingTalent = false;
  nextRun.talentOptions = [];

  const player = nextRun.player;
  const e = card.effect;
  player.talents.push(id);
  player.atk += e.atk ?? 0;
  player.mag += e.mag ?? 0;
  if (e.maxHp) {
    player.maxHp += e.maxHp;
    player.hp = Math.min(player.maxHp, player.hp + e.maxHp);
  }
  if (e.maxMp) {
    player.maxMp += e.maxMp;
    player.mp = Math.min(player.maxMp, player.mp + e.maxMp);
  }
  player.crit += e.crit ?? 0;
  player.physRes += e.physRes ?? 0;
  player.magicRes += e.magicRes ?? 0;
  log(nextRun, `天赋：${card.name}。`, "good");
  return nextRun;
}

export function floorName(floor: number): string {
  const names = ["苔痕回廊", "沉没书库", "菌菇洞窟", "废弃矿坑", "雾锁墓园", "熔火裂谷", "星陨回廊", "深渊前厅"];
  if (floor === 10) return "精英试炼";
  if (floor === 20) return "目标王座";
  return names[(floor - 1) % names.length];
}

export function currentMonster(run: TurnRun): TurnMonster | null {
  return run.selectedId ? run.monsters[run.selectedId] ?? null : null;
}
