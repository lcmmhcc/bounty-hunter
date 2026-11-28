import type { RunState, Tile } from "../game/types";
import { Icon } from "./Icons";
import { GRID_SIZE } from "../game/engine";

const TILE_TONE: Record<string, string> = {
  monster: "is-monster",
  elite: "is-elite",
  boss: "is-boss",
  chest: "is-chest",
  stairs: "is-stairs",
  shop: "is-shop",
  shrine: "is-shrine",
  fountain: "is-fountain",
  trap: "is-trap",
  relic: "is-relic",
  start: "is-start",
};

function tileLabel(tile: Tile): string {
  if (tile.kind === "monster" && tile.cleared) return "已清理";
  if (tile.kind === "elite" && tile.cleared) return "悬赏完成";
  if (tile.kind === "boss" && tile.cleared) return "已讨伐";
  if (tile.kind === "empty") return "空无";
  return tile.label;
}

export function DungeonGrid({
  run,
  disabled,
  onReveal,
}: {
  run: RunState;
  disabled: boolean;
  onReveal: (x: number, y: number) => void;
}) {
  const reachable = new Set<string>();
  run.tiles.forEach((tile) => {
    if (!tile.revealed) return;
    const neighbors = [
      [tile.x + 1, tile.y],
      [tile.x - 1, tile.y],
      [tile.x, tile.y + 1],
      [tile.x, tile.y - 1],
    ];
    neighbors.forEach(([x, y]) => {
      if (x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE) return;
      const neighbor = run.tiles.find((entry) => entry.x === x && entry.y === y);
      if (neighbor && !neighbor.revealed) reachable.add(`${x}-${y}`);
    });
  });

  return (
    <div className="dungeon-grid" role="grid" aria-label={`第 ${run.floor} 层迷宫`}>
      {run.tiles.map((tile) => {
        const isCurrent = run.pos.x === tile.x && run.pos.y === tile.y;
        const isReachable = reachable.has(`${tile.x}-${tile.y}`);
        const tone = TILE_TONE[tile.kind] ?? "";
        const classes = [
          "tile",
          tone,
          tile.revealed ? "is-revealed" : "is-hidden",
          tile.cleared ? "is-cleared" : "",
          isReachable && !disabled ? "is-reachable" : "",
          isCurrent ? "is-current" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <button
            key={tile.id}
            type="button"
            role="gridcell"
            className={classes}
            onClick={() => onReveal(tile.x, tile.y)}
            disabled={disabled}
            title={
              tile.revealed
                ? `${tileLabel(tile)}${tile.kind === "stairs" ? " · 点击深入下一层" : ""}`
                : isReachable
                  ? "探索此处"
                  : "需要从已探索区域靠近"
            }
            aria-label={
              tile.revealed ? `${tile.x + 1},${tile.y + 1} ${tileLabel(tile)}` : `${tile.x + 1},${tile.y + 1} 未探索`
            }
          >
            {tile.revealed ? (
              <>
                <span className="tile-glyph">
                  <Icon name={tile.glyph} size={tile.kind === "boss" ? 30 : 26} strokeWidth={1.4} />
                </span>
                <span className="tile-label">{tileLabel(tile)}</span>
                {!tile.cleared && (tile.kind === "monster" || tile.kind === "elite" || tile.kind === "boss") && (
                  <span className="tile-alert" />
                )}
                {tile.kind === "stairs" && (
                  <span className="tile-badge">{run.player.keys > 0 ? "↓" : "锁"}</span>
                )}
                {isCurrent && <span className="tile-current" aria-hidden="true" />}
              </>
            ) : (
              <span className="tile-rune">
                <Icon name="rune" size={22} strokeWidth={1.2} />
                {isReachable && !disabled && <i className="rune-glow" />}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
