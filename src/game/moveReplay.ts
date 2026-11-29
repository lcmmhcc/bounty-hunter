import type { ScrollId, TalentId, TurnAction } from "./turn";
import { TALENTS } from "./turn";

/**
 * Wire format for Move `run_map::Action { kind: u8, target: u8, value: u64 }`.
 * This is the hand-off between the local deterministic engine and the on-chain
 * replay module. It intentionally mirrors the Move struct exactly.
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
  /** Local-only: records `selectedId`, so the chain can drop a dead selection. */
  select: 8,
} as const;

/** `run_map::ITEM_POTION`; scrolls sit at `index + 1` in `item` actions. */
const ITEM_POTION = 0;
const NO_TARGET = 255;

/** Monster index on the wire: `m-<floor>-<index>` and the boss are both index 0. */
export function monsterIndex(id: string | null): number {
  if (!id) return NO_TARGET;
  if (id === "boss") return 0;
  const match = /^m-\d+-(\d+)$/.exec(id);
  return match ? Number(match[1]) : NO_TARGET;
}

/**
 * Scrolls in `run_map::scroll_stats` order. The local scroll id has to be found by
 * its position in the bar, so the encoding also needs the bar itself.
 */
const SCROLL_INDEX: Record<ScrollId, number> = { fire: 0, frost: 1, heal: 2, ward: 3 };

/** The talent card the wire carries (`run_map::TALENT_*`). */
function talentIndex(id: TalentId): number {
  return TALENTS[id].index;
}

/**
 * Convert one local action into the exact Move wire shape. The action log is the
 * replay: if a client-side effect is not representable here, it must not exist in
 * `turn.ts` either, or the chain state diverges from the local one.
 */
export function toMoveAction(action: TurnAction): MoveAction | null {
  switch (action.kind) {
    case "reveal":
      return { kind: MOVE_ACTION.reveal, target: action.index, value: 0 };
    case "attack":
      return { kind: MOVE_ACTION.attack, target: monsterIndex(action.target), value: 0 };
    case "skill":
      return { kind: MOVE_ACTION.skill, target: monsterIndex(action.target), value: action.index };
    case "scroll":
      return { kind: MOVE_ACTION.item, target: NO_TARGET, value: action.index + 1 };
    case "potion":
      return { kind: MOVE_ACTION.item, target: NO_TARGET, value: ITEM_POTION };
    case "descend":
      return { kind: MOVE_ACTION.descend, target: 0, value: 0 };
    case "talent":
      return { kind: MOVE_ACTION.talent, target: talentIndex(action.id), value: 0 };
    case "shop":
      return { kind: MOVE_ACTION.shop, target: action.index, value: 0 };
    case "select":
      // Selection is aiming, and the target already rides on the `attack` /
      // `skill` / `scroll` that follows. Clearing it (`target: null` on the wire,
      // `run_map.selected = 255`) matters because the chain drops the selection
      // when the selected monster dies.
      return action.target
        ? null
        : { kind: MOVE_ACTION.select, target: NO_TARGET, value: 0 };
  }
}

/** `toMoveAction` without the selection steps, which never reach the chain. */
export function toMoveActions(actions: TurnAction[]): MoveAction[] {
  return actions.flatMap((action) => {
    const encoded = toMoveAction(action);
    return encoded ? [encoded] : [];
  });
}

/** Local scroll id for a `run_map::scroll_stats` index (drops and the shop use it). */
export function scrollIdForIndex(index: number): ScrollId {
  const found = (Object.keys(SCROLL_INDEX) as ScrollId[]).find((id) => SCROLL_INDEX[id] === index);
  if (!found) throw new Error(`unknown scroll index ${index}`);
  return found;
}
