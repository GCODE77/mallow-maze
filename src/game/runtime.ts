import {
  CELL,
  PLAYER_RADIUS,
  cellCenter,
  generateLevel,
  isWall,
  worldToCell,
  type Level,
} from "./maze";
import { playBlast, playBump, playCollect, playDash, playFoot, playShield, playWin, unlockAudio } from "./audio";
import { makeHunter, makeShot, stepHunt } from "./chase";
import { DIFFICULTY, SENSITIVITY, loadBestFloor, loadBestScore, loadDifficulty, loadSensitivity, saveDifficulty, saveRun, saveSensitivity, type Difficulty, type Sensitivity } from "./persist";
import { useGame, type Phase } from "./store";

type ControlsProbe = {
  getYaw: () => number;
  getSpeed: () => number;
  getPosition: () => { x: number; z: number };
  setKeys: (codes: string[]) => void;
  setYaw: (yaw: number) => void;
  setPosition: (x: number, z: number) => void;
  setTouch: (mx: number, my: number, lx?: number, ly?: number) => void;
};

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
    __mazeQa?: {
      phase: Phase;
      time: number;
      collected: number;
      total: number;
      won: boolean;
      floor: number;
      score: number;
      hunters: number;
      hp: number;
      maxHp: number;
      hunterPos: Array<{ x: number; z: number }>;
      exit: { x: number; z: number };
      gems: Array<{ x: number; z: number }>;
    };
  }
}

export type Burst = {
  x: number;
  z: number;
  age: number;
  life: number;
  color: number;
};

export const sim = {
  level: null as Level | null,
  phase: "menu" as Phase,
  x: CELL * 1.5,
  z: CELL * 1.5,
  vx: 0,
  vz: 0,
  yaw: 0,
  pitch: 0,
  time: 0,
  bob: 0,
  trauma: 0,
  lastFoot: 0,
  lastBump: 0,
  locked: false,
  keys: new Set<string>(),
  forcedKeys: null as string[] | null,
  visited: new Set<number>(),
  collected: new Set<number>(),
  touchMX: 0,
  touchMY: 0,
  touchLX: 0,
  touchLY: 0,
  lookDX: 0,
  lookDY: 0,
  reducedMotion: false,
  bursts: [] as Burst[],
  hitstop: 0,
  floor: 1,
  score: 0,
  charges: { blast: 1, shield: 1, dash: 1 },
  invuln: 0,
  hp: 4,
  maxHp: 4,
  hurtT: 0,
  sensitivity: loadSensitivity() as Sensitivity,
  dashT: 0,
  danger: 0,
  dangerDir: 0,
  difficulty: loadDifficulty() as Difficulty,
  hints: 3,
  hintT: 0,
  hintPath: [] as Array<{ c: number; r: number }>,
  floorStart: 0,
  lastStars: 0,
  lastBonus: 0,
  lastFloorTime: 0,
  cd: 0,
  heldPrev: new Set<string>(),
  hunters: [] as import("./chase").Hunter[],
  shots: [] as import("./chase").Shot[],
};

const LOOK_SENS = 0.00135;
const PITCH_LIM = 1.12;

function facingIntoMaze(level: Level) {
  const { c, r } = level.start;
  if (!isWall(level, c + 1, r)) return -Math.PI / 2;
  if (!isWall(level, c, r + 1)) return Math.PI;
  if (!isWall(level, c - 1, r)) return Math.PI / 2;
  return 0;
}

export function syncUi() {
  useGame.setState({
    phase: sim.phase,
    time: sim.time,
    collected: sim.collected.size,
    total: sim.level?.collectibles.length ?? 0,
    bestScore: loadBestScore(),
    bestFloor: loadBestFloor(),
    seed: sim.level?.seed ?? 0,
    floor: sim.floor,
    score: sim.score,
    blast: sim.charges.blast,
    shield: sim.charges.shield,
    dash: sim.charges.dash,
    danger: sim.danger,
    dangerDir: sim.dangerDir,
    invuln: sim.invuln,
    hp: sim.hp,
    maxHp: sim.maxHp,
    hunterPos: sim.hunters.map((h) => ({ x: h.x, z: h.z })),
    hurt: sim.hurtT,
    sensitivity: sim.sensitivity,
    difficulty: sim.difficulty,
    hints: sim.hints,
    hintLeft: sim.hintT,
    lastStars: sim.lastStars,
    lastBonus: sim.lastBonus,
    lastFloorTime: sim.lastFloorTime,
  });
}

function held() {
  if (sim.forcedKeys) return new Set(sim.forcedKeys);
  return sim.keys;
}

function cellKey(c: number, r: number) {
  return r * (sim.level?.w ?? 0) + c;
}

function collide(x: number, z: number) {
  const level = sim.level;
  if (!level) return { x, z };
  const rad = PLAYER_RADIUS;
  for (let iter = 0; iter < 3; iter++) {
    const minC = Math.floor((x - rad) / CELL);
    const maxC = Math.floor((x + rad) / CELL);
    const minR = Math.floor((z - rad) / CELL);
    const maxR = Math.floor((z + rad) / CELL);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!isWall(level, c, r)) continue;
        const left = c * CELL;
        const right = (c + 1) * CELL;
        const top = r * CELL;
        const bottom = (r + 1) * CELL;
        const nx = Math.min(right, Math.max(left, x));
        const nz = Math.min(bottom, Math.max(top, z));
        const dx = x - nx;
        const dz = z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rad * rad) continue;
        if (d2 < 1e-8) {
          const dl = x - left;
          const dr = right - x;
          const dt = z - top;
          const db = bottom - z;
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) x = left - rad;
          else if (m === dr) x = right + rad;
          else if (m === dt) z = top - rad;
          else z = bottom + rad;
          continue;
        }
        const d = Math.sqrt(d2);
        const pen = rad - d;
        x += (dx / d) * pen;
        z += (dz / d) * pen;
      }
    }
  }
  return { x, z };
}

export function resolvePos(x: number, z: number) {
  return collide(x, z);
}

function revealAround(c: number, r: number) {
  const level = sim.level;
  if (!level) return;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= level.w || nr >= level.h) continue;
      sim.visited.add(cellKey(nc, nr));
    }
  }
}

function bump(strength: number) {
  if (sim.time - sim.lastBump < 0.16) return;
  sim.lastBump = sim.time;
  sim.trauma = Math.min(1, sim.trauma + 0.1 * Math.min(1, strength / 4.6));
  playBump(strength / 5.2);
}

function collectNearby() {
  const level = sim.level;
  if (!level) return;
  for (const gem of level.collectibles) {
    if (sim.collected.has(gem.id)) continue;
    const p = cellCenter(gem.c, gem.r);
    const dx = sim.x - p.x;
    const dz = sim.z - p.z;
    if (dx * dx + dz * dz < 0.78 * 0.78) {
      sim.collected.add(gem.id);
      playCollect();
      sim.bursts.push({ x: p.x, z: p.z, age: 0, life: 0.5, color: gem.color });
      if (gem.kind === "gem") sim.score += Math.round(25 * DIFFICULTY[sim.difficulty].score);
      else sim.charges[gem.kind] = Math.min(4, sim.charges[gem.kind] + 1);
      syncUi();
    }
  }
}

function checkExit() {
  const level = sim.level;
  if (!level || sim.phase !== "playing") return;
  const p = cellCenter(level.exit.c, level.exit.r);
  const dx = sim.x - p.x;
  const dz = sim.z - p.z;
  if (dx * dx + dz * dz < 0.85 * 0.85) clearFloor();
}

function clearFloor() {
  sim.phase = "cleared";
  const dur = Math.max(0, sim.time - sim.floorStart);
  const par = 40 + sim.floor * 12;
  sim.lastFloorTime = dur;
  sim.lastStars = dur <= par ? 3 : dur <= par * 1.7 ? 2 : 1;
  sim.lastBonus = Math.round(Math.max(0, par * 1.9 - dur) * 10 * DIFFICULTY[sim.difficulty].score);
  sim.score += Math.round(800 * DIFFICULTY[sim.difficulty].score) + sim.lastBonus;
  sim.hints = Math.min(9, sim.hints + 1);
  sim.hp = Math.min(sim.maxHp, sim.hp + 1);
  sim.locked = false;
  document.exitPointerLock?.();
  playWin();
  saveRun(sim.score, sim.floor);
  const level = sim.level;
  if (level) {
    const p = cellCenter(level.exit.c, level.exit.r);
    sim.bursts.push({ x: p.x, z: p.z, age: 0, life: 1.05, color: 0x2a9d8f });
    sim.bursts.push({ x: p.x, z: p.z, age: 0, life: 0.7, color: 0xf4efe8 });
  }
  syncUi();
}

function readGamepad(dt: number) {
  let mx = 0;
  let my = 0;
  const pads = navigator.getGamepads?.() ?? [];
  for (const pad of pads) {
    if (!pad || pad.mapping !== "standard") continue;
    const dead = 0.18;
    const lx = pad.axes[0] ?? 0;
    const ly = pad.axes[1] ?? 0;
    const lm = Math.hypot(lx, ly);
    if (lm > dead) {
      const scale = (lm - dead) / (1 - dead) / lm;
      mx += lx * scale;
      my += -ly * scale;
    }
    const gx = pad.axes[2] ?? 0;
    const gy = pad.axes[3] ?? 0;
    const rm = Math.hypot(gx, gy);
    if (rm > dead) {
      const scale = (rm - dead) / (1 - dead) / rm;
      const sens = SENSITIVITY[sim.sensitivity].factor;
      sim.yaw -= gx * scale * 1.25 * sens * dt;
      sim.pitch -= gy * scale * 0.9 * sens * dt;
    }
  }
  return { mx, my };
}

export function applyLook(dx: number, dy: number) {
  if (sim.phase !== "playing") return;
  const sens = LOOK_SENS * SENSITIVITY[sim.sensitivity].factor;
  sim.yaw -= dx * sens;
  sim.pitch -= dy * sens;
  if (sim.pitch > PITCH_LIM) sim.pitch = PITCH_LIM;
  if (sim.pitch < -PITCH_LIM) sim.pitch = -PITCH_LIM;
}

function ageBursts(dt: number) {
  if (!sim.bursts.length) return;
  for (const b of sim.bursts) b.age += dt;
  sim.bursts = sim.bursts.filter((b) => b.age < b.life);
}

export function simulate(dt: number) {
  ageBursts(dt);

  if (sim.phase !== "playing") {
    sim.trauma = Math.max(0, sim.trauma - dt * 3);
    return;
  }

  sim.time += dt;
  if (sim.hintT > 0) {
    sim.hintT = Math.max(0, sim.hintT - dt);
    if (sim.hintT === 0) sim.hintPath = [];
  }
  sim.hurtT = Math.max(0, sim.hurtT - dt);
  sim.pitch = Math.min(PITCH_LIM, Math.max(-PITCH_LIM, sim.pitch + sim.lookDY));
  sim.yaw -= sim.lookDX;
  sim.lookDX = 0;
  sim.lookDY = 0;
  if (sim.touchLX || sim.touchLY) {
    const sens = SENSITIVITY[sim.sensitivity].factor;
    sim.yaw -= sim.touchLX * 1.35 * sens * dt;
    sim.pitch -= sim.touchLY * 0.95 * sens * dt;
    if (sim.pitch > PITCH_LIM) sim.pitch = PITCH_LIM;
    if (sim.pitch < -PITCH_LIM) sim.pitch = -PITCH_LIM;
  }

  if (sim.hitstop > 0) {
    sim.hitstop -= dt;
    sim.trauma = Math.max(0, sim.trauma - dt * 3.2);
    return;
  }

  const keys = held();
  const pressed = (code: string) => keys.has(code) && !sim.heldPrev.has(code);
  if (pressed("KeyF") || pressed("Digit1")) useBlast();
  if (pressed("KeyQ") || pressed("Digit2")) useShield();
  if (pressed("KeyE") || pressed("Digit3") || pressed("Space")) useDash();
  if (pressed("KeyH")) useHint();
  sim.heldPrev = new Set(keys);
  sim.cd = Math.max(0, sim.cd - dt);
  sim.invuln = Math.max(0, sim.invuln - dt);
  sim.dashT = Math.max(0, sim.dashT - dt);

  let f = 0;
  let r = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) r += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) r -= 1;
  const pad = readGamepad(dt);
  f += sim.touchMY + pad.my;
  r += sim.touchMX + pad.mx;

  const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  let maxSpeed = sprint ? 6.1 : 4.35;
  if (sim.dashT > 0) maxSpeed = 9.6;

  const fx = -Math.sin(sim.yaw);
  const fz = -Math.cos(sim.yaw);
  const rx = Math.cos(sim.yaw);
  const rz = -Math.sin(sim.yaw);

  let wx = fx * f + rx * r;
  let wz = fz * f + rz * r;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) {
    wx /= wl;
    wz /= wl;
  }
  if (sim.dashT > 0 && wl < 0.2) {
    wx = fx;
    wz = fz;
  }

  const targetX = wx * maxSpeed;
  const targetZ = wz * maxSpeed;
  const rate = wl > 0.05 ? 9.5 : 11;
  const alpha = 1 - Math.exp(-rate * dt);
  sim.vx += (targetX - sim.vx) * alpha;
  sim.vz += (targetZ - sim.vz) * alpha;

  const stepX = sim.x + sim.vx * dt;
  const afterX = collide(stepX, sim.z);
  if (Math.abs(afterX.x - stepX) > 0.0008) {
    const impact = Math.abs(sim.vx);
    if (impact > 1.25) bump(impact);
    sim.vx = 0;
  }
  sim.x = afterX.x;
  sim.z = afterX.z;

  const stepZ = sim.z + sim.vz * dt;
  const afterZ = collide(sim.x, stepZ);
  if (Math.abs(afterZ.z - stepZ) > 0.0008) {
    const impact = Math.abs(sim.vz);
    if (impact > 1.25) bump(impact);
    sim.vz = 0;
  }
  sim.x = afterZ.x;
  sim.z = afterZ.z;

  const spd = Math.hypot(sim.vx, sim.vz);
  if (spd > 0.6 && !sim.reducedMotion) {
    sim.bob += dt * spd * 1.55;
    if (sim.bob - sim.lastFoot > Math.PI) {
      sim.lastFoot = sim.bob;
      playFoot();
    }
  }

  sim.trauma = Math.max(0, sim.trauma - dt * 3.2);

  const cell = worldToCell(sim.x, sim.z);
  revealAround(cell.c, cell.r);
  if (sim.phase !== "playing") return;
  stepHunt(dt, collide);
  if (sim.phase !== "playing") return;
  collectNearby();
  checkExit();
}

export function bootLevel(seed?: number, keep = false) {
  if (!keep) {
    sim.floor = 1;
    sim.score = 0;
    sim.time = 0;
    const cfg = DIFFICULTY[sim.difficulty];
    sim.charges = { blast: cfg.charges, shield: cfg.charges, dash: cfg.charges };
    sim.hints = cfg.hints;
    sim.maxHp = cfg.hearts;
    sim.hp = cfg.hearts;
    sim.lastStars = 0;
    sim.lastBonus = 0;
    sim.lastFloorTime = 0;
  }
  sim.floorStart = sim.time;
  sim.hintT = 0;
  sim.hintPath = [];
  const s = seed ?? (Math.floor(Math.random() * 0xffffff) ^ Date.now());
  const level = generateLevel(s, sim.floor);
  const start = cellCenter(level.start.c, level.start.r);
  sim.level = level;
  sim.x = start.x;
  sim.z = start.z;
  sim.vx = 0;
  sim.vz = 0;
  sim.yaw = facingIntoMaze(level);

  sim.pitch = 0;
  if (!keep) sim.time = 0;
  sim.bob = 0;
  sim.trauma = 0;
  sim.lastFoot = 0;
  sim.lastBump = 0;
  sim.visited = new Set();
  sim.collected = new Set();
  sim.forcedKeys = null;
  sim.touchMX = 0;
  sim.touchMY = 0;
  sim.touchLX = 0;
  sim.touchLY = 0;
  sim.lookDX = 0;
  sim.lookDY = 0;
  sim.bursts = [];
  sim.hitstop = 0;
  sim.heldPrev = new Set();
  sim.shots = [];
  sim.dashT = 0;
  sim.danger = 0;
  sim.cd = 0;
  sim.invuln = 0.85;
  sim.hurtT = 0;
  sim.hunters = (level.hunters.length ? level.hunters : [{ c: level.exit.c, r: level.exit.r }]).map((h) =>
    makeHunter(h.c, h.r),
  );
  revealAround(level.start.c, level.start.r);
  syncUi();
}

export function useBlast() {
  if (sim.phase !== "playing" || sim.charges.blast <= 0 || sim.cd > 0) return false;
  sim.charges.blast -= 1;
  sim.cd = 0.22;
  sim.shots.push(makeShot(sim.x, sim.z, sim.yaw));
  playBlast();
  syncUi();
  return true;
}

export function useShield() {
  if (sim.phase !== "playing" || sim.charges.shield <= 0 || sim.cd > 0) return false;
  sim.charges.shield -= 1;
  sim.cd = 0.22;
  sim.invuln = Math.max(sim.invuln, 2.6);
  playShield();
  sim.bursts.push({ x: sim.x, z: sim.z, age: 0, life: 0.35, color: 0xf4efe8 });
  syncUi();
  return true;
}

export function useDash() {
  if (sim.phase !== "playing" || sim.charges.dash <= 0 || sim.cd > 0) return false;
  sim.charges.dash -= 1;
  sim.cd = 0.22;
  sim.dashT = 0.42;
  sim.invuln = Math.max(sim.invuln, 0.28);
  playDash();
  syncUi();
  return true;
}

export function setDifficulty(d: Difficulty) {
  sim.difficulty = d;
  saveDifficulty(d);
  if (sim.phase === "menu") bootLevel();
  syncUi();
}

export function setSensitivity(v: Sensitivity) {
  sim.sensitivity = v;
  saveSensitivity(v);
  syncUi();
}

function exitPath(): Array<{ c: number; r: number }> {
  const level = sim.level;
  if (!level) return [];
  const start = worldToCell(sim.x, sim.z);
  const goal = level.exit;
  const prev = new Int32Array(level.w * level.h).fill(-2);
  const q = [start.r * level.w + start.c];
  prev[q[0] as number] = -1;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi] as number;
    const c = i % level.w;
    const r = (i / level.w) | 0;
    if (c === goal.c && r === goal.r) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = r + dr;
      if (isWall(level, nc, nr)) continue;
      const ni = nr * level.w + nc;
      if (prev[ni] !== -2) continue;
      prev[ni] = i;
      q.push(ni);
    }
  }
  const path: Array<{ c: number; r: number }> = [];
  let i = goal.r * level.w + goal.c;
  if (prev[i] === -2) return path;
  while (i !== -1) {
    path.push({ c: i % level.w, r: (i / level.w) | 0 });
    i = prev[i] as number;
  }
  return path.reverse();
}

export function useHint() {
  if (sim.phase !== "playing" || sim.hints <= 0 || sim.hintT > 0) return false;
  sim.hints -= 1;
  sim.hintT = 6;
  sim.hintPath = exitPath();
  playCollect();
  syncUi();
  return true;
}

export function nextFloor() {
  if (sim.phase !== "cleared") return;
  sim.floor += 1;
  bootLevel(undefined, true);
  sim.phase = "playing";
  syncUi();
}

export function startRun() {
  unlockAudio();
  if (!sim.level) bootLevel();
  sim.phase = "playing";
  syncUi();
}

export function pauseRun() {
  if (sim.phase !== "playing") return;
  sim.phase = "paused";
  sim.locked = false;
  syncUi();
}

export function resumeRun() {
  if (sim.phase !== "paused") return;
  sim.phase = "playing";
  syncUi();
}

export function restartRun() {
  bootLevel();
  sim.phase = "playing";
  syncUi();
}

export function backToMenu() {
  bootLevel();
  sim.phase = "menu";
  sim.locked = false;
  syncUi();
}

export function speed() {
  return Math.hypot(sim.vx, sim.vz);
}

export function installInput() {
  sim.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const onDown = (e: KeyboardEvent) => {
    sim.keys.add(e.code);
    if (e.code === "Escape" && sim.phase === "playing") pauseRun();
    if (
      ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyF", "KeyQ", "KeyE", "KeyH"].includes(
        e.code,
      )
    ) {
      e.preventDefault();
    }
  };
  const onUp = (e: KeyboardEvent) => {
    sim.keys.delete(e.code);
  };
  const onBlur = () => {
    sim.keys.clear();
    sim.touchMX = 0;
    sim.touchMY = 0;
    sim.touchLX = 0;
    sim.touchLY = 0;
  };
  const onMouseDown = (e: MouseEvent) => {
    if (!sim.locked || sim.phase !== "playing") return;
    if (e.button === 0) useBlast();
    if (e.button === 2) useShield();
  };
  const onMouse = (e: MouseEvent) => {
    if (!sim.locked || sim.phase !== "playing") return;
    applyLook(e.movementX, e.movementY);
  };
  const onVis = () => {
    if (document.hidden) onBlur();
  };

  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("mousemove", onMouse);
  window.addEventListener("mousedown", onMouseDown);

  window.__controlsTest = {
    getYaw: () => sim.yaw,
    getSpeed: () => speed(),
    getPosition: () => ({ x: sim.x, z: sim.z }),
    setKeys: (codes: string[]) => {
      sim.forcedKeys = codes.length ? [...codes] : null;
      if (!codes.length) sim.keys.clear();
    },
    setTouch: (mx: number, my: number, lx = 0, ly = 0) => {
      sim.touchMX = mx;
      sim.touchMY = my;
      sim.touchLX = lx;
      sim.touchLY = ly;
    },
    setYaw: (yaw: number) => {
      sim.yaw = yaw;
    },
    setPosition: (x: number, z: number) => {
      sim.x = x;
      sim.z = z;
      sim.vx = 0;
      sim.vz = 0;
    },
  };

  return () => {
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("mousemove", onMouse);
    window.removeEventListener("mousedown", onMouseDown);
  };
}

export function refreshQa() {
  const exit = sim.level ? cellCenter(sim.level.exit.c, sim.level.exit.r) : { x: 0, z: 0 };
  const gems = (sim.level?.collectibles ?? [])
    .filter((g) => !sim.collected.has(g.id))
    .map((g) => cellCenter(g.c, g.r));
  window.__mazeQa = {
    phase: sim.phase,
    time: sim.time,
    collected: sim.collected.size,
    total: sim.level?.collectibles.length ?? 0,
    won: sim.phase === "cleared",
    floor: sim.floor,
    score: sim.score,
    hunters: sim.hunters.length,
    hp: sim.hp,
    maxHp: sim.maxHp,
    hunterPos: sim.hunters.map((h) => ({ x: h.x, z: h.z })),
    exit,
    gems,
  };
}

export type { Phase };
