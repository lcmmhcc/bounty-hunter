import React, { useId } from "react";
import type { ClassId, Glyph } from "../game/types";
import { CLASS_MAP } from "../game/content";

interface IconProps {
  name: Glyph;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

const PATHS: Record<Glyph, React.ReactNode> = {
  sword: (
    <>
      <path d="M18.5 3.5 11 11l2 2 7.5-7.5V3.5h-2Z" />
      <path d="M11 11 5 17" />
      <path d="m3.5 15.5 5 5" />
      <path d="m6.8 12.2 5 5" />
      <path d="M17 8.5 15.5 7" />
    </>
  ),
  bow: (
    <>
      <path d="M5 4c8 2 12 8 12 16" />
      <path d="M5 4c2 8 8 12 16 12" />
      <path d="M4 20 20 4" />
      <path d="m15.5 4.5 4-1-1 4" />
    </>
  ),
  staff: (
    <>
      <path d="M8 21 15 6" />
      <circle cx="16.5" cy="4.5" r="2.6" />
      <path d="M12.5 2.6v1M20.4 4.5h1M18.8 7.4l.8.8M14.2 1.6l-.6-.9" />
    </>
  ),
  skull: (
    <>
      <path d="M5 11a7 7 0 1 1 14 0c0 2.4-1.2 4.2-3 5.3V19h-2v2h-4v-2H8v-2.7C6.2 15.2 5 13.4 5 11Z" />
      <circle cx="9.2" cy="10.8" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="10.8" r="1.5" fill="currentColor" stroke="none" />
      <path d="M11 14.5h2M10 18v2M14 18v2" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="8" r="4" />
      <path d="m11 11 9 9M16 16l2-2M18.5 18.5l2-2" />
    </>
  ),
  chest: (
    <>
      <rect x="3" y="8" width="18" height="12" rx="1.5" />
      <path d="M3 12h18M3 8c0-2 2-4 4-4h10c2 0 4 2 4 4" />
      <rect x="10.2" y="10.5" width="3.6" height="4" rx="0.8" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 8.5c-.6-.7-1.5-1-2.5-1-1.7 0-3 1-3 2.3 0 3 6 1.7 6 4.7 0 1.4-1.3 2.5-3 2.5-1.2 0-2.2-.4-2.9-1.2" />
      <path d="M12 5.5v13" />
    </>
  ),
  potion: (
    <>
      <path d="M9 3h6M10 3v5l-4.5 7.5A3.2 3.2 0 0 0 8.3 21h7.4a3.2 3.2 0 0 0 2.8-5.5L14 8V3" />
      <path d="M7.2 15h9.6" />
      <circle cx="11" cy="17.5" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="18.7" r="0.4" fill="currentColor" stroke="none" />
    </>
  ),
  stairs: (
    <>
      <path d="M3 20h5v-4h5v-4h5V8h3" />
      <path d="M3 16h2M8 12h2M13 8h2" />
    </>
  ),
  shrine: (
    <>
      <path d="M4 21V9l8-5 8 5v12" />
      <path d="M2 21h20M8 21v-6h8v6" />
      <path d="M12 7.5c1 1 1 2 0 3-1-1-1-2 0-3Z" />
      <path d="M9 11h6" />
    </>
  ),
  fountain: (
    <>
      <path d="M3 13h18M5 13v5a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-5" />
      <path d="M12 13V7M12 4c1.2 1 1.2 2 0 3-1.2-1-1.2-2 0-3Z" />
      <path d="M8 13c0-2 1.5-3.5 4-3.5S16 11 16 13" />
    </>
  ),
  trap: (
    <>
      <path d="M2 21 7 9l5 8 5-11 5 15" />
      <path d="M4 17h16M2 21h20" />
    </>
  ),
  relic: (
    <>
      <path d="m12 2 7 7-7 13L5 9l7-7Z" />
      <path d="m5 9 7 4 7-4M12 2v11" />
      <circle cx="12" cy="13" r="1.4" />
    </>
  ),
  shop: (
    <>
      <path d="M4 10v10h16V10" />
      <path d="M2 10h20l-2-5H4l-2 5Z" />
      <path d="M9 10v3a3 3 0 0 0 6 0v-3" />
      <path d="M7 20v-6h4v6" />
    </>
  ),
  crown: (
    <>
      <path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 12H5L3 8Z" />
      <path d="M5 20h14" />
      <circle cx="12" cy="15" r="1.2" />
    </>
  ),
  rune: (
    <>
      <path d="m12 2 8 10-8 10L4 12l8-10Z" />
      <path d="M12 6v12M8.5 12h7" />
    </>
  ),
  spider: (
    <>
      <circle cx="12" cy="13" r="3" />
      <circle cx="12" cy="8.2" r="1.8" />
      <path d="M9 11 5 7M9 13H4M9 15l-4 4M15 11l4-4M15 13h5M15 15l4 4M10 9 8 5M14 9l2-4" />
      <circle cx="10.7" cy="7.6" r="0.5" fill="currentColor" stroke="none" />
      <circle cx="13.3" cy="7.6" r="0.5" fill="currentColor" stroke="none" />
    </>
  ),
  wolf: (
    <>
      <path d="M5 21v-6l-2-4 4-6 3 3h4l3-3 4 6-2 4v6" />
      <path d="M8 21v-5h8v5" />
      <path d="M9 11h1.5M13.5 11H15" />
      <path d="m10.5 16 1.5 1.5 1.5-1.5" />
    </>
  ),
  bat: (
    <>
      <path d="M12 8c-1.5-3-5-4-9-3 2 2 2 4 2 7l4-1 3 3 3-3 4 1c0-3 0-5 2-7-4-1-7.5 0-9 3Z" />
      <path d="M9 8.5 10 6M15 8.5 14 6" />
      <path d="M10.5 13h1M12.5 13h1" />
    </>
  ),
  slime: (
    <>
      <path d="M5 16c0-5 3-9 7-9s7 4 7 9c0 3-3 5-7 5s-7-2-7-5Z" />
      <path d="M8 12.5h.5M15.5 12.5h.5" />
      <path d="M10 16c1.2 1 2.8 1 4 0" />
      <circle cx="16.5" cy="8" r="1" />
    </>
  ),
  ghost: (
    <>
      <path d="M4 20V11a8 8 0 0 1 16 0v9l-2.5-2-2.5 2-3-2-3 2-2.5-2L4 20Z" />
      <circle cx="9.5" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <path d="M4 20v1h3M20 20v1h-3" />
    </>
  ),
  golem: (
    <>
      <path d="M6 21v-4l-2-2V9l3-1 2-3h6l2 3 3 1v6l-2 2v4" />
      <path d="M6 10h12M9 6v4M15 6v4" />
      <path d="M9 13h1.5M13.5 13H15M10 17h4" />
    </>
  ),
  claw: (
    <>
      <path d="M4 3c2 5 2 12 0 18M10 2c2 6 2 14 0 20M16 4c1.5 5 1.5 11 0 16" />
      <path d="M4 21c4-2 8-2 12 0" />
    </>
  ),
  flame: (
    <>
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 2.5 3 3 0-3-1-5 0-8Z" />
      <path d="M9.5 15c0 2 1.2 3 2.5 3s2.5-1 2.5-3c0-1.2-.8-2-1.5-3-.5 1-1 1.5-2 2-.8.5-1.5 1-1.5 1Z" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <path d="M12 3v1.5M12 19.5V21M4 12H2.5M21.5 12H20" />
    </>
  ),
  shield: (
    <>
      <path d="M12 2 4 5v6c0 5 3.5 8.5 8 11 4.5-2.5 8-6 8-11V5l-8-3Z" />
      <path d="M12 6v10M8 10h8" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
      <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21" />
    </>
  ),
};

export function Icon({ name, size = 20, className, strokeWidth = 1.5 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name] ?? PATHS.rune}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Decorative sigil                                                    */
/* ------------------------------------------------------------------ */

export function Sigil({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="sigil-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e8bd72" stopOpacity="0.22" />
          <stop offset="70%" stopColor="#e8bd72" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#e8bd72" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="120" r="118" fill="url(#sigil-glow)" />
      <circle cx="120" cy="120" r="92" fill="none" stroke="#c9a05a" strokeOpacity="0.4" />
      <circle
        cx="120"
        cy="120"
        r="84"
        fill="none"
        stroke="#c9a05a"
        strokeOpacity="0.55"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      <circle cx="120" cy="120" r="63" fill="none" stroke="#c9a05a" strokeOpacity="0.24" />
      {Array.from({ length: 24 }).map((_, index) => {
        const angle = (index / 24) * Math.PI * 2;
        const x1 = 120 + Math.cos(angle) * 88;
        const y1 = 120 + Math.sin(angle) * 88;
        const x2 = 120 + Math.cos(angle) * (index % 3 === 0 ? 78 : 83);
        const y2 = 120 + Math.sin(angle) * (index % 3 === 0 ? 78 : 83);
        return (
          <line
            key={index}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#d8b26b"
            strokeOpacity={index % 3 === 0 ? 0.7 : 0.35}
            strokeWidth={index % 3 === 0 ? 1.4 : 1}
          />
        );
      })}
      <path
        d="M120 42 198 120 120 198 42 120 120 42Z"
        fill="none"
        stroke="#d8b26b"
        strokeOpacity="0.5"
      />
      <path
        d="M120 58 182 120 120 182 58 120 120 58Z"
        fill="none"
        stroke="#d8b26b"
        strokeOpacity="0.25"
      />
      <g transform="translate(120 120)" stroke="#e6c17c" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M-26-12a26 26 0 1 1 52 0c0 9-4.5 15.5-11 19.5V19h-7v7h-16v-7h-7v-11.5C-21.5 3.5-26-3-26-12Z" />
        <circle cx="-8.5" cy="-11" r="4.6" fill="#e6c17c" stroke="none" />
        <circle cx="8.5" cy="-11" r="4.6" fill="#e6c17c" stroke="none" />
        <path d="M-4 3h8M-4 26v-4M4 26v-4" />
      </g>
      <circle cx="120" cy="120" r="4" fill="#e6c17c" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Hunter portrait                                                     */
/* ------------------------------------------------------------------ */

export function HunterPortrait({
  classId,
  className,
}: {
  classId: ClassId;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const accent = CLASS_MAP[classId].accent;
  return (
    <svg viewBox="0 0 240 280" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`cloak-${uid}`} x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#3a3444" />
          <stop offset="42%" stopColor="#1d1a25" />
          <stop offset="100%" stopColor="#08070c" />
        </linearGradient>
        <linearGradient id={`hood-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#453f52" />
          <stop offset="55%" stopColor="#241f2d" />
          <stop offset="100%" stopColor="#0c0a11" />
        </linearGradient>
        <radialGradient id={`face-${uid}`} cx="0.5" cy="0.25" r="0.8">
          <stop offset="0%" stopColor="#141020" />
          <stop offset="60%" stopColor="#06050a" />
          <stop offset="100%" stopColor="#000000" />
        </radialGradient>
        <linearGradient id={`metal-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8a7c60" />
          <stop offset="45%" stopColor="#3c3642" />
          <stop offset="100%" stopColor="#16141b" />
        </linearGradient>
        <linearGradient id={`blade-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b0a07e" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#3a3339" stopOpacity="0.2" />
        </linearGradient>
        <filter id={`glow-${uid}`} x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="3.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="120" cy="120" r="88" fill="none" stroke={accent} strokeOpacity="0.1" />
      <circle cx="120" cy="120" r="97" fill="none" stroke={accent} strokeOpacity="0.16" strokeDasharray="1 7" />

      {classId === "blade" && (
        <g transform="rotate(-14 186 150)" opacity="0.9">
          <path d="M186 258 190 74 196 56 202 74 198 258Z" fill={`url(#blade-${uid})`} stroke="#7b6a4a" strokeWidth="1" />
          <path d="M166 84 210 88" stroke="#9b875c" strokeWidth="4" strokeLinecap="round" />
          <path d="M193 88 194 112" stroke="#4a3d2b" strokeWidth="6" strokeLinecap="round" />
          <circle cx="195" cy="116" r="4" fill="#9b875c" />
        </g>
      )}
      {classId === "ranger" && (
        <g fill="none" opacity="0.9">
          <path d="M38 64c-18 58-6 136 22 188" stroke="#6b5a3f" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 64c16 56 8 132-8 188" stroke="#9b875c" strokeWidth="1.6" />
          <path d="M36 66 28 250" stroke="#c8b58a" strokeWidth="0.8" opacity="0.5" />
          <path d="M40 62c5 0 9 2 12 5M26 246c5-1 8-3 11-6" stroke="#c8b58a" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {classId === "warlock" && (
        <g opacity="0.92">
          <path d="M44 258 54 76" stroke="#4a3a2c" strokeWidth="5" strokeLinecap="round" />
          <path d="M45 254 54 84" stroke="#75603f" strokeWidth="1" opacity="0.6" />
          <circle cx="56" cy="60" r="13" fill="#140f1c" stroke={accent} strokeWidth="1.4" opacity="0.9" />
          <circle cx="56" cy="60" r="5" fill={accent} filter={`url(#glow-${uid})`} />
          <circle cx="56" cy="60" r="21" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.22" />
          <path d="M56 32v-7M83 60h7M56 88v6M29 60h-6" stroke={accent} strokeWidth="1" opacity="0.4" />
        </g>
      )}

      <path
        d="M120 62C86 62 60 82 48 116 38 144 32 180 24 218 18 246 14 262 12 276 54 284 86 286 120 286 154 286 186 284 228 276 226 262 222 246 216 218 208 180 202 144 192 116 180 82 154 62 120 62Z"
        fill={`url(#cloak-${uid})`}
        stroke="#332e3c"
        strokeWidth="1.2"
      />
      <path
        d="M74 178C86 168 102 162 120 162 138 162 154 168 166 178L176 262 64 262Z"
        fill="#1c1821"
        stroke="#332d3a"
      />
      <path d="M92 176 120 228 148 176" stroke="#4a3b2b" strokeWidth="5" fill="none" />
      <path d="M92 176 120 228 148 176" stroke="#7a6244" strokeWidth="1" fill="none" opacity="0.5" />
      <circle cx="120" cy="228" r="12" fill="#121017" stroke="#7a6244" />
      <g transform="translate(120 228)" stroke={accent} strokeWidth="1.8" fill="none">
        {classId === "blade" && <path d="M0-6v12M-5-2l5-4 5 4" />}
        {classId === "ranger" && <path d="M-5-6c4 1 5 4 5 7M5-6c-4 1-5 4-5 7M0-7v14" />}
        {classId === "warlock" && <path d="M0-7 5 0 0 7-5 0 0-7ZM0-3v6M-3 0h6" />}
      </g>

      <path
        d="M50 190C64 178 84 174 98 180L104 208 84 228 54 234C46 218 46 202 50 190Z"
        fill={`url(#metal-${uid})`}
        stroke="#6b5c43"
      />
      <path
        d="M190 190C176 178 156 174 142 180L136 208 156 228 186 234C194 218 194 202 190 190Z"
        fill={`url(#metal-${uid})`}
        stroke="#6b5c43"
      />
      <path d="M56 196C68 186 84 182 96 186" stroke="#c0ab82" strokeWidth="1" fill="none" opacity="0.4" />
      <path d="M184 196C172 186 156 182 144 186" stroke="#c0ab82" strokeWidth="1" fill="none" opacity="0.4" />

      <path
        d="M88 158C96 170 106 176 120 178 134 176 144 170 152 158L160 172C148 186 136 192 120 194 104 192 92 186 80 172Z"
        fill="#2a2534"
        stroke="#443c50"
      />
      <path
        d="M120 46C94 46 74 64 71 92L64 126C61 148 72 166 92 176L120 184 148 176C168 166 179 148 176 126L169 92C166 64 146 46 120 46Z"
        fill={`url(#hood-${uid})`}
        stroke="#3b3548"
      />
      <path
        d="M120 78C102 78 92 94 92 114 92 136 104 154 120 160 136 154 148 136 148 114 148 94 138 78 120 78Z"
        fill={`url(#face-${uid})`}
      />
      <path
        d="M120 78C102 78 92 94 92 114 92 136 104 154 120 160 136 154 148 136 148 114 148 94 138 78 120 78Z"
        fill="none"
        stroke={accent}
        strokeOpacity="0.22"
      />
      <path
        d="M100 124C105 141 112 150 120 152 128 150 135 141 140 124L137 158 103 158Z"
        fill="#241f29"
        stroke="#3d3442"
      />
      <path
        d="M120 126v26M108 132h24M105 140h30M103 148h34"
        stroke="#4a3e4c"
        strokeWidth="0.7"
        opacity="0.7"
      />
      <path d="M100 124C107 129 113 132 120 133c7-1 13-4 20-9" stroke="#6b5a3f" strokeWidth="0.8" fill="none" opacity="0.5" />

      <g filter={`url(#glow-${uid})`}>
        <path d="M103 112c3-2 7-2 10 0-3 3-7 3-10 0Z" fill={accent} />
        <path d="M127 112c3-2 7-2 10 0-3 3-7 3-10 0Z" fill={accent} />
      </g>
      <path d="M113 122c2 1 4 1 6 0" stroke="#2c2733" strokeWidth="1" fill="none" />

      <path
        d="M120 46C94 46 74 64 71 92L64 126"
        stroke={accent}
        strokeWidth="1.2"
        fill="none"
        opacity="0.35"
      />
      <path d="M152 72C166 86 170 108 168 126" stroke={accent} strokeWidth="0.8" fill="none" opacity="0.16" />
      <path d="M86 196C94 216 96 240 94 264" stroke="#000" strokeWidth="1" opacity="0.3" fill="none" />
      <path d="M154 196C146 216 144 240 146 264" stroke="#000" strokeWidth="1" opacity="0.3" fill="none" />
      <path d="M70 246C92 254 148 254 170 246" stroke="#000" strokeWidth="1" opacity="0.25" fill="none" />
    </svg>
  );
}
