import type { MetaState } from "./types";

const STORAGE_KEY = "abyss-bounty:meta:v1";

export function defaultMeta(): MetaState {
  return {
    version: 1,
    hunterName: "无名猎人",
    marks: 2,
    talents: { might: 0, vitality: 0, instinct: 0, greed: 0 },
    bestFloor: 0,
    totalRuns: 0,
    totalKills: 0,
    victories: 0,
    lastClass: "blade",
    muted: false,
    leaderboard: [],
  };
}

export function loadMeta(): MetaState {
  if (typeof window === "undefined") return defaultMeta();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaState>;
    const base = defaultMeta();
    return {
      ...base,
      ...parsed,
      talents: { ...base.talents, ...(parsed.talents ?? {}) },
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 10) : [],
    };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(meta: MetaState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // storage may be unavailable in private mode; the session still works.
  }
}
