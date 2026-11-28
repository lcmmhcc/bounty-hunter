import { useState, type CSSProperties } from "react";
import type { ClassId, MetaState, Talents } from "../game/types";
import { CLASS_LIST, CLASS_MAP } from "../game/content";
import { pickModifier, type DailySeed } from "../game/dailySeed";
import { HunterPortrait, Icon, Sigil } from "./Icons";
import { Modal, SectionTitle, Tag } from "./ui";
import { WalletMenu } from "./WalletMenu";

const TALENTS: { key: keyof Talents; name: string; en: string; desc: string; glyph: "sword" | "shield" | "eye" | "coin" }[] = [
  { key: "might", name: "力量", en: "MIGHT", desc: "每级攻击 +1", glyph: "sword" },
  { key: "vitality", name: "体魄", en: "VITALITY", desc: "每级最大生命 +8", glyph: "shield" },
  { key: "instinct", name: "直觉", en: "INSTINCT", desc: "每级暴击率 +2%", glyph: "eye" },
  { key: "greed", name: "贪婪", en: "GREED", desc: "每级金币收益 +8%", glyph: "coin" },
];

function formatDate(ts: number): string {
  const date = new Date(ts);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function TitleScreen({
  meta,
  daily,
  seedLoading,
  onStart,
  onSpendTalent,
}: {
  meta: MetaState;
  daily: DailySeed;
  seedLoading: boolean;
  onStart: (classId: ClassId, name: string) => void;
  onSpendTalent: (talent: keyof Talents) => void;
}) {
  const [selected, setSelected] = useState<ClassId>(meta.lastClass);
  const [name, setName] = useState(meta.hunterName === "无名猎人" ? "" : meta.hunterName);
  const [showTalents, setShowTalents] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const modifier = pickModifier(daily.seed);
  const klass = CLASS_MAP[selected];
  const topScore = meta.leaderboard[0]?.score ?? 0;

  return (
    <div className="title-screen">
      <div className="title-embers" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, index) => (
          <span key={index} style={{ "--i": index } as CSSProperties} />
        ))}
      </div>

      <header className="title-topbar">
        <div className="title-mark">
          <span className="mark-line" />
          <span>SUI · ROGUELIKE BOUNTY</span>
          <span className="mark-line" />
        </div>
        <div className="title-top-actions">
          <button type="button" className="text-btn" onClick={() => setShowGuide(true)}>
            玩法
          </button>
          <button type="button" className="text-btn" onClick={() => setShowTalents(true)}>
            天赋
          </button>
          <button type="button" className="text-btn" onClick={() => setShowBoard(true)}>
            悬赏榜
          </button>
          <WalletMenu compact />
        </div>
      </header>

      <section className="hero">
        <Sigil className="hero-sigil" />
        <p className="eyebrow">EVERY DESCENT TELLS A STORY</p>
        <h1>深渊悬赏</h1>
        <p className="hero-en">A B Y S S &nbsp; B O U N T Y</p>
        <p className="hero-sub">
          每一层都是新的迷宫，每一次下潜都是一张悬赏令。
          <br />
          带着你的猎人，走进深渊，把名字刻在悬赏榜上。
        </p>
        <div className={`daily-seal ${daily.source === "sui" ? "is-chain" : ""}`}>
          <span className="seal-pulse" />
          <div className="seal-label">
            <em>{daily.source === "sui" ? "ON-CHAIN SEED" : "LOCAL SEED"}</em>
            <strong>{seedLoading ? "正在读取 SUI 检查点…" : daily.label}</strong>
            {daily.source === "sui" && daily.epoch ? (
              <a
                className="seal-verify"
                href={`https://suiscan.xyz/testnet/epoch/${daily.epoch}`}
                target="_blank"
                rel="noreferrer"
                title={`该纪元开始于 ${daily.epochStart ?? ""}`}
              >
                验证纪元 ↗
              </a>
            ) : null}
          </div>
          <span className="seal-divider" />
          <div className="seal-mod">
            <em>今日深渊</em>
            <strong>{modifier.name}</strong>
            <span>{modifier.desc}</span>
          </div>
        </div>
      </section>

      <section className="class-section">
        <SectionTitle en="CHOOSE YOUR HUNTER">选择猎人</SectionTitle>
        <div className="class-grid">
          {CLASS_LIST.map((entry) => {
            const active = selected === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                className={`class-card ${active ? "is-active" : ""}`}
                style={{ "--accent": entry.accent } as CSSProperties}
                onClick={() => setSelected(entry.id)}
                aria-pressed={active}
              >
                <div className="class-portrait">
                  <HunterPortrait classId={entry.id} />
                  <span className="class-glyph">
                    <Icon name={entry.glyph} size={18} />
                  </span>
                </div>
                <div className="class-body">
                  <div className="class-heading">
                    <div>
                      <h3>{entry.name}</h3>
                      <em>{entry.en}</em>
                    </div>
                    {active && <span className="chosen-mark">已选择</span>}
                  </div>
                  <p className="class-tagline">「{entry.tagline}」</p>
                  <p className="class-desc">{entry.desc}</p>
                  <div className="class-stats">
                    <span><b>{entry.baseHp}</b>生命</span>
                    <span><b>{entry.baseMp}</b>魔力</span>
                    <span><b>{entry.baseAtk}</b>攻击</span>
                    <span><b>{Math.round(entry.baseCrit * 100)}%</b>暴击</span>
                  </div>
                  <div className="class-passive">
                    <Icon name="rune" size={14} />
                    <span>{entry.passive}</span>
                  </div>
                  <div className="class-skill">
                    <span className="skill-name">{entry.skill.name}</span>
                    <span className="skill-mp">{entry.skill.mp} MP</span>
                    <p>{entry.skill.desc}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="start-dock">
        <div className="dock-inner">
          <div className="dock-class">
            <span className="dock-glyph" style={{ color: klass.accent, borderColor: `${klass.accent}66` }}>
              <Icon name={klass.glyph} size={18} />
            </span>
            <div>
              <strong style={{ color: klass.accent }}>{klass.name}</strong>
              <em>{klass.tagline}</em>
            </div>
          </div>

          <label className="dock-name" htmlFor="hunter-name">
            <span>猎人代号</span>
            <input
              id="hunter-name"
              value={name}
              maxLength={16}
              placeholder="无名猎人"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onStart(selected, name.trim() || "无名猎人");
              }}
            />
          </label>

          <div className="dock-stats">
            <div><em>徽记</em><strong>{meta.marks}</strong></div>
            <div><em>最深</em><strong>{meta.bestFloor || "—"}</strong></div>
            <div><em>最高分</em><strong>{topScore ? topScore.toLocaleString() : "—"}</strong></div>
          </div>

          <div className="dock-buttons">
            <button type="button" className="btn btn-ghost" onClick={() => setShowTalents(true)}>
              <Icon name="relic" size={15} /> 天赋
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowBoard(true)}>
              <Icon name="crown" size={15} /> 悬赏榜
            </button>
          </div>

          <button
            type="button"
            className="start-btn is-dock"
            onClick={() => onStart(selected, name.trim() || "无名猎人")}
          >
            <span className="start-btn-glow" />
            <span className="start-btn-text">开始下潜</span>
            <span className="start-btn-en">DESCEND</span>
            <Icon name="stairs" size={18} />
          </button>
        </div>
      </section>

      <footer className="title-footer">
        <p>
          每日迷宫由 SUI 当日纪元派生，当日所有猎人面对同一座深渊。
          <br />
          本地试玩；正式结算由钱包签名提交，后端负责验证与签发凭证。
        </p>
        <span className="footer-sig">SUI × ABYSS BOUNTY · v0.1</span>
      </footer>

      <Modal open={showTalents} onClose={() => setShowTalents(false)} className="talent-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">PERMANENT PROGRESSION</p>
            <h2>猎人天赋</h2>
          </div>
          <div className="marks-pill">
            <Icon name="coin" size={14} /> 徽记 {meta.marks}
          </div>
        </header>
        <p className="modal-lede">
          每次下潜都会带回猎人徽记。天赋永久生效，但每级消耗的徽记会递增。
        </p>
        <div className="talent-list">
          {TALENTS.map((talent) => {
            const rank = meta.talents[talent.key];
            const cost = rank + 1;
            const maxed = rank >= 5;
            return (
              <div key={talent.key} className={`talent-row ${maxed ? "is-maxed" : ""}`}>
                <span className="talent-icon"><Icon name={talent.glyph} size={20} /></span>
                <div className="talent-info">
                  <strong>{talent.name} <em>{talent.en}</em></strong>
                  <span>{talent.desc}</span>
                  <div className="rank-dots">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <i key={index} className={index < rank ? "is-on" : ""} />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={maxed || meta.marks < cost}
                  onClick={() => onSpendTalent(talent.key)}
                >
                  {maxed ? "已满" : `${cost} 徽记`}
                </button>
              </div>
            );
          })}
        </div>
        <footer className="modal-foot">
          <span>徽记获取：到达层数 × 2 − 1，通关额外 +12。</span>
          <button type="button" className="btn btn-ghost" onClick={() => setShowTalents(false)}>
            关闭
          </button>
        </footer>
      </Modal>

      <Modal open={showBoard} onClose={() => setShowBoard(false)} wide className="board-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">LOCAL BOUNTY BOARD</p>
            <h2>悬赏榜</h2>
          </div>
          <Tag tone="muted">本地记录 · 前 10</Tag>
        </header>
        {meta.leaderboard.length === 0 ? (
          <div className="empty-board">
            <Icon name="crown" size={40} />
            <p>榜上还没有名字。</p>
            <span>完成第一次下潜，把你的代号刻在这里。</span>
          </div>
        ) : (
          <div className="board-table">
            <div className="board-row board-head">
              <span>#</span><span>猎人</span><span>职业</span><span>层</span><span>击杀</span><span>分数</span><span>日期</span>
            </div>
            {meta.leaderboard.map((entry, index) => (
              <div key={entry.id} className={`board-row ${index === 0 ? "is-top" : ""}`}>
                <span className="rank">{String(index + 1).padStart(2, "0")}</span>
                <span className="board-name">
                  {entry.name}
                  {entry.address && <em>{entry.address.slice(0, 6)}…</em>}
                  {entry.victory && <i className="victory-mark">✦</i>}
                </span>
                <span style={{ color: CLASS_MAP[entry.classId].accent }}>{CLASS_MAP[entry.classId].name}</span>
                <span>{entry.floor}</span>
                <span>{entry.kills}</span>
                <span className="board-score">{entry.score.toLocaleString()}</span>
                <span className="board-date">{formatDate(entry.date)}</span>
              </div>
            ))}
          </div>
        )}
        <footer className="modal-foot">
          <span>本地榜单暂存在浏览器；链上赛季榜接入后以链上为准。</span>
          <button type="button" className="btn btn-ghost" onClick={() => setShowBoard(false)}>
            关闭
          </button>
        </footer>
      </Modal>

      <Modal open={showGuide} onClose={() => setShowGuide(false)} wide className="guide-modal">
        <header className="modal-head">
          <div>
            <p className="eyebrow">HOW TO HUNT</p>
            <h2>下潜须知</h2>
          </div>
          <button type="button" className="icon-btn" onClick={() => setShowGuide(false)} aria-label="关闭">✕</button>
        </header>
        <div className="guide-grid">
          <article>
            <span className="guide-num">01</span>
            <h3>翻开迷宫</h3>
            <p>点击与已探索区域相邻的石块。每一格可能是怪物、宝箱、祭坛、遗物，也可能只是一段低语。</p>
          </article>
          <article>
            <span className="guide-num">02</span>
            <h3>找到钥匙</h3>
            <p>楼梯被深渊封印。击败「悬赏目标」或搜刮宝箱获得钥匙，每下一层消耗一把。</p>
          </article>
          <article>
            <span className="guide-num">03</span>
            <h3>自动战斗</h3>
            <p>战斗自动进行。你可以在关键时刻释放职业技能、饮下药剂，或从非首领战中撤退。</p>
          </article>
          <article>
            <span className="guide-num">04</span>
            <h3>构筑遗物</h3>
            <p>祭坛会给出代价与力量。遗物能彻底改变这一局的打法——吸血、荆棘、暴击或技能爆发。</p>
          </article>
          <article>
            <span className="guide-num">05</span>
            <h3>悬赏目标</h3>
            <p>第 5 层的屠夫与第 10 层的深渊领主封锁着下层。击败领主，完成本次悬赏。</p>
          </article>
          <article>
            <span className="guide-num">06</span>
            <h3>链上印记</h3>
            <p>今日迷宫的种子来自包含当日零点的 SUI 纪元。连接钱包用于结算签名，游戏不托管资产。</p>
          </article>
        </div>
        <footer className="modal-foot">
          <span>每天 00:00（北京时间）刷新深渊。建议使用桌面端浏览器游玩。</span>
          <button type="button" className="btn btn-primary" onClick={() => setShowGuide(false)}>
            明白了
          </button>
        </footer>
      </Modal>
    </div>
  );
}
