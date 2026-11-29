import { genFloor, TILE_CHEST, TILE_EGG, TILE_START, TILE_STAIRS } from "./moveMap";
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
  crit?: number;
  physRes?: number;
  magicRes?: number;
}

export const TEMP_GEAR: TempGear[] = [
  { id: "rusty-blade", name: "锈蚀短刃", slot: "weapon", desc: "攻击 +3", atk: 3 },
  { id: "ember-edge", name: "余烬锋刃", slot: "weapon", desc: "攻击 +5，暴击 +2%", atk: 5, crit: 0.02 },
  { id: "scrap-plate", name: "拼接甲片", slot: "armor", desc: "最大生命 +10，物抗 +3%", hp: 10, physRes: 3 },
  { id: "shadow-cloak", name: "影纹斗篷", slot: "armor", desc: "魔抗 +4%", magicRes: 4 },
  { id: "bone-charm", name: "骨制护符", slot: "trinket", desc: "暴击 +3%", crit: 0.03 },
  { id: "mana-orb", name: "微光法珠", slot: "trinket", desc: "魔力 +3，最大魔力 +4", mag: 3 },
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
  controlImmuneUntil: number;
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

export interface TalentEffect {
  atk?: number;
  mag?: number;
  maxHp?: number;
  maxMp?: number;
  crit?: number;
  physRes?: number;
  magicRes?: number;
  potionPct?: number;
}

export interface TalentDef {
  id: TalentId;
  name: string;
  desc: string;
  /** Upgrade cards only apply on top of the base card named here. */
  upgradeOf?: TalentId;
  effect: TalentEffect;
}

/**
 * Six base cards plus three upgrades. The pool never runs dry: by the sixth pick
 * there are always at least three legal options (unpicked base cards or
 * not-yet-maxed upgrades), which is what C6 settles.
 */
export const TALENTS: Record<TalentId, TalentDef> = {
  power: { id: "power", name: "猎杀本能", desc: "攻击 +2，魔力 +2。", effect: { atk: 2, mag: 2 } },
  vitality: { id: "vitality", name: "深渊体魄", desc: "最大生命 +18，并回复等量生命。", effect: { maxHp: 18 } },
  focus: { id: "focus", name: "灵能回路", desc: "最大魔力 +10，并回复等量魔力。", effect: { maxMp: 10 } },
  guard: { id: "guard", name: "守势训练", desc: "物抗 +3%，魔抗 +3%。", effect: { physRes: 3, magicRes: 3 } },
  precision: { id: "precision", name: "致命直觉", desc: "暴击 +4%。", effect: { crit: 4 } },
  alchemy: { id: "alchemy", name: "炼金配比", desc: "药剂与治疗卷轴效果 +10%。", effect: { potionPct: 10 } },
  power2: { id: "power2", name: "猎杀本能·精", desc: "猎杀本能再 +1 攻 +1 魔。", upgradeOf: "power", effect: { atk: 1, mag: 1 } },
  vitality2: { id: "vitality2", name: "深渊体魄·精", desc: "深渊体魄再 +10 最大生命。", upgradeOf: "vitality", effect: { maxHp: 10 } },
  focus2: { id: "focus2", name: "灵能回路·精", desc: "灵能回路再 +6 最大魔力。", upgradeOf: "focus", effect: { maxMp: 6 } },
};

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
  | { kind: "shop"; index: number };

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
  talents: { id: TalentId; level: number }[];
  gear: Partial<Record<GearSlot, string>>;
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
  /** The three cards offered while `pendingTalent` is set. */
  talentOptions: TalentId[];
  bossAffixes: string[];
  bossVariant: string;
  shopBought: number[];
  actions: TurnAction[];
}

export const DUNGEONS: Record<DungeonId, { id: DungeonId; name: string; boss: string; desc: string; color: string }> = {
  abyss: { id: "abyss", name: "深渊王座", boss: "深渊领主·瓦洛斯", desc: "魔法、腐蚀、召唤。魔抗高，考验爆发。", color: "#a487d8" },
  stone: { id: "stone", name: "裂石王座", boss: "山岳之母·瑟拉", desc: "物理、护盾、地震。物抗高，考验破甲。", color: "#c9a36a" },
  pirate: { id: "pirate", name: "血帆海湾", boss: "血帆霸主·德雷克", desc: "混合、召唤、炮击。节奏快，考验清场。", color: "#6fb2a6" },
};

export const CLASSES: Record<ClassId, TurnClass> = {
  blade: {
    id: "blade", name: "铁誓剑士", en: "IRONSWORN", glyph: "sword",
    tagline: "以血为誓，以剑为墙", hp: 136, mp: 32, atk: 17, mag: 8, crit: 0.08,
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
    tagline: "猎物从不知道箭从何来", hp: 110, mp: 38, atk: 14, mag: 10, crit: 0.2,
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
    tagline: "烧尽一切，包括自己", hp: 106, mp: 66, atk: 12, mag: 18, crit: 0.1,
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

const BOSS_STATS: Record<DungeonId, { hp: number; atk: number; physRes: number; magicRes: number; atkType: DamageType; lore: string }> = {
  abyss: { hp: 520, atk: 34, physRes: 25, magicRes: 20, atkType: "magic", lore: "深渊领主从王座上起身，裂隙在它身后睁开。" },
  stone: { hp: 620, atk: 38, physRes: 45, magicRes: 0, atkType: "physical", lore: "山岳之母抬手，整座洞窟开始呼吸。" },
  pirate: { hp: 500, atk: 35, physRes: 15, magicRes: 15, atkType: "physical", lore: "血帆霸主把火药桶踢到你脚边，笑了。" },
};

function floorSeed(seed: number, floor: number): number {
  let h = (seed ^ Math.imul(floor, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function next(run: TurnRun): number {
  run.rng = (Math.imul(run.rng, 1664525) + 1013904223) >>> 0;
  return run.rng / 4294967296;
}

function pick<T>(run: TurnRun, list: readonly T[]): T {
  return list[Math.floor(next(run) * list.length)];
}

export function log(run: TurnRun, text: string, tone: TurnLog["tone"] = "info") {
  run.log = [{ id: run.log.length + 1, text, tone }, ...run.log].slice(0, 40);
}

function makeMonster(run: TurnRun, kind: MonsterKind, floor: number, index: number, hasKey = false): TurnMonster {
  const scale = 1 + (floor - 1) * 0.07;
  const elite = kind === "elite";
  const eliteIndex = Math.floor(next(run) * ELITE_NAMES.length);
  const name = elite ? ELITE_NAMES[eliteIndex] : NORMAL_NAMES[(floor + index) % NORMAL_NAMES.length];
  const glyph = elite ? ELITE_GLYPHS[eliteIndex] : NORMAL_GLYPHS[(floor + index) % NORMAL_GLYPHS.length];
  const hp = Math.round((elite ? 110 : 40 + (floor % 4) * 12) * scale);
  return {
    id: `m-${floor}-${index}`,
    name: elite ? `${name}（精英）` : name,
    glyph,
    kind,
    hp,
    maxHp: hp,
    atk: Math.round((elite ? 18 : 12 + floor * 0.7) * scale),
    physRes: elite ? 35 : (index % 3) * 15,
    magicRes: elite ? 15 : ((index + 1) % 3) * 15,
    interval: kind === "ranged" ? 2 : 0,
    nextTurn: 0,
    counterRate: elite ? 0.75 : 0.55,
    attackType: index % 4 === 1 ? "magic" : "physical",
    hasKey,
    stunned: 0,
    controlImmuneUntil: 0,
    burn: 0,
    active: false,
    alive: true,
    lore: elite ? "它守着这一层的钥匙。" : "深渊里最常见的东西。",
  };
}

const TILE_FLAVOR: Partial<Record<TileKind, string>> = {
  start: "你从这里进入深渊。",
  stairs: "向下的石阶。需要钥匙才能打开。",
  chest: "一只上锁的箱子。",
  egg: "墙缝里有什么东西在发光。",
};

function createTiles(run: TurnRun, floor: number): TurnTile[] {
  // Layout comes from the Move generator so tile/monster indices mean the same
  // thing on chain; presentation (flavor, names) stays local.
  const layout = genFloor(run.seed, floor);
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
    const monster = makeMonster(run, kind, floor, mt.index, mt.hasKey);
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
  const elite = makeMonster(run, "elite", 10, 0, false);
  elite.active = true;
  elite.interval = 3;
  elite.nextTurn = 3;
  run.monsters[elite.id] = elite;
  run.selectedId = elite.id;
  log(run, `${elite.name} 挡住了通往第 11 层的路。`, "epic");
}

function createBossArena(run: TurnRun): void {
  const dungeon = DUNGEONS[run.dungeon];
  const bossStats = BOSS_STATS[run.dungeon];
  run.bossArena = true;
  run.eliteArena = false;
  run.tiles = [];
  run.monsters = {};
  run.player.hp = run.player.maxHp;
  run.player.potions += 1;
  const affixIds = run.bossAffixes;
  const has = (id: string) => affixIds.includes(id);
  const hp = bossStats.hp;
  const atk = bossStats.atk;
  let physRes = bossStats.physRes;
  let magicRes = bossStats.magicRes;
  const interval = 3;
  if (has("element")) {
    physRes += 15;
    magicRes -= 10;
  }
  const variants = BOSS_VARIANTS[run.dungeon];
  run.bossVariant = variants[Math.floor(next(run) * variants.length)].id;
  const variant = variants.find((v) => v.id === run.bossVariant);
  const boss: TurnMonster = {
    id: "boss", name: dungeon.boss, glyph: "crown", kind: "boss",
    hp, maxHp: hp, atk,
    physRes, magicRes,
    interval, nextTurn: interval, counterRate: 1, attackType: bossStats.atkType,
    hasKey: false, stunned: 0, controlImmuneUntil: 0, burn: 0, active: true, alive: true, lore: bossStats.lore,
  };
  run.monsters[boss.id] = boss;
  run.selectedId = "boss";
  const affixNames = BOSS_AFFIXES.filter((a) => has(a.id)).map((a) => a.name).join(" / ");
  log(run, `${dungeon.boss} 出现在你面前。词条：${affixNames}；技能：${variant?.name ?? "未知"}。`, "epic");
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
      gold: 40, potions: 3, keys: 0, shield: 0, basicCount: 0, passiveUsed: false, scrolls: [], talents: [], gear: {},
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
    player: { ...run.player, scrolls: [...run.player.scrolls], talents: run.player.talents.map((t) => ({ ...t })), gear: { ...run.player.gear } },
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

/** 炼金配比：药剂与治疗卷轴效果提升。 */
export function potionScale(run: TurnRun): number {
  const bonus = run.player.talents
    .filter((t) => t.id === "alchemy")
    .reduce((sum, t) => sum + (TALENTS.alchemy.effect.potionPct ?? 0) * t.level, 0);
  return 1 + bonus / 100;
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

function damagePlayer(run: TurnRun, raw: number, type: DamageType, source: string): boolean {
  const p = run.player;
  const res = type === "magic" ? p.magicRes : type === "physical" ? p.physRes : 0;
  let dmg = Math.max(1, Math.round(raw * (1 - res / 100)));
  if (p.shield > 0) {
    const absorbed = Math.min(p.shield, dmg);
    p.shield -= absorbed;
    dmg -= absorbed;
  }
  p.hp = Math.max(0, p.hp - dmg);
  log(run, `${source} 造成 ${dmg} 点${type === "magic" ? "魔法" : type === "true" ? "真实" : "物理"}伤害。`, "bad");
  if (p.classId === "blade" && p.hp > 0 && p.hp < p.maxHp * 0.35 && !p.passiveUsed) {
    p.passiveUsed = true;
    p.shield += Math.round(p.maxHp * 0.25);
    log(run, "不屈之躯触发：获得护盾。", "good");
  }
  if (p.hp <= 0) run.phase = "defeat";
  return p.hp > 0;
}

function monsterAct(run: TurnRun, m: TurnMonster) {
  if (!m.alive || m.stunned > 0) {
    if (m.stunned > 0) m.stunned -= 1;
    return;
  }
  if (m.kind === "boss") {
    const special = run.turn % 3 === 0;
    let raw = m.atk * (special ? 2.1 : 1.1);
    if (special && (run.bossVariant === "rift" || run.bossVariant === "quake" || run.bossVariant === "barrage")) raw *= 1.15;
    damagePlayer(run, raw, m.attackType, `${m.name}${special ? "的特殊技" : "的攻击"}`);
    log(run, `${m.name} ${special ? "释放特殊技" : "出手"}。`, special ? "epic" : "bad");
    if (special && run.bossVariant === "drain") {
      const heal = Math.round(m.maxHp * 0.06);
      m.hp = Math.min(m.maxHp, m.hp + heal);
      log(run, `${m.name} 虹吸了 ${heal} 点生命。`, "bad");
    }
    if (special && run.bossVariant === "ward") {
      m.physRes += 5;
      m.magicRes += 5;
      log(run, `${m.name} 的岩壁变得更厚。`, "bad");
    }
    if (special && run.bossVariant === "powder") {
      m.burn = 0;
      run.player.hp = Math.max(0, run.player.hp - 4);
      log(run, `${m.name} 的火药灼烧了你。`, "bad");
      if (run.player.hp <= 0) run.phase = "defeat";
    }
    m.nextTurn = run.turn + 3;
  } else if (m.kind === "ranged") {
    damagePlayer(run, m.atk, m.attackType, `${m.name}的远程攻击`);
    m.nextTurn = run.turn + 2;
  }
}

function advanceTurn(run: TurnRun) {
  if (run.phase !== "explore") return;
  run.turn += 1;
  if (run.player.classId === "warlock") run.player.mp = Math.min(run.player.maxMp, run.player.mp + 1);
  for (const m of Object.values(run.monsters)) {
    if (!m.alive || !m.active) continue;
    if (m.burn > 0) {
      m.hp = Math.max(0, m.hp - 6);
      m.burn -= 1;
      log(run, `${m.name} 受到 6 点灼烧伤害。`, "good");
      if (m.hp <= 0) killMonster(run, m);
    }
    if (m.alive && m.kind !== "normal" && run.turn >= m.nextTurn) monsterAct(run, m);
    if ((run.phase as RunPhase) === "defeat") return;
  }
}

function equipGear(run: TurnRun, gear: TempGear): void {
  const p = run.player;
  const old = p.gear[gear.slot] ? TEMP_GEAR.find((g) => g.id === p.gear[gear.slot]) : null;
  if (old) {
    p.atk -= old.atk ?? 0;
    p.mag -= old.mag ?? 0;
    p.maxHp -= old.hp ?? 0;
    p.hp = Math.min(p.hp, p.maxHp);
    p.crit -= old.crit ?? 0;
    p.physRes -= old.physRes ?? 0;
    p.magicRes -= old.magicRes ?? 0;
  }
  p.atk += gear.atk ?? 0;
  p.mag += gear.mag ?? 0;
  p.maxHp += gear.hp ?? 0;
  p.hp += gear.hp ?? 0;
  p.crit += gear.crit ?? 0;
  p.physRes += gear.physRes ?? 0;
  p.magicRes += gear.magicRes ?? 0;
  p.gear[gear.slot] = gear.id;
  log(run, `装备 ${gear.name}（${gear.desc}）。`, "good");
}

function dropGear(run: TurnRun): void {
  const candidates = TEMP_GEAR.filter((gear) => !run.player.gear[gear.slot]);
  if (!candidates.length) return;
  equipGear(run, pick(run, candidates));
}

function killMonster(run: TurnRun, m: TurnMonster) {
  m.alive = false;
  m.hp = 0;
  const tile = run.tiles.find((t) => t.monsterId === m.id);
  if (tile) tile.flavor = `${m.name} 已倒下。`;
  if (m.hasKey) {
    run.player.keys += 1;
    log(run, `${m.name} 掉落了钥匙。`, "good");
  }
  run.player.gold += 8 + run.floor;
  if (m.kind === "elite" || m.kind === "boss") {
    dropGear(run);
    if (run.player.scrolls.length < 4) {
      const scroll = pick(run, Object.keys(SCROLLS) as ScrollId[]);
      run.player.scrolls.push(scroll);
      log(run, `${m.name} 掉落了 ${SCROLLS[scroll].name}。`, "good");
    }
  }
  log(run, `${m.name} 被击败。`, "good");
  const alive = Object.values(run.monsters).filter((x) => x.alive);
  if (!alive.length) {
    if (run.floor === 20) {
      run.phase = "victory";
    } else {
      run.player.gold += 20 + run.floor * 2;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + Math.round(run.player.maxHp * 0.1));
      log(run, "完美击败：获得额外金币，恢复少量生命。", "epic");
      if (run.floor === 10) log(run, "精英倒下，通往第 11 层的路打开了。", "good");
    }
  }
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
    if (tile.potion) nextRun.player.potions += 1;
    if (next(nextRun) < 0.35) dropGear(nextRun);
    let foundScroll = false;
    if (nextRun.player.scrolls.length < 4 && next(nextRun) < 0.45) {
      const scroll = pick(nextRun, Object.keys(SCROLLS) as ScrollId[]);
      nextRun.player.scrolls.push(scroll);
      foundScroll = true;
      log(nextRun, `宝箱里还有 ${SCROLLS[scroll].name}。`, "good");
    }
    log(nextRun, `打开宝箱：${tile.gold ?? 0} 金币${tile.potion ? "，1 瓶药剂" : ""}${foundScroll ? "，1 张卷轴" : ""}。`, "good");
    tile.kind = "empty";
  } else if (tile.kind === "egg") {
    nextRun.player.gold += tile.gold ?? 0;
    if (nextRun.player.scrolls.length < 4 && next(nextRun) < 0.5) {
      const scroll = pick(nextRun, Object.keys(SCROLLS) as ScrollId[]);
      nextRun.player.scrolls.push(scroll);
      log(nextRun, `彩蛋：${tile.gold ?? 0} 金币 + ${SCROLLS[scroll].name}。`, "epic");
    } else {
      log(nextRun, `彩蛋：发现 ${tile.gold ?? 0} 金币。`, "epic");
    }
    tile.kind = "empty";
  } else if (tile.kind === "stairs") {
    log(nextRun, "发现向下的石阶。需要钥匙。", "good");
  }
  advanceTurn(nextRun);
  return nextRun;
}

export function selectMonster(run: TurnRun, id: string): TurnRun {
  return { ...run, selectedId: id };
}

function playerAttackDamage(run: TurnRun, m: TurnMonster, raw: number, type: DamageType, forceCrit = false): { dmg: number; crit: boolean } {
  const p = run.player;
  const crit = forceCrit || next(run) < p.crit;
  const res = type === "magic" ? m.magicRes : type === "physical" ? m.physRes : 0;
  const dmg = Math.max(1, Math.round(raw * (crit ? 1.8 : 1) * (1 - res / 100)));
  m.hp = Math.max(0, m.hp - dmg);
  if (crit) log(run, `暴击！造成 ${dmg} 点伤害。`, "epic");
  else log(run, `造成 ${dmg} 点伤害。`, "info");
  if (m.hp <= 0) killMonster(run, m);
  return { dmg, crit };
}

export function basicAttack(run: TurnRun): TurnRun {
  const nextRun = clone(run);
  const m = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  if (!m || !m.alive || nextRun.phase !== "explore") return run;
  const p = nextRun.player;
  nextRun.actions.push({ kind: "attack", target: m.id });
  p.basicCount += 1;
  const forceCrit = p.classId === "ranger" && p.basicCount % 3 === 0;
  playerAttackDamage(nextRun, m, p.atk, "physical", forceCrit);
  if (m.alive) {
    const counterScale = nextRun.bossAffixes.includes("counter") ? 1.1 : 1;
    const raw = m.atk * m.counterRate * counterScale;
    damagePlayer(nextRun, raw, m.attackType, `${m.name}的反击`);
  }
  if (nextRun.phase === "explore") advanceTurn(nextRun);
  return nextRun;
}

export function castSkill(run: TurnRun, index: number): TurnRun {
  const nextRun = clone(run);
  const p = nextRun.player;
  const klass = CLASSES[p.classId];
  const skill = klass.skills[index];
  if (!skill || nextRun.phase !== "explore" || p.mp < skill.mp) return run;
  nextRun.actions.push({ kind: "skill", index, target: nextRun.selectedId });
  p.mp -= skill.mp;
  const target = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  if (skill.kind === "heal") {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
    log(nextRun, `${skill.name}：恢复生命。`, "good");
  } else if (skill.kind === "shield") {
    p.shield += Math.round(p.maxHp * 0.2);
    log(nextRun, `${skill.name}：获得护盾。`, "good");
  } else if (skill.kind === "aoe") {
    for (const m of Object.values(nextRun.monsters)) {
      if (m.alive) playerAttackDamage(nextRun, m, p.atk * skill.mult, skill.damageType);
    }
  } else if (target && target.alive) {
    playerAttackDamage(nextRun, target, (skill.damageType === "magic" ? p.mag : p.atk) * skill.mult, skill.damageType);
    if (skill.stun) applyControl(nextRun, target, skill.stun);
    if (skill.burn) target.burn = skill.burn;
  } else {
    log(nextRun, "没有可选目标。", "bad");
    return run;
  }
  if (p.classId === "warlock") {
    p.shield += Math.round(p.maxHp * 0.1);
    log(nextRun, "余烬回响：获得护盾。", "good");
  }
  if (nextRun.phase === "explore") advanceTurn(nextRun);
  return nextRun;
}

export function drinkPotion(run: TurnRun): TurnRun {
  if (run.player.potions <= 0 || run.phase !== "explore") return run;
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "potion" });
  nextRun.player.potions -= 1;
  nextRun.player.hp = Math.min(nextRun.player.maxHp, nextRun.player.hp + Math.round(nextRun.player.maxHp * 0.45 * healScale(nextRun) * potionScale(nextRun)));
  log(nextRun, "饮用药剂，恢复生命。", "good");
  advanceTurn(nextRun);
  return nextRun;
}

export function descend(run: TurnRun): TurnRun {
  if (run.phase !== "explore" || run.floor >= 20) return run;
  if (run.eliteArena) {
    if (Object.values(run.monsters).some((m) => m.alive)) return run;
  } else if (!run.bossArena) {
    const stairs = run.tiles.find((t) => t.kind === "stairs" && t.revealed);
    if (!stairs || run.player.keys <= 0) return run;
  }
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "descend" });
  nextRun.floor += 1;
  nextRun.turn = 0;
  nextRun.player.keys = 0;
  nextRun.player.shield = 0;
  nextRun.player.hp = Math.min(nextRun.player.maxHp, nextRun.player.hp + Math.round(nextRun.player.maxHp * 0.28));
  nextRun.player.mp = Math.min(nextRun.player.maxMp, nextRun.player.mp + 6);
  nextRun.player.maxHp += 6;
  nextRun.player.maxMp += 2;
  nextRun.player.atk += 2;
  nextRun.player.mag += 2;
  nextRun.player.passiveUsed = false;
  nextRun.shopBought = [];
  nextRun.rng = floorSeed(nextRun.seed, nextRun.floor);
  nextRun.monsters = {};
  nextRun.selectedId = null;
  nextRun.eliteArena = false;
  nextRun.bossArena = false;
  nextRun.pendingTalent = [3, 6, 9, 12, 15, 18].includes(nextRun.floor);
  nextRun.talentOptions = nextRun.pendingTalent ? rollTalentOptions(nextRun) : [];
  log(nextRun, `进入第 ${nextRun.floor} 层。`, "system");
  if (nextRun.floor === 20) {
    createBossArena(nextRun);
  } else if (nextRun.floor === 10) {
    createEliteArena(nextRun);
  } else {
    nextRun.tiles = createTiles(nextRun, nextRun.floor);
  }
  return nextRun;
}

function applyControl(run: TurnRun, target: TurnMonster, turns: number): void {
  if (target.kind === "boss" && target.controlImmuneUntil > run.turn) {
    log(run, `${target.name} 处于控制免疫。`, "bad");
    return;
  }
  target.stunned = Math.max(target.stunned, turns);
  if (target.kind === "boss") target.controlImmuneUntil = run.turn + 3;
  log(run, `${target.name} 被控制 ${turns} 次行动。`, "good");
}

export function castScroll(run: TurnRun, index: number): TurnRun {
  const scrollId = run.player.scrolls[index];
  if (!scrollId || run.phase !== "explore") return run;
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "scroll", index, scroll: scrollId });
  const scroll = SCROLLS[scrollId];
  if (nextRun.player.mp < scroll.mp) {
    log(nextRun, `魔力不足，无法使用 ${scroll.name}。`, "bad");
    return nextRun;
  }
  nextRun.player.mp -= scroll.mp;
  nextRun.player.scrolls.splice(index, 1);
  const target = nextRun.selectedId ? nextRun.monsters[nextRun.selectedId] : null;
  if (scroll.kind === "heal") {
    nextRun.player.hp = Math.min(nextRun.player.maxHp, nextRun.player.hp + Math.round(nextRun.player.maxHp * scroll.mult * healScale(nextRun) * potionScale(nextRun)));
    log(nextRun, `${scroll.name}：恢复生命。`, "good");
  } else if (scroll.kind === "shield") {
    nextRun.player.shield += Math.round(nextRun.player.maxHp * scroll.mult);
    log(nextRun, `${scroll.name}：获得护盾。`, "good");
  } else if (target?.alive) {
    playerAttackDamage(nextRun, target, nextRun.player.mag * scroll.mult, scroll.damageType);
    if (scroll.id === "frost") applyControl(nextRun, target, 1);
  } else {
    log(nextRun, "没有可选目标。", "bad");
    return run;
  }
  if (nextRun.phase === "explore") advanceTurn(nextRun);
  return nextRun;
}

const SHOP_ORDER: ScrollId[] = ["fire", "frost", "heal", "ward"];

export function shopStock(run: TurnRun): { id: ScrollId; price: number; bought: boolean }[] {
  const base = (run.seed + run.floor * 977) >>> 0;
  return [0, 1, 2].map((offset) => {
    const id = SHOP_ORDER[(base + offset * 3) % SHOP_ORDER.length];
    const price = 18 + SCROLLS[id].mp * 2;
    return { id, price, bought: run.shopBought.includes(offset) };
  });
}

export function buyShopItem(run: TurnRun, index: number): TurnRun {
  const stock = shopStock(run)[index];
  if (!stock || stock.bought || run.phase !== "explore" || run.player.gold < stock.price) return run;
  const nextRun = clone(run);
  if (nextRun.player.scrolls.length >= 4) {
    log(nextRun, "卷轴栏已满。", "bad");
    return nextRun;
  }
  nextRun.actions.push({ kind: "shop", index });
  nextRun.player.gold -= stock.price;
  nextRun.player.scrolls.push(stock.id);
  nextRun.shopBought.push(index);
  log(nextRun, `商店购入 ${SCROLLS[stock.id].name}，花费 ${stock.price} 金币。`, "good");
  return nextRun;
}

export function buyScroll(run: TurnRun): TurnRun {
  if (run.phase !== "explore" || run.player.gold < 25) return run;
  const nextRun = clone(run);
  if (nextRun.player.scrolls.length >= 4) {
    log(nextRun, "卷轴栏已满。", "bad");
    return nextRun;
  }
  const scroll = pick(nextRun, Object.keys(SCROLLS) as ScrollId[]);
  nextRun.player.gold -= 25;
  nextRun.player.scrolls.push(scroll);
  log(nextRun, `黑市购入 ${SCROLLS[scroll].name}，花费 25 金币。`, "good");
  return nextRun;
}

/** Cards the player may still take: unpicked base cards, plus upgrades of cards below level 2. */
export function talentPool(run: TurnRun): TalentId[] {
  const owned = new Map(run.player.talents.map((t) => [t.id, t.level]));
  const pool: TalentId[] = [];
  for (const card of Object.values(TALENTS)) {
    if (card.upgradeOf) {
      const level = owned.get(card.upgradeOf) ?? 0;
      if (level > 0 && level < 2) pool.push(card.id);
    } else if (!owned.has(card.id)) {
      pool.push(card.id);
    }
  }
  return pool;
}

/** Deterministic three-card offer drawn from `talentPool` with the run's rng. */
export function rollTalentOptions(run: TurnRun): TalentId[] {
  const pool = talentPool(run);
  const picks: TalentId[] = [];
  while (picks.length < 3 && pool.length > 0) {
    const index = Math.floor(next(run) * pool.length);
    picks.push(pool.splice(index, 1)[0]);
  }
  return picks;
}

export function chooseTalent(run: TurnRun, id: TalentId): TurnRun {
  if (!run.pendingTalent) return run;
  if (!run.talentOptions.includes(id)) return run;
  const card = TALENTS[id];
  const nextRun = clone(run);
  nextRun.actions.push({ kind: "talent", id });
  nextRun.pendingTalent = false;
  nextRun.talentOptions = [];

  const player = nextRun.player;
  const e = card.effect;
  if (!card.upgradeOf) {
    player.talents.push({ id, level: 1 });
  } else {
    const owned = player.talents.find((t) => t.id === card.upgradeOf);
    if (owned) owned.level = Math.min(2, owned.level + 1);
  }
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
