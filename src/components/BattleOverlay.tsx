import type { CSSProperties, Dispatch } from "react";
import type { Action, MonsterTrait, RunState } from "../game/types";
import { CLASS_MAP } from "../game/content";
import { derive } from "../game/engine";
import { HunterPortrait, Icon } from "./Icons";
import { Bar, Tag } from "./ui";

const TRAIT_LABEL: Record<MonsterTrait, { label: string; tone: "red" | "teal" | "violet" }> = {
  poison: { label: "淬毒", tone: "teal" },
  lifesteal: { label: "吸血", tone: "violet" },
  enrage: { label: "狂暴", tone: "red" },
};

export function BattleOverlay({
  run,
  dispatch,
}: {
  run: RunState;
  dispatch: Dispatch<Action>;
}) {
  const battle = run.battle;
  if (!battle) return null;
  const klass = CLASS_MAP[run.player.classId];
  const d = derive(run.player);
  const skill = klass.skill;
  const hpPct = Math.max(0, battle.enemyHp / battle.enemyMaxHp);
  const enemyDown = battle.status === "won";
  const playerDown = battle.status === "lost";
  const fled = battle.status === "fled";
  const ended = enemyDown || playerDown || fled;
  const lastHit = battle.lastHit;

  return (
    <div className="overlay battle-overlay">
      <div className={`battle-card ${battle.kind === "boss" ? "is-boss" : ""} ${ended ? "is-ended" : ""}`}>
        <span className="modal-corner tl" />
        <span className="modal-corner tr" />
        <span className="modal-corner bl" />
        <span className="modal-corner br" />

        <header className="battle-head">
          <div>
            <p className="eyebrow">
              {battle.kind === "boss" ? "BOUNTY TARGET" : battle.kind === "elite" ? "ELITE HUNTER" : "ENCOUNTER"}
            </p>
            <h2>{battle.name}</h2>
            {battle.title && <span className="battle-title">{battle.title}</span>}
          </div>
          <div className="battle-meta">
            <Tag tone={battle.kind === "boss" ? "red" : "muted"}>Lv.{battle.level}</Tag>
            <span className="battle-round">回合 {battle.round}</span>
            {battle.status === "active" && (
              <span className="auto-badge"><i />自动战斗中</span>
            )}
          </div>
        </header>

        <div className="battle-arena">
          <div className="arena-side arena-player">
            <div className="arena-portrait">
              <HunterPortrait classId={run.player.classId} />
            </div>
            <div className="arena-name">
              <strong>{run.player.name}</strong>
              <em style={{ color: klass.accent }}>{klass.name}</em>
            </div>
            <Bar value={run.player.hp} max={d.maxHp} variant="hp" />
            <Bar value={run.player.mp} max={d.maxMp} variant="mp" />
            <div className="arena-stats">
              <span><Icon name="sword" size={12} /> {d.atk}</span>
              <span><Icon name="shield" size={12} /> {d.def}</span>
              <span><Icon name="eye" size={12} /> {Math.round(d.crit * 100)}%</span>
              {battle.barrier > 0 && <span className="barrier-chip">盾 {battle.barrier}</span>}
            </div>
            {lastHit?.side === "enemy" && (
              <span key={`p-${battle.round}`} className={`damage-float is-player ${lastHit.crit ? "is-crit" : ""}`}>
                -{lastHit.amount}
              </span>
            )}
          </div>

          <div className="arena-center">
            <span className="vs-mark">VS</span>
            <span className="battle-line" />
          </div>

          <div className={`arena-side arena-enemy ${lastHit?.side === "player" ? "is-hit" : ""}`} key={`enemy-${battle.round}-${battle.status}`}>
            <div className="enemy-emblem" style={{ borderColor: battle.kind === "boss" ? "#c0423d" : undefined }}>
              <span className="emblem-ring" />
              <span className="emblem-ring second" />
              <span className="enemy-glyph">
                <Icon name={battle.glyph} size={46} strokeWidth={1.2} />
              </span>
              {lastHit?.side === "player" && (
                <span key={`e-${battle.round}`} className={`damage-float ${lastHit.crit ? "is-crit" : ""}`}>
                  -{lastHit.amount}
                </span>
              )}
            </div>
            <div className="enemy-traits">
              {battle.traits.map((trait) => (
                <Tag key={trait} tone={TRAIT_LABEL[trait].tone}>
                  {TRAIT_LABEL[trait].label}
                </Tag>
              ))}
              {battle.enraged && <Tag tone="red">已狂暴</Tag>}
              {battle.poisonTurns > 0 && <Tag tone="teal">你中毒 · {battle.poisonTurns}</Tag>}
              {battle.burnTurns > 0 && <Tag tone="gold">灼烧 · {battle.burnTurns}</Tag>}
            </div>
            <div className="enemy-hp">
              <Bar value={battle.enemyHp} max={battle.enemyMaxHp} variant="enemy" />
            </div>
            <p className="enemy-lore">{battle.lore}</p>
          </div>
        </div>

        <div className="battle-feed" aria-live="polite">
          {battle.events.slice(0, 3).map((event) => (
            <div key={event.id} className={`feed-line side-${event.side} kind-${event.kind}`}>
              <i />
              <span>{event.text}</span>
            </div>
          ))}
          {battle.events.length === 0 && <div className="feed-line"><span>战斗开始。</span></div>}
        </div>

        {!ended ? (
          <div className="battle-actions">
            <button
              type="button"
              className="action-btn action-skill"
              onClick={() => dispatch({ type: "SKILL" })}
              disabled={run.player.mp < skill.mp}
              style={{ "--accent": klass.accent } as CSSProperties}
            >
              <Icon name={klass.glyph} size={18} />
              <span>
                <strong>{skill.name}</strong>
                <em>{skill.mp} 魔力</em>
              </span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={() => dispatch({ type: "POTION" })}
              disabled={run.player.potions <= 0}
            >
              <Icon name="potion" size={18} />
              <span>
                <strong>治疗药剂</strong>
                <em>剩余 {run.player.potions}</em>
              </span>
            </button>
            <button
              type="button"
              className="action-btn is-ghost"
              onClick={() => dispatch({ type: "FLEE" })}
              disabled={battle.kind === "boss"}
              title={battle.kind === "boss" ? "悬赏目标封锁了退路" : "55% 概率脱离战斗"}
            >
              <Icon name="rune" size={18} />
              <span>
                <strong>撤退</strong>
                <em>{battle.kind === "boss" ? "无法撤退" : "55% 成功"}</em>
              </span>
            </button>
            <div className="speed-toggle">
              <button
                type="button"
                className={battle.speed === 1 ? "is-on" : ""}
                onClick={() => dispatch({ type: "SET_SPEED", speed: 1 })}
              >
                ×1
              </button>
              <button
                type="button"
                className={battle.speed === 2 ? "is-on" : ""}
                onClick={() => dispatch({ type: "SET_SPEED", speed: 2 })}
              >
                ×2
              </button>
            </div>
          </div>
        ) : (
          <div className={`battle-result ${enemyDown ? "is-win" : playerDown ? "is-lose" : "is-flee"}`}>
            <div className="result-line">
              <Icon name={enemyDown ? "crown" : playerDown ? "skull" : "rune"} size={26} />
              <div>
                <strong>{enemyDown ? "猎物倒下了" : playerDown ? "你倒下了" : "你脱离了战斗"}</strong>
                <span>
                  {enemyDown
                    ? `战利品已收入行囊${battle.keyReward ? " · 获得一把钥匙" : ""}`
                    : playerDown
                      ? `本次下潜止步于第 ${run.floor} 层`
                      : "怪物仍守在原地，你可以整备后再来"}
                </span>
              </div>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "CLOSE_BATTLE" })}>
              {enemyDown ? "收下战利品" : playerDown ? "结束下潜" : "返回走廊"}
            </button>
          </div>
        )}

        <footer className="battle-foot">
          <span className="hp-readout">
            <i style={{ width: `${hpPct * 100}%` }} />
          </span>
          <span>敌人生命 {Math.max(0, Math.ceil(battle.enemyHp))} / {battle.enemyMaxHp}</span>
          <span className="battle-foot-note">
            {enemyDown ? "BOUNTY CLAIMED" : battle.kind === "boss" ? "NO RETREAT" : "AUTO BATTLE"}
          </span>
        </footer>
      </div>
    </div>
  );
}
