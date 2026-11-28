import { MODIFIERS } from "./content";
import { hashString } from "./rng";
import type { Modifier } from "./types";

const GRAPHQL_URL =
  import.meta.env.VITE_SUI_GRAPHQL_URL ?? "https://graphql.testnet.sui.io/graphql";

const EPOCH_QUERY = `query DailyEpoch {
  epochs(last: 3) {
    nodes {
      epochId
      startTimestamp
      endTimestamp
    }
  }
}`;

export interface DailySeed {
  seed: number;
  dateKey: string;
  label: string;
  source: "sui" | "local";
  epoch?: number;
  epochStart?: string;
}

export function shanghaiDateKey(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function pickModifier(seed: number): Modifier {
  const index = hashString(`modifier:${seed}`) % MODIFIERS.length;
  return MODIFIERS[index];
}

interface EpochNode {
  epochId: number | string;
  startTimestamp: string;
  endTimestamp?: string | null;
}

interface EpochResponse {
  data?: { epochs?: { nodes?: EpochNode[] } };
  errors?: { message: string }[];
}

/**
 * The daily dungeon is seeded by the SUI epoch that contains 00:00 in Beijing.
 * Epochs are immutable once closed, so every hunter on the same date resolves
 * to the same on-chain epoch and therefore the same maze.
 */
export async function fetchDailySeed(): Promise<DailySeed> {
  const dateKey = shanghaiDateKey();
  const fallback: DailySeed = {
    seed: hashString(`abyss:${dateKey}`),
    dateKey,
    label: `${dateKey} · 本地印记`,
    source: "local",
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: EPOCH_QUERY }),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!response.ok) return fallback;
    const json = (await response.json()) as EpochResponse;
    const nodes = json.data?.epochs?.nodes ?? [];
    if (!nodes.length) return fallback;

    const midnight = new Date(`${dateKey}T00:00:00+08:00`).getTime();
    const epoch =
      nodes.find((node) => {
        const start = new Date(node.startTimestamp).getTime();
        const end = node.endTimestamp ? new Date(node.endTimestamp).getTime() : Number.POSITIVE_INFINITY;
        return start <= midnight && end > midnight;
      }) ?? nodes[0];

    const epochId = Number(epoch.epochId);
    return {
      seed: hashString(`abyss:${dateKey}:${epoch.epochId}:${epoch.startTimestamp}`),
      dateKey,
      label: `${dateKey} · SUI 纪元 #${epochId}`,
      source: "sui",
      epoch: epochId,
      epochStart: epoch.startTimestamp,
    };
  } catch {
    return fallback;
  }
}

export const SUI_NETWORK_LABEL = "SUI TESTNET";
