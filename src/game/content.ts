import type {
  ClassId,
  Glyph,
  HunterClass,
  Modifier,
  Monster,
  Relic,
  Rarity,
  ShrineEvent,
  Slot,
  TileKind,
} from "./types";

export const CLASS_LIST: HunterClass[] = [
  {
    id: "blade",
    name: "铁誓剑士",
    en: "IRONSWORN",
    glyph: "sword",
    tagline: "以血为誓，以剑为墙",
    desc: "最沉稳的猎人。厚实的护甲与生命让他在深渊里走得更远，适合第一次下潜。",
    baseHp: 136,
    baseMp: 32,
    baseAtk: 17,
    baseDef: 5,
    baseCrit: 0.08,
    passive: "不屈之躯：最大生命 +8%，每场战斗首次受击伤害减半。",
    skill: {
      id: "cleave",
      name: "裂空斩",
      mp: 12,
      mult: 2.25,
      desc: "消耗 12 魔力，造成 225% 攻击力的重击。",
    },
    accent: "#d8a453",
  },
  {
    id: "ranger",
    name: "夜行游侠",
    en: "NIGHTSTALKER",
    glyph: "bow",
    tagline: "猎物从不知道箭从何来",
    desc: "高暴击、高收益。游侠靠精准的箭矢拆解强敌，并从每具尸体上多搜出几枚金币。",
    baseHp: 110,
    baseMp: 38,
    baseAtk: 14,
    baseDef: 3,
    baseCrit: 0.2,
    passive: "拾荒者：金币 +25%，暴击伤害 +10%，15% 概率闪避攻击。",
    skill: {
      id: "pierce",
      name: "穿心箭",
      mp: 10,
      mult: 1.65,
      alwaysCrit: true,
      desc: "消耗 10 魔力，射出必定暴击的一箭（165% 攻击力）。",
    },
    accent: "#6fb2a6",
  },
  {
    id: "warlock",
    name: "灰烬术士",
    en: "ASHBOUND",
    glyph: "staff",
    tagline: "烧尽一切，包括自己",
    desc: "脆皮但爆发极高。术士的技能无视护甲，还能在战后用余烬缝合伤口。",
    baseHp: 106,
    baseMp: 66,
    baseAtk: 12,
    baseDef: 3,
    baseCrit: 0.1,
    passive: "余烬回响：战斗开始获得护盾，施放技能回复 10% 生命。",
    skill: {
      id: "immolate",
      name: "焚魂",
      mp: 12,
      mult: 3,
      magic: true,
      burn: 3,
      desc: "消耗 12 魔力，无视护甲造成 300% 攻击力伤害，并灼烧 3 回合。",
    },
    accent: "#a684d6",
  },
];

export const CLASS_MAP: Record<ClassId, HunterClass> = {
  blade: CLASS_LIST[0],
  ranger: CLASS_LIST[1],
  warlock: CLASS_LIST[2],
};

export const RARITY_LABEL: Record<Rarity, string> = {
  common: "普通",
  rare: "稀有",
  epic: "史诗",
  legendary: "传说",
};

export const RARITY_COLOR: Record<Rarity, string> = {
  common: "#a9a292",
  rare: "#6fb2d6",
  epic: "#b98ae0",
  legendary: "#e7b45c",
};

export const TILE_META: Record<TileKind, { glyph: Glyph; label: string }> = {
  start: { glyph: "compass", label: "入口" },
  empty: { glyph: "rune", label: "空无" },
  monster: { glyph: "claw", label: "怪物" },
  elite: { glyph: "crown", label: "悬赏" },
  chest: { glyph: "chest", label: "宝箱" },
  stairs: { glyph: "stairs", label: "楼梯" },
  shop: { glyph: "shop", label: "黑市" },
  shrine: { glyph: "shrine", label: "祭坛" },
  fountain: { glyph: "fountain", label: "泉水" },
  trap: { glyph: "trap", label: "陷阱" },
  relic: { glyph: "relic", label: "遗物" },
  boss: { glyph: "skull", label: "首领" },
};

export interface MonsterTemplate {
  id: string;
  name: string;
  glyph: Glyph;
  hp: number;
  atk: number;
  def: number;
  gold: number;
  traits: Monster["traits"];
  minFloor: number;
  lore: string;
}

export const MONSTERS: MonsterTemplate[] = [
  {
    id: "bat",
    name: "穴居蝠",
    glyph: "bat",
    hp: 26,
    atk: 7,
    def: 0,
    gold: 9,
    traits: [],
    minFloor: 1,
    lore: "它的翅膀上沾着上一个猎人的血。",
  },
  {
    id: "slime",
    name: "腐化黏菌",
    glyph: "slime",
    hp: 40,
    atk: 6,
    def: 1,
    gold: 11,
    traits: ["poison"],
    minFloor: 1,
    lore: "黏液里浮着一张未完全溶解的脸。",
  },
  {
    id: "wolf",
    name: "影狼",
    glyph: "wolf",
    hp: 32,
    atk: 10,
    def: 1,
    gold: 13,
    traits: [],
    minFloor: 2,
    lore: "它不吠叫，只在阴影里计算你的咽喉。",
  },
  {
    id: "skeleton",
    name: "骨甲兵",
    glyph: "skull",
    hp: 48,
    atk: 8,
    def: 3,
    gold: 15,
    traits: [],
    minFloor: 2,
    lore: "锈死的剑仍记得生前的斩击。",
  },
  {
    id: "spider",
    name: "织网者",
    glyph: "spider",
    hp: 38,
    atk: 11,
    def: 1,
    gold: 16,
    traits: ["poison"],
    minFloor: 3,
    lore: "网的另一端，挂着三具空壳。",
  },
  {
    id: "golem",
    name: "石像鬼",
    glyph: "golem",
    hp: 74,
    atk: 9,
    def: 5,
    gold: 22,
    traits: [],
    minFloor: 3,
    lore: "教堂的守卫，至今仍在执行一道无人记得的命令。",
  },
  {
    id: "wraith",
    name: "哀嚎怨灵",
    glyph: "ghost",
    hp: 44,
    atk: 13,
    def: 2,
    gold: 20,
    traits: ["lifesteal"],
    minFloor: 4,
    lore: "它吸走温度，也吸走伤口里的血。",
  },
  {
    id: "hound",
    name: "深渊猎犬",
    glyph: "claw",
    hp: 58,
    atk: 14,
    def: 2,
    gold: 24,
    traits: ["enrage"],
    minFloor: 5,
    lore: "深渊领主放养的看门狗，嗅得到恐惧。",
  },
  {
    id: "witch",
    name: "沼泽巫婆",
    glyph: "eye",
    hp: 50,
    atk: 15,
    def: 1,
    gold: 27,
    traits: ["poison", "lifesteal"],
    minFloor: 6,
    lore: "她出售愿望，价格是你身上最暖的部分。",
  },
  {
    id: "knight",
    name: "堕落骑士",
    glyph: "shield",
    hp: 92,
    atk: 16,
    def: 6,
    gold: 34,
    traits: ["enrage"],
    minFloor: 7,
    lore: "铠甲内空无一物，只有不肯散去的誓言。",
  },
  {
    id: "flame",
    name: "熔火元素",
    glyph: "flame",
    hp: 78,
    atk: 19,
    def: 3,
    gold: 38,
    traits: [],
    minFloor: 8,
    lore: "被深渊点燃的旧日炉火，已忘了如何熄灭。",
  },
];

export interface BossTemplate {
  id: string;
  name: string;
  title: string;
  glyph: Glyph;
  hp: number;
  atk: number;
  def: number;
  gold: number;
  traits: Monster["traits"];
  lore: string;
  floor: number;
}

export const BOSSES: Record<number, BossTemplate> = {
  5: {
    id: "butcher",
    name: "屠夫 · 格罗姆",
    title: "第五层悬赏目标",
    glyph: "claw",
    hp: 420,
    atk: 26,
    def: 4,
    gold: 320,
    traits: ["enrage"],
    lore: "他把猎人的徽章串成项链，挂在油腻的围裙上。",
    floor: 5,
  },
  10: {
    id: "valos",
    name: "深渊领主 · 瓦洛斯",
    title: "最终悬赏目标",
    glyph: "crown",
    hp: 950,
    atk: 44,
    def: 8,
    gold: 900,
    traits: ["lifesteal", "enrage"],
    lore: "迷宫是他的胃。所有下潜者，最终都只是被消化的光。",
    floor: 10,
  },
};

export const FLOOR_THEMES = [
  { name: "苔痕回廊", hint: "潮湿的石阶通向更深处，空气里有铁锈味。" },
  { name: "沉没墓室", hint: "水位刚好没过脚踝，倒影比你慢半拍。" },
  { name: "蛛网矿脉", hint: "废弃的矿车装满白骨，矿灯还亮着。" },
  { name: "血锈祭坛", hint: "墙上的抓痕拼成同一个词：回头。" },
  { name: "屠夫巢穴", hint: "悬赏目标就在这一层。血腥味浓得像一堵墙。" },
  { name: "寒霜地窖", hint: "呼出的白雾久久不散，像另一个人的呼吸。" },
  { name: "腐化温室", hint: "不该在深渊里生长的花，开得异常鲜艳。" },
  { name: "龙骨长阶", hint: "台阶由巨兽的脊骨铺成，每一级都还在微微起伏。" },
  { name: "无光深渊", hint: "火光只能照亮三步，剩下的交给直觉。" },
  { name: "领主王座", hint: "王座空着，但整个迷宫都在看着你。" },
];

export const FLAVORS = [
  "墙上的火把忽然自己亮了，又自己灭了。",
  "你在石缝里摸到一枚刻着陌生名字的猎人徽章。",
  "远处传来铁链拖动的声音，随后归于寂静。",
  "地上有一串脚印，走到墙边就消失了。",
  "你听见自己的心跳，比脚步更响。",
  "一只白蛾绕着你的火把飞，直到烧成灰。",
  "石壁上刻着「不要相信第三层的泉水」。",
  "有谁在你身后轻轻叹了口气。你决定不回头。",
  "角落里堆着几件破旧装备，早已锈成一团。",
  "潮气里混着淡淡的甜味，让人莫名安心。",
  "你数了数墙上的划痕，正好是你下潜的天数。",
  "头顶传来脚步声。这里明明已经在地底。",
];

export const RELICS: Relic[] = [
  {
    id: "bloodfang",
    name: "血饮之牙",
    glyph: "claw",
    desc: "造成伤害的 15% 转化为自身生命。",
    effect: { lifesteal: 0.15 },
    rarity: "epic",
  },
  {
    id: "giantheart",
    name: "巨人之心",
    glyph: "shield",
    desc: "最大生命 +25%。",
    effect: { hpPct: 0.25 },
    rarity: "rare",
  },
  {
    id: "berserk",
    name: "狂战印记",
    glyph: "sword",
    desc: "攻击 +22%，但护甲 -1。",
    effect: { atkPct: 0.22, def: -1 },
    rarity: "epic",
  },
  {
    id: "huntereye",
    name: "猎手直觉",
    glyph: "eye",
    desc: "暴击率 +14%。",
    effect: { crit: 0.14 },
    rarity: "rare",
  },
  {
    id: "goldcompass",
    name: "黄金罗盘",
    glyph: "compass",
    desc: "金币收益 +60%。",
    effect: { goldPct: 0.6 },
    rarity: "rare",
  },
  {
    id: "thorns",
    name: "荆棘护符",
    glyph: "trap",
    desc: "反弹 30% 受到的伤害。",
    effect: { thorns: 0.3 },
    rarity: "epic",
  },
  {
    id: "mithril",
    name: "秘银甲片",
    glyph: "shield",
    desc: "护甲 +3。",
    effect: { def: 3 },
    rarity: "common",
  },
  {
    id: "abysseye",
    name: "深渊之眼",
    glyph: "eye",
    desc: "每场战斗开始时，先制攻击一次。",
    effect: { firstStrike: true },
    rarity: "legendary",
  },
  {
    id: "flask",
    name: "炼金残瓶",
    glyph: "potion",
    desc: "药水效果 +70%。",
    effect: { potionPct: 0.7 },
    rarity: "rare",
  },
  {
    id: "whisper",
    name: "亡者低语",
    glyph: "ghost",
    desc: "每击杀一个敌人，回复 7% 最大生命。",
    effect: { healOnKill: 0.07 },
    rarity: "epic",
  },
  {
    id: "core",
    name: "元素核心",
    glyph: "flame",
    desc: "技能伤害 +40%。",
    effect: { skillPct: 0.4 },
    rarity: "epic",
  },
  {
    id: "luckycoin",
    name: "幸运硬币",
    glyph: "coin",
    desc: "战利品品质提升一档。",
    effect: { rarityBoost: 1 },
    rarity: "legendary",
  },
];

export const RELIC_MAP: Record<string, Relic> = Object.fromEntries(
  RELICS.map((relic) => [relic.id, relic]),
);

export const MODIFIERS: Modifier[] = [
  {
    id: "ember",
    name: "余烬躁动",
    desc: "敌人攻击 +15%，金币收益 +35%",
    enemyAtkPct: 0.15,
    enemyHpPct: 0,
    goldPct: 0.35,
    healPct: 0,
  },
  {
    id: "plenty",
    name: "富饶深渊",
    desc: "金币收益 +55%，敌人生命 +10%",
    enemyAtkPct: 0,
    enemyHpPct: 0.1,
    goldPct: 0.55,
    healPct: 0,
  },
  {
    id: "bloodmoon",
    name: "血月低语",
    desc: "敌人生命 -12%，你的治疗效果 -25%",
    enemyAtkPct: 0,
    enemyHpPct: -0.12,
    goldPct: 0,
    healPct: -0.25,
  },
  {
    id: "tranquil",
    name: "死寂",
    desc: "敌人攻击 -12%，敌人生命 +12%",
    enemyAtkPct: -0.12,
    enemyHpPct: 0.12,
    goldPct: 0,
    healPct: 0,
  },
  {
    id: "greed",
    name: "贪婪回响",
    desc: "金币收益 +30%，敌人攻击 +8%",
    enemyAtkPct: 0.08,
    enemyHpPct: 0,
    goldPct: 0.3,
    healPct: 0,
  },
];

export const SLOT_LABEL: Record<Slot, string> = {
  weapon: "武器",
  armor: "护甲",
  trinket: "护符",
};

export const SLOT_GLYPH: Record<Slot, Glyph> = {
  weapon: "sword",
  armor: "shield",
  trinket: "relic",
};

const ITEM_NAMES: Record<Slot, Record<Rarity, string[]>> = {
  weapon: {
    common: ["锈蚀短剑", "矿工镐", "缺口猎刀"],
    rare: ["寒铁猎刃", "银纹长枪", "逐影弯刀"],
    epic: ["深渊噬牙", "血咒巨镰", "月蚀斩剑"],
    legendary: ["王权裁决", "星陨之刃", "无光终焉"],
  },
  armor: {
    common: ["皮革胸甲", "锁链背心", "破旧斗篷"],
    rare: ["猎手鳞甲", "秘银护胸", "守夜人甲"],
    epic: ["深渊骨铠", "龙鳞战衣", "血月胸甲"],
    legendary: ["不朽誓言", "星光壁垒", "永夜之拥"],
  },
  trinket: {
    common: ["兽牙项链", "铜制护符", "褪色徽章"],
    rare: ["猎鹰之眼", "银蛇指环", "迷雾吊坠"],
    epic: ["深渊之瞳", "血月护符", "亡者指环"],
    legendary: ["命运纺锤", "衔尾蛇环", "终焉之证"],
  },
};

const ITEM_FLAVOR: Record<Rarity, string[]> = {
  common: ["还能用，但别指望太久。", "上一任主人没能带走它。", "粗糙，却足够锋利。"],
  rare: ["工匠在剑柄里藏了一枚小小的祈祷。", "深渊里少见的完整装备。", "带着淡淡的冷意。"],
  epic: ["它似乎在渴望下一场杀戮。", "符纹在火光下缓慢游动。", "制作者的名字已被刻意磨去。"],
  legendary: ["它不属于这个时代。", "握住它的瞬间，你听见了深渊的心跳。", "传说中，它只认一位主人。"],
};

export function itemName(slot: Slot, rarity: Rarity, rngPick: (list: string[]) => string): string {
  return rngPick(ITEM_NAMES[slot][rarity]);
}

export function itemFlavor(rarity: Rarity, rngPick: (list: string[]) => string): string {
  return rngPick(ITEM_FLAVOR[rarity]);
}

export const SHRINES: ShrineEvent[] = [
  {
    id: "blade-altar",
    title: "血祭祭坛",
    flavor: "石槽里的血还没有干。一个没有脸的声音问：你愿意拿什么来换力量？",
    options: [
      {
        id: "blood",
        label: "割开手掌",
        desc: "失去 18% 最大生命，永久获得 +5 攻击",
        tone: "bad",
        effect: { hpPct: -0.18, atk: 5 },
      },
      {
        id: "coin",
        label: "献上金币",
        desc: "失去 120 金币，回复 35% 生命与魔力",
        tone: "neutral",
        effect: { gold: -120, hpPct: 0.35, mpPct: 0.35 },
      },
      {
        id: "leave",
        label: "转身离开",
        desc: "什么也不会发生",
        tone: "good",
        effect: {},
      },
    ],
  },
  {
    id: "whisper-well",
    title: "低语之井",
    flavor: "井底传来无数个你的声音，说着不同版本的结局。你伸手，摸到了冰冷的硬币。",
    options: [
      {
        id: "listen",
        label: "倾听低语",
        desc: "回复 30% 魔力，最大魔力 +8",
        tone: "good",
        effect: { mpPct: 0.3, maxMp: 8 },
      },
      {
        id: "fish",
        label: "打捞井底",
        desc: "70% 获得 180 金币，30% 失去 15% 生命",
        tone: "neutral",
        effect: { gamble: 180 },
      },
      {
        id: "drink",
        label: "饮下井水",
        desc: "回复 40% 生命，但最大生命 -6",
        tone: "neutral",
        effect: { hpPct: 0.4, maxHp: -6 },
      },
    ],
  },
  {
    id: "hunter-grave",
    title: "无名猎人墓",
    flavor: "墓碑上没有名字，只有一枚被劈成两半的猎人徽章。土里露出半截还能用的护符。",
    options: [
      {
        id: "dig",
        label: "挖开坟墓",
        desc: "暴击率 +6%，并失去 10% 生命",
        tone: "bad",
        effect: { crit: 0.06, hpPct: -0.1 },
      },
      {
        id: "pray",
        label: "为他祈祷",
        desc: "回复 25% 生命，获得 60 金币",
        tone: "good",
        effect: { hpPct: 0.25, gold: 60 },
      },
      {
        id: "mark",
        label: "记下名字",
        desc: "最大生命 +12",
        tone: "good",
        effect: { maxHp: 12 },
      },
    ],
  },
  {
    id: "mirror",
    title: "裂镜回廊",
    flavor: "镜中的你慢了半拍才抬头，嘴角带着不属于你的笑。",
    options: [
      {
        id: "touch",
        label: "触碰镜面",
        desc: "50% 攻击 +7，50% 攻击 -2",
        tone: "neutral",
        effect: { gamble: -1 },
      },
      {
        id: "break",
        label: "打碎镜子",
        desc: "失去 12% 生命，获得 150 金币",
        tone: "bad",
        effect: { hpPct: -0.12, gold: 150 },
      },
      {
        id: "ignore",
        label: "移开视线",
        desc: "回复 20% 生命",
        tone: "good",
        effect: { hpPct: 0.2 },
      },
    ],
  },
];

export const KEY_FLAVOR = [
  "一把缠着黑铁丝的钥匙，齿痕像某种牙齿。",
  "钥匙还是温的，仿佛刚从谁的身体里取出。",
  "青铜钥匙上刻着一行小字：向上是出口，向下是答案。",
];
