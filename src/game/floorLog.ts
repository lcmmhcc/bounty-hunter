import { toMoveActions, type MoveAction } from "./moveReplay";
import type { TurnAction } from "./turn";

/** One floor of a whole run: exactly the actions the client would submit. */
export interface FloorLog {
  floor: number;
  actions: MoveAction[];
}

/**
 * Split the action log into floors. A floor ends with its `descend`; floor 20 has
 * no descend, so everything after the 19th one belongs to it.
 */
export function splitFloors(actions: TurnAction[]): TurnAction[][] {
  const floors: TurnAction[][] = [[]];
  for (const action of actions) {
    floors[floors.length - 1].push(action);
    if (action.kind === "descend") floors.push([]);
  }
  return floors.filter((floor) => floor.length > 0);
}

/** Actions of one floor in the three parts the PTB carries. */
export function splitParts(actions: MoveAction[], parts = 3): MoveAction[][] {
  const size = Math.max(1, Math.ceil(actions.length / parts));
  const chunks: MoveAction[][] = [];
  for (let i = 0; i < parts; i += 1) {
    const chunk = actions.slice(i * size, (i + 1) * size);
    if (chunk.length > 0) chunks.push(chunk);
  }
  return chunks;
}

/** Whole-run log, one entry per floor. */
export function buildFloorLog(actions: TurnAction[]): FloorLog[] {
  return splitFloors(actions).map((floor, index) => ({ floor: index + 1, actions: toMoveActions(floor) }));
}
