const SCORE_KEY = "mallow-maze-best-score-v2";
const FLOOR_KEY = "mallow-maze-best-floor-v2";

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
