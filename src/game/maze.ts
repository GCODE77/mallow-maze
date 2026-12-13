import { makeRng } from "./rng";

export const CELL = 3.5;
export const WALL_H = 3.15;
export const PLAYER_RADIUS = 0.52;
export const EYE_HEIGHT = 1.58;
export const ROOMS = 8;
export const GEM_COUNT = 8;

export const WALL = 1;
export const FLOOR = 0;

export type PickupKind = "gem" | "blast" | "shield" | "dash";

export type Collectible = {
  id: number;
  c: number;
  r: number;
  color: number;
  kind: PickupKind;
};

export type PropKind = "shroom" | "lantern" | "stool" | "rug" | "lolly";

export type Prop = {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  rot: number;
  variant: number;
};

export type Level = {
  w: number;
  h: number;
  cells: Uint8Array;
  start: { c: number; r: number };
  exit: { c: number; r: number };
  collectibles: Collectible[];
  props: Prop[];
  hunters: Array<{ c: number; r: number }>;
  seed: number;
};

const DIRS: Array<[number, number]> = [
  [0, -2],
  [0, 2],
  [2, 0],
  [-2, 0],
];

export function idx(level: Pick<Level, "w">, c: number, r: number) {
  return r * level.w + c;
}

export function inBounds(level: Pick<Level, "w" | "h">, c: number, r: number) {
  return c >= 0 && r >= 0 && c < level.w && r < level.h;
}

export function isWall(level: Level, c: number, r: number) {
  if (!inBounds(level, c, r)) return true;
  return level.cells[idx(level, c, r)] === WALL;
}

export function cellCenter(c: number, r: number) {
  return { x: (c + 0.5) * CELL, z: (r + 0.5) * CELL };
}

export function worldToCell(x: number, z: number) {
  return { c: Math.floor(x / CELL), r: Math.floor(z / CELL) };
}

function flood(level: Level, sc: number, sr: number): Int16Array {
  const dist = new Int16Array(level.w * level.h);
  dist.fill(-1);
  const q: number[] = [];
  const start = idx(level, sc, sr);
  dist[start] = 0;
  q.push(start);
  const step: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi] as number;
    const c = i % level.w;
    const r = (i / level.w) | 0;
    const d = dist[i] as number;
    for (const [dc, dr] of step) {
      const nc = c + dc;
      const nr = r + dr;
      if (!inBounds(level, nc, nr) || isWall(level, nc, nr)) continue;
      const ni = idx(level, nc, nr);
      if (dist[ni] !== -1) continue;
      dist[ni] = d + 1;
      q.push(ni);
    }
  }
  return dist;
}

const KIND_COLOR: Record<PickupKind, number> = {
  blast: 0x2a9d8f,
  shield: 0xf4efe8,
  dash: 0xe07a5f,
  gem: 0xc66b52,
};

const KIND_ORDER: PickupKind[] = ["blast", "shield", "dash", "gem", "blast", "shield", "gem", "dash"];

export function generateLevel(seed: number, floor = 1): Level {
  const rng = makeRng(seed);
  const rooms = Math.min(10, ROOMS + Math.floor(Math.max(0, floor - 1) / 2));
  const w = rooms * 2 + 1;
  const h = rooms * 2 + 1;
  const cells = new Uint8Array(w * h);
  cells.fill(WALL);

  const carve = (c: number, r: number) => {
    cells[r * w + c] = FLOOR;
  };

  carve(1, 1);
  const stack: Array<[number, number]> = [[1, 1]];
  while (stack.length) {
    const [c, r] = stack[stack.length - 1] as [number, number];
    const options: Array<[number, number, number, number]> = [];
    for (const [dc, dr] of DIRS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc <= 0 || nr <= 0 || nc >= w - 1 || nr >= h - 1) continue;
      if (cells[nr * w + nc] === FLOOR) continue;
      options.push([nc, nr, c + dc / 2, r + dr / 2]);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nc, nr, wc, wr] = rng.pick(options);
    carve(wc | 0, wr | 0);
    carve(nc, nr);
    stack.push([nc, nr]);
  }

  const floors: Array<[number, number]> = [];
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      if (cells[r * w + c] === FLOOR) floors.push([c, r]);
    }
  }

  const knock: Array<[number, number]> = [];
  for (let r = 1; r < h - 1; r++) {
    for (let c = 1; c < w - 1; c++) {
      if (cells[r * w + c] !== WALL) continue;
      const hori = cells[r * w + (c - 1)] === FLOOR && cells[r * w + (c + 1)] === FLOOR;
      const vert = cells[(r - 1) * w + c] === FLOOR && cells[(r + 1) * w + c] === FLOOR;
      if (hori !== vert) knock.push([c, r]);
    }
  }
  rng.shuffle(knock);
  const extra = Math.max(4, Math.floor(knock.length * 0.1));
  for (let i = 0; i < extra && i < knock.length; i++) {
    const [c, r] = knock[i] as [number, number];
    cells[r * w + c] = FLOOR;
    floors.push([c, r]);
  }

  const level: Level = {
    w,
    h,
    cells,
    start: { c: 1, r: 1 },
    exit: { c: 1, r: 1 },
    collectibles: [],
    props: [],
    hunters: [],
    seed: rng.seed,
  };

  const dist = flood(level, 1, 1);
  let farI = idx(level, 1, 1);
  let farD = 0;
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] > farD) {
      farD = dist[i] as number;
      farI = i;
    }
  }
  level.exit = { c: farI % w, r: (farI / w) | 0 };

  const neighborCount = (c: number, r: number) => {
    let n = 0;
    if (!isWall(level, c + 1, r)) n++;
    if (!isWall(level, c - 1, r)) n++;
    if (!isWall(level, c, r + 1)) n++;
    if (!isWall(level, c, r - 1)) n++;
    return n;
  };

  const candidates = floors
    .filter(([c, r]) => !(c === 1 && r === 1) && !(c === level.exit.c && r === level.exit.r))
    .filter(([c, r]) => (dist[idx(level, c, r)] as number) >= 0)
    .map(([c, r]) => ({
      c,
      r,
      dead: neighborCount(c, r) === 1,
      d: dist[idx(level, c, r)] as number,
    }));

  rng.shuffle(candidates);
  candidates.sort((a, b) => Number(b.dead) - Number(a.dead) || b.d - a.d);

  const chosen: Collectible[] = [];
  for (const cand of candidates) {
    if (chosen.length >= GEM_COUNT) break;
    const tooClose = chosen.some((g) => Math.abs(g.c - cand.c) + Math.abs(g.r - cand.r) < 3);
    if (tooClose) continue;
    const kind = KIND_ORDER[chosen.length % KIND_ORDER.length] as PickupKind;
    chosen.push({
      id: chosen.length,
      c: cand.c,
      r: cand.r,
      color: KIND_COLOR[kind],
      kind,
    });
  }
  for (const cand of candidates) {
    if (chosen.length >= GEM_COUNT) break;
    if (chosen.some((g) => g.c === cand.c && g.r === cand.r)) continue;
    const kind = KIND_ORDER[chosen.length % KIND_ORDER.length] as PickupKind;
    chosen.push({
      id: chosen.length,
      c: cand.c,
      r: cand.r,
      color: KIND_COLOR[kind],
      kind,
    });
  }
  level.collectibles = chosen;

  const need = floor >= 6 ? 3 : floor >= 3 ? 2 : 1;
  const hunterPool = candidates.filter((c) => c.d >= 6).sort((a, b) => a.d - b.d);
  const hunters: Array<{ c: number; r: number }> = [];
  for (const cand of hunterPool) {
    if (hunters.length >= need) break;
    if (hunters.some((h) => Math.abs(h.c - cand.c) + Math.abs(h.r - cand.r) < 4)) continue;
    hunters.push({ c: cand.c, r: cand.r });
  }
  if (!hunters.length && candidates.length) {
    const far = [...candidates].sort((a, b) => b.d - a.d)[0];
    if (far) hunters.push({ c: far.c, r: far.r });
  }
  level.hunters = hunters;

  const gemAt = new Set(chosen.map((g) => `${g.c},${g.r}`));
  const blocked = new Set<string>([`1,1`, `${level.exit.c},${level.exit.r}`]);

  const wallSide = (c: number, r: number) => {
    if (isWall(level, c + 1, r)) return { dc: 1, dr: 0 };
    if (isWall(level, c - 1, r)) return { dc: -1, dr: 0 };
    if (isWall(level, c, r + 1)) return { dc: 0, dr: 1 };
    return { dc: 0, dr: -1 };
  };

  const backWall = (c: number, r: number) => {
    if (!isWall(level, c + 1, r)) return { dc: -1, dr: 0 };
    if (!isWall(level, c - 1, r)) return { dc: 1, dr: 0 };
    if (!isWall(level, c, r + 1)) return { dc: 0, dr: -1 };
    return { dc: 0, dr: 1 };
  };

  const props: Prop[] = [];
  for (const [c, r] of floors) {
    const key = `${c},${r}`;
    const n = neighborCount(c, r);
    const p = cellCenter(c, r);
    if (n === 1) {
      const b = backWall(c, r);
      props.push({
        kind: "shroom",
        x: p.x + b.dc * 1.18,
        y: 0,
        z: p.z + b.dr * 1.18,
        rot: Math.atan2(b.dc, b.dr),
        variant: rng.int(0, 3),
      });
      if (rng.chance(0.5)) {
        props.push({
          kind: "lolly",
          x: p.x + b.dc * 0.45 + b.dr * 0.85,
          y: 0,
          z: p.z + b.dr * 0.45 - b.dc * 0.85,
          rot: rng.range(-0.2, 0.2),
          variant: rng.int(0, 2),
        });
      }
      continue;
    }
    if (blocked.has(key) || gemAt.has(key)) continue;
    if (n >= 3) {
      props.push({
        kind: "lantern",
        x: p.x,
        y: WALL_H - 0.52,
        z: p.z,
        rot: 0,
        variant: 0,
      });
    } else if (n === 2) {
      if (rng.chance(0.3)) {
        props.push({
          kind: "rug",
          x: p.x,
          y: 0.055,
          z: p.z,
          rot: rng.chance(0.5) ? 0 : Math.PI / 2,
          variant: rng.int(0, 2),
        });
      } else if (rng.chance(0.2)) {
        const s = wallSide(c, r);
        props.push({
          kind: "stool",
          x: p.x + s.dc * 1.12,
          y: 0,
          z: p.z + s.dr * 1.12,
          rot: Math.atan2(s.dc, s.dr),
          variant: rng.int(0, 2),
        });
      }
    }
  }
  level.props = props;
  return level;
}

export function wallCells(level: Level) {
  const out: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      if (level.cells[idx(level, c, r)] === WALL) out.push({ c, r });
    }
  }
  return out;
}

export function floorCells(level: Level) {
  const out: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      if (level.cells[idx(level, c, r)] === FLOOR) out.push({ c, r });
    }
  }
  return out;
}

export function innerWallFaces(level: Level) {
  const faces: Array<{ x: number; z: number; rotY: number; i: number }> = [];
  const dirs = [
    { dc: 1, dr: 0, rotY: Math.PI / 2 },
    { dc: -1, dr: 0, rotY: -Math.PI / 2 },
    { dc: 0, dr: 1, rotY: 0 },
    { dc: 0, dr: -1, rotY: Math.PI },
  ];
  let i = 0;
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      if (level.cells[idx(level, c, r)] !== WALL) continue;
      for (const d of dirs) {
        const nc = c + d.dc;
        const nr = r + d.dr;
        if (!inBounds(level, nc, nr) || level.cells[idx(level, nc, nr)] !== FLOOR) continue;
        faces.push({
          x: (c + 0.5) * CELL + d.dc * (CELL * 0.5 + 0.03),
          z: (r + 0.5) * CELL + d.dr * (CELL * 0.5 + 0.03),
          rotY: d.rotY,
          i: i++,
        });
      }
    }
  }
  return faces;
}

export function innerCorners(level: Level) {
  const seen = new Set<string>();
  const out: Array<{ x: number; z: number }> = [];
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      if (level.cells[idx(level, c, r)] !== FLOOR) continue;
      for (const [dc, dr] of corners) {
        if (!isWall(level, c + dc, r) || !isWall(level, c, r + dr)) continue;
        const x = (c + 0.5) * CELL + dc * (CELL * 0.5);
        const z = (r + 0.5) * CELL + dr * (CELL * 0.5);
        const key = `${x.toFixed(2)},${z.toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ x, z });
      }
    }
  }
  return out;
}
