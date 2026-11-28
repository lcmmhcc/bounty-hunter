import type { Action, RunState } from "../game/types";

export interface StartRunRequest {
  address: string;
  classId: number;
  seasonIndex?: number;
}

export interface StartRunResponse {
  run_id: string;
  daily_seed: number;
  run_salt: number;
  day: string;
  engine_version: string;
  season_object_id: string;
}

export interface CompleteRunRequest {
  actions: Action[];
  engine_version: string;
  score: number;
  floor: number;
  kills: number;
  victory: boolean;
}

export interface SettlementReceipt {
  season: number;
  run_id: string;
  player: string;
  score: number;
  floor: number;
  kills: number;
  victory: boolean;
  actions_hash: string;
  issued_at_ms: number;
  expires_at_ms: number;
}

export interface CompleteRunResponse {
  receipt: SettlementReceipt;
  signature: string;
  package_id: string;
  season_object_id: string;
  oracle_object_id: string;
  hunter_object_id: string;
  engine_version: string;
}

export function toCompleteRequest(run: RunState, engineVersion: string): CompleteRunRequest {
  return {
    actions: run.actions,
    engine_version: engineVersion,
    score: run.score,
    floor: run.floor,
    kills: run.kills,
    victory: run.phase === "victory",
  };
}
