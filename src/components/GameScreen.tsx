import type { Dispatch } from "react";
import type { Action, GameState } from "../game/types";
import { CLASS_MAP, FLOOR_THEMES, RARITY_COLOR } from "../game/content";
import { derive, scoreOf } from "../game/engine";
import type { DailySeed } from "../game/dailySeed";
import { DungeonGrid } from "./DungeonGrid";
import { BattleOverlay } from "./BattleOverlay";
import { EventOverlay, RelicOverlay, ResultOverlay, ShopOverlay } from "./Overlays";
import { HunterPortrait, Icon } from "./Icons";
import { Bar, SectionTitle, Tag } from "./ui";
import { WalletMenu } from "./WalletMenu";

function fmt(value: number): string {
  return value.toLocaleString("zh-CN");
}

export function GameScreen({
  state,
  dispatch,
  daily,
  onRestart,
}: {
  state: GameState;
  dispatch: Dispatch<Action>;
  daily: DailySeed;
  onRestart: () => void;
}) {
  const run = state.run;
  if (!run) return null;
  const klass = CLASS_MAP[run.player.classId];
  const d = derive(run.player);
  const theme = FLOOR_THEMES[Math.min(FLOOR_THEMES.length - 1, run.floor - 1)];
  const stairs = run.tiles.find((tile) => tile.kind === "stairs" && tile.revealed);
  const boss = run.tiles.find((tile) => tile.kind === "boss");
  const eliteLeft = run.tiles.filter((tile) => tile.kind === "elite" && !tile.cleared).length;
  const overlayOpen = Boolean(run.battle || run.shop || run.event || run.relicOffer);
  const canDescend = Boolean(
    stairs &&
      run.player.keys > 0 &&
      !overlayOpen &&
      (run.floor !== 5 || run.bossDown) &&
      run.phase === "explore",
  );
  const isBossFloor = run.floor === 5 || run.floor === 10;

  return (
    <div className={`game-screen ${run.phase !== "explore" ? "is-ended" : ""}`}>
      <div className="ambient" aria-hidden="true">
        <div className="ambient-glow one" />
        <div className="ambient-glow two" />
        <div className="ambient-grid" />
      </div>

      <header className="hud">
        <div className="hud-brand">
          <span className="brand-sigil"><Icon name="rune" size={20} /></span>
          <div>
            <strong>深渊悬赏</strong>
            <em>ABYSS BOUNTY</em>
          </div>
        </div>

        <div className="hud-floor">
          <span className="hud-floor-index">FLOOR {String(run.floor).padStart(2, "0")}</span>
          <h1>{theme.name}</h1>
          {isBossFloor && <Tag tone="red">悬赏层</Tag>}
        </div>

        <div className="hud-right">
          <div className="hud-chip" title={run.modifier.desc}>
            <Icon name="flame" size={14} />
            <span>{run.modifier.name}</span>
          </div>
          <div className="hud-chip is-seed" title={run.seedLabel}>
            <Icon name="compass" size={14} />
            <span>{run.chainSource === "sui" ? "链上种子" : "本地种子"}</span>
          </div>
          <button
            type="button"
            className={`icon-btn sound-btn ${state.meta.muted ? "is-muted" : ""}`}
            onClick={() => dispatch({ type: "TOGGLE_MUTE" })}
            aria-label={state.meta.muted ? "开启音效" : "关闭音效"}
            title={state.meta.muted ? "开启音效" : "关闭音效"}
          >
            {state.meta.muted ? "♪̸" : "♪"}
          </button>
          <WalletMenu compact />
        </div>
      </header>

      <main className="board">
        <aside className="panel hunter-panel">
          <div className="hunter-banner">
            <div className="hunter-portrait-wrap">
              <HunterPortrait classId={run.player.classId} />
              <span className="hunter-level">HUNTER</span>
            </div>
            <div className="hunter-identity">
              <h2>{run.player.name}</h2>
              <em style={{ color: klass.accent }}>{klass.en}</em>
              <span className="hunter-class">{klass.name}</span>
            </div>
          </div>

          <div className="vitals">
            <div className="vital-row">
              <span className="vital-label">生命</span>
              <Bar value={run.player.hp} max={d.maxHp} variant="hp" />
            </div>
            <div className="vital-row">
              <span className="vital-label">魔力</span>
              <Bar value={run.player.mp} max={d.maxMp} variant="mp" />
            </div>
          </div>

          <div className="stat-grid">
            <div><Icon name="sword" size={15} /><span>攻击</span><strong>{d.atk}</strong></div>
            <div><Icon name="shield" size={15} /><span>护甲</span><strong>{d.def}</strong></div>
            <div><Icon name="eye" size={15} /><span>暴击</span><strong>{Math.round(d.crit * 100)}%</strong></div>
            <div><Icon name="coin" size={15} /><span>金币</span><strong>{fmt(run.player.gold)}</strong></div>
          </div>

          <div className="resource-row">
            <div title="治疗药剂"><Icon name="potion" size={17} /><b>{run.player.potions}</b><span>药剂</span></div>
            <div title="楼梯钥匙"><Icon name="key" size={17} /><b>{run.player.keys}</b><span>钥匙</span></div>
            <button
              type="button"
              className="potion-quick"
              onClick={() => dispatch({ type: "POTION" })}
              disabled={run.player.potions <= 0 || run.player.hp >= d.maxHp || run.phase !== "explore"}
              title="饮用治疗药剂"
            >
              <Icon name="potion" size={15} /> 饮用
            </button>
          </div>

          <div className="equip-block">
            <SectionTitle en="EQUIPMENT">装备</SectionTitle>
            {(Object.keys(run.player.equipment) as Array<keyof typeof run.player.equipment>).map((slot) => {
              const item = run.player.equipment[slot];
              return (
                <div key={slot} className={`equip-row ${item ? "has-item" : ""}`}>
                  <span className="equip-icon" style={{ color: item ? RARITY_COLOR[item.rarity] : undefined }}>
                    <Icon name={item ? item.glyph : "shield"} size={16} />
                  </span>
                  <div className="equip-info">
                    <span>{slot === "weapon" ? "武器" : slot === "armor" ? "护甲" : "护符"}</span>
                    <strong style={{ color: item ? RARITY_COLOR[item.rarity] : undefined }}>
                      {item ? item.name : "—"}
                    </strong>
                  </div>
                  {item && (
                    <span className="equip-stats">
                      {item.atk ? `+${item.atk}攻 ` : ""}
                      {item.def ? `+${item.def}甲 ` : ""}
                      {item.hp ? `+${item.hp}命 ` : ""}
                      {item.crit ? `+${Math.round(item.crit * 100)}%暴` : ""}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bounty-mini">
            <SectionTitle en="BOUNTY">悬赏目标</SectionTitle>
            {[
              { floor: 5, name: "屠夫 · 格罗姆", done: run.floor > 5 || (run.floor === 5 && run.bossDown) },
              { floor: 10, name: "深渊领主 · 瓦洛斯", done: run.phase === "victory" },
            ].map((target) => {
              const active = run.floor === target.floor && !target.done;
              return (
                <div key={target.floor} className={`bounty-mini-row ${target.done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
                  <span className="bounty-floor">F{target.floor}</span>
                  <div>
                    <strong>{target.name}</strong>
                    <em>{target.done ? "已讨伐" : active ? "就在这一层" : `第 ${target.floor} 层`}</em>
                  </div>
                  <Icon name={target.done ? "crown" : "skull"} size={15} />
                </div>
              );
            })}
          </div>

          <div className="relic-panel side-relics">
            <SectionTitle en="RELICS">遗物</SectionTitle>
            {run.player.relics.length === 0 ? (
              <p className="relic-empty">祭坛与首领层会给出改变构筑的遗物。</p>
            ) : (
              <div className="relic-list">
                {run.player.relics.map((relic) => (
                  <div key={relic.id} className="relic-row" style={{ borderColor: `${RARITY_COLOR[relic.rarity]}44` }}>
                    <span className="relic-icon" style={{ color: RARITY_COLOR[relic.rarity] }}>
                      <Icon name={relic.glyph} size={17} />
                    </span>
                    <div>
                      <strong>{relic.name}</strong>
                      <em>{relic.desc}</em>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="hunter-passive">
            <Icon name="rune" size={14} />
            <span>{klass.passive}</span>
          </div>
        </aside>

        <section className="stage">
          <header className="floor-head">
            <div className="floor-title">
              <div className="floor-kicker">
                <span>第 {String(run.floor).padStart(2, "0")} 层</span>
                <i />
                <span>{run.seedLabel}</span>
              </div>
              <h2>{theme.name}</h2>
              <p>{theme.hint}</p>
            </div>
            <div className="floor-actions">
              <div className={`status-pill ${run.player.keys > 0 ? "is-ok" : "is-warn"}`}>
                <Icon name="key" size={15} />
                <span>{run.player.keys > 0 ? "钥匙已就绪" : "寻找钥匙"}</span>
              </div>
              {stairs && (
                <button
                  type="button"
                  className="btn btn-primary descend-btn"
                  disabled={!canDescend}
                  onClick={() => dispatch({ type: "DESCEND" })}
                >
                  <Icon name="stairs" size={16} />
                  {run.floor === 5 && !run.bossDown
                    ? "先击败屠夫"
                    : run.player.keys > 0
                      ? "深入下一层"
                      : "楼梯已封印"}
                </button>
              )}
            </div>
          </header>

          <div className={`grid-frame ${overlayOpen ? "is-dimmed" : ""}`}>
            <div className="grid-corner tl" />
            <div className="grid-corner tr" />
            <div className="grid-corner bl" />
            <div className="grid-corner br" />
            <DungeonGrid
              run={run}
              disabled={overlayOpen || run.phase !== "explore"}
              onReveal={(x, y) => dispatch({ type: "REVEAL", x, y })}
            />
            <div className="grid-caption">
              <span><i className="dot dot-gold" />点击相邻石块探索</span>
              <span><i className="dot dot-red" />红色 = 敌人</span>
              <span><i className="dot dot-blue" />蓝色 = 楼梯 / 钥匙</span>
            </div>
          </div>

          <div className="log-panel">
            <div className="log-head">
              <SectionTitle en="DESCENT LOG">深渊日志</SectionTitle>
              <span className="log-count">{run.turns} 次探索</span>
            </div>
            <div className="log-list">
              {run.log.slice(0, 14).map((entry) => (
                <div key={entry.id} className={`log-entry tone-${entry.tone}`}>
                  <span className="log-icon">{entry.glyph ? <Icon name={entry.glyph} size={13} /> : <i />}</span>
                  <p>{entry.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <aside className="panel side-panel">
          <section className="objective-panel">
            <SectionTitle en="BOUNTY">本层悬赏</SectionTitle>
            <div className="floor-track" aria-label="下潜进度">
              {Array.from({ length: 10 }).map((_, index) => {
                const floor = index + 1;
                const cleared = floor < run.floor;
                const current = floor === run.floor;
                const bossFloor = floor === 5 || floor === 10;
                return (
                  <span
                    key={floor}
                    className={`track-node ${cleared ? "is-cleared" : ""} ${current ? "is-current" : ""} ${bossFloor ? "is-boss" : ""}`}
                    title={`第 ${floor} 层${bossFloor ? " · 悬赏目标" : ""}`}
                  >
                    {bossFloor ? <Icon name="skull" size={11} /> : floor}
                  </span>
                );
              })}
            </div>

            <div className="objective-list">
              <div className={run.player.keys > 0 ? "is-done" : ""}>
                <span className="obj-icon"><Icon name="key" size={16} /></span>
                <div>
                  <strong>楼梯钥匙</strong>
                  <em>{run.player.keys > 0 ? "已取得，可深入下一层" : "击败悬赏目标或搜刮宝箱"}</em>
                </div>
                <span className="obj-count">{run.player.keys}</span>
              </div>
              {isBossFloor ? (
                <div className={run.bossDown ? "is-done" : ""}>
                  <span className="obj-icon obj-danger"><Icon name="skull" size={16} /></span>
                  <div>
                    <strong>{boss?.monster?.name ?? "悬赏目标"}</strong>
                    <em>{run.bossDown ? "已讨伐" : "本层最终目标，击败后解锁楼梯"}</em>
                  </div>
                  <span className="obj-count">{run.bossDown ? "✓" : "!"}</span>
                </div>
              ) : (
                <div className={eliteLeft === 0 ? "is-done" : ""}>
                  <span className="obj-icon obj-danger"><Icon name="crown" size={16} /></span>
                  <div>
                    <strong>悬赏目标</strong>
                    <em>{eliteLeft === 0 ? "本层威胁已清除" : `还有 ${eliteLeft} 个钥匙持有者`}</em>
                  </div>
                  <span className="obj-count">{eliteLeft}</span>
                </div>
              )}
              <div className="objective-modifier">
                <span className="obj-icon"><Icon name="flame" size={16} /></span>
                <div>
                  <strong>{run.modifier.name}</strong>
                  <em>{run.modifier.desc}</em>
                </div>
              </div>
            </div>
          </section>

          <section className="archive-panel">
            <SectionTitle en="ARCHIVE">深渊档案</SectionTitle>
            <div className="archive-list">
              <div><span>迷宫种子</span><strong>{run.seedLabel}</strong></div>
              <div><span>今日词条</span><strong>{run.modifier.name}</strong></div>
              <div><span>金币加成</span><strong>+{Math.round((d.goldPct + run.modifier.goldPct) * 100)}%</strong></div>
              <div><span>暴击伤害</span><strong>{run.player.classId === "ranger" ? "195%" : "180%"}</strong></div>
            </div>
          </section>

          <section className="board-preview">
            <SectionTitle en="BOUNTY BOARD">悬赏榜</SectionTitle>
            {state.meta.leaderboard.length === 0 ? (
              <p className="relic-empty">还没有记录。完成这次下潜，把名字留在这里。</p>
            ) : (
              <div className="preview-list">
                {state.meta.leaderboard.slice(0, 3).map((entry, index) => (
                  <div key={entry.id} className="preview-row">
                    <span className="preview-rank">{String(index + 1).padStart(2, "0")}</span>
                    <span className="preview-name">{entry.name}</span>
                    <span className="preview-floor">F{entry.floor}</span>
                    <strong>{entry.score.toLocaleString()}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="hunter-tip">
            <Icon name="eye" size={15} />
            <p>
              {isBossFloor && !run.bossDown
                ? "悬赏首领每 3 回合会发动一次重击，留好药剂与技能。"
                : run.player.keys === 0
                  ? "击败「悬赏目标」必定掉落钥匙；宝箱也有概率开出。"
                  : stairs
                    ? "楼梯已解锁。你可以继续搜刮，或立刻深入下一层。"
                    : "钥匙已到手，沿已探索区域继续寻找向下的楼梯。"}
            </p>
          </div>

          <section className="run-stats">
            <div><em>当前分数</em><strong>{fmt(scoreOf(run))}</strong></div>
            <div><em>击杀</em><strong>{run.kills}</strong></div>
            <div><em>悬赏</em><strong>{run.elites}</strong></div>
            <div><em>楼层</em><strong>{run.floor} / 10</strong></div>
          </section>

          <div className="side-note">
            <Icon name="compass" size={14} />
            <span>
              {run.chainSource === "sui"
                ? `本局迷宫由 ${run.seedLabel} 派生。`
                : "当前为本地种子；连接网络后可获取链上每日迷宫。"}
            </span>
          </div>
        </aside>
      </main>

      {run.battle && <BattleOverlay run={run} dispatch={dispatch} />}
      {!run.battle && run.event && <EventOverlay run={run} dispatch={dispatch} />}
      {!run.battle && !run.event && run.shop && <ShopOverlay run={run} dispatch={dispatch} />}
      {!run.battle && !run.event && !run.shop && run.relicOffer && (
        <RelicOverlay run={run} offer={run.relicOffer} dispatch={dispatch} />
      )}
      {!run.battle && !run.event && !run.shop && !run.relicOffer && run.phase !== "explore" && (
        <ResultOverlay run={run} meta={state.meta} dispatch={dispatch} daily={daily} onRestart={onRestart} />
      )}
    </div>
  );
}
