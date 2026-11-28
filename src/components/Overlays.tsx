import { useState, type CSSProperties } from "react";
import type { Dispatch } from "react";
import type { Action, MetaState, Relic, RunState } from "../game/types";
import { CLASS_MAP, RARITY_COLOR, RARITY_LABEL } from "../game/content";
import type { DailySeed } from "../game/dailySeed";
import { Icon, Sigil } from "./Icons";
import { Modal } from "./ui";

function fmt(value: number): string {
  return value.toLocaleString("zh-CN");
}

export function EventOverlay({
  run,
  dispatch,
}: {
  run: RunState;
  dispatch: Dispatch<Action>;
}) {
  const event = run.event;
  if (!event) return null;
  return (
    <div className="overlay">
      <div className="shrine-card">
        <span className="modal-corner tl" />
        <span className="modal-corner tr" />
        <span className="modal-corner bl" />
        <span className="modal-corner br" />
        <header className="shrine-head">
          <span className="shrine-glyph"><Icon name="shrine" size={28} /></span>
          <div>
            <p className="eyebrow">ANCIENT ALTAR</p>
            <h2>{event.event.title}</h2>
          </div>
        </header>
        <p className="shrine-flavor">{event.event.flavor}</p>

        {!event.resolved ? (
          <div className="shrine-options">
            {event.event.options.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`shrine-option tone-${option.tone}`}
                onClick={() => dispatch({ type: "EVENT_CHOOSE", optionId: option.id })}
              >
                <span className="option-mark"><Icon name="rune" size={15} /></span>
                <span className="option-body">
                  <strong>{option.label}</strong>
                  <em>{option.desc}</em>
                </span>
                <span className="option-arrow">›</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="shrine-result">
            <span className="shrine-result-label">结果</span>
            <p>{event.result}</p>
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "CLOSE_EVENT" })}>
              继续下潜
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ShopOverlay({
  run,
  dispatch,
}: {
  run: RunState;
  dispatch: Dispatch<Action>;
}) {
  const shop = run.shop;
  if (!shop) return null;
  return (
    <div className="overlay">
      <div className="shop-card">
        <span className="modal-corner tl" />
        <span className="modal-corner tr" />
        <span className="modal-corner bl" />
        <span className="modal-corner br" />
        <header className="modal-head shop-head">
          <div>
            <p className="eyebrow">THE SHADOW MERCHANT</p>
            <h2>黑市商人</h2>
            <p className="shop-flavor">「深渊里最贵的东西，往往是你最需要的。」</p>
          </div>
          <div className="gold-pill"><Icon name="coin" size={15} /> {fmt(run.player.gold)}</div>
        </header>
        <div className="shop-list">
          {shop.items.map((item) => (
            <div key={item.id} className={`shop-item ${item.sold ? "is-sold" : ""}`}>
              <span className="shop-icon"><Icon name={item.glyph} size={24} /></span>
              <div className="shop-info">
                <strong>{item.name}</strong>
                <em>{item.desc}</em>
              </div>
              <button
                type="button"
                className="btn btn-small buy-btn"
                disabled={item.sold || run.player.gold < item.price}
                onClick={() => dispatch({ type: "SHOP_BUY", id: item.id })}
              >
                {item.sold ? "已售罄" : `${item.price} 金币`}
              </button>
            </div>
          ))}
        </div>
        <footer className="modal-foot">
          <span>黑市只收金币，不赊账。</span>
          <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: "CLOSE_SHOP" })}>
            离开
          </button>
        </footer>
      </div>
    </div>
  );
}

export function RelicOverlay({
  run,
  offer,
  dispatch,
}: {
  run: RunState;
  offer: Relic[];
  dispatch: Dispatch<Action>;
}) {
  void run;
  return (
    <div className="overlay">
      <div className="relic-offer">
        <header className="relic-offer-head">
          <p className="eyebrow">RELIC OF THE ABYSS</p>
          <h2>选择一件遗物</h2>
          <p>它会改变你这次下潜的构筑。只能带走一件。</p>
        </header>
        <div className="relic-grid">
          {offer.map((relic) => (
            <button
              key={relic.id}
              type="button"
              className="relic-card"
              style={{ "--rarity": RARITY_COLOR[relic.rarity] } as CSSProperties}
              onClick={() => dispatch({ type: "PICK_RELIC", relicId: relic.id })}
            >
              <span className="relic-rarity">{RARITY_LABEL[relic.rarity]}</span>
              <span className="relic-glyph"><Icon name={relic.glyph} size={34} strokeWidth={1.2} /></span>
              <strong>{relic.name}</strong>
              <em>{relic.desc}</em>
              <span className="relic-take">选择</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ResultOverlay({
  run,
  meta,
  dispatch,
  daily,
  onRestart,
}: {
  run: RunState;
  meta: MetaState;
  dispatch: Dispatch<Action>;
  daily: DailySeed;
  onRestart: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const victory = run.phase === "victory";
  const klass = CLASS_MAP[run.player.classId];
  const marks = Math.max(1, run.floor * 2 - 1) + (victory ? 12 : 0);
  const rank =
    meta.leaderboard.findIndex((entry) => entry.score === run.score && entry.name === run.player.name) + 1;
  const elapsed = Math.max(0, (run.endedAt ?? Date.now()) - run.startedAt);
  const minutes = Math.floor(elapsed / 60000);
  const seconds = Math.floor((elapsed % 60000) / 1000);

  const share = async () => {
    const text = [
      `【深渊悬赏】${run.player.name} · ${klass.name}`,
      victory
        ? `击败深渊领主，完成悬赏！`
        : `止步第 ${run.floor} 层，但悬赏不会消失。`,
      `层数 ${run.floor} · 击杀 ${run.kills} · 得分 ${fmt(run.score)}`,
      `种子：${run.seedLabel}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal open wide className={`result-card ${victory ? "is-victory" : "is-defeat"}`}>
      <div className="result-emblem">
        <Sigil className="result-sigil" />
        <span className="result-icon">
          <Icon name={victory ? "crown" : "skull"} size={40} strokeWidth={1.2} />
        </span>
      </div>
      <p className="eyebrow">{victory ? "BOUNTY COMPLETE" : "DESCENT ENDED"}</p>
      <h2 className="result-title">{victory ? "悬赏完成" : "深渊吞没了你"}</h2>
      <p className="result-sub">
        {victory
          ? "深渊领主倒下了。迷宫第一次安静下来——但明天，它还会醒来。"
          : `你倒在了第 ${run.floor} 层。猎人的名字会被记住，深渊也会。`}
      </p>

      <div className="result-score">
        <em>SCORE</em>
        <strong>{fmt(run.score)}</strong>
        {rank > 0 && <span className="result-rank">本次悬赏榜第 {rank} 名</span>}
      </div>

      <div className="result-grid">
        <div><em>到达层数</em><strong>{run.floor} / 10</strong></div>
        <div><em>击杀</em><strong>{run.kills}</strong></div>
        <div><em>悬赏目标</em><strong>{run.elites}</strong></div>
        <div><em>金币</em><strong>{fmt(run.player.gold)}</strong></div>
        <div><em>用时</em><strong>{minutes}:{String(seconds).padStart(2, "0")}</strong></div>
        <div><em>猎人徽记</em><strong className="gold">+{marks}</strong></div>
      </div>

      <div className="result-details">
        <span><Icon name="compass" size={14} /> {run.seedLabel}</span>
        <span><Icon name="rune" size={14} /> {run.modifier.name} · {run.modifier.desc}</span>
        {run.address && (
          <span><Icon name="key" size={14} /> {run.address.slice(0, 6)}…{run.address.slice(-4)}</span>
        )}
      </div>

      <div className="result-relics">
        {run.player.relics.length > 0 ? (
          run.player.relics.map((relic) => (
            <span key={relic.id} title={relic.desc} style={{ borderColor: `${RARITY_COLOR[relic.rarity]}55` }}>
              <Icon name={relic.glyph} size={14} /> {relic.name}
            </span>
          ))
        ) : (
          <span className="is-muted">这一局没有带走遗物</span>
        )}
      </div>

      <div className="result-actions">
        <button type="button" className="btn btn-primary" onClick={onRestart}>
          再次下潜
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => dispatch({ type: "RETURN_CAMP" })}>
          返回营地
        </button>
        <button type="button" className="btn btn-ghost" onClick={share}>
          {copied ? "已复制战报" : "复制战报"}
        </button>
      </div>
      <p className="result-note">
        今日深渊：{daily.label}。链上结算需钱包签名提交；本地试玩时战绩只保存在浏览器。
      </p>
    </Modal>
  );
}
