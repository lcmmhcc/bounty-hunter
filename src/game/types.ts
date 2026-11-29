export type ClassId = "blade" | "ranger" | "warlock";

/** SVG glyph names available to art components (Icons / MonsterArt). */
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

/** Display-only class profile used by art and title screens. */
export interface HunterClass {
  id: ClassId;
  name: string;
  en: string;
  glyph: Glyph;
  tagline: string;
  desc: string;
  accent: string;
}
