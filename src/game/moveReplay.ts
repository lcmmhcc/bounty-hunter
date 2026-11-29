import type { TurnAction } from "./turn";

/**
 * Wire format for Move `run::Action { kind: u8, target: u8, value: u64 }`.
 * This is the hand-off between the local deterministic engine and the
 * on-chain replay module. It intentionally mirrors the Move struct exactly.
 */
export interface MoveAction {
  kind: number;
  target: number;
  value: number;
}

export const MOVE_ACTION = {
  reveal: 1,
  attack: 2,
  skill: 3,
  item: 4,
  descend: 5,
  talent: 6,
  shop: 7,
} as const;

const NO_TARGET = 255;
const TALENT_INDEX: Record<string, number> = { power: 0, vitality: 1, focus: 2 };

function monsterIndex(id: string | null): number {
  if (!id) return NO_TARGET;
  if (id === "boss") return 0;
  const match = /^m-\d+-(\d+)$/.exec(id);
  return match ? Number(match[1]) : NO_TARGET;
}

/** Convert the local action log into the exact Move wire shape. */
export function toMoveActions(actions: TurnAction[]): MoveAction[] {
  return actions.map((action): MoveAction => {
    switch (action.kind) {
      case "reveal":
        return { kind: MOVE_ACTION.reveal, target: action.index, value: 0 };
      case "attack":
        return { kind: MOVE_ACTION.attack, target: monsterIndex(action.target), value: 0 };
      case "skill":
        return { kind: MOVE_ACTION.skill, target: monsterIndex(action.target), value: action.index };
      case "scroll":
        return { kind: MOVE_ACTION.item, target: action.index, value: 0 };
      case "potion":
        return { kind: MOVE_ACTION.item, target: NO_TARGET, value: 1 };
      case "descend":
        return { kind: MOVE_ACTION.descend, target: 0, value: 0 };
      case "talent":
        return { kind: MOVE_ACTION.talent, target: TALENT_INDEX[action.id] ?? 0, value: 0 };
      case "shop":
        return { kind: MOVE_ACTION.shop, target: action.index, value: 0 };
    }
  });
}
