import type { ClassId, HunterClass } from "./types";

/**
 * Display-only class profiles.
 * Gameplay numbers live in `turn.ts` (CLASSES); keep presentation here.
 */
export const CLASS_MAP: Record<ClassId, HunterClass> = {
  blade: {
    id: "blade",
    name: "铁誓剑士",
    en: "IRONSWORN",
    glyph: "sword",
    tagline: "以血为誓，以剑为墙",
    desc: "最沉稳的猎人。厚实的护甲与生命让他在深渊里走得更远，适合第一次下潜。",
    accent: "#d8a453",
  },
  ranger: {
    id: "ranger",
    name: "夜行游侠",
    en: "NIGHTSTALKER",
    glyph: "bow",
    tagline: "猎物从不知道箭从何来",
    desc: "高暴击、高收益。游侠靠精准的箭矢拆解强敌，并从每具尸体上多搜出几枚金币。",
    accent: "#6fb2a6",
  },
  warlock: {
    id: "warlock",
    name: "灰烬术士",
    en: "ASHBOUND",
    glyph: "staff",
    tagline: "烧尽一切，包括自己",
    desc: "脆皮但爆发极高。术士的技能无视护甲，还能在战后用余烬缝合伤口。",
    accent: "#a684d6",
  },
};
