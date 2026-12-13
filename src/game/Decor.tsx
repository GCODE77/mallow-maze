import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { CELL, WALL_H, innerCorners, innerWallFaces, type Level, type Prop } from "./maze";
import { palette } from "./palette";

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

function useInstances(
  count: number,
  place: (dummy: THREE.Object3D, i: number, color: THREE.Color) => void,
  deps: unknown[],
) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m || count === 0) return;
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      place(dummy, i, tint);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return mesh;
}

function WallTrim({ level }: { level: Level }) {
  const faces = useMemo(() => innerWallFaces(level), [level]);
  const n = faces.length;
  const wainscot = useInstances(
    n,
    (d, i, c) => {
      const f = faces[i]!;
      d.position.set(f.x, 0.52, f.z);
      d.rotation.y = f.rotY;
      c.setHex(palette.coralDark);
    },
    [faces],
  );
  const base = useInstances(
    n,
    (d, i, c) => {
      const f = faces[i]!;
      d.position.set(f.x, 0.07, f.z);
      d.rotation.y = f.rotY;
      c.setHex(palette.cream);
    },
    [faces],
  );
  const crown = useInstances(
    n,
    (d, i, c) => {
      const f = faces[i]!;
      d.position.set(f.x, WALL_H - 0.1, f.z);
      d.rotation.y = f.rotY;
      c.setHex(palette.sand);
    },
    [faces],
  );
  const pictures = useMemo(() => faces.filter((f) => f.i % 5 === 0), [faces]);
  const pic = useInstances(
    pictures.length,
    (d, i, c) => {
      const f = pictures[i]!;
      d.position.set(f.x, 1.72, f.z);
      d.rotation.y = f.rotY;
      c.setHex(i % 3 === 0 ? palette.accent : i % 3 === 1 ? palette.coral : palette.cream);
    },
    [pictures],
  );

  if (!n) return null;
  return (
    <>
      <instancedMesh ref={wainscot} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[CELL * 0.96, 1.02, 0.07]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={base} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[CELL * 0.96, 0.12, 0.09]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, n]} frustumCulled={false}>
        <boxGeometry args={[CELL * 0.96, 0.1, 0.08]} />
        <meshLambertMaterial />
      </instancedMesh>
      {pictures.length ? (
        <instancedMesh ref={pic} args={[undefined, undefined, pictures.length]} frustumCulled={false}>
          <boxGeometry args={[0.62, 0.62, 0.04]} />
          <meshLambertMaterial />
        </instancedMesh>
      ) : null}
    </>
  );
}

function Posts({ level }: { level: Level }) {
  const corners = useMemo(() => innerCorners(level), [level]);
  const n = corners.length;
  const mesh = useInstances(
    n,
    (d, i, c) => {
      const p = corners[i]!;
      d.position.set(p.x, WALL_H / 2, p.z);
      c.setHex(palette.cream);
    },
    [corners],
  );
  if (!n) return null;
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false}>
      <cylinderGeometry args={[0.16, 0.18, WALL_H, 8]} />
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function ofKind(props: Prop[], kind: Prop["kind"]) {
  return props.filter((p) => p.kind === kind);
}

function Props({ level }: { level: Level }) {
  const shrooms = useMemo(() => ofKind(level.props, "shroom"), [level]);
  const lollies = useMemo(() => ofKind(level.props, "lolly"), [level]);
  const lanterns = useMemo(() => ofKind(level.props, "lantern"), [level]);
  const rugs = useMemo(() => ofKind(level.props, "rug"), [level]);
  const stools = useMemo(() => ofKind(level.props, "stool"), [level]);

  const capColors = [palette.coral, palette.accent, palette.cream];
  const stems = useInstances(
    shrooms.length,
    (d, i, c) => {
      const p = shrooms[i]!;
      d.position.set(p.x, 0.22, p.z);
      c.setHex(palette.sand);
    },
    [shrooms],
  );
  const caps = useInstances(
    shrooms.length,
    (d, i, c) => {
      const p = shrooms[i]!;
      d.position.set(p.x, 0.46, p.z);
      d.scale.set(1, 0.55, 1);
      c.setHex(capColors[p.variant % 3] as number);
    },
    [shrooms],
  );
  const sticks = useInstances(
    lollies.length,
    (d, i, c) => {
      const p = lollies[i]!;
      d.position.set(p.x, 0.42, p.z);
      d.rotation.z = p.rot;
      c.setHex(palette.cream);
    },
    [lollies],
  );
  const heads = useInstances(
    lollies.length,
    (d, i, c) => {
      const p = lollies[i]!;
      d.position.set(p.x, 0.92, p.z);
      c.setHex(p.variant === 0 ? palette.coral : palette.accent);
    },
    [lollies],
  );
  const lamps = useInstances(
    lanterns.length,
    (d, i, c) => {
      const p = lanterns[i]!;
      d.position.set(p.x, p.y, p.z);
      c.setHex(palette.accent);
    },
    [lanterns],
  );
  const rods = useInstances(
    lanterns.length,
    (d, i, c) => {
      const p = lanterns[i]!;
      d.position.set(p.x, (p.y + WALL_H) / 2, p.z);
      d.scale.set(1, (WALL_H - p.y) * 0.9, 1);
      c.setHex(palette.ink2);
    },
    [lanterns],
  );
  const rugMesh = useInstances(
    rugs.length,
    (d, i, c) => {
      const p = rugs[i]!;
      d.position.set(p.x, p.y, p.z);
      d.rotation.y = p.rot;
      c.setHex(p.variant === 0 ? palette.accent : palette.coral);
    },
    [rugs],
  );
  const stoolMesh = useInstances(
    stools.length,
    (d, i, c) => {
      const p = stools[i]!;
      d.position.set(p.x, 0.2, p.z);
      d.rotation.y = p.rot;
      c.setHex(palette.coralDark);
    },
    [stools],
  );

  return (
    <>
      {shrooms.length ? (
        <>
          <instancedMesh ref={stems} args={[undefined, undefined, shrooms.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.08, 0.11, 0.42, 6]} />
            <meshLambertMaterial />
          </instancedMesh>
          <instancedMesh ref={caps} args={[undefined, undefined, shrooms.length]} frustumCulled={false}>
            <sphereGeometry args={[0.28, 8, 6]} />
            <meshLambertMaterial />
          </instancedMesh>
        </>
      ) : null}
      {lollies.length ? (
        <>
          <instancedMesh ref={sticks} args={[undefined, undefined, lollies.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.035, 0.035, 0.84, 6]} />
            <meshLambertMaterial />
          </instancedMesh>
          <instancedMesh ref={heads} args={[undefined, undefined, lollies.length]} frustumCulled={false}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshLambertMaterial />
          </instancedMesh>
        </>
      ) : null}
      {lanterns.length ? (
        <>
          <instancedMesh ref={rods} args={[undefined, undefined, lanterns.length]} frustumCulled={false}>
            <cylinderGeometry args={[0.02, 0.02, 1, 5]} />
            <meshLambertMaterial />
          </instancedMesh>
          <instancedMesh ref={lamps} args={[undefined, undefined, lanterns.length]} frustumCulled={false}>
            <boxGeometry args={[0.22, 0.22, 0.22]} />
            <meshLambertMaterial emissive={palette.accent} emissiveIntensity={0.55} />
          </instancedMesh>
        </>
      ) : null}
      {rugs.length ? (
        <instancedMesh ref={rugMesh} args={[undefined, undefined, rugs.length]} frustumCulled={false}>
          <boxGeometry args={[CELL * 0.72, 0.025, CELL * 0.42]} />
          <meshLambertMaterial />
        </instancedMesh>
      ) : null}
      {stools.length ? (
        <instancedMesh ref={stoolMesh} args={[undefined, undefined, stools.length]} frustumCulled={false}>
          <boxGeometry args={[0.4, 0.38, 0.4]} />
          <meshLambertMaterial />
        </instancedMesh>
      ) : null}
    </>
  );
}

export function MazeDecor({ level }: { level: Level }) {
  return (
    <>
      <WallTrim level={level} />
      <Posts level={level} />
      <Props level={level} />
    </>
  );
}
