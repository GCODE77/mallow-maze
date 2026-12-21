import { cellCenter, isWall, worldToCell, type Level } from "./maze";
import { playCatch, playHurt, playStun } from "./audio";
import { DIFFICULTY, saveRun } from "./persist";
import { sim, syncUi } from "./runtime";

export type Hunter = {
  x: number;
  z: number;
  stun: number;
  think: number;
  path: Array<{ c: number; r: number }>;
  wobble: number;
};

export type Shot = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
};

function bfs(level: Level, sc: number, sr: number, gc: number, gr: number) {
  if (sc === gc && sr === gr) return [{ c: sc, r: sr }];
  const w = level.w;
  const prev = new Int32Array(w * level.h);
  prev.fill(-1);
  const start = sr * w + sc;
  const goal = gr * w + gc;
  prev[start] = start;
  const q = [start];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let found = false;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi] as number;
    if (i === goal) {
      found = true;
      break;
    }
    const c = i % w;
    const r = (i / w) | 0;
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (isWall(level, nc, nr)) continue;
      const ni = nr * w + nc;
      if (prev[ni] !== -1) continue;
      prev[ni] = i;
      q.push(ni);
    }
  }
  if (!found) return [] as Array<{ c: number; r: number }>;
  const path: Array<{ c: number; r: number }> = [];
  let i = goal;
  while (i !== start) {
    path.push({ c: i % w, r: (i / w) | 0 });
    const parent = prev[i] as number;
    if (parent === i) break;
    i = parent;
  }
  path.reverse();
  return path;
}

function catchPlayer() {
  sim.phase = "caught";
  sim.locked = false;
  document.exitPointerLock?.();
  playCatch();
  saveRun(sim.score, Math.max(0, sim.floor - 1));
  syncUi();
}

export function stepHunt(dt: number, collide: (x: number, z: number) => { x: number; z: number }) {
  const level = sim.level;
  if (!level || sim.phase !== "playing") return;
  const noisy =
    sim.dashT > 0 ||
    Math.hypot(sim.vx, sim.vz) > 6.4 ||
    (sim.forcedKeys ?? [...sim.keys]).some((k) => k === "ShiftLeft" || k === "ShiftRight");
  const base = Math.min(6.6, 3.7 + (sim.floor - 1) * 0.34) * DIFFICULTY[sim.difficulty].hunter;
  const speed = noisy ? base * 1.32 : base * 0.84;
  let nearest = 99;
  let nearDx = 0;
  let nearDz = 0;

  for (const h of sim.hunters) {
    h.stun = Math.max(0, h.stun - dt);
    h.wobble += dt;
    if (h.stun > 0) continue;
    h.think -= dt;
    const hc = worldToCell(h.x, h.z);
    const pc = worldToCell(sim.x, sim.z);
    if (h.think <= 0) {
      h.think = noisy ? 0.16 : 0.4;
      if (!isWall(level, hc.c, hc.r) && !isWall(level, pc.c, pc.r)) {
        h.path = bfs(level, hc.c, hc.r, pc.c, pc.r);
      }
    }
    while (h.path.length) {
      const wp = h.path[0] as { c: number; r: number };
      const p = cellCenter(wp.c, wp.r);
      const dx = p.x - h.x;
      const dz = p.z - h.z;
      if (dx * dx + dz * dz < 0.22 * 0.22) h.path.shift();
      else break;
    }
    let tx = sim.x;
    let tz = sim.z;
    if (h.path.length) {
      const wp = h.path[0] as { c: number; r: number };
      const p = cellCenter(wp.c, wp.r);
      tx = p.x;
      tz = p.z;
    }
    const dx = tx - h.x;
    const dz = tz - h.z;
    const len = Math.hypot(dx, dz) || 1;
    const next = collide(h.x + (dx / len) * speed * dt, h.z + (dz / len) * speed * dt);
    h.x = next.x;
    h.z = next.z;
    const dist = Math.hypot(sim.x - h.x, sim.z - h.z);
    if (dist < nearest) {
      nearest = dist;
      nearDx = h.x - sim.x;
      nearDz = h.z - sim.z;
    }
    if (dist < 0.92) {
      if (sim.invuln > 0 || sim.dashT > 0) {
        const ox = h.x - sim.x;
        const oz = h.z - sim.z;
        const ol = Math.hypot(ox, oz) || 1;
        const pushed = collide(h.x + (ox / ol) * 1.15, h.z + (oz / ol) * 1.15);
        h.x = pushed.x;
        h.z = pushed.z;
        h.stun = Math.max(h.stun, 0.45);
        h.path = [];
      } else {
        sim.hp -= 1;
        sim.hurtT = 0.45;
        sim.trauma = Math.min(1, sim.trauma + 0.16);
        if (sim.hp <= 0) {
          catchPlayer();
          return;
        }
        sim.invuln = 2.4;
        const ox = h.x - sim.x;
        const oz = h.z - sim.z;
        const ol = Math.hypot(ox, oz) || 1;
        const pushed = collide(h.x + (ox / ol) * 2.1, h.z + (oz / ol) * 2.1);
        h.x = pushed.x;
        h.z = pushed.z;
        h.stun = Math.max(h.stun, 1.25);
        h.path = [];
        playHurt();
        syncUi();
      }
    }
  }

  sim.danger = nearest < 7 ? Math.max(0, 1 - nearest / 7) : 0;
  if (nearest < 99) {
    const fx = -Math.sin(sim.yaw);
    const fz = -Math.cos(sim.yaw);
    const rx = Math.cos(sim.yaw);
    const rz = -Math.sin(sim.yaw);
    sim.dangerDir = Math.atan2(nearDx * rx + nearDz * rz, nearDx * fx + nearDz * fz);
  }

  for (const shot of sim.shots) {
    shot.life -= dt;
    const nx = shot.x + shot.vx * dt;
    const nz = shot.z + shot.vz * dt;
    const cell = worldToCell(nx, nz);
    if (isWall(level, cell.c, cell.r)) {
      shot.life = 0;
      continue;
    }
    shot.x = nx;
    shot.z = nz;
    for (const h of sim.hunters) {
      if (h.stun > 0.3) continue;
      const dx = h.x - shot.x;
      const dz = h.z - shot.z;
      if (dx * dx + dz * dz < 0.72 * 0.72) {
        h.stun = 1.75;
        h.path = [];
        shot.life = 0;
        sim.score += Math.round(40 * DIFFICULTY[sim.difficulty].score);
        sim.trauma = Math.min(1, sim.trauma + 0.05);
        sim.bursts.push({ x: h.x, z: h.z, age: 0, life: 0.4, color: 0x2a9d8f });
        playStun();
        syncUi();
      }
    }
  }
  if (sim.shots.length) sim.shots = sim.shots.filter((s) => s.life > 0);
}

export function makeHunter(c: number, r: number): Hunter {
  const p = cellCenter(c, r);
  return { x: p.x, z: p.z, stun: 0, think: 0, path: [], wobble: Math.random() * 4 };
}

export function makeShot(x: number, z: number, yaw: number): Shot {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  return { x: x + fx * 0.55, z: z + fz * 0.55, vx: fx * 16, vz: fz * 16, life: 0.62 };
}
