import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MazeDecor } from "./Decor";
import {
  CELL,
  EYE_HEIGHT,
  WALL_H,
  cellCenter,
  floorCells,
  wallCells,
  type Level,
} from "./maze";
import { palette } from "./palette";
import { refreshQa, resolvePos, sim, simulate, syncUi } from "./runtime";

const STEP = 1 / 60;
let acc = 0;
let uiClock = 0;

function Walls({ level }: { level: Level }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const walls = useMemo(() => wallCells(level), [level]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    walls.forEach((w, i) => {
      dummy.position.set((w.c + 0.5) * CELL, WALL_H / 2, (w.r + 0.5) * CELL);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const shade = (w.c + w.r) % 2 === 0 ? 1 : 0.84;
      color.setHex(palette.coral).multiplyScalar(shade);
      m.setColorAt(i, color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [walls, dummy, color]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, walls.length]} frustumCulled={false}>
      <boxGeometry args={[CELL, WALL_H, CELL]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function Floors({ level }: { level: Level }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const floors = useMemo(() => floorCells(level), [level]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    floors.forEach((f, i) => {
      dummy.position.set((f.c + 0.5) * CELL, 0.02, (f.r + 0.5) * CELL);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      color.setHex((f.c + f.r) % 2 === 0 ? palette.sand : palette.sandDark);
      m.setColorAt(i, color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [floors, dummy, color]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, floors.length]} frustumCulled={false}>
      <boxGeometry args={[CELL, 0.06, CELL]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function Ceiling({ level }: { level: Level }) {
  const w = level.w * CELL;
  const h = level.h * CELL;
  return (
    <mesh position={[w / 2, WALL_H, h / 2]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, h]} />
      <meshLambertMaterial color={palette.ceiling} />
    </mesh>
  );
}

function Gems({ level }: { level: Level }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((child, i) => {
      const gem = level.collectibles[i];
      if (!gem) return;
      child.visible = !sim.collected.has(gem.id);
      child.rotation.y += dt * 1.4;
      child.position.y = 0.72 + Math.sin(sim.time * 2.2 + i) * 0.1;
      const kind = gem.kind;
      const orb = child.children[0];
      const ring = child.children[1];
      const spike = child.children[2];
      if (orb) orb.visible = kind === "gem" || kind === "blast";
      if (ring) ring.visible = kind === "shield";
      if (spike) spike.visible = kind === "dash";
    });
  });

  return (
    <group ref={group}>
      {level.collectibles.map((gem) => {
        const p = cellCenter(gem.c, gem.r);
        return (
          <group key={gem.id} position={[p.x, 0.72, p.z]}>
            <mesh>
              <octahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial
                color={gem.color}
                emissive={gem.color}
                emissiveIntensity={0.7}
                roughness={0.28}
                metalness={0.12}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.06, 8, 16]} />
              <meshStandardMaterial color={gem.color} emissive={gem.color} emissiveIntensity={0.45} roughness={0.35} />
            </mesh>
            <mesh>
              <coneGeometry args={[0.16, 0.38, 6]} />
              <meshStandardMaterial color={gem.color} emissive={gem.color} emissiveIntensity={0.45} roughness={0.35} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.68, 0]}>
              <circleGeometry args={[0.3, 16]} />
              <meshBasicMaterial color={gem.color} transparent opacity={0.24} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function ExitPortal({ level }: { level: Level }) {
  const ring = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);
  const p = cellCenter(level.exit.c, level.exit.r);
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.8;
    if (inner.current) inner.current.rotation.z -= dt * 1.3;
  });
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, 1.15, 0]} ref={ring}>
        <torusGeometry args={[0.62, 0.07, 10, 24]} />
        <meshStandardMaterial
          color={palette.accent}
          emissive={palette.accent}
          emissiveIntensity={0.95}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 1.15, 0]} ref={inner} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.04, 8, 18]} />
        <meshStandardMaterial
          color={palette.cream}
          emissive={palette.accent}
          emissiveIntensity={0.45}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <circleGeometry args={[0.52, 24]} />
        <meshBasicMaterial color={palette.accent} transparent opacity={0.2} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.7, 0.85, 0]}>
        <boxGeometry args={[0.18, 1.7, 0.18]} />
        <meshLambertMaterial color={palette.accent2} />
      </mesh>
      <mesh position={[0.7, 0.85, 0]}>
        <boxGeometry args={[0.18, 1.7, 0.18]} />
        <meshLambertMaterial color={palette.accent2} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <circleGeometry args={[0.7, 20]} />
        <meshBasicMaterial color={palette.accent} transparent opacity={0.28} />
      </mesh>
      <pointLight color={palette.accent} intensity={1.5} distance={6.5} position={[0, 1.3, 0]} />
    </group>
  );
}

function Dust({ level }: { level: Level }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    const n = 36;
    return Array.from({ length: n }, (_, i) => ({
      x: ((i * 17) % (level.w * CELL)) + 0.4,
      z: ((i * 29) % (level.h * CELL)) + 0.4,
      y: 0.4 + (i % 7) * 0.28,
      s: 0.03 + (i % 5) * 0.01,
    }));
  }, [level]);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    seeds.forEach((p, i) => {
      dummy.position.set(p.x, p.y + Math.sin(sim.time * 0.7 + i) * 0.12, p.z);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, seeds.length]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color={palette.cream} transparent opacity={0.28} />
    </instancedMesh>
  );
}

function SparkBursts() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const MAX = 80;

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    let i = 0;
    for (const b of sim.bursts) {
      const t = b.age / b.life;
      for (let k = 0; k < 8 && i < MAX; k++) {
        const ang = (k / 8) * Math.PI * 2 + b.age * 2.4;
        const rad = 0.12 + t * 0.78;
        dummy.position.set(
          b.x + Math.cos(ang) * rad,
          0.55 + t * 0.95,
          b.z + Math.sin(ang) * rad,
        );
        dummy.scale.setScalar(0.07 * (1 - t));
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        color.setHex(b.color);
        m.setColorAt(i, color);
        i++;
      }
    }
    for (; i < MAX; i++) {
      dummy.position.set(0, -8, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}

function PlayerBlob() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.x = sim.x;
    ref.current.position.z = sim.z;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
      <circleGeometry args={[0.3, 18]} />
      <meshBasicMaterial color={palette.ink} transparent opacity={0.22} />
    </mesh>
  );
}

function Hunters() {
  const refs = useRef<Array<THREE.Group | null>>([]);
  useFrame(() => {
    sim.hunters.forEach((h, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.visible = true;
      const bob = h.stun > 0 ? 0.42 : 0.62 + Math.sin(h.wobble * 7) * 0.06;
      g.position.set(h.x, bob, h.z);
      g.lookAt(sim.x, bob, sim.z);
      if (h.stun > 0) g.rotation.y += h.wobble;
    });
    for (let i = sim.hunters.length; i < 3; i++) {
      const g = refs.current[i];
      if (g) g.visible = false;
    }
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <mesh>
            <sphereGeometry args={[0.46, 10, 8]} />
            <meshStandardMaterial color={palette.coralDark} emissive={0x6b2418} emissiveIntensity={0.55} roughness={0.42} />
          </mesh>
          <mesh position={[0.14, 0.16, 0.36]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshBasicMaterial color={palette.cream} />
          </mesh>
          <mesh position={[-0.14, 0.16, 0.36]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshBasicMaterial color={palette.cream} />
          </mesh>
          <pointLight color={palette.coral} intensity={0.45} distance={4.5} />
        </group>
      ))}
    </>
  );
}

function Shots() {
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  useFrame(() => {
    sim.shots.forEach((s, i) => {
      const m = refs.current[i];
      if (!m) return;
      m.visible = true;
      m.position.set(s.x, 1.05, s.z);
    });
    for (let i = sim.shots.length; i < 6; i++) {
      const m = refs.current[i];
      if (m) m.visible = false;
    }
  });
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.9} />
        </mesh>
      ))}
    </>
  );
}

function PlayerLight() {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.set(sim.x, 1.85, sim.z);
  });
  return <pointLight ref={ref} color={palette.cream} intensity={0.62} distance={8} decay={2} />;
}

function Rig() {
  const camera = useThree((s) => s.camera);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 6) {
      simulate(STEP);
      acc -= STEP;
      steps++;
    }
    uiClock += dt;
    if (uiClock > 0.12) {
      uiClock = 0;
      syncUi();
    }
    refreshQa();

    camera.rotation.order = "YXZ";
    camera.rotation.y = sim.yaw;
    camera.rotation.x = sim.pitch;

    let bobY = 0;
    let bobX = 0;
    if (!sim.reducedMotion && Math.hypot(sim.vx, sim.vz) > 0.4) {
      bobY = Math.sin(sim.bob * 2) * 0.045;
      bobX = Math.cos(sim.bob) * 0.018;
    }
    const shake = sim.trauma * sim.trauma;
    const sx = sim.reducedMotion
      ? 0
      : (Math.sin(sim.time * 41) * 0.08 + Math.sin(sim.time * 23) * 0.04) * shake;
    const sy = sim.reducedMotion ? 0 : Math.cos(sim.time * 37) * 0.06 * shake;

    const rightX = Math.cos(sim.yaw);
    const cam = resolvePos(sim.x + bobX * rightX + sx, sim.z + bobX * -Math.sin(sim.yaw));
    camera.position.set(cam.x, EYE_HEIGHT + bobY + sy, cam.z);
  });

  return null;
}

export function MazeScene({ level }: { level: Level }) {
  const w = level.w * CELL;
  const h = level.h * CELL;
  return (
    <>
      <color attach="background" args={[palette.ceiling]} />
      <fog attach="fog" args={[palette.ceiling, 8, 26]} />
      <hemisphereLight args={[palette.cream, palette.coralDark, 1.08]} />
      <ambientLight intensity={0.48} />
      <directionalLight position={[10, 16, 8]} intensity={0.5} color={palette.cream} />
      <directionalLight position={[-6, 10, -8]} intensity={0.24} color={palette.sky} />
      <mesh position={[w / 2, -0.2, h / 2]}>
        <boxGeometry args={[w + 48, 0.3, h + 48]} />
        <meshLambertMaterial color={palette.sandDark} />
      </mesh>
      <Floors level={level} />
      <Walls level={level} />
      <Ceiling level={level} />
      <MazeDecor level={level} />
      <Gems level={level} />
      <ExitPortal level={level} />
      <Hunters />
      <Shots />
      <Dust level={level} />
      <SparkBursts />
      <PlayerBlob />
      <PlayerLight />
      <Rig />
    </>
  );
}
