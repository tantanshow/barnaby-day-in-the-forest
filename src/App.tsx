import {
  Image,
  useCallback,
  useEffect,
  useRef,
  useState,
  useColorScheme,
  type CSSProperties,
  type ReactNode,
} from "./web-kit";
import { trackLevel } from "./analytics";

type Screen = "cover" | "intro" | "practice" | "end";
type LevelId = 1 | 2 | 3 | 4 | 5;
type IconKind = "sun" | "noon" | "afternoon" | "sunset" | "moon";

interface Scene {
  id: string;
  stamp: string;
  period: string;
  art: string;
  alt: string;
  icon: IconKind;
  l1Hours: number[];
  story: string;
}

interface TimerPage {
  id: string;
  stamp: string;
  minutes: number;
  title: string;
  story: string;
  doneStory: string;
  grownUp?: string;
  art: string;
  alt: string;
}

interface RunQuestion {
  sceneId: string;
  hour: number;
  minute: number;
  choices: string[];
}

interface DailyProgress {
  lastLevel?: LevelId;
  l1: string[];
  l2: string[];
  l3: string[];
  l4: string[];
  l5: string[];
}

const SCENES: Scene[] = [
  {
    id: "morning",
    stamp: "Morning",
    period: "Morning",
    art: "images/morning.webp",
    alt: "Barnaby brushing his teeth with a twig beside a small creek in the morning, while the green frog blows soap bubbles and Pip the blue bird perches on a nearby curved twig",
    icon: "sun",
    l1Hours: [7, 8],
    story: "Barnaby brushes his teeth by the creek.",
  },
  {
    id: "midday",
    stamp: "Noon",
    period: "Midday",
    art: "images/midday.webp",
    alt: "Barnaby and his fuzzy wild boar friend sharing a picnic lunch of berries and fish on a mossy log, with a small ant in a red polka-dot dress holding a berry in front",
    icon: "noon",
    l1Hours: [12, 1],
    story: "It is lunchtime on the mossy log.",
  },
  {
    id: "afternoon",
    stamp: "Afternoon",
    period: "Afternoon",
    art: "images/afternoon.webp",
    alt: "Barnaby stacking pinecones with the green frog, while a small ant in a red polka-dot dress stands beside them next to a yellow wooden duck toy on wheels",
    icon: "afternoon",
    l1Hours: [2, 3, 4],
    story: "Barnaby and his friends stack pinecones.",
  },
  {
    id: "evening",
    stamp: "Evening",
    period: "Evening",
    art: "images/evening.webp",
    alt: "Barnaby holding a glowing lantern and putting a pinecone into a woven basket with the yellow wooden duck, while a sleepy owl wakes up on a small tree stump",
    icon: "sunset",
    l1Hours: [5, 6],
    story: "Barnaby tidies the toys with his lantern.",
  },
  {
    id: "bedtime",
    stamp: "Bedtime",
    period: "Bedtime",
    art: "images/bedtime.webp",
    alt: "Barnaby reading a picture book under a patchwork quilt inside the rounded hollow of a single tree, with the green frog sitting on a root, Pip the blue bird asleep on a branch, and stars and fireflies nearby",
    icon: "moon",
    l1Hours: [7, 8],
    story: "Barnaby reads a cozy bedtime story.",
  },
];

const TIMER_PAGES: TimerPage[] = [
  {
    id: "t1",
    stamp: "1 min",
    minutes: 1,
    title: "1 Minute · Just Feel It",
    story: "Press Start and watch the forest mist clear for 1 minute.",
    doneStory: "You watched the forest mist clear for 1 minute.",
    art: "images/cover.webp",
    alt: "Barnaby the brown bear sitting beside a mossy tree stump with a round blue door, while the green frog sits on the stump and Pip the blue bird perches on a spotted mushroom",
  },
  {
    id: "t2",
    stamp: "2 min",
    minutes: 2,
    title: "2 Minutes · Brushing Song",
    story: "Press Start, then brush your teeth with Barnaby for 2 minutes.",
    grownUp: "Grown-up sings",
    doneStory: "You brushed your teeth with Barnaby for 2 minutes.",
    art: "images/morning.webp",
    alt: "Barnaby brushing his teeth with a twig beside a small creek in the morning, while the green frog blows soap bubbles and Pip the blue bird perches on a nearby curved twig",
  },
  {
    id: "t5",
    stamp: "5 min",
    minutes: 5,
    title: "5 Minutes · Tidy the Toys",
    story: "Press Start, then tidy the pinecones and toys in 5 minutes.",
    doneStory: "You tidied the pinecones and toys for 5 minutes.",
    art: "images/evening.webp",
    alt: "Barnaby holding a glowing lantern and putting a pinecone into a woven basket with the yellow wooden duck, while a sleepy owl wakes up on a small tree stump",
  },
  {
    id: "t15",
    stamp: "15 min",
    minutes: 15,
    title: "15 Minutes · Bedtime Story",
    story: "Press Start, then listen to a cozy bedtime story for 15 minutes.",
    grownUp: "Grown-up reads",
    doneStory: "You listened to a cozy bedtime story for 15 minutes.",
    art: "images/bedtime.webp",
    alt: "Barnaby reading a picture book under a patchwork quilt inside the rounded hollow of a single tree, with the green frog sitting on a root, Pip the blue bird asleep on a branch, and stars and fireflies nearby",
  },
];


function artAlt(src: string): string {
  const scene = SCENES.find((s) => s.art === src);
  if (scene) return scene.alt;
  const timer = TIMER_PAGES.find((t) => t.art === src);
  return timer ? timer.alt : "Barnaby the bear and his forest friends";
}

function sceneById(id: string): Scene {
  return SCENES.find((s) => s.id === id) ?? SCENES[0];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function timeLabel(hour: number, minute: number): string {
  return hour + ":" + pad2(minute);
}

function shuffle<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

type StarterMinute = 10 | 30 | 50;
const STARTER_POSITIONS: StarterMinute[] = [10, 30, 50];

interface StarterQuestion {
  sceneId: string;
  hour: number;
  minute: StarterMinute;
  choices: StarterMinute[];
}

function nextClockHour(hour: number): number {
  return (hour % 12) + 1;
}

function starterLabel(hour: number, minute: number): string {
  const next = nextClockHour(hour);
  if (minute === 10) return "just after " + hour;
  if (minute === 30) return "halfway to " + next;
  return "almost " + next;
}

function buildStarterRun(): StarterQuestion[] {
  const used = new Set<number>();
  const positions = shuffle<StarterMinute>([
    10, 30, 50,
    STARTER_POSITIONS[Math.floor(Math.random() * 3)],
    STARTER_POSITIONS[Math.floor(Math.random() * 3)],
  ]);
  const scenes = shuffle(SCENES);
  return scenes.map((scene, i) => {
    const pool = scene.l1Hours;
    const fresh = pool.filter((h) => !used.has(h));
    const pickFrom = fresh.length > 0 ? fresh : pool;
    const hour = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    used.add(hour);
    return { sceneId: scene.id, hour, minute: positions[i], choices: shuffle(STARTER_POSITIONS) };
  });
}

function StarterPath({ hour, minute, selected = false, height = 110 }: { hour: number; minute: StarterMinute; selected?: boolean; height?: number }) {
  const next = nextClockHour(hour);
  const mid = (hour % 12) * 30 + 15;
  // A large curved arc oriented like the corresponding part of the clock.
  const from = mid - 55;
  const to = mid + 55;
  const radius = 110;
  const point = (deg: number): [number, number] => {
    const rad = (deg - 90) * Math.PI / 180;
    return [Math.cos(rad) * radius, Math.sin(rad) * radius];
  };
  const str = (p: [number, number]) => p[0].toFixed(2) + "," + p[1].toFixed(2);
  // Leave a little room beside each number; the dot travels along the visible arc.
  const arcFrom = from + 17;
  const arcTo = to - 17;
  const at = arcFrom + (arcTo - arcFrom) * minute / 60;
  const [sx, sy] = point(from);
  const [ex, ey] = point(to);
  const [mx, my] = point(at);
  const bounds: [number, number][] = [];
  for (let i = 0; i <= 20; i++) bounds.push(point(from + (to - from) * i / 20));
  const halfWidth = (n: number) => n >= 10 ? 25 : 15;
  const xs: number[] = [], ys: number[] = [];
  for (const [x, y] of bounds) {
    xs.push(x - 13, x + 13);
    ys.push(y - 13, y + 13);
  }
  xs.push(sx - halfWidth(hour), sx + halfWidth(hour), ex - halfWidth(next), ex + halfWidth(next));
  ys.push(sy - 22, sy + 22, ey - 22, ey + 22);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const ink = selected ? "#FCF9F2" : "currentColor";
  return (
    <svg data-testid="starter-path" data-hour={hour} data-minute={minute}
      data-arc-from={arcFrom} data-arc-to={arcTo}
      width="100%" height={height} viewBox={[minX, minY, maxX - minX, maxY - minY].map((n) => n.toFixed(2)).join(" ")}
      aria-hidden="true" style={{ display: "block", flexShrink: 0, overflow: "visible" }}>
      <path data-testid="starter-path-line"
        d={"M " + str(point(arcFrom)) + " A " + radius + " " + radius + " 0 0 1 " + str(point(arcTo))}
        fill="none" stroke={ink} strokeWidth="8" strokeLinecap="round" />
      <text data-testid="starter-from" x={sx} y={sy} textAnchor="middle" dominantBaseline="central"
        fontSize={40} fontWeight={800} fontFamily='"Nunito", sans-serif' fill={ink}>{hour}</text>
      <text data-testid="starter-to" x={ex} y={ey} textAnchor="middle" dominantBaseline="central"
        fontSize={40} fontWeight={800} fontFamily='"Nunito", sans-serif' fill={ink}>{next}</text>
      <circle data-testid="starter-marker" cx={mx} cy={my} r={15}
        fill={selected ? "#E8B948" : "#C84B31"} stroke={selected ? "#6E8440" : "#C84B31"} strokeWidth="2" />
    </svg>
  );
}

function buildClockRun(level: 1 | 3 | 4): RunQuestion[] {
  const minutes = level === 1
    ? [0, 0, 0, 0, 0]
    : shuffle([0, 30, ...[0, 1, 2].map(() => (Math.random() < 0.5 ? 0 : 30))]);
  const used = new Set<number>();
  const picked = shuffle(SCENES).map((scene, i) => {
    const pool = scene.l1Hours;
    const fresh = pool.filter((h) => !used.has(h));
    const available = fresh.length > 0 ? fresh : pool;
    const hour = available[Math.floor(Math.random() * available.length)];
    used.add(hour);
    return { scene, hour, minute: minutes[i] };
  });
  return picked.map(({ scene, hour, minute }) => {
    if (level === 3) {
      return { sceneId: scene.id, hour, minute, choices: shuffle(["0", "30"]) };
    }
    const correct = timeLabel(hour, minute);
    let distractors: string[];
    if (level === 4) {
      const next = nextClockHour(hour);
      // One card pairs the same hour with the other minute position;
      // the other uses a nearby hour with the same minute position.
      const nearby = Math.random() < 0.5 ? next : ((hour + 10) % 12) + 1;
      distractors = [timeLabel(hour, minute === 0 ? 30 : 0), timeLabel(nearby, minute)];
    } else {
      const others = shuffle(Array.from(new Set(picked.map((p) => p.hour))).filter((h) => h !== hour));
      distractors = others.slice(0, 2).map((h) => timeLabel(h, 0));
    }
    return { sceneId: scene.id, hour, minute, choices: shuffle([correct, ...distractors]) };
  });
}

function MinuteChoiceIcon({ minute, size }: { minute: number; size: number }) {
  return (
    <svg data-testid="minute-choice-icon" data-minute={minute} width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
      <circle cx={40} cy={40} r={36} fill="#FAF5E8" stroke="#8C6239" strokeWidth={5} />
      <circle cx={40} cy={9} r={minute === 0 ? 5 : 2.5} fill={minute === 0 ? "#E8B948" : "#8C9B92"} />
      <circle cx={40} cy={71} r={minute === 30 ? 5 : 2.5} fill={minute === 30 ? "#E8B948" : "#8C9B92"} />
      <circle cx={9} cy={40} r={2.5} fill="#8C9B92" />
      <circle cx={71} cy={40} r={2.5} fill="#8C9B92" />
      <line x1={40} y1={40} x2={40} y2={minute === 0 ? 16 : 64} stroke="#2B6A7E" strokeWidth={6} strokeLinecap="round" />
      <circle cx={40} cy={40} r={4.5} fill="#E8B948" stroke="#1E3A34" strokeWidth={1.5} />
    </svg>
  );
}

const STORAGE_PREFIX = "barnaby_time_progress_";
const STORAGE_VERSION = 1;
const SCENE_IDS = SCENES.map((sc) => sc.id);
const TIMER_IDS = TIMER_PAGES.map((tp) => tp.id);

function getTodayKey(): string {
  const now = new Date();
  return STORAGE_PREFIX + now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
}

/** Keep only known, unique ids so stale or damaged data cannot inflate the counts. */
function cleanIds(x: unknown, allowed: string[]): string[] {
  if (!Array.isArray(x)) return [];
  const out: string[] = [];
  for (const v of x) if (typeof v === "string" && allowed.includes(v) && !out.includes(v)) out.push(v);
  return out;
}

/** Remove daily progress saved on earlier days. */
function pruneOldProgress(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const today = getTodayKey();
    const stale: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX) && key !== today) stale.push(key);
    }
    for (const key of stale) window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors when storage is unavailable
  }
}

function loadProgress(): DailyProgress {
  const empty: DailyProgress = { l1: [], l2: [], l3: [], l4: [], l5: [] };
  try {
    if (typeof window === "undefined" || !window.localStorage) return empty;
    pruneOldProgress();
    const raw = window.localStorage.getItem(getTodayKey());
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DailyProgress> | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return empty;
    return {
      l1: cleanIds(parsed.l1, SCENE_IDS),
      l2: cleanIds(parsed.l2, SCENE_IDS),
      l3: cleanIds(parsed.l3, SCENE_IDS),
      l4: cleanIds(parsed.l4, SCENE_IDS),
      l5: cleanIds(parsed.l5, TIMER_IDS),
      ...(parsed.lastLevel === 1 || parsed.lastLevel === 2 || parsed.lastLevel === 3 || parsed.lastLevel === 4 || parsed.lastLevel === 5
        ? { lastLevel: parsed.lastLevel }
        : {}),
    };
  } catch {
    return empty;
  }
}

function saveProgress(prog: DailyProgress): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(getTodayKey(), JSON.stringify({ v: STORAGE_VERSION, ...prog }));
  } catch {
    // Ignore storage errors when storage is unavailable
  }
}

const CHIME_KEY = "barnaby_chime";

function loadChime(): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    return window.localStorage.getItem(CHIME_KEY) === "on";
  } catch {
    return false;
  }
}

function formatMMSS(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  return pad2(Math.floor(clamped / 60)) + ":" + pad2(clamped % 60);
}

function TimeGlyph({ kind, size = 18 }: { kind: IconKind; size?: number }) {
  if (kind === "moon") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"
          fill="#E8B948"
          stroke="#8C6239"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === "sunset") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 16h18" stroke="#B86B2B" strokeWidth="2" strokeLinecap="round" />
        <path d="M6 16a6 6 0 0 1 12 0" fill="#E8B948" stroke="#B86B2B" strokeWidth="1.6" />
      </svg>
    );
  }
  const sunFill = kind === "noon" ? "#E8B948" : kind === "afternoon" ? "#D9933B" : "#F0C95A";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="5" fill={sunFill} stroke="#B86B2B" strokeWidth="1.6" />
      <path
        d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"
        stroke="#B86B2B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BookIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ display: "block", flexShrink: 0 }}>
      <path
        d="M12 6.2C10.2 4.9 7.6 4.4 4.2 4.8c-.6.1-1 .6-1 1.2v11.1c0 .7.6 1.2 1.3 1.1 2.9-.3 5.2.2 6.8 1.4.4.3.9.3 1.3 0 1.6-1.2 3.9-1.7 6.8-1.4.7.1 1.3-.4 1.3-1.1V6c0-.6-.4-1.1-1-1.2-3.4-.4-6 .1-7.7 1.4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M12 6.2v13.2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function PlayIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ display: "block", flexShrink: 0 }}>
      <path
        d="M8 5.6c0-1 1.1-1.6 1.9-1.1l9.2 5.9c.8.5.8 1.7 0 2.2l-9.2 5.9c-.8.5-1.9-.1-1.9-1.1V5.6Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PauseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ display: "block", flexShrink: 0 }}>
      <rect x="6" y="4.5" width="4.2" height="15" rx="2.1" fill="currentColor" />
      <rect x="13.8" y="4.5" width="4.2" height="15" rx="2.1" fill="currentColor" />
    </svg>
  );
}

function FeedbackLine({ text }: { text: string }) {
  const parts = text.split(/(\d{1,2}:\d{2})/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\d{1,2}:\d{2}$/.test(part) ? (
          <span key={i} style={{ whiteSpace: "nowrap" }}>
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

function ForestClock({
  hour,
  minute,
  size,
  stamped,
  showLandmarks = false,
  highlightMinute = false,
  highlightHour = false,
  hands = "both",
  showArc = false,
}: {
  hour: number;
  minute: number;
  size: number;
  stamped: boolean;
  showLandmarks?: boolean;
  highlightMinute?: boolean;
  highlightHour?: boolean;
  hands?: "hour" | "minute" | "both";
  showArc?: boolean;
}) {
  const hourOnly = hands === "hour";
  const cx = 130;
  const cy = 130;
  const totalMinutes = (hour % 12) * 60 + minute;
  const hourAngle = (totalMinutes / 720) * 360 - 90;
  const minuteAngle = ((minute % 60) / 60) * 360 - 90;

  const hRad = (hourAngle * Math.PI) / 180;
  const mRad = (minuteAngle * Math.PI) / 180;

  const hourLen = 38;
  const minLen = 51;

  const hx = cx + Math.cos(hRad) * hourLen;
  const hy = cy + Math.sin(hRad) * hourLen;
  const mx = cx + Math.cos(mRad) * minLen;
  const my = cy + Math.sin(mRad) * minLen;

  const numbers = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const shownHour = ((Math.round(hour) % 12) + 12) % 12 || 12;
  const shownMinute = ((Math.round(minute) % 60) + 60) % 60;
  const handsText = hourOnly ? "only a short red hour hand" : hands === "minute" ? "only a long blue minute hand" : "a short red hour hand and a long blue minute hand";
  const clockLabel = "Forest clock with " + handsText + ", showing " + shownHour + ":" + String(shownMinute).padStart(2, "0");
  // With both hands, a wider outline keeps the short hour hand visible when the minute hand covers it at 12:00.
  const hourEdge = hands === "both" ? 4 : 1;
  const landmarks: { label: string; deg: number }[] = [
    { label: "00", deg: -90 },
    { label: "15", deg: 0 },
    { label: "30", deg: 90 },
    { label: "45", deg: 180 },
  ];

  return (
    <div style={{ position: "relative", display: "inline-flex", flexShrink: 0, alignItems: "center", justifyContent: "center" }}>
      <svg
        data-testid="forest-clock"
        width={size}
        height={size}
        viewBox={showLandmarks ? "0 0 260 260" : "21 21 218 218"}
        role="img"
        aria-label={clockLabel}
        style={{ display: "block", overflow: "visible" }}
      >
        <circle cx={cx} cy={cy + 4} r={104} fill="rgba(30, 58, 52, 0.12)" />
        <circle cx={cx} cy={cy} r={103} fill="#8C6239" />
        <circle cx={cx} cy={cy} r={95} fill="#D8B98A" stroke="#75502C" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r={86} fill="#FAF5E8" stroke="#C5A372" strokeWidth="1.5" />

        {Array.from({ length: 12 }).map((_, i) => {
          const deg = i * 30 - 90;
          const rad = (deg * Math.PI) / 180;
          const isAnchor = i % 3 === 0;
          const tx = cx + Math.cos(rad) * 80;
          const ty = cy + Math.sin(rad) * 80;
          return <circle key={i} cx={tx} cy={ty} r={isAnchor ? 3.2 : 2} fill={isAnchor ? "#1E3A34" : "#8C9B92"} />;
        })}

        {numbers.map((num, idx) => {
          const deg = idx * 30 - 90;
          const rad = (deg * Math.PI) / 180;
          const nx = cx + Math.cos(rad) * 66;
          const ny = cy + Math.sin(rad) * 66;
          const isAnchor = num === 12 || num === 3 || num === 6 || num === 9;
          return (
            <text
              key={num}
              x={nx}
              y={ny}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#1E3A34"
              fontSize={isAnchor ? 20 : 17}
              fontWeight={800}
              fontFamily='"Nunito", "Trebuchet MS", "Segoe UI", sans-serif'
            >
              {num}
            </text>
          );
        })}

        {showLandmarks &&
          landmarks.map((lm) => {
            const rad = (lm.deg * Math.PI) / 180;
            const lx = cx + Math.cos(rad) * 118;
            const ly = cy + Math.sin(rad) * 118;
            return (
              <g key={lm.label} data-testid={"landmark-" + lm.label}>
                <circle cx={lx} cy={ly} r={12} fill="#FCF9F2" stroke="#2B6A7E" strokeWidth="1.5" />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#2B6A7E"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily='"Nunito", "Trebuchet MS", "Segoe UI", sans-serif'
                >
                  {lm.label}
                </text>
              </g>
            );
          })}

        {/* Highlight rings for the intro lesson */}
        {highlightMinute && (
          <circle
            data-testid={minute % 60 === 30 ? "highlight-6" : "highlight-12"}
            cx={cx}
            cy={cy + (minute % 60 === 30 ? 66 : -66)}
            r={14}
            fill="none"
            stroke="#E8B948"
            strokeWidth="3.5"
          />
        )}
        {highlightHour && (
          <circle data-testid="highlight-hour" cx={hx} cy={hy} r={9} fill="none" stroke="#E8B948" strokeWidth="3" />
        )}

        {hourOnly && showArc && (
          <path
            data-testid="starter-arc"
            d={(() => {
              const a0 = (((hour % 12) * 30 - 90) * Math.PI) / 180;
              const a1 = ((((hour % 12) + 1) * 30 - 90) * Math.PI) / 180;
              const r0 = 16;
              const r1 = 52;
              return (
                "M " + (cx + Math.cos(a0) * r0) + " " + (cy + Math.sin(a0) * r0) +
                " L " + (cx + Math.cos(a0) * r1) + " " + (cy + Math.sin(a0) * r1) +
                " A " + r1 + " " + r1 + " 0 0 1 " + (cx + Math.cos(a1) * r1) + " " + (cy + Math.sin(a1) * r1) +
                " L " + (cx + Math.cos(a1) * r0) + " " + (cy + Math.sin(a1) * r0) +
                " A " + r0 + " " + r0 + " 0 0 0 " + (cx + Math.cos(a0) * r0) + " " + (cy + Math.sin(a0) * r0) +
                " Z"
              );
            })()}
            fill="#E8B948"
            fillOpacity={0.68}
            stroke="#B88627"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        )}

        {/* Brick-red Hour Hand (drawn first, underneath) */}
        {hands !== "minute" && (
          <polygon
            data-testid="hour-hand"
            points={([[-3, 0], [9, -5.5], [hourOnly ? 52 : hourLen, 0], [9, 5.5]] as const)
              .map(([along, across]) =>
                (cx + Math.cos(hRad) * along - Math.sin(hRad) * across).toFixed(2) + "," +
                (cy + Math.sin(hRad) * along + Math.cos(hRad) * across).toFixed(2)
              )
              .join(" ")}
            fill="#C84B31"
            stroke="#C84B31"
            strokeWidth={hourEdge}
            paintOrder="stroke"
            strokeLinejoin="round"
          />
        )}

        {/* Deep lake-blue Minute Hand (drawn on top so it stays visible at 12:00) */}
        {!hourOnly && (
        <line
          data-testid="minute-hand"
          x1={cx}
          y1={cy}
          x2={mx}
          y2={my}
          stroke="#2B6A7E"
          strokeWidth={6.5}
          strokeLinecap="round"
        />
        )}

        <circle cx={cx} cy={cy} r={8} fill="#E8B948" stroke="#1E3A34" strokeWidth="2" />
        <circle cx={cx} cy={cy} r={2.5} fill="#1E3A34" />
      </svg>

      {stamped && (
        <div
          data-testid="clock-stamp"
          style={{
            position: "absolute",
            top: 4,
            right: -2,
            width: 44,
            height: 44,
            borderRadius: "50%",
            backgroundColor: "#566B30",
            border: "3px solid #E8B948",
            boxShadow: "0 4px 12px rgba(30, 58, 52, 0.22)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FCF9F2",
            fontSize: 22,
            fontWeight: 800,
            transform: "rotate(12deg)",
          }}
          aria-label="Done stamp"
        >
          ★
        </div>
      )}
    </div>
  );
}

export default function ForestTimeBook() {
  const theme = useColorScheme();
  const isDark = theme.kind === "dark";
  const [viewportW, setViewportW] = useState<number>(() => typeof window !== "undefined" ? window.innerWidth : 390);
  const [viewportH, setViewportH] = useState<number>(() => typeof window !== "undefined" ? window.innerHeight : 844);
  const isDesktop = viewportW >= 768;
  const sideBySide = viewportW >= 1000;
  const [screen, setScreen] = useState<Screen>("cover");
  const [level, setLevel] = useState<LevelId>(1);
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [introIdx, setIntroIdx] = useState<number>(0);
  const [run, setRun] = useState<RunQuestion[]>(() => buildClockRun(1));
  const [starterRun, setStarterRun] = useState<StarterQuestion[]>(() => buildStarterRun());
  const [timerOrder, setTimerOrder] = useState<TimerPage[]>(() => TIMER_PAGES.slice());
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "hint"; text: string } | null>(null);
  const [introSolved, setIntroSolved] = useState<boolean>(false);
  const [introWrong, setIntroWrong] = useState<string[]>([]);
  const [introChoiceOrder, setIntroChoiceOrder] = useState<string[]>(() => shuffle(["7:30", "8:00", "7:00"]));
  const [progress, setProgress] = useState<DailyProgress>(() => loadProgress());
  // Answers in the current run are independent of the stamps saved for the day.
  const [runCompleted, setRunCompleted] = useState<number[]>([]);
  const [remainingSec, setRemainingSec] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const timerIntervalRef = useRef<number | null>(null);
  // Remaining seconds for each Level 5 page in this run, kept when moving between pages.
  const timerLeftRef = useRef<Record<number, number>>({});
  const remainingRef = useRef<number>(60);
  const [chimeOn, setChimeOn] = useState<boolean>(() => loadChime());
  const chimeOnRef = useRef<boolean>(chimeOn);
  const audioRef = useRef<AudioContext | null>(null);
  const [demoMin, setDemoMin] = useState<number>(0);
  const [demoPlaying, setDemoPlaying] = useState<boolean>(false);
  const [demoDone, setDemoDone] = useState<boolean>(false);
  const demoRef = useRef<{ frame: number | null; minute: number; lastTap: number }>({ frame: null, minute: 0, lastTap: 0 });
  const navLockUntilRef = useRef<number>(0);
  const analyticsRun = useRef<{ level: LevelId; completed: boolean; activities: Set<number> } | null>(null);
  const allowNav = useCallback((): boolean => {
    const now = Date.now();
    if (now < navLockUntilRef.current) return false;
    navLockUntilRef.current = now + 500;
    return true;
  }, []);

  useEffect(() => {
    const timers: number[] = [];
    const measure = () => {
      setViewportW(window.innerWidth);
      setViewportH(window.innerHeight);
    };
    const measureSettled = () => {
      measure();
      window.requestAnimationFrame(measure);
      timers.push(window.setTimeout(measure, 120));
      timers.push(window.setTimeout(measure, 400));
    };
    measureSettled();
    window.addEventListener("resize", measureSettled);
    window.addEventListener("orientationchange", measureSettled);
    window.visualViewport?.addEventListener("resize", measureSettled);
    return () => {
      window.removeEventListener("resize", measureSettled);
      window.removeEventListener("orientationchange", measureSettled);
      window.visualViewport?.removeEventListener("resize", measureSettled);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [screen]);

  const stopDemo = useCallback(() => {
    const d = demoRef.current;
    if (d.frame !== null) cancelAnimationFrame(d.frame);
    d.frame = null;
    d.minute = 0;
    d.lastTap = 0;
    setDemoMin(0);
    setDemoPlaying(false);
    setDemoDone(false);
  }, []);

  // Optional chime, made with Web Audio only (no sound files, no requests).
  const unlockAudio = () => {
    try {
      if (typeof window === "undefined") return;
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      if (!audioRef.current) audioRef.current = new Ctor();
      if (audioRef.current.state === "suspended") void audioRef.current.resume();
    } catch {
      // Sound is optional.
    }
  };

  const playChime = () => {
    try {
      const ctx = audioRef.current;
      if (!ctx) return;
      const notes = [784, 988, 1175];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = ctx.currentTime + i * 0.22;
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.65);
      });
    } catch {
      // Sound is optional.
    }
  };

  const toggleChime = () => {
    const next = !chimeOnRef.current;
    chimeOnRef.current = next;
    setChimeOn(next);
    if (next) {
      unlockAudio();
      window.setTimeout(() => playChime(), 60);
    }
    try {
      window.localStorage?.setItem(CHIME_KEY, next ? "on" : "off");
    } catch {
      // Ignore storage errors when storage is unavailable
    }
  };

  const stopTimer = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setTimerRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      if (demoRef.current.frame !== null) cancelAnimationFrame(demoRef.current.frame);
      if (timerIntervalRef.current !== null) window.clearInterval(timerIntervalRef.current);
    };
  }, []);

  const progressKey = (lvl: LevelId): "l1" | "l2" | "l3" | "l4" | "l5" => {
    if (lvl === 1) return "l1";
    if (lvl === 2) return "l2";
    if (lvl === 3) return "l3";
    if (lvl === 4) return "l4";
    return "l5";
  };
  const levelProgress = (lvl: LevelId): string[] => progress[progressKey(lvl)];

  const markComplete = useCallback((lvl: LevelId, pageId: string, runIndex: number) => {
    setRunCompleted((prev) => prev.includes(runIndex) ? prev : [...prev, runIndex]);
    setProgress((prev) => {
      const key = ("l" + lvl) as "l1" | "l2" | "l3" | "l4" | "l5";
      if (prev[key].includes(pageId) && prev.lastLevel === lvl) return prev;
      const next: DailyProgress = {
        ...prev,
        lastLevel: lvl,
        [key]: prev[key].includes(pageId) ? prev[key] : [...prev[key], pageId],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const resetTransient = useCallback(() => {
    stopDemo();
    stopTimer();
    setWrongIds([]);
    setFeedback(null);
  }, [stopDemo, stopTimer]);

  const rememberLevel = (lvl: LevelId) => {
    setProgress((prev) => {
      if (prev.lastLevel === lvl) return prev;
      const next = { ...prev, lastLevel: lvl };
      saveProgress(next);
      return next;
    });
  };

  const startLevel = (lvl: LevelId) => {
    if (!allowNav()) return;
    analyticsRun.current = { level: lvl, completed: false, activities: new Set() };
    trackLevel("start", lvl);
    resetTransient();
    setRunCompleted([]);
    rememberLevel(lvl);
    if (lvl === 1 || lvl === 3 || lvl === 4) setRun(buildClockRun(lvl));
    if (lvl === 2) setStarterRun(buildStarterRun());
    if (lvl === 5) {
      const order = TIMER_PAGES.slice();
      setTimerOrder(order);
      timerLeftRef.current = {};
      setRemainingSec(order[0].minutes * 60);
    }
    setIntroSolved(false);
    setIntroWrong([]);
    setIntroChoiceOrder(shuffle(["7:30", "8:00", "7:00"]));
    setLevel(lvl);
    setPageIdx(0);
    setIntroIdx(0);
    setScreen(lvl === 5 ? "practice" : "intro");
  };

  const goToPage = (idx: number) => {
    if (!allowNav()) return;
    if (level === 5 && screen === "practice") timerLeftRef.current[pageIdx] = remainingRef.current;
    resetTransient();
    setPageIdx(idx);
    rememberLevel(level);
    if (level === 5) {
      const full = (timerOrder[idx] ?? timerOrder[0]).minutes * 60;
      const saved = timerLeftRef.current[idx];
      setRemainingSec(runCompleted.includes(idx) ? 0 : saved !== undefined ? saved : full);
    }
    setScreen("practice");
  };

  const goIntro = (idx: number) => {
    if (!allowNav()) return;
    stopDemo();
    setIntroIdx(idx);
  };

  const beginPractice = () => {
    if (!allowNav()) return;
    resetTransient();
    setPageIdx(0);
    setScreen("practice");
  };

  const openCover = () => {
    if (!allowNav()) return;
    resetTransient();
    setScreen("cover");
  };

  // Continue Level 5 at the first activity not finished today, keeping today's stamps.
  const resumeLevel5 = (idx: number) => {
    if (!allowNav()) return;
    // Resuming is not a new start. Carry over today's finished activities, as the game does.
    analyticsRun.current = {
      level: 5,
      completed: false,
      activities: new Set(TIMER_PAGES.map((tp, i) => progress.l5.includes(tp.id) ? i : -1).filter((i) => i >= 0)),
    };
    resetTransient();
    rememberLevel(5);
    const order = TIMER_PAGES.slice();
    setTimerOrder(order);
    timerLeftRef.current = {};
    setRunCompleted(order.map((tp, i) => (progress.l5.includes(tp.id) ? i : -1)).filter((i) => i >= 0));
    setLevel(5);
    setPageIdx(idx);
    setRemainingSec(order[idx].minutes * 60);
    setScreen("practice");
  };

  const openEnd = (lvl: LevelId, finished = false) => {
    if (!allowNav()) return;
    resetTransient();
    setLevel(lvl);
    setScreen("end");
    // Viewing saved progress from the cover is not a completion.
    const a = analyticsRun.current;
    if (finished && a && a.level === lvl && !a.completed) {
      if (lvl !== 5 || a.activities.size === TIMER_PAGES.length) {
        a.completed = true;
        trackLevel("complete", lvl);
      }
    }
  };

  const playDemo = (kind: "hour" | "minute" | "both") => {
    const d = demoRef.current;
    const now = Date.now();
    if (d.frame !== null || now - d.lastTap < 500) return;
    d.lastTap = now;
    const end = kind === "minute" ? 30 : 60;
    const reduced = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced()) {
      // Discrete steps avoid continuous motion; the question clock always returns to its original time.
      const steps = kind === "minute" ? [10, 20, 30] : kind === "hour" ? [10, 30, 50, 60] : [15, 30, 45, 60];
      const stepDuration = 700;
      const start = performance.now();
      d.minute = steps[0];
      setDemoMin(steps[0]);
      setDemoDone(false);
      setDemoPlaying(true);
      const step = (time: number) => {
        const index = Math.floor(Math.max(0, time - start) / stepDuration);
        if (index >= steps.length) {
          d.frame = null;
          setDemoPlaying(false);
          setDemoDone(true);
          if (kind === "both") {
            d.minute = 60;
            setDemoMin(60);
          }
          return;
        }
        if (d.minute !== steps[index]) {
          d.minute = steps[index];
          setDemoMin(steps[index]);
        }
        d.frame = requestAnimationFrame(step);
      };
      d.frame = requestAnimationFrame(step);
      return;
    }
    if (kind === "both") setFeedback(null);
    const start = performance.now();
    const duration = kind === "hour" ? 3600 : 3000;
    d.minute = 0;
    setDemoMin(0);
    setDemoDone(false);
    setDemoPlaying(true);
    const tick = (time: number) => {
      const t = reduced() ? 1 : Math.min(1, Math.max(0, (time - start) / duration));
      const eased = kind === "both" ? (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) : t;
      d.minute = eased * end;
      setDemoMin(d.minute);
      if (t < 1) {
        d.frame = requestAnimationFrame(tick);
      } else {
        d.frame = null;
        setDemoPlaying(false);
        setDemoDone(true);
        if (kind === "both") {
          d.minute = 60;
          setDemoMin(60);
        }
      }
    };
    d.frame = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (!timerRunning || screen !== "practice" || level !== 5) return;
    const tp = timerOrder[pageIdx] ?? timerOrder[0];
    timerIntervalRef.current = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          stopTimer();
          markComplete(5, tp.id, pageIdx);
          const a = analyticsRun.current;
          if (a && a.level === 5 && !a.completed) a.activities.add(pageIdx);
          if (chimeOnRef.current) playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [timerRunning, screen, level, pageIdx, timerOrder, stopTimer, markComplete]);

  useEffect(() => {
    remainingRef.current = remainingSec;
    if (level === 5 && screen === "practice") timerLeftRef.current[pageIdx] = remainingSec;
  }, [remainingSec, level, screen, pageIdx]);

  const C = isDark
    ? {
        pageBg: "#13231F", cardBg: "#1B302B", cardAlt: "#223A34", ink: "#F4EFE2", softInk: "#B8C7BF",
        border: "#345048", shadow: "0 8px 24px rgba(0, 0, 0, 0.35)", ochre: "#E09A55", ochreText: "#13231F",
        moss: "#9DB86A", gold: "#E8B948", red: "#EC8A74", blue: "#74B8CC",
        ochreFill: "#D4843E", mossFill: "#849E4E", redFill: "#E0684E", blueFill: "#5BA2B8", mossText: "#A8C46E",
      }
    : {
        pageBg: "#F6F1E5", cardBg: "#FCF9F2", cardAlt: "#F3ECD9", ink: "#1E3A34", softInk: "#55635C",
        border: "#DDD3BE", shadow: "0 6px 20px rgba(30, 58, 52, 0.08)", ochre: "#8F4E1C", ochreText: "#FCF9F2",
        moss: "#566B30", gold: "#E8B948", red: "#B23E27", blue: "#2B6A7E",
        ochreFill: "#9A5520", mossFill: "#566B30", redFill: "#B23E27", blueFill: "#2B6A7E", mossText: "#4F652B",
      };
  const serifFont = 'Georgia, "Times New Roman", serif';
  const sansFont = '"Nunito", "Trebuchet MS", "Segoe UI", sans-serif';
  const selectedInk = isDark ? "#13231F" : "#FCF9F2";
  // Short phones (under about 800px tall) use tighter spacing so every main button is visible without scrolling.
  const shortPhone = !isDesktop && viewportH < 800;
  const totalStamps = progress.l1.length + progress.l2.length + progress.l3.length + progress.l4.length + progress.l5.length;

  const bookW = isDesktop ? Math.min(viewportW - 40, 1800) : Math.min(viewportW - 24, 440);
  const bookH = Math.max(0, viewportH - 32);
  const leftRatio = viewportW >= 1200 ? 0.35 : viewportW >= 1000 ? 0.32 : viewportH > viewportW ? 0.40 : 0.34;
  const rightW = bookW * (1 - leftRatio);
  const contentH = bookH - 126;
  const mobileW = Math.min(bookW - 30, 370);

  // Circle diameter is 206/218 of the cropped SVG.
  const laptopClock = Math.max(48, Math.floor(Math.min(
    460,
    contentH - 48,
    rightW - (viewportW >= 1200 ? 300 : 252) - 64
  )));
  const sideClock = Math.max(48, Math.floor(Math.min(540, rightW - 56, contentH - 260)));
  const practiceClock = sideBySide
    ? laptopClock
    : isDesktop
      ? sideClock
      : shortPhone
        ? Math.floor(Math.min(mobileW, 230, Math.max(190, viewportH - 437)))
        : Math.floor(Math.min(mobileW, 336, Math.max(230, viewportH - 480)));

  const rootStyle: CSSProperties = {
    backgroundColor: C.pageBg,
    color: C.ink,
    fontFamily: sansFont,
    minHeight: viewportH > 0 ? viewportH : "100dvh",
    width: "100%",
    boxSizing: "border-box",
    padding: isDesktop ? "16px 20px" : shortPhone ? "6px 12px 0px" : "10px 12px 12px",
    WebkitTapHighlightColor: "transparent",
  };
  const bookShellStyle: CSSProperties = {
    width: "100%",
    maxWidth: isDesktop ? 1800 : 440,
    margin: "0 auto",
    backgroundColor: C.cardBg,
    border: "1px solid " + C.border,
    borderRadius: isDesktop ? 22 : 18,
    boxShadow: C.shadow,
    overflow: "hidden",
    position: "relative",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    ...(isDesktop ? { height: bookH } : {}),
  };
  const spreadGridStyle: CSSProperties = isDesktop
    ? { display: "grid", gridTemplateColumns: (leftRatio * 100) + "% minmax(0, 1fr)", height: "100%", flex: 1, minHeight: 0, position: "relative" }
    : { display: "flex", flexDirection: "column" };
  const spineOverlay = isDesktop ? (
    <div aria-hidden="true" style={{
      position: "absolute", top: 0, bottom: 0, left: (leftRatio * 100) + "%", width: 24,
      transform: "translateX(-50%)",
      background: isDark
        ? "linear-gradient(90deg, rgba(30,58,52,0) 0%, rgba(30,58,52,0.28) 50%, rgba(30,58,52,0) 100%)"
        : "linear-gradient(90deg, rgba(111,88,55,0) 0%, rgba(111,88,55,0.18) 50%, rgba(111,88,55,0) 100%)",
      pointerEvents: "none", zIndex: 2,
    }} />
  ) : null;
  const artFrameStyle: CSSProperties = {
    display: "flex", justifyContent: "center", alignItems: "center",
    margin: "0 auto", flexShrink: 0, maxWidth: "100%",
    borderRadius: 0, overflow: "visible", border: "none",
    background: "transparent", backgroundColor: "transparent", boxShadow: "none",
  };
  const spotSrc = (src: string) => src.replace(/\.webp$/, "-spot.webp");
  const spotWidth = (height: number, width: number) => Math.floor(Math.max(0, Math.min(width, height)));
  // Short desktop-width screens keep their columns, but the book grows with the
  // content so the page can scroll and the footer stays below the illustration.
  const shortDesktop = isDesktop && viewportH < 768;
  const scrollBookStyle: CSSProperties = shortDesktop
    ? { ...bookShellStyle, height: "auto", minHeight: bookH, overflow: "visible" }
    : bookShellStyle;
  const spotPanelWidth = bookW * leftRatio - (viewportW < 1000 ? 16 : 32);
  const leftStyle: CSSProperties = {
    padding: isDesktop ? (viewportW < 1000 ? "22px 8px" : "22px 16px") : "8px 12px 4px",
    display: "flex", flexDirection: "column", justifyContent: "center",
    gap: isDesktop ? 18 : 8, minWidth: 0, boxSizing: "border-box",
  };
  const rightStyle: CSSProperties = {
    padding: isDesktop ? "20px 24px" : "4px 14px 12px",
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    gap: isDesktop ? 16 : 10, minWidth: 0, boxSizing: "border-box",
  };
  const artW = isDesktop
    ? spotWidth(Math.max(160, contentH - (viewportW < 1000 ? 230 : 190)), Math.min(spotPanelWidth, 560))
    : spotWidth(shortPhone
      ? ((screen === "practice" && (level === 2 || level === 4)) || (screen === "intro" && level === 3) ? 80 : 96)
      : screen === "practice" && (level === 2 || level === 3) && viewportH >= 800
        ? (level === 2 ? 130 : 138)
      : screen === "practice" && level === 2 ? 100
      : viewportH >= 800 ? 150 : 110, bookW - 24);
  const secondaryBtn: CSSProperties = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7,
    minHeight: 48, minWidth: 48, padding: "6px 14px", borderRadius: 12,
    border: "1px solid " + C.border, backgroundColor: C.cardAlt, color: C.ink,
    fontSize: isDesktop ? 16 : 14, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
  };
  const primaryBtn: CSSProperties = {
    ...secondaryBtn, padding: "6px 20px", border: "none",
    backgroundColor: C.ochreFill, color: C.ochreText, fontWeight: 800,
  };
  const demoBtn: CSSProperties = {
    ...secondaryBtn, border: "1.5px solid " + C.ochre, padding: "6px 16px", fontWeight: 800,
  };
  const headingStyle: CSSProperties = {
    fontFamily: serifFont, fontSize: isDesktop ? (viewportW >= 1200 ? 30 : 25) : 20,
    fontWeight: 800, color: C.ink, lineHeight: 1.25, margin: 0, textWrap: "balance",
  };
  const bodyStyle: CSSProperties = {
    margin: 0, textAlign: "center", fontSize: isDesktop ? (viewportW >= 1200 ? 22 : 19) : 17,
    fontWeight: 700, lineHeight: 1.35, color: C.ink, textWrap: "balance", padding: "0 4px",
  };

  const styles = (
    <style>
      {"[data-testid='v4-root'],[data-testid='v4-root'] *{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;}[data-testid='v4-root'] button{font-family:inherit;touch-action:manipulation;}[data-mobile-focus='top'] img{object-position:center top;}@media (prefers-reduced-motion: reduce){[data-testid='v4-root'] *,[data-testid='v4-root'] *::before,[data-testid='v4-root'] *::after{transition-duration:0.01ms !important;animation-duration:0.01ms !important;animation-iteration-count:1 !important;}}"}
    </style>
  );
  const rootProps = {
    style: rootStyle,
    "data-testid": "v4-root",
    "data-version": "v7",
    "data-layout": isDesktop ? "desktop-spread" : "mobile",
    lang: "en",
  };

  const dots = (idx: number, count: number, testId: string, label: string, completed?: boolean[]) => (
    <div data-testid={testId} role="img" aria-label={label} style={{ display: "flex", alignItems: "center", gap: 8, pointerEvents: "none", userSelect: "none" }}>
      {Array.from({ length: count }).map((_, i) => {
        const active = i === idx;
        const done = completed ? completed[i] : false;
        return (
          <span key={i} aria-hidden="true" style={{
            display: "inline-block", boxSizing: "border-box", width: active ? 14 : 10, height: active ? 14 : 10,
            borderRadius: "50%", border: active ? "2px solid " + C.ink : "none",
            backgroundColor: done ? C.gold : active ? C.ochre : C.border, pointerEvents: "none",
          }} />
        );
      })}
    </div>
  );

  const header = (idx: number, count: number, intro: boolean, completed?: boolean[]) => (
    <div style={{ minHeight: shortPhone ? 54 : 60, flexShrink: 0, boxSizing: "border-box", padding: "2px 14px", borderBottom: "1px solid " + C.border, display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", backgroundColor: C.cardBg }}>
      <button type="button" data-testid="top-home-btn" onClick={openCover} style={{ ...secondaryBtn, justifySelf: "start" }}>
        <BookIcon size={18} />
        <span>← Cover</span>
      </button>
      {dots(idx, count, intro ? "intro-dots" : "progress-dots", (intro ? "Lesson page " : "Page ") + (idx + 1) + " of " + count, completed)}
      {intro ? (
        <button type="button" data-testid="intro-skip-btn" onClick={beginPractice} style={{ ...secondaryBtn, backgroundColor: "transparent", color: C.softInk, justifySelf: "end" }}>Skip</button>
      ) : (
        <div data-testid="top-right-slot" style={{ justifySelf: "end", fontSize: isDesktop ? 17 : 13, fontWeight: 800, color: C.softInk }}>
          {"Level " + level}
        </div>
      )}
    </div>
  );

  const footerStyle: CSSProperties = {
    height: shortPhone ? 52 : 62, flexShrink: 0, boxSizing: "border-box", padding: "0 14px",
    borderTop: "1px solid " + C.border, display: "flex", alignItems: "center",
    justifyContent: "space-between", gap: 10, backgroundColor: C.cardBg,
  };

  // Short tablet timer pages stack the illustration above the timer, and the book
  // grows with its content so the page can scroll instead of covering the footer.
  const stackedTimerSpread = (left: ReactNode, right: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
      <div data-testid="story-panel" style={{ ...leftStyle, alignItems: "center" }}>{left}</div>
      <div data-testid="main-panel" style={rightStyle}>{right}</div>
    </div>
  );

  // Tablet timer pages keep the two columns, but the illustration column is wider
  // and its frame is 4:3, so the picture is shown at a readable size.
  const tabletTimerSpread = (left: ReactNode, right: ReactNode) => (
    <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
      <div aria-hidden="true" style={{
        position: "absolute", top: 0, bottom: 0, left: "50%", width: 24,
        transform: "translateX(-50%)", pointerEvents: "none", zIndex: 2,
        background: isDark
          ? "linear-gradient(90deg, rgba(30,58,52,0) 0%, rgba(30,58,52,0.28) 50%, rgba(30,58,52,0) 100%)"
          : "linear-gradient(90deg, rgba(111,88,55,0) 0%, rgba(111,88,55,0.18) 50%, rgba(111,88,55,0) 100%)",
      }} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", height: "100%", flex: 1, minHeight: 0, position: "relative" }}>
        <div data-testid="story-panel" style={{ ...leftStyle, padding: "22px 16px" }}>{left}</div>
        <div data-testid="main-panel" style={{ ...rightStyle, padding: "20px 12px" }}>{right}</div>
      </div>
    </div>
  );

  const spread = (left: ReactNode, right: ReactNode) => (
    <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
      {spineOverlay}
      <div style={spreadGridStyle}>
        <div data-testid="story-panel" style={leftStyle}>{left}</div>
        <div data-testid="main-panel" style={rightStyle}>{right}</div>
      </div>
    </div>
  );

  const storyPanel = (src: string, alt: string, kicker: string, text: string, story = false) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: isDesktop ? 8 : 2, width: "100%" }}>
      <div data-testid="story-art" style={{ ...artFrameStyle, width: artW }}>
        <Image src={spotSrc(src)} alt={alt} ratio="1/1" fit="contain" width="100%" height={artW} />
      </div>
      <div style={{ width: "100%", textAlign: "center", padding: "0 4px" }}>
        {!story && <div style={{ fontSize: isDesktop ? 15 : 12, fontWeight: 800, color: C.ochre, letterSpacing: isDesktop ? "0.06em" : 0, marginBottom: isDesktop ? 4 : 2, lineHeight: 1.3 }}>{isDesktop ? kicker : kicker.replace(" / ", "\u00a0/\u00a0")}</div>}
        <h1 data-testid={story ? "story-line" : "lesson-title"} style={{ ...headingStyle, textAlign: "center", fontSize: isDesktop ? headingStyle.fontSize : shortPhone ? 16 : 17, lineHeight: isDesktop ? headingStyle.lineHeight : 1.25 }}>{text}</h1>
      </div>
    </div>
  );

  const levels: { id: LevelId; title: string; desc: string; accent: string; fill: string }[] = [
    { id: 1, title: "Level 1 · Hour Hand", desc: "Find the hour", accent: C.red, fill: C.redFill },
    { id: 2, title: "Level 2 · On the Way", desc: "Watch the hour hand move", accent: C.ochre, fill: C.ochreFill },
    { id: 3, title: "Level 3 · Minute Hand", desc: "Up for o'clock, down for half past", accent: C.blue, fill: isDark ? C.blueFill : C.blue },
    { id: 4, title: "Level 4 · Both Hands", desc: "Read the two hands together", accent: isDark ? "#C9A0D6" : "#765A83", fill: isDark ? "#C9A0D6" : "#765A83" },
    { id: 5, title: "Level 5 · How Long?", desc: "Feel how long minutes last", accent: C.moss, fill: C.mossFill },
  ];

  if (screen === "cover") {
    return (
      <div {...rootProps}>
        {styles}
        <main style={{ display: "contents" }}>
        <div style={scrollBookStyle} data-testid="cover-screen">
          {spineOverlay}
          <div style={spreadGridStyle}>
            <div style={{ ...leftStyle, position: "relative", padding: isDesktop ? "24px 14px" : shortPhone ? "6px 14px 4px" : "12px 14px 8px", gap: isDesktop ? 20 : shortPhone ? 4 : 8 }}>
              {totalStamps > 0 && (
                <button type="button" data-testid="cover-progress-badge" aria-label={"Today's progress: " + totalStamps + " stamps"}
                  onClick={() => {
                    let target: LevelId = progress.lastLevel ?? 1;
                    if (progress.lastLevel === undefined) {
                      for (const lv of levels) if (levelProgress(lv.id).length > 0) target = lv.id;
                    }
                    openEnd(target);
                  }}
                  style={{ ...secondaryBtn, position: "absolute", top: isDesktop ? 36 : 20, right: isDesktop ? 38 : 22, zIndex: 4, borderRadius: 999, backgroundColor: C.gold, color: "#1E3A34", border: "2px solid #FCF9F2", minWidth: 56 }}>
                  <span>★</span><span>{totalStamps}</span>
                </button>
              )}
              <div data-testid="story-art" data-cover-art="full" style={{ ...artFrameStyle, width: spotWidth(isDesktop ? bookH - 250 : shortPhone ? 130 : 184, isDesktop ? bookW * leftRatio - 28 : bookW - 28) }}>
                <Image src="images/cover-spot.webp" alt="Barnaby the brown bear sitting beside a mossy tree stump with a round blue door, while the green frog sits on the stump and Pip the blue bird perches on a spotted mushroom" ratio="1/1" fit="contain" />
              </div>
              <div style={{ textAlign: "center", padding: "2px 4px" }}>
                <h1 style={{ ...headingStyle, fontSize: isDesktop ? (viewportW >= 1200 ? 36 : 29) : 25 }}>Barnaby&apos;s Day in the Forest</h1>
                <div style={{ marginTop: shortPhone ? 2 : 6, fontSize: isDesktop ? 18 : 14, fontWeight: 600, color: C.softInk, letterSpacing: "0.03em" }}>A storybook clock game</div>
                <div data-testid="cover-hint" style={{ marginTop: shortPhone ? 2 : 4, fontSize: isDesktop ? 16 : 13, fontWeight: 600, color: C.softInk, lineHeight: 1.3 }}>For ages 4–6. A grown-up reads aloud. Start with Level 1.</div>
              </div>
            </div>
            <div style={{ ...rightStyle, justifyContent: "center", alignItems: "center", gap: isDesktop ? 12 : shortPhone ? 6 : 9, padding: isDesktop ? "24px 32px" : shortPhone ? "4px 14px 6px" : "6px 14px 14px" }}>
              {isDesktop && <div style={{ width: "100%", maxWidth: 720, fontSize: 18, fontWeight: 700, color: C.softInk, marginBottom: 4 }}>Pick a chapter to open the book</div>}
              {levels.map((lv) => {
                const done = levelProgress(lv.id).length;
                const total = lv.id === 5 ? 4 : 5;
                return (
                  <button key={lv.id} type="button" data-testid={"level-card-" + lv.id} onClick={() => startLevel(lv.id)}
                    style={{
                      width: "100%", maxWidth: viewportW >= 1440 ? 720 : undefined, minHeight: isDesktop ? Math.min(112, Math.max(76, Math.floor((bookH - 180) / 5))) : shortPhone ? 72 : 88,
                      padding: isDesktop ? "12px 22px" : shortPhone ? "6px 14px" : "10px 14px", borderRadius: 16,
                      backgroundColor: C.cardAlt, border: "1.5px solid " + C.border, color: C.ink,
                      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
                      textAlign: "left", cursor: "pointer", boxShadow: "0 2px 8px rgba(30,58,52,0.05)", position: "relative",
                    }}>
                    <div style={{ display: "flex", alignItems: "center", gap: isDesktop ? 18 : 12, minWidth: 0 }}>
                      <div style={{ width: isDesktop ? 56 : 44, height: isDesktop ? 56 : 44, borderRadius: 12, backgroundColor: lv.fill, color: isDark ? "#13231F" : "#FCF9F2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: isDesktop ? 23 : 18, fontWeight: 800, flexShrink: 0 }}>
                        {"L" + lv.id}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div data-testid={"level-card-title-" + lv.id} style={{ fontFamily: serifFont, fontSize: isDesktop ? 25 : 19, fontWeight: 800, color: C.ink, lineHeight: 1.25 }}>{lv.title}</div>
                        <div style={{ marginTop: 3, fontSize: isDesktop ? 17 : 14, color: C.softInk, lineHeight: 1.3 }}>{lv.desc}</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                      <span style={{ fontSize: viewportW >= 1440 ? 26 : 20, fontWeight: 700, color: C.ochre }}>→</span>
                    </div>
                    {done > 0 && <span data-testid={"level-card-stars-" + lv.id} style={{ position: "absolute", top: -7, right: 12, fontSize: isDesktop ? 15 : 12, fontWeight: 800, color: C.ink, backgroundColor: C.cardBg, border: "1px solid " + C.border, borderRadius: 999, padding: "1px 8px", lineHeight: 1.3 }}>★ {done}/{total}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
      </div>
    );
  }

  const choiceStyle = (right: boolean, wrong: boolean): CSSProperties => ({
    minHeight: sideBySide ? 104 : isDesktop ? 84 : 64,
    minWidth: 0,
    padding: isDesktop ? "12px 10px" : "8px 4px",
    borderRadius: 16,
    border: right ? "2.5px solid " + C.gold : "1.5px solid " + C.border,
    backgroundColor: right ? C.mossFill : C.cardAlt,
    color: right ? selectedInk : C.ink,
    opacity: wrong ? 0.42 : 1,
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: sideBySide ? 12 : 4,
    fontSize: isDesktop ? (viewportW >= 1200 ? 32 : 27) : 25,
    fontWeight: 800,
    cursor: "pointer",
    boxSizing: "border-box",
    width: "100%",
    boxShadow: right ? "0 4px 12px rgba(110,132,64,0.28)" : "0 2px 6px rgba(30,58,52,0.05)",
  });

  const choiceGrid = (count: number): CSSProperties => ({
    width: "100%",
    display: "grid",
    gridTemplateColumns: sideBySide ? "minmax(0, 1fr)" : "repeat(" + count + ", minmax(0, 1fr))",
    gap: isDesktop ? 14 : 8,
  });

  const feedbackStyle = (extra?: string): CSSProperties => ({
    minHeight: isDesktop ? 30 : 24,
    fontSize: isDesktop ? (viewportW >= 1200 ? 21 : 18) : 15,
    fontWeight: 700,
    lineHeight: 1.3,
    textAlign: "center",
    textWrap: "balance",
    padding: "0 4px",
    color: extra ?? C.softInk,
  });

  const learningLayout = (clockNode: ReactNode, controls: ReactNode) => (
    <div data-testid="learning-layout" style={{
      width: "100%", display: "flex",
      flexDirection: sideBySide ? "row" : "column",
      alignItems: "center", justifyContent: "center",
      gap: sideBySide ? (viewportW >= 1200 ? 32 : 20) : shortPhone ? 6 : 10,
    }}>
      <div style={{ flexShrink: 0, display: "flex", justifyContent: "center" }}>{clockNode}</div>
      <div data-testid="learning-controls" style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: isDesktop ? 16 : shortPhone ? 6 : 10, minWidth: 0,
        ...(sideBySide ? { flex: 1, maxWidth: 420 } : { width: "100%" }),
      }}>
        {controls}
      </div>
    </div>
  );

  if (screen === "intro") {
    const introPages = level === 2 ? 2 : level === 4 ? 3 : 1;
    const last = introIdx === introPages - 1;
    let title = "";
    let content: ReactNode = null;
    let art = "images/morning.webp";

    const introClockSize = Math.max(48, sideBySide
      ? laptopClock
      : isDesktop
        ? Math.min(500, Math.floor(rightW - 56), contentH - (level === 4 && introIdx === 2 ? 280 : 160))
        : shortPhone
          ? Math.min(mobileW, level === 3 ? 188 : level === 4 && introIdx === 2 ? 200 : 210)
          : Math.min(mobileW, level === 4 && introIdx === 2 ? 280 : level === 3 ? 234 : 290));

    if (level === 1) {
      title = "The red hour hand";
      content = learningLayout(
        <ForestClock hour={7} minute={0} size={introClockSize} stamped={false} showLandmarks={false} hands="hour" />,
        <>
          <p data-testid="intro-text" style={bodyStyle}>This short red hand tells the hour. It points straight at 7.</p>
          <div style={{ ...choiceStyle(false, false), cursor: "default", flexDirection: "column" }}>
            <span style={{ fontSize: isDesktop ? 48 : 38, lineHeight: 1.1 }}>7:00</span>
          </div>
          <p style={bodyStyle}>When the red hand points at a number, say that hour. It is 7:00.</p>
        </>
      );
    } else if (level === 2 && introIdx === 0) {
      title = "The slow red hand";
      content = learningLayout(
        <ForestClock hour={7} minute={demoMin} size={introClockSize} stamped={false} showLandmarks={false} hands="hour" showArc />,
        <>
          <p data-testid="intro-text" style={bodyStyle}>The short red hour hand moves slowly from one number to the next. Tap the button and watch it go from 7 to 8.</p>
          <button type="button" data-testid="intro-watch-btn" onClick={() => playDemo("hour")} aria-busy={demoPlaying} style={demoBtn}>
            <PlayIcon size={14} /><span>Watch it go</span>
          </button>
        </>
      );
    } else if (level === 2) {
      title = "Three stops on the way";
      const exampleSize = Math.floor(sideBySide
        ? Math.min(220, (rightW - 48 - 32) / 3, contentH - 240)
        : isDesktop
          ? Math.min(viewportW < 1000 && viewportH > viewportW ? 185 : 240, (contentH - 180) / 3)
          : shortPhone ? 112 : Math.min(176, (viewportH - 320) / 3));
      content = (
        <>
          <p data-testid="intro-text" style={bodyStyle}>The red hand leaves 7 and walks slowly toward 8. Look at it on the way.</p>
          <div data-testid="starter-intro-examples" style={{ width: "100%", display: "flex", flexDirection: sideBySide ? "row" : "column", gap: isDesktop ? 14 : 8 }}>
            {STARTER_POSITIONS.map((m) => (
              <div key={m} data-testid={"starter-intro-example-" + m} data-minute={m} style={{
                flex: sideBySide ? 1 : undefined, minWidth: 0, display: "flex",
                flexDirection: sideBySide ? "column" : "row", alignItems: "center", justifyContent: "center",
                gap: sideBySide ? 18 : 12, padding: sideBySide ? "20px 10px" : isDesktop ? "10px 16px" : shortPhone ? "2px 12px" : "4px 12px",
                borderRadius: 14, backgroundColor: C.cardAlt, border: "1px solid " + C.border,
              }}>
                <ForestClock hour={7} minute={m} size={exampleSize} stamped={false} showLandmarks={false} hands="hour" showArc />
                <div style={{ flex: sideBySide ? undefined : 1, width: sideBySide ? "100%" : undefined, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: C.ink }}>
                  <StarterPath hour={7} minute={m} height={sideBySide ? (viewportH >= 780 ? 190 : 150) : isDesktop ? 190 : shortPhone ? 96 : 132} />
                  <span style={{ fontSize: isDesktop ? 20 : 16, fontWeight: 700, color: C.ink, textAlign: "center" }}>{starterLabel(7, m)}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      );
    } else if (level === 3) {
      title = "The long blue minute hand";
      art = "images/cover.webp";
      content = learningLayout(
        <ForestClock hour={12} minute={demoMin} size={introClockSize} stamped={false} showLandmarks={false} hands="minute" />,
        <>
          <p data-testid="intro-text" style={bodyStyle}>This long blue hand is the minute hand. It tells us o&apos;clock or half past.</p>
          <button type="button" data-testid="intro-watch-btn" onClick={() => playDemo("minute")} aria-busy={demoPlaying} style={demoBtn}>
            <PlayIcon size={14} /><span>Watch it go</span>
          </button>
          <div data-testid="minute-intro-examples" style={{ width: "100%", display: "grid", gridTemplateColumns: sideBySide ? "1fr" : "1fr 1fr", gap: 10 }}>
            {[0, 30].map((m) => (
              <div key={m} style={{ display: "flex", flexDirection: sideBySide ? "row" : "column", alignItems: "center", gap: sideBySide ? 14 : 4, padding: isDesktop ? 12 : shortPhone ? 4 : 8, borderRadius: 14, backgroundColor: C.cardAlt, border: "1px solid " + C.border, textAlign: sideBySide ? "left" : "center" }}>
                <MinuteChoiceIcon minute={m} size={isDesktop ? 76 : shortPhone ? 44 : 54} />
                <div>
                  <div style={{ fontSize: isDesktop ? 27 : 22, fontWeight: 800, lineHeight: 1.15 }}>{m === 0 ? ":00" : ":30"}</div>
                  <div style={{ fontSize: isDesktop ? 17 : 13, fontWeight: 700, lineHeight: 1.25, color: C.ink }}>{m === 0 ? "Up at 12: o'clock" : "Down at 6: half past"}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      );
    } else if (level === 4) {
      const clocks = [{ hour: 3, minute: 0 }, { hour: 3, minute: 30 }, { hour: 7, minute: 30 }];
      const titles = ["Put both hands together", "Reading half past", "Let's try one together"];
      const lines = [
        "Now let's read both hands. The short red hand is on 3. The long blue hand is up at 12. It is 3:00.",
        "The short red hand has passed 3. The long blue hand is down at 6. It is 3:30.",
        "Your turn! Read the short red hand, then the long blue hand. What time is it?",
      ];
      title = titles[introIdx];
      art = introIdx === 2 ? "images/morning.webp" : "images/cover.webp";
      content = learningLayout(
        <ForestClock hour={clocks[introIdx].hour} minute={clocks[introIdx].minute} size={introClockSize} stamped={introIdx === 2 && introSolved} showLandmarks={false} hands="both" highlightMinute={introIdx < 2} />,
        <>
          {introIdx === 0 && (
            <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: isDesktop ? 17 : 14, fontWeight: 800, color: C.red }}>
                <span style={{ width: 20, height: 8, borderRadius: 4, backgroundColor: C.red, display: "inline-block" }} />Short hour hand
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: isDesktop ? 17 : 14, fontWeight: 800, color: C.blue }}>
                <span style={{ width: 28, height: 5, borderRadius: 4, backgroundColor: C.blue, display: "inline-block" }} />Long minute hand
              </span>
            </div>
          )}
          <p data-testid="intro-text" style={bodyStyle}><FeedbackLine text={lines[introIdx]} /></p>
          {introIdx === 2 && (
            <>
              <div data-testid="intro-choice-grid" style={choiceGrid(3)}>
                {introChoiceOrder.map((ch) => {
                  const right = introSolved && ch === "7:30";
                  const wrong = introWrong.includes(ch) && !right;
                  return (
                    <button key={ch} type="button" data-testid={"intro-choice-" + ch}
                      aria-disabled={introSolved || demoPlaying ? true : undefined}
                      onClick={() => {
                        if (introSolved || demoPlaying || demoRef.current.frame !== null) return;
                        if (ch === "7:30") setIntroSolved(true);
                        else setIntroWrong((prev) => prev.includes(ch) ? prev : [...prev, ch]);
                      }}
                      style={{ ...choiceStyle(right, wrong), ...(introSolved || demoPlaying ? { cursor: "default" } : {}), ...(sideBySide ? { minHeight: 66 } : {}) }}>
                      {ch}
                      {right && (
                        <span data-testid="correct-check" aria-hidden="true" style={{ position: "absolute", top: -8, right: -6, width: 26, height: 26, borderRadius: "50%", backgroundColor: "#FCF9F2", border: "2px solid #E8B948", color: "#3F5222", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 900, lineHeight: 1, boxSizing: "border-box" }}>✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div data-testid="intro-feedback" style={feedbackStyle(introSolved ? C.moss : C.softInk)}>
                <FeedbackLine text={introSolved
                  ? "Yes! The short hand has passed 7, and the long hand is on 6. It is 7:30."
                  : introWrong.length > 0
                    ? "The short hand is halfway between 7 and 8. The long hand is on 6. Try again."
                    : "Tap the time you see."} />
              </div>
            </>
          )}
        </>
      );
    }

    return (
      <div {...rootProps}>
        {styles}
        <main style={{ display: "contents" }}>
        <div style={scrollBookStyle} data-testid="intro-screen" data-level={level} data-intro-page={introIdx + 1}>
          {header(introIdx, introPages, true)}
          {spread(!isDesktop && level === 2 && introIdx === 1
            ? <h1 data-testid="lesson-title" style={{ ...headingStyle, textAlign: "center" }}>{title}</h1>
            : storyPanel(art, artAlt(art), "LEVEL " + level + " LESSON · " + (introIdx + 1) + " / " + introPages, title), content)}
          <div style={footerStyle}>
            {introIdx === 0
              ? <div aria-hidden="true" style={{ minWidth: 48 }} />
              : <button type="button" data-testid="intro-prev-btn" onClick={() => goIntro(introIdx - 1)} style={{ ...secondaryBtn, backgroundColor: "transparent", color: C.softInk }}>← Back</button>}
            <button type="button" data-testid="intro-next-btn" onClick={() => { if (last) beginPractice(); else goIntro(introIdx + 1); }} style={primaryBtn}>
              {last ? "Start practicing →" : "Next →"}
            </button>
          </div>
        </div>
      </main>
      </div>
    );
  }

  if (screen === "end") {
    const completed = levelProgress(level);
    const l5Partial = level === 5 && completed.length > 0 && completed.length < TIMER_PAGES.length;
    const resumeIdx = Math.max(0, TIMER_PAGES.findIndex((tp) => !completed.includes(tp.id)));
    const resumePage = TIMER_PAGES[resumeIdx];
    const endHeading = l5Partial
      ? "Nice work! " + completed.length + " of " + TIMER_PAGES.length + " done today."
      : "You did it! Great job today!";
    const stampItems = level === 5
      ? TIMER_PAGES.map((tp) => ({ id: tp.id, label: tp.stamp, done: completed.includes(tp.id) }))
      : SCENES.map((sp) => ({ id: sp.id, label: sp.stamp, done: completed.includes(sp.id) }));
    return (
      <div {...rootProps}>
        {styles}
        <main style={{ display: "contents" }}>
        <div style={scrollBookStyle} data-testid="end-screen" data-level={level}>
          {spineOverlay}
          <div style={spreadGridStyle}>
            <div data-testid="story-panel" style={{ ...leftStyle, padding: isDesktop ? (viewportW < 1000 ? "24px 8px" : "24px 16px") : "14px 14px 10px" }}>
              <div data-testid="story-art" style={{ ...artFrameStyle, width: spotWidth(isDesktop ? contentH - 130 : shortPhone ? 170 : 260, isDesktop ? Math.min(spotPanelWidth, 640) : bookW - 28) }}>
                <Image src="images/bedtime-spot.webp" alt="Barnaby reading a picture book under a patchwork quilt inside the rounded hollow of a single tree, with the green frog sitting on a root, Pip the blue bird asleep on a branch, and stars and fireflies nearby" ratio="1/1" fit="contain" />
              </div>
              <div style={{ textAlign: "center" }}>
                <h1 style={headingStyle}>{endHeading}</h1>
                <div style={{ marginTop: 6, fontSize: isDesktop ? 18 : 14, fontWeight: 600, color: C.softInk }}>Today&apos;s Learning Progress</div>
              </div>
            </div>
            <div data-testid="main-panel" style={{ ...rightStyle, alignItems: "stretch", padding: isDesktop ? "28px 32px" : "8px 14px 18px", gap: isDesktop ? 28 : 18 }}>
              <div style={{ backgroundColor: C.cardAlt, border: "1px solid " + C.border, borderRadius: 16, padding: isDesktop ? "24px 16px" : "16px 8px" }}>
                <div style={{ fontSize: isDesktop ? 21 : 15, fontWeight: 800, color: C.ink, marginBottom: 16, textAlign: "center" }}>{"Level " + level + " stamps today"}</div>
                <div data-testid="end-stamp-board" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: isDesktop ? 18 : 6, flexWrap: "nowrap" }}>
                  {stampItems.map((st) => (
                    <div key={st.id} data-stamped={st.done ? "true" : "false"} style={{ flex: "1 1 0", minWidth: 0, maxWidth: isDesktop ? 110 : 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                      <div style={{ width: isDesktop ? 68 : 48, height: isDesktop ? 68 : 48, borderRadius: "50%", backgroundColor: st.done ? C.mossFill : C.cardBg, border: st.done ? "3px solid " + C.gold : "2px dashed " + C.border, color: st.done ? selectedInk : C.softInk, display: "flex", alignItems: "center", justifyContent: "center", fontSize: isDesktop ? 32 : 22, fontWeight: 800, boxSizing: "border-box" }}>★</div>
                      <span style={{ fontSize: isDesktop ? 15 : 13, fontWeight: 700, color: st.done ? C.ink : C.softInk, whiteSpace: "nowrap", textAlign: "center", lineHeight: 1.2 }}>{st.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div data-testid="daily-progress-strip" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: isDesktop ? 12 : 6 }}>
                {levels.map((lv) => (
                  <div key={lv.id} data-testid={"progress-l" + lv.id} style={{ backgroundColor: C.cardBg, border: "1.5px solid " + (level === lv.id ? lv.accent : C.border), borderRadius: 12, padding: isDesktop ? "16px 4px" : "10px 2px", textAlign: "center" }}>
                    <div style={{ fontSize: isDesktop ? 17 : 13, fontWeight: 800, color: lv.accent }}>{"L" + lv.id}</div>
                    <div style={{ fontSize: isDesktop ? 25 : 18, fontWeight: 800, color: C.ink, marginTop: 4 }}>{levelProgress(lv.id).length + "/" + (lv.id === 5 ? 4 : 5)}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button type="button" data-testid="end-next-level-btn"
                  onClick={() => (l5Partial ? resumeLevel5(resumeIdx) : startLevel(level < 5 ? ((level + 1) as LevelId) : 5))}
                  style={{ ...primaryBtn, width: "100%", minHeight: isDesktop ? 68 : 58, fontSize: isDesktop ? 22 : 18 }}>
                  {level < 5 ? "Try Level " + (level + 1) + " →" : l5Partial ? "Finish the " + resumePage.minutes + " min activity →" : "Play again"}
                </button>
                <button type="button" data-testid="end-cover-btn" onClick={openCover}
                  style={{ ...secondaryBtn, width: "100%", minHeight: isDesktop ? 64 : 56, fontSize: isDesktop ? 20 : 17 }}>
                  Back to cover
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
      </div>
    );
  }

  const sq = starterRun[pageIdx] ?? starterRun[0];
  const q: RunQuestion = level === 2
    ? { sceneId: sq.sceneId, hour: sq.hour, minute: sq.minute, choices: sq.choices.map(String) }
    : run[pageIdx] ?? run[0];
  const totalPages = level === 5 ? timerOrder.length : 5;
  const isCurrentDone = runCompleted.includes(pageIdx);
  const isLastPage = pageIdx === totalPages - 1;

  const topBar = header(
    pageIdx, totalPages, false,
    Array.from({ length: totalPages }, (_, i) => runCompleted.includes(i))
  );
  const bottomNav = (
    <div style={footerStyle}>
      {pageIdx === 0
        ? <div aria-hidden="true" style={{ minWidth: 48 }} />
        : <button type="button" data-testid="prev-page-btn" onClick={() => goToPage(pageIdx - 1)} style={{ ...secondaryBtn, backgroundColor: "transparent", color: C.softInk }}>← Back</button>}
      <button type="button" data-testid="next-page-btn"
        onClick={() => { if (isLastPage) openEnd(level, true); else goToPage(pageIdx + 1); }}
        style={isCurrentDone || (level === 5 && isLastPage)
          ? { ...primaryBtn, backgroundColor: C.ochreFill, color: C.ochreText }
          : { ...secondaryBtn, backgroundColor: "transparent", color: C.softInk, border: "1.5px solid " + C.border }}>
        {isLastPage ? (isCurrentDone ? "Great! Finish" : level === 5 ? "Finish" : "Skip") : isCurrentDone ? "Great! Next →" : "Skip"}
      </button>
    </div>
  );

  if (level === 5) {
    const tp = timerOrder[pageIdx] ?? timerOrder[0];
    const totalSec = tp.minutes * 60;
    const elapsedFrac = Math.min(1, Math.max(0, (totalSec - remainingSec) / totalSec));
  // Tablet widths (768-1279) keep the two columns, with a wider 4:3 illustration,
  // but only when the screen is at least 768px tall, so 1024x768 and 768x1024 stay split.
  // Shorter tablet screens use the stacked layout and can scroll.
  const tabletWidth = viewportW >= 768 && viewportW < 1280;
  const tabletTimer = tabletWidth && viewportH >= 768;
  const shortTabletTimer = tabletWidth && viewportH < 768;
  // The mist uses the same 0.78 layer on every screen size.
  const mistOpacity = Math.max(0, 0.78 * (1 - elapsedFrac));
    const ringR = 44;
    const ringCirc = 2 * Math.PI * ringR;
    const timerDone = remainingSec === 0 || isCurrentDone;
    // Before Start, the full duration is still showing and nothing has elapsed.
    const timerNotStarted = !timerDone && !timerRunning && remainingSec === totalSec;
    const compactDone = timerDone && !isDesktop;
    const timerSize = tabletTimer
      ? Math.min(260, Math.floor(contentH * 0.4))
      : isDesktop ? Math.min(300, Math.floor(contentH * 0.43)) : compactDone ? (shortPhone ? 104 : 124) : shortPhone ? 136 : 170;
    return (
      <div {...rootProps}>
        {styles}
        <main style={{ display: "contents" }}>
        <div style={shortTabletTimer ? { ...bookShellStyle, height: "auto", overflow: "visible" } : bookShellStyle} data-testid="practice-l5" data-level={5} data-timer-id={tp.id}>
          {topBar}
          {(tabletTimer ? tabletTimerSpread : shortTabletTimer ? stackedTimerSpread : spread)(
            <>
              <div data-testid="mist-reveal-frame" style={{ ...artFrameStyle, position: "relative", width: spotWidth(
                  tabletTimer ? contentH - 80
                  : shortTabletTimer ? 180
                  : isDesktop ? contentH - 80
                  : compactDone ? (shortPhone ? 104 : 150)
                  : shortPhone ? 130 : 200,
                  tabletTimer ? bookW * 0.5 - 32
                  : isDesktop && !shortTabletTimer ? Math.min(spotPanelWidth, 640)
                  : bookW - 28
                ) }}>
                <Image src={spotSrc(tp.art)} alt={tp.alt} ratio="1/1" fit="contain" />
                <div data-testid="mist-overlay" data-elapsed={elapsedFrac.toFixed(3)} style={{
                  position: "absolute", inset: 0,
                  background: "radial-gradient(circle at 50% 45%, rgba(246,241,229,0.88) 0%, rgba(214,224,210,0.92) 60%, rgba(30,58,52,0.55) 100%)",
                  maskImage: "url(" + spotSrc(tp.art) + ")",
                  WebkitMaskImage: "url(" + spotSrc(tp.art) + ")",
                  maskSize: "100% 100%", WebkitMaskSize: "100% 100%",
                  maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat",
                  maskMode: "alpha",
                  opacity: mistOpacity, transition: "opacity 0.6s linear", pointerEvents: "none",
                }} />
                {isCurrentDone && (
                  <div data-testid="timer-stamp" style={{ position: "absolute", top: 10, right: 10, width: 44, height: 44, borderRadius: "50%", backgroundColor: "#566B30", border: "2.5px solid #E8B948", color: "#FCF9F2", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 800 }}>★</div>
                )}
              </div>
              {(timerRunning || elapsedFrac > 0 || remainingSec === 0) && (
                <div data-testid="timer-mist-status" aria-live="polite" style={feedbackStyle(remainingSec === 0 ? C.moss : C.softInk)}>
                  {remainingSec === 0 ? "The forest is all bright now!" : timerRunning ? "The forest mist is slowly clearing" : "The mist is taking a little pause"}
                </div>
              )}
            </>,
            <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: tabletTimer ? 16 : isDesktop ? 24 : compactDone ? 4 : shortPhone ? 6 : 14 }}>
              <div>
                <h1 style={headingStyle}>{tp.title}</h1>
                {tp.grownUp && (
                  <div data-testid="timer-grown-up" style={{ display: "inline-block", marginTop: 6, padding: "2px 10px", borderRadius: 999, border: "1.5px solid " + C.border, backgroundColor: C.cardAlt, fontSize: isDesktop ? 16 : 13, fontWeight: 800, color: C.ink }}>{tp.grownUp}</div>
                )}
                <div data-testid="timer-story" style={{ ...bodyStyle, marginTop: shortPhone ? 4 : 8 }}>{timerDone ? tp.doneStory : tp.story}</div>
                {timerNotStarted && (
                  <div data-testid="timer-total" style={{ marginTop: 4, fontSize: isDesktop ? 16 : 13, fontWeight: 700, color: C.softInk, lineHeight: 1.3 }}>Level 5 takes about 23 minutes in total. You can split it across sessions.</div>
                )}
              </div>
              <div data-testid="timer-countdown-badge" style={{ position: "relative", width: timerSize, height: timerSize, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width={timerSize} height={timerSize} viewBox="0 0 100 100" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
                  <circle cx={50} cy={50} r={ringR} fill="#FAF5E8" stroke="#D8B98A" strokeWidth={7} />
                  <circle cx={50} cy={50} r={ringR} fill="none" stroke="#6E8440" strokeWidth={7} strokeLinecap="round"
                    strokeDasharray={ringCirc} strokeDashoffset={ringCirc * (1 - elapsedFrac)} transform="rotate(-90 50 50)" />
                </svg>
                <span data-testid="timer-countdown-text" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontSize: Math.round(timerSize * 0.15), lineHeight: 1.15, fontWeight: 800, color: "#1E3A34", fontVariantNumeric: "tabular-nums" }}>
                  <span>{Math.floor(remainingSec / 60) + " min"}</span>
                  <span>{(remainingSec % 60) + " sec"}</span>
                  <span data-testid="timer-duration-label" style={{ marginTop: 6, fontSize: isDesktop ? 18 : 14, fontWeight: 700, color: "#55635C" }}>time left</span>
                </span>
              </div>
              {remainingSec === 0 && (
                <div data-testid="timer-celebrate" style={{ padding: compactDone ? "6px 14px" : "10px 16px", borderRadius: 12, backgroundColor: C.mossFill, color: selectedInk, fontSize: isDesktop ? 20 : 16, fontWeight: 800 }}>★ Time is up! You waited so well!</div>
              )}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: tabletTimer ? 12 : isDesktop ? 40 : 32, flexWrap: "nowrap" }}>
                <button type="button" data-testid="timer-start-pause-btn"
                  onClick={() => {
                    if (chimeOnRef.current) unlockAudio();
                    if (remainingSec === 0) {
                      stopTimer();
                      setRemainingSec(tp.minutes * 60);
                      setTimerRunning(true);
                    } else {
                      setTimerRunning((r) => !r);
                    }
                  }}
                  style={{ ...primaryBtn, minWidth: tabletTimer ? 168 : isDesktop ? 220 : 168, minHeight: isDesktop ? 68 : 58, borderRadius: 999, backgroundColor: timerRunning ? C.ink : C.ochreFill, color: timerRunning ? C.cardBg : C.ochreText, fontSize: isDesktop ? 22 : 18 }}>
                  {timerRunning ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
                  <span>{timerRunning ? "Pause" : "Start"}</span>
                </button>
                <button type="button" data-testid="timer-reset-btn"
                  onClick={() => { stopTimer(); setRemainingSec(tp.minutes * 60); }}
                  style={{ ...secondaryBtn, minWidth: 80, minHeight: isDesktop ? 68 : 58, borderRadius: 999, fontSize: isDesktop ? 19 : 16 }}>
                  Reset
                </button>
                <button type="button" data-testid="timer-chime-toggle" aria-pressed={chimeOn} onClick={toggleChime}
                  aria-label={chimeOn ? "Chime on" : "Chime off"} title={chimeOn ? "Chime on" : "Chime off"}
                  style={{ ...secondaryBtn, width: 48, minWidth: 48, height: 48, minHeight: 48, padding: 0, borderRadius: 999, fontSize: 20, backgroundColor: "transparent", color: C.softInk }}>
                  <span aria-hidden="true">{chimeOn ? "🔔" : "🔕"}</span>
                </button>
              </div>
            </div>
          )}
          {bottomNav}
        </div>
      </main>
      </div>
    );
  }

  const sc = sceneById(q.sceneId);
  const next = nextClockHour(q.hour);
  const correctId = level === 2
    ? String(q.minute)
    : level === 3
      ? String(q.minute)
      : timeLabel(q.hour, q.minute);
  const correctMsg =
    level === 1
      ? "Yes! The red hand points at " + q.hour + ". It is " + timeLabel(q.hour, 0) + "."
      : level === 2
        ? q.minute === 10
          ? "Yes! The red hand is just past " + q.hour + "."
          : q.minute === 30
            ? "Yes! The red hand is halfway to " + next + "."
            : "Yes! The red hand is almost at " + next + "."
        : level === 3
          ? q.minute === 0
            ? "Yes! The long blue hand is up at 12. That means o'clock."
            : "Yes! The long blue hand is down at 6. That means half past."
          : q.minute === 30
            ? "Yes! The short hand has passed " + q.hour + ", and the long hand is on 6. It is " + correctId + "."
            : q.hour === 12
              ? "Yes! Both hands point at 12. It is 12:00."
              : "Yes! The short hand is on " + q.hour + ", and the long hand is on 12. It is " + correctId + ".";
  const hint =
    level === 1
      ? "Which number is the red hand pointing at? Try again."
      : level === 2
        ? q.minute === 10
          ? "The red hand has just left " + q.hour + ". Try again."
          : q.minute === 30
            ? "The red hand is halfway between " + q.hour + " and " + next + ". Try again."
            : "The red hand is very close to " + next + ". Try again."
        : level === 3
          ? "Is the long blue hand pointing up to 12 or down to 6? Try again."
          : q.minute === 30
            ? "The long hand is on 6. Which number did the short hand just pass? Try again."
            : "The long hand is on 12. Look at the short red hour hand. Try again.";
  const prompt =
    level === 1
      ? "Which hour is the red hand pointing at?"
      : level === 2
        ? "The red hand is going from " + q.hour + " to " + next + ". Where is it now?"
        : level === 3
          ? "Where is the long blue hand pointing?"
          : "Read the short red hand, then the long blue hand. What time is it?";

  const displayTotal = q.hour * 60 + q.minute + (level === 4 ? demoMin : 0);
  const displayHour = Math.floor(displayTotal / 60) % 12 || 12;
  const displayMin = displayTotal % 60;
  const allRun = level === 2
    ? starterRun.map((r) => r.sceneId + "@" + timeLabel(r.hour, r.minute)).join(",")
    : run.map((r) => r.sceneId + "@" + timeLabel(r.hour, r.minute)).join(",");

  // Level 2 and Level 4 need a little more vertical room on stacked screens.
  const clockSize = Math.max(48, sideBySide
    ? practiceClock
    : level === 2
      ? Math.min(practiceClock, isDesktop ? practiceClock - 20 : shortPhone ? 180 : 286)
      : level === 4
        ? Math.min(practiceClock, isDesktop ? practiceClock - 40 : shortPhone ? 185 : 320)
        : practiceClock);

  // The watch demo is offered only after a correct answer, so the answer stays final
  // and the clock that moved one hour ahead is never paired with a new answer.
  const gearButton = level === 4 && isCurrentDone ? (
    <button type="button" data-testid="gear-spin-btn" onClick={() => playDemo("both")} disabled={demoPlaying}
      style={{ ...secondaryBtn, border: "1.5px solid " + C.blue, borderRadius: 999, color: demoPlaying ? "#FCF9F2" : C.blue, backgroundColor: demoPlaying ? C.blueFill : C.cardAlt, fontSize: isDesktop ? (viewportW >= 1200 ? 14 : 13) : 13, gap: 5, whiteSpace: "normal", width: sideBySide ? "100%" : undefined, minHeight: 48, padding: "4px 4px" }}>
      {!demoPlaying && <PlayIcon size={14} />}
      <span>{demoPlaying ? "Watch: one hour goes by…" : "Watch the minute hand go around"}</span>
    </button>
  ) : null;

  const controls = (
    <>
      <div data-testid="practice-feedback" aria-live="polite"
        style={feedbackStyle(level === 4 && demoDone ? C.blue : feedback?.tone === "ok" || (!feedback && isCurrentDone) ? C.mossText : feedback?.tone === "hint" ? C.ochre : C.ink)}>
        <FeedbackLine text={level === 4 && demoPlaying
          ? "Watch: one hour goes by…"
          : level === 4 && demoDone
          ? "One hour went by. Now the clock shows " + timeLabel(displayHour, displayMin) + "."
          : feedback ? feedback.text : isCurrentDone ? correctMsg : prompt} />
      </div>
      <div data-testid="choice-grid" style={{
        ...choiceGrid(q.choices.length),
        ...(level === 2 ? { gap: !sideBySide ? (isDesktop ? 12 : 8) : 10 } : {}),
      }}>
        {q.choices.map((ch) => {
          const right = isCurrentDone && ch === correctId;
          const wrong = wrongIds.includes(ch);
          const m = Number(ch);
          const name = level === 2 ? starterLabel(q.hour, m)
            : level === 3 ? (m === 0 ? ":00, o'clock" : ":30, half past")
            : ch;
          const labelStyle: CSSProperties = { fontSize: isDesktop ? 16 : 12, fontWeight: 700, lineHeight: 1.2, textAlign: "center" };
          return (
            <button key={ch} type="button"
              data-testid={"choice-" + ch}
              data-choice={ch}
              aria-disabled={isCurrentDone || demoPlaying ? true : undefined}
              onClick={() => {
                if (isCurrentDone || demoPlaying || demoRef.current.frame !== null) return;
                if (ch === correctId) {
                  markComplete(level, q.sceneId, pageIdx);
                  setFeedback({ tone: "ok", text: correctMsg });
                } else {
                  setWrongIds((prev) => prev.includes(ch) ? prev : [...prev, ch]);
                  setFeedback({ tone: "hint", text: hint });
                }
              }}
              style={{
                ...choiceStyle(right, wrong),
                ...(isCurrentDone || demoPlaying ? { cursor: "default" as const } : {}),
                ...(level === 2
                  ? { flexDirection: "column" as const, gap: 2, minHeight: sideBySide ? (viewportH >= 780 ? 168 : 146) : isDesktop ? 174 : 136, padding: sideBySide ? "4px 8px" : "5px 4px" }
                  : {}),
                ...(level === 3
                  ? { flexDirection: sideBySide ? "row" as const : "column" as const, minHeight: isDesktop ? 126 : 100, padding: isDesktop ? 12 : 8 }
                  : {}),
              }}>
              {level === 2 ? (
                <>
                  {sideBySide ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, width: "100%" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <StarterPath hour={q.hour} minute={m as StarterMinute} height={viewportH >= 780 ? 156 : 134} />
                      </div>
                      <span data-testid="starter-choice-label" style={{ ...labelStyle, width: viewportW >= 1200 ? 88 : 76, flexShrink: 0, fontSize: viewportW >= 1200 ? 17 : 15, textWrap: "balance" }}>{name}</span>
                    </div>
                  ) : (
                    <>
                      <StarterPath hour={q.hour} minute={m as StarterMinute} height={isDesktop ? 136 : 98} />
                      <span data-testid="starter-choice-label" style={{ ...labelStyle, fontSize: isDesktop ? 16 : 14 }}>{name}</span>
                    </>
                  )}
                </>
              ) : level === 3 ? (
                <>
                  <MinuteChoiceIcon minute={m} size={isDesktop ? 84 : 48} />
                  <div style={{ display: "flex", flexDirection: sideBySide ? "column" : "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: sideBySide ? 2 : 6 }}>
                    <span style={{ fontSize: isDesktop ? 32 : 24, fontWeight: 800, lineHeight: 1.1 }}>{m === 0 ? ":00" : ":30"}</span>
                    <span style={{ ...labelStyle, fontSize: isDesktop ? 17 : 13 }}>{m === 0 ? "o'clock" : "half past"}</span>
                  </div>
                </>
              ) : (
                <span style={{ whiteSpace: "nowrap" }}>{ch}</span>
              )}
              {right && (
              <span data-testid="correct-check" aria-hidden="true" style={{ position: "absolute", top: -8, right: -6, width: 26, height: 26, borderRadius: "50%", backgroundColor: "#FCF9F2", border: "2px solid #E8B948", color: "#3F5222", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 900, lineHeight: 1, boxSizing: "border-box" }}>✓</span>
                      )}
            </button>
          );
        })}
      </div>
      {gearButton}
      </>
  );

  return (
    <div {...rootProps}>
      {styles}
      <main style={{ display: "contents" }}>
      <div style={scrollBookStyle} data-testid={"practice-l" + level} data-level={level}
        data-scene={q.sceneId} data-hour={q.hour} data-minute={q.minute} data-answer={correctId} data-run={allRun}>
        {topBar}
        {spread(
          storyPanel(sc.art, sc.alt, "", sc.period + " · " + sc.story, true),
          learningLayout(
            <ForestClock hour={displayHour} minute={displayMin} size={clockSize} stamped={isCurrentDone}
              showLandmarks={false}
              hands={level <= 2 ? "hour" : level === 3 ? "minute" : "both"}
              showArc={level === 2} />,
            controls
          )
        )}
        {bottomNav}
      </div>
    </main>
    </div>
  );
}
