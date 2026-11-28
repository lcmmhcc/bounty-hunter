import { API_URL } from "../constants";
import type {
  CompleteRunRequest,
  CompleteRunResponse,
  StartRunRequest,
  StartRunResponse,
} from "./types";

const TOKEN_KEY = "abyss-bounty:jwt";

export function getAuthToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function hasBackend(): boolean {
  return API_URL.trim().length > 0;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(`${API_URL.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`${response.status} ${response.statusText}${text ? `: ${text}` : ""}`);
  }
  return (await response.json()) as T;
}

export function startRun(body: StartRunRequest): Promise<StartRunResponse> {
  return request<StartRunResponse>("/v1/runs", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function completeRun(runId: string, body: CompleteRunRequest): Promise<CompleteRunResponse> {
  return request<CompleteRunResponse>(`/v1/runs/${encodeURIComponent(runId)}/complete`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getLeaderboard(season: string): Promise<unknown> {
  return request(`/v1/leaderboard?season=${encodeURIComponent(season)}`);
}
