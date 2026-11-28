export type ClassId = "blade" | "ranger" | "warlock";

export type Slot = "weapon" | "armor" | "trinket";

export type Rarity = "common" | "rare" | "epic" | "legendary";

export type MonsterTrait = "poison" | "lifesteal" | "enrage";

export type Glyph =
  | "sword"
  | "bow"
  | "staff"
  | "skull"
  | "key"
  | "chest"
  | "coin"
  | "potion"
  | "stairs"
  | "shrine"
  | "fountain"
  | "trap"
  | "relic"
  | "shop"
  | "crown"
  | "rune"
  | "spider"
  | "wolf"
  | "bat"
  | "slime"
  | "ghost"
  | "golem"
  | "claw"
  | "flame"
  | "eye"
  | "shield"
  | "compass";

export type TileKind =
  | "start"
  | "empty"
  | "monster"
  | "elite"
  | "chest"
  | "stairs"
  | "shop"
  | "shrine"
  | "fountain"
  | "trap"
  | "relic"
  | "boss";

export type Screen = "title" | "run";

export interface HunterClass {
  id: ClassId;
  name: string;
  en: string;
  glyph: Glyph;
  tagline: string;
  desc: string;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  baseCrit: number;
  passive: string;
  skill: {
    id: string;
    name: string;
    mp: number;
    desc: string;
    mult: number;
    alwaysCrit?: boolean;
    magic?: boolean;
    burn?: number;
  };
  accent: string;
}

export interface ItemStats {
  atk?: number;
  def?: number;
  hp?: number;
  crit?: number;
}

export interface Item extends ItemStats {
  id: string;
  name: string;
  slot: Slot;
  rarity: Rarity;
  glyph: Glyph;
  flavor: string;
}

export interface RelicEffect {
  atkPct?: number;
  hpPct?: number;
  def?: number;
  crit?: number;
  lifesteal?: number;
  thorns?: number;
  goldPct?: number;
  skillPct?: number;
  potionPct?: number;
  firstStrike?: boolean;
  healOnKill?: number;
  rarityBoost?: number;
}

export interface Relic {
  id: string;
  name: string;
  glyph: Glyph;
  desc: string;
  effect: RelicEffect;
  rarity: Rarity;
}

export interface Monster {
  id: string;
  name: string;
  glyph: Glyph;
  level: number;
  hp: number;
  atk: number;
  def: number;
  gold: number;
  traits: MonsterTrait[];
  kind: "normal" | "elite" | "boss";
  title?: string;
  lore: string;
}

export interface Tile {
  id: string;
  x: number;
  y: number;
  kind: TileKind;
  revealed: boolean;
  cleared: boolean;
  glyph: Glyph;
  label: string;
  flavor?: string;
  monster?: Monster;
  gold?: number;
  item?: Item;
}

export interface LogEntry {
  id: number;
  text: string;
  tone: "info" | "good" | "bad" | "epic" | "system";
  glyph?: Glyph;
}

export interface PlayerState {
  name: string;
  classId: ClassId;
  hp: number;
  baseMaxHp: number;
  mp: number;
  baseMaxMp: number;
  baseAtk: number;
  baseDef: number;
  baseCrit: number;
  gold: number;
  goldBonus: number;
  potions: number;
  keys: number;
  equipment: Record<Slot, Item | null>;
  relics: Relic[];
}

export interface Derived {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  crit: number;
  goldPct: number;
  lifesteal: number;
  thorns: number;
  skillPct: number;
  potionPct: number;
  firstStrike: boolean;
  healOnKill: number;
  rarityBoost: number;
}

export interface BattleEvent {
  id: number;
  side: "player" | "enemy" | "system";
  text: string;
  kind: "hit" | "crit" | "heal" | "info" | "status" | "win";
}

export interface BattleState {
  tileId: string;
  kind: "normal" | "elite" | "boss";
  name: string;
  title?: string;
  glyph: Glyph;
  level: number;
  lore: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyAtk: number;
  enemyDef: number;
  traits: MonsterTrait[];
  bulwark: boolean;
  barrier: number;
  poisonTurns: number;
  burnTurns: number;
  round: number;
  status: "active" | "won" | "lost" | "fled";
  events: BattleEvent[];
  speed: 1 | 2;
  goldReward: number;
  keyReward: boolean;
  isFinalBoss: boolean;
  lastHit: { side: "player" | "enemy"; amount: number; crit: boolean; seq: number } | null;
  enraged: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  glyph: Glyph;
  sold: boolean;
  effect:
    | { type: "potion"; amount: number }
    | { type: "atk"; amount: number }
    | { type: "key"; amount: number }
    | { type: "maxHp"; amount: number }
    | { type: "maxMp"; amount: number };
}

export interface EventOption {
  id: string;
  label: string;
  desc: string;
  tone: "good" | "bad" | "neutral";
  effect: {
    hpPct?: number;
    mpPct?: number;
    gold?: number;
    atk?: number;
    maxHp?: number;
    maxMp?: number;
    crit?: number;
    gamble?: number;
  };
}

export interface ShrineEvent {
  id: string;
  title: string;
  flavor: string;
  options: EventOption[];
}

export interface EventState {
  event: ShrineEvent;
  resolved: boolean;
  result: string;
}

export interface Modifier {
  id: string;
  name: string;
  desc: string;
  enemyAtkPct: number;
  enemyHpPct: number;
  goldPct: number;
  healPct: number;
}

export interface RunState {
  id: string;
  seed: number;
  runSalt: number;
  rngState: number;
  seedLabel: string;
  chainSource: "sui" | "local";
  address?: string;
  modifier: Modifier;
  floor: number;
  tiles: Tile[];
  pos: { x: number; y: number };
  player: PlayerState;
  phase: "explore" | "dead" | "victory";
  battle: BattleState | null;
  shop: { items: ShopItem[] } | null;
  event: EventState | null;
  relicOffer: Relic[] | null;
  log: LogEntry[];
  kills: number;
  elites: number;
  bossDown: boolean;
  floorsCleared: number;
  score: number;
  turns: number;
  actions: Action[];
  startedAt: number;
  endedAt?: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  classId: ClassId;
  floor: number;
  score: number;
  kills: number;
  victory: boolean;
  date: number;
  address?: string;
}

export interface Talents {
  might: number;
  vitality: number;
  instinct: number;
  greed: number;
}

export interface MetaState {
  version: number;
  hunterName: string;
  marks: number;
  talents: Talents;
  bestFloor: number;
  totalRuns: number;
  totalKills: number;
  victories: number;
  lastClass: ClassId;
  muted: boolean;
  leaderboard: LeaderboardEntry[];
}

export interface GameState {
  screen: Screen;
  run: RunState | null;
  meta: MetaState;
}

export type Action =
  | {
      type: "START";
      classId: ClassId;
      name: string;
      seed: number;
      seedLabel: string;
      chainSource: "sui" | "local";
      address?: string;
      modifier: Modifier;
    }
  | { type: "REVEAL"; x: number; y: number }
  | { type: "TICK" }
  | { type: "SKILL" }
  | { type: "POTION" }
  | { type: "FLEE" }
  | { type: "CLOSE_BATTLE" }
  | { type: "SET_SPEED"; speed: 1 | 2 }
  | { type: "SHOP_BUY"; id: string }
  | { type: "CLOSE_SHOP" }
  | { type: "EVENT_CHOOSE"; optionId: string }
  | { type: "CLOSE_EVENT" }
  | { type: "PICK_RELIC"; relicId: string }
  | { type: "DESCEND" }
  | { type: "RETURN_CAMP" }
  | { type: "SPEND_TALENT"; talent: keyof Talents }
  | { type: "SET_NAME"; name: string }
  | { type: "SET_CLASS"; classId: ClassId }
  | { type: "TOGGLE_MUTE" }
  | { type: "SYNC_META"; meta: MetaState };
