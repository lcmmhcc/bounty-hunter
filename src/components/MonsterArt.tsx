import type { Glyph } from "../game/types";

/**
 * Original hand-drawn SVG minion portraits.
 * Thick outlines + big eyes + saturated shapes, in the spirit of a card-game board.
 * These are intentionally stylised; no external art assets are used.
 */
export function MonsterArt({ glyph, kind }: { glyph: Glyph; kind: string }) {
  return (
    <span className={`monster-art glyph-${glyph}`} data-glyph={glyph} data-kind={kind}>
      <span className="monster-aura" />
      {portrait(glyph)}
    </span>
  );
}

const stroke = {
  stroke: "#e8b96a",
  strokeWidth: 3,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};

function portrait(glyph: Glyph) {
  switch (glyph) {
    case "wolf":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M18 40 25 13 43 31" fill="#4a3526" {...stroke} />
          <path d="M82 40 75 13 57 31" fill="#4a3526" {...stroke} />
          <path d="M19 42Q50 18 81 42L75 68Q68 87 50 90Q32 87 25 68Z" fill="#806044" {...stroke} />
          <path d="M27 48Q50 37 73 48L68 62Q50 72 32 62Z" fill="#5b402d" opacity=".8" />
          <path d="M31 62 50 57 69 62 50 82Z" fill="#d8c3a2" opacity=".85" />
          <path d="M50 65Q58 70 55 78Q50 84 45 78Q42 70 50 65Z" fill="#2a1710" />
          <circle cx="35" cy="48" r="5.5" fill="#ffd36e" />
          <circle cx="65" cy="48" r="5.5" fill="#ffd36e" />
          <circle cx="35" cy="48" r="2.2" fill="#1b0c07" />
          <circle cx="65" cy="48" r="2.2" fill="#1b0c07" />
          <path d="M38 70 43 82 47 70M62 70 57 82 53 70" fill="none" stroke="#f7e3c1" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case "spider":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <g fill="none" stroke="#b58bdf" strokeWidth="3.5" strokeLinecap="round">
            <path d="M38 50 18 34 7 42M38 58 14 58 5 68M40 66 20 82 10 92" />
            <path d="M62 50 82 34 93 42M62 58 86 58 95 68M60 66 80 82 90 92" />
          </g>
          <ellipse cx="50" cy="62" rx="21" ry="23" fill="#2a1739" stroke="#b58bdf" strokeWidth="3" />
          <ellipse cx="50" cy="42" rx="15" ry="13" fill="#3a214d" stroke="#b58bdf" strokeWidth="3" />
          <circle cx="43" cy="39" r="4.5" fill="#ff5a45" />
          <circle cx="57" cy="39" r="4.5" fill="#ff5a45" />
          <circle cx="43" cy="39" r="1.8" fill="#ffe0ba" />
          <circle cx="57" cy="39" r="1.8" fill="#ffe0ba" />
          <path d="M45 52 50 59 55 52" fill="#f7e3c1" stroke="#b58bdf" strokeWidth="2" />
          <path d="M50 66v10M43 70l-4 8M57 70l4 8" stroke="#e8b96a" strokeWidth="2" opacity=".7" />
        </svg>
      );
    case "bat":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M50 42 20 24 8 34 22 44 10 58 34 56 44 68Z" fill="#3b2350" stroke="#d3a66b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 42 80 24 92 34 78 44 90 58 66 56 56 68Z" fill="#3b2350" stroke="#d3a66b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 35 39 20 46 36M50 35 61 20 54 36" fill="#5a3674" stroke="#d3a66b" strokeWidth="2.5" />
          <ellipse cx="50" cy="54" rx="15" ry="20" fill="#2a1539" stroke="#e8b96a" strokeWidth="3" />
          <circle cx="44" cy="50" r="4" fill="#ff6b4a" />
          <circle cx="56" cy="50" r="4" fill="#ff6b4a" />
          <path d="M44 62 50 68 56 62" fill="#f5dfbd" />
          <path d="M45 66 47 73M55 66 53 73" stroke="#f5dfbd" strokeWidth="2" />
        </svg>
      );
    case "slime":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M15 65Q15 30 50 26Q85 30 85 65L82 84Q70 90 50 88Q30 90 18 84Z" fill="#4fbf62" stroke="#d8f58d" strokeWidth="3" strokeLinejoin="round" />
          <path d="M24 58Q30 38 50 35Q68 38 76 58" fill="none" stroke="#bdf58e" strokeWidth="3" opacity=".55" />
          <circle cx="38" cy="55" r="7" fill="#efffd8" />
          <circle cx="62" cy="55" r="7" fill="#efffd8" />
          <circle cx="40" cy="56" r="3.2" fill="#16351c" />
          <circle cx="60" cy="56" r="3.2" fill="#16351c" />
          <path d="M38 72Q50 82 62 72" fill="none" stroke="#16351c" strokeWidth="3" strokeLinecap="round" />
          <path d="M28 44Q36 39 42 43" fill="none" stroke="#a4ec83" strokeWidth="3" opacity=".8" />
          <circle cx="30" cy="73" r="3" fill="#a4ec83" opacity=".7" />
          <circle cx="70" cy="66" r="2" fill="#a4ec83" opacity=".7" />
        </svg>
      );
    case "ghost":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M22 50Q22 20 50 18Q78 20 78 50L78 78Q70 72 64 80Q58 88 50 80Q42 72 36 80Q30 88 22 78Z" fill="#8ee7e0" opacity=".82" stroke="#d8fffb" strokeWidth="3" strokeLinejoin="round" />
          <path d="M31 42Q50 28 69 42" fill="none" stroke="#e6ffff" strokeWidth="3" opacity=".6" />
          <ellipse cx="39" cy="48" rx="6" ry="8" fill="#123838" />
          <ellipse cx="61" cy="48" rx="6" ry="8" fill="#123838" />
          <circle cx="39" cy="47" r="2.2" fill="#d8fffb" />
          <circle cx="61" cy="47" r="2.2" fill="#d8fffb" />
          <path d="M43 66Q50 74 57 66" fill="none" stroke="#123838" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "golem":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M26 34 38 26 50 30 62 26 74 34 78 52 70 62 30 62 22 52Z" fill="#6f5638" stroke="#e8c17c" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 32 50 38 70 32" fill="none" stroke="#a98655" strokeWidth="2" />
          <path d="M22 52 12 62 18 78 30 68M78 52 88 62 82 78 70 68" fill="#5a432c" stroke="#e8c17c" strokeWidth="3" strokeLinejoin="round" />
          <path d="M34 44 46 42 50 50 54 42 66 44 64 56 36 56Z" fill="#3a2a1a" />
          <circle cx="42" cy="49" r="3.5" fill="#ffb347" />
          <circle cx="58" cy="49" r="3.5" fill="#ffb347" />
          <path d="M36 66 50 76 64 66" fill="#493522" stroke="#e8c17c" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M58 27 62 34 68 32M31 55 36 60" stroke="#d8ab69" strokeWidth="2" opacity=".8" />
        </svg>
      );
    case "claw":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M38 78 26 52 38 34 52 40 58 30 66 38 72 30 78 44 70 80Z" fill="#6f2e25" stroke="#e8b96a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M30 44 18 38 24 54M50 34 44 20 58 30M66 34 68 18 78 32" fill="#3a1511" stroke="#ffb08a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M38 62 46 56 54 62 62 56" fill="none" stroke="#e8b96a" strokeWidth="2.5" />
          <circle cx="45" cy="46" r="3" fill="#ffd36e" />
          <circle cx="61" cy="46" r="3" fill="#ffd36e" />
          <path d="M50 70 55 78 60 70" fill="#ffd0a0" />
        </svg>
      );
    case "flame":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M50 12Q72 34 70 50Q82 48 78 66Q74 86 50 88Q26 86 22 66Q18 48 30 50Q28 34 50 12Z" fill="#e85c22" stroke="#ffd27a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 32Q62 46 60 58Q68 58 64 70Q60 80 50 80Q40 80 36 70Q32 58 40 58Q38 46 50 32Z" fill="#ffb347" />
          <path d="M50 50Q56 58 54 66Q58 68 54 74Q50 78 46 74Q42 68 46 66Q44 58 50 50Z" fill="#fff0b0" />
          <circle cx="42" cy="56" r="3" fill="#3a1608" />
          <circle cx="58" cy="56" r="3" fill="#3a1608" />
          <path d="M44 68Q50 73 56 68" fill="none" stroke="#3a1608" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "eye":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M50 18Q82 22 86 50Q82 78 50 82Q18 78 14 50Q18 22 50 18Z" fill="#d8c7ff" stroke="#b58bdf" strokeWidth="3" />
          <path d="M50 24Q74 30 76 50Q72 70 50 76Q28 70 24 50Q28 30 50 24Z" fill="#f4edff" />
          <circle cx="50" cy="50" r="17" fill="#7b46c9" />
          <circle cx="50" cy="50" r="8" fill="#1a0b2b" />
          <circle cx="45" cy="45" r="3.5" fill="#fff" />
          <path d="M20 60 8 72M24 72 14 86M80 60 92 72M76 72 86 86" stroke="#b58bdf" strokeWidth="4" strokeLinecap="round" />
          <path d="M28 30 18 20M72 30 82 20" stroke="#d8c7ff" strokeWidth="3" opacity=".6" />
        </svg>
      );
    case "skull":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M27 40 31 19 43 31M73 40 69 19 57 31" fill="#7a5a35" stroke="#e8b96a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M25 38Q50 20 75 38L72 62Q68 74 60 78L60 88 52 82 50 90 48 82 40 88 40 78Q32 74 28 62Z" fill="#e7d4ad" stroke="#8d6b3f" strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 48Q40 40 48 48L45 58Q36 60 32 48ZM68 48Q60 40 52 48L55 58Q64 60 68 48Z" fill="#2a1a10" />
          <circle cx="39" cy="49" r="3" fill="#ff6b4a" />
          <circle cx="61" cy="49" r="3" fill="#ff6b4a" />
          <path d="M50 58 46 68 50 72 54 68Z" fill="#2a1a10" />
          <path d="M42 78v8M50 80v8M58 78v8" stroke="#8d6b3f" strokeWidth="2.5" />
        </svg>
      );
    case "crown":
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <path d="M20 44 12 20 32 32 50 14 68 32 88 20 80 44Z" fill="#e8b65c" stroke="#6b3417" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="50" cy="24" r="3" fill="#ff5a45" />
          <path d="M22 48Q50 30 78 48L74 72Q68 88 50 90Q32 88 26 72Z" fill="#5a1d17" stroke="#e8b96a" strokeWidth="3" />
          <path d="M33 54 44 49 50 58 56 49 67 54 64 66 36 66Z" fill="#2a0d0a" />
          <circle cx="40" cy="58" r="4" fill="#ff6b4a" />
          <circle cx="60" cy="58" r="4" fill="#ff6b4a" />
          <path d="M40 76 50 84 60 76" fill="none" stroke="#ffd0a0" strokeWidth="3" />
          <path d="M28 36 22 26M72 36 78 26" stroke="#ffd27a" strokeWidth="3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 100 100" className="monster-svg" aria-hidden="true">
          <circle cx="50" cy="50" r="30" fill="#4a2d19" stroke="#e8b96a" strokeWidth="3" />
          <circle cx="40" cy="45" r="5" fill="#ffd36e" />
          <circle cx="60" cy="45" r="5" fill="#ffd36e" />
          <path d="M40 64Q50 72 60 64" fill="none" stroke="#ffd0a0" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
}
