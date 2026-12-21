const SCORE_KEY = "mallow-maze-best-score-v2";
const FLOOR_KEY = "mallow-maze-best-floor-v2";
const DIFF_KEY = "mallow-maze-difficulty-v1";
const MUTE_KEY = "mallow-maze-muted-v1";

export type Difficulty = "easy" | "normal" | "hard";

export const DIFFICULTY: Record<
  Difficulty,
  { label: string; desc: string; hunter: number; score: number; charges: number; hints: number }
> = {
  easy: { label: "쉬움", desc: "추격자 느림 · 아이템 2개씩 · 힌트 5", hunter: 0.78, score: 0.8, charges: 2, hints: 5 },
  normal: { label: "보통", desc: "기본 속도 · 아이템 1개씩 · 힌트 3", hunter: 1, score: 1, charges: 1, hints: 3 },
  hard: { label: "어려움", desc: "추격자 빠름 · 점수 1.5배 · 힌트 2", hunter: 1.18, score: 1.5, charges: 1, hints: 2 },
};

export function loadDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(DIFF_KEY);
    return v === "easy" || v === "hard" ? v : "normal";
  } catch {
    return "normal";
  }
}

export function saveDifficulty(d: Difficulty) {
  try {
    localStorage.setItem(DIFF_KEY, d);
  } catch {
    /* ignore */
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(v: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function readNum(key: string): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export function loadBestScore(): number | null {
  const n = readNum(SCORE_KEY);
  return n != null && n > 0 ? n : null;
}

export function loadBestFloor(): number {
  return readNum(FLOOR_KEY) ?? 0;
}

export function saveRun(score: number, floors: number) {
  if (typeof window === "undefined") return;
  try {
    const prevScore = loadBestScore();
    if (prevScore == null || score > prevScore) localStorage.setItem(SCORE_KEY, String(score));
    const prevFloor = loadBestFloor();
    if (floors > prevFloor) localStorage.setItem(FLOOR_KEY, String(floors));
  } catch {
    /* ignore */
  }
}
