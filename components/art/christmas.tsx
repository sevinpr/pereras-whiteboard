import { INK, type ItemArt, type KindArt } from "./types";

const LIGHT_COLOURS = ["#ff5a5a", "#ffd23f", "#4cc9f0", "#7ae582", "#f78cff"];

function starPoints(cx: number, cy: number, R: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

const bauble =
  (fill: string, shine: string): ItemArt =>
  () => (
    <svg viewBox="0 0 100 100">
      <g filter="url(#rough)">
        <path d="M50 2 q-8 0 -6 8" stroke={INK} strokeWidth="3" fill="none" />
        <rect x="40" y="8" width="20" height="12" rx="2" fill="#c9a227" stroke={INK} strokeWidth="3.5" />
        <circle cx="50" cy="58" r="38" fill={fill} stroke={INK} strokeWidth="4" />
        <path d="M14 62 q36 16 72 0" stroke={INK} strokeWidth="2.5" fill="none" opacity=".3" />
        <path d="M28 44 q8 -16 24 -18" stroke={shine} strokeWidth="7" fill="none" strokeLinecap="round" opacity=".85" />
      </g>
    </svg>
  );

const Light: ItemArt = ({ lit, seed }) => {
  const c = LIGHT_COLOURS[seed % LIGHT_COLOURS.length];
  return (
    <svg viewBox="0 0 100 100">
      {lit && (
        <circle
          cx="50"
          cy="64"
          r="40"
          fill={c}
          filter="url(#glow)"
          className="twinkle"
          style={{ animationDelay: `${(seed % 17) / 10}s` }}
        />
      )}
      <g filter="url(#rough)">
        <rect x="38" y="4" width="24" height="20" rx="3" fill="#3d5a3a" stroke={INK} strokeWidth="5" />
        <path
          d="M50 22 C 20 42, 24 90, 50 97 C 76 90, 80 42, 50 22Z"
          fill={lit ? c : "#d8cfc0"}
          stroke={INK}
          strokeWidth="5"
        />
      </g>
    </svg>
  );
};

const Star: ItemArt = ({ lit }) => (
  <svg viewBox="0 0 100 100">
    {lit && <circle cx="50" cy="52" r="42" fill="#ffe066" filter="url(#glow)" className="twinkle slow" />}
    <g filter="url(#rough)">
      <polygon points={starPoints(50, 54, 46, 19)} fill={lit ? "#ffe066" : "#f2c94c"} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 42 l6 -10" stroke="#fff8d6" strokeWidth="5" strokeLinecap="round" />
    </g>
  </svg>
);

const Tinsel: ItemArt = ({ lit }) => (
  <svg viewBox="0 0 100 100">
    <g filter="url(#rough)">
      <path d="M2 46 Q 14 66 26 50 T 50 50 T 74 50 T 98 54" stroke={INK} strokeWidth="13" fill="none" strokeLinecap="round" />
      <path d="M2 46 Q 14 66 26 50 T 50 50 T 74 50 T 98 54" stroke={lit ? "#ffd84d" : "#e2b93b"} strokeWidth="8" fill="none" strokeLinecap="round" />
      <path
        d="M2 46 Q 14 66 26 50 T 50 50 T 74 50 T 98 54"
        stroke="#fff6c2"
        strokeWidth="8"
        fill="none"
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

const CandyCane: ItemArt = () => (
  <svg viewBox="0 0 100 100">
    <g filter="url(#rough)">
      <path d="M58 96 L58 34 A16 16 0 0 0 26 34" stroke={INK} strokeWidth="20" fill="none" strokeLinecap="round" />
      <path d="M58 96 L58 34 A16 16 0 0 0 26 34" stroke="#fffaf0" strokeWidth="13" fill="none" strokeLinecap="round" />
      <path d="M58 96 L58 34 A16 16 0 0 0 26 34" stroke="#e03131" strokeWidth="13" fill="none" strokeDasharray="7 8" />
    </g>
  </svg>
);

const Bell: ItemArt = () => (
  <svg viewBox="0 0 100 100">
    <g filter="url(#rough)">
      <path d="M50 14 C 28 14, 26 40, 24 62 C 22 72, 12 76, 12 80 L 88 80 C 88 76, 78 72, 76 62 C 74 40, 72 14, 50 14Z" fill="#f2c94c" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="50" cy="86" r="8" fill="#c9a227" stroke={INK} strokeWidth="3.5" />
      <path d="M36 30 q-6 14 -6 30" stroke="#fff3bf" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M50 14 q-14 -14 -18 0 q14 4 18 0 q14 4 18 0 q-4 -14 -18 0" fill="#e03131" stroke={INK} strokeWidth="3" />
    </g>
  </svg>
);

const Snowflake: ItemArt = () => (
  <svg viewBox="0 0 100 100">
    <g filter="url(#rough)" strokeLinecap="round">
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <line x1="50" y1="6" x2="50" y2="94" stroke={INK} strokeWidth="11" />
        </g>
      ))}
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <path d="M38 18 L50 30 L62 18" stroke={INK} strokeWidth="10" fill="none" />
        </g>
      ))}
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <line x1="50" y1="6" x2="50" y2="94" stroke="#f1fbff" strokeWidth="5" />
        </g>
      ))}
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <path d="M38 18 L50 30 L62 18" stroke="#f1fbff" strokeWidth="4.5" fill="none" />
        </g>
      ))}
    </g>
  </svg>
);

const Gingerbread: ItemArt = () => (
  <svg viewBox="0 0 100 100">
    <g filter="url(#rough)">
      <path
        d="M50 4 a14 14 0 0 1 10 24 l24 6 a7 7 0 0 1 -2 14 l-18 -2 l6 40 a7 7 0 0 1 -12 4 l-8 -18 l-8 18 a7 7 0 0 1 -12 -4 l6 -40 l-18 2 a7 7 0 0 1 -2 -14 l24 -6 a14 14 0 0 1 10 -24Z"
        fill="#b5651d"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="45" cy="16" r="2.5" fill={INK} />
      <circle cx="55" cy="16" r="2.5" fill={INK} />
      <path d="M44 23 q6 5 12 0" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="44" r="3.5" fill="#e03131" stroke={INK} strokeWidth="1.5" />
      <circle cx="50" cy="56" r="3.5" fill="#2f9e44" stroke={INK} strokeWidth="1.5" />
      <path d="M20 40 q3 -4 6 0 q3 4 6 0 M68 40 q3 -4 6 0 q3 4 6 0" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  </svg>
);

const present =
  (box: string, ribbon: string): ItemArt =>
  () => (
    <svg viewBox="0 0 100 100">
      <g filter="url(#rough)">
        <rect x="14" y="40" width="72" height="56" rx="3" fill={box} stroke={INK} strokeWidth="4" />
        <rect x="8" y="28" width="84" height="16" rx="3" fill={box} stroke={INK} strokeWidth="4" />
        <rect x="43" y="28" width="14" height="68" fill={ribbon} stroke={INK} strokeWidth="3" />
        <path d="M50 28 C 30 6, 18 22, 50 28 C 82 22, 70 6, 50 28Z" fill={ribbon} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      </g>
    </svg>
  );

// Deterministic snow so server and client render the same thing.
const SNOW = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 137.5) % 400,
  r: 1.5 + ((i * 7) % 4) * 0.7,
  dur: 7 + ((i * 13) % 9),
  delay: -((i * 29) % 15),
}));

const SKY_STARS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 211) % 400,
  y: 12 + ((i * 97) % 150),
  r: 0.8 + (i % 3) * 0.5,
}));

function Centrepiece({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" className="centre">
      <defs>
        <linearGradient id="xmas-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f2240" />
          <stop offset="1" stopColor="#35598a" />
        </linearGradient>
        <radialGradient id="xmas-warm" cx="0.5" cy="0.6" r="0.6">
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="500" fill="url(#xmas-sky)" />
      {SKY_STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff8d6" opacity=".8" />
      ))}
      <g filter="url(#rough)">
        <circle cx="330" cy="70" r="30" fill="#fff4c2" stroke={INK} strokeWidth="3" />
        <circle cx="342" cy="62" r="26" fill="#1a3157" />
      </g>
      {lit && <rect width="400" height="500" fill="url(#xmas-warm)" />}
      <g filter="url(#rough)" strokeLinejoin="round">
        {/* ground */}
        <path d="M0 430 Q 100 410 200 428 T 400 422 L 400 500 L 0 500Z" fill="#f4f9ff" stroke={INK} strokeWidth="4" />
        {/* trunk */}
        <rect x="178" y="392" width="44" height="50" rx="4" fill="#7a4a24" stroke={INK} strokeWidth="4" />
        {/* tiers, bottom to top */}
        <path d="M200 200 L338 412 Q 304 428 269 412 Q 235 428 200 412 Q 166 428 131 412 Q 97 428 62 412Z" fill="#256b3f" stroke={INK} strokeWidth="4.5" />
        <path d="M200 130 L306 300 Q 280 314 253 300 Q 227 314 200 300 Q 173 314 147 300 Q 120 314 94 300Z" fill="#2e7d4a" stroke={INK} strokeWidth="4.5" />
        <path d="M200 64 L270 198 Q 247 211 223 198 Q 200 211 177 198 Q 153 211 130 198Z" fill="#378f56" stroke={INK} strokeWidth="4.5" />
        {/* snow on branches */}
        <path d="M200 66 L214 92 Q 200 100 186 92Z" fill="#f4f9ff" stroke={INK} strokeWidth="3" />
        <path d="M110 288 q14 -8 30 2 M262 292 q16 -10 30 0 M80 400 q16 -8 34 2 M284 404 q18 -10 36 0" stroke="#f4f9ff" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      <g className="snowfall">
        {SNOW.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={-10}
            r={s.r}
            fill="#fff"
            opacity=".85"
            style={{ animationDuration: `${s.dur}s`, animationDelay: `${s.delay}s` }}
          />
        ))}
      </g>
    </svg>
  );
}

export const christmasArt: KindArt = {
  Centrepiece,
  theme: { bg: "#e9f1f7", panel: "#fffdf7", accent: "#c92a2a", accentInk: "#fff" },
  items: {
    "bauble-red": bauble("#e03131", "#ffc9c9"),
    "bauble-gold": bauble("#f2c94c", "#fff3bf"),
    "bauble-blue": bauble("#1c7ed6", "#a5d8ff"),
    "bauble-silver": bauble("#ced4da", "#ffffff"),
    light: Light,
    star: Star,
    tinsel: Tinsel,
    "candy-cane": CandyCane,
    bell: Bell,
    gingerbread: Gingerbread,
    snowflake: Snowflake,
    "present-red": present("#e03131", "#f2c94c"),
    "present-green": present("#2f9e44", "#e03131"),
  },
};
