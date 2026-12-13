import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Hud } from "./Hud";
import { CELL } from "./maze";
import { MazeScene } from "./Scene";
import { Overlays, tryLock } from "./Overlays";
import { palette } from "./palette";
import { bootLevel, installInput, sim, startRun } from "./runtime";
import { useGame } from "./store";
import { TouchControls, isTouchPlay } from "./TouchControls";

if (!sim.level) bootLevel();

export default function MazeApp() {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const seed = useGame((s) => s.seed);
  const touchPlay = useGame((s) => s.touchPlay);
  const level = sim.level;
  const start = CELL * 1.5;

  useEffect(() => installInput(), []);

  useEffect(() => {
    const onLock = () => {
      sim.locked = document.pointerLockElement === canvasEl;
    };
    document.addEventListener("pointerlockchange", onLock);
    return () => document.removeEventListener("pointerlockchange", onLock);
  }, [canvasEl]);

  useEffect(() => {
    if (!canvasEl) return;
    const onClick = () => {
      if (isTouchPlay()) return;
      if (sim.phase === "menu") {
        startRun();
        tryLock(canvasEl);
        return;
      }
      if (sim.phase === "playing") tryLock(canvasEl);
    };
    canvasEl.addEventListener("click", onClick);
    return () => canvasEl.removeEventListener("click", onClick);
  }, [canvasEl]);

  return (
    <main
      className="relative h-dvh w-full overflow-hidden bg-ink text-cream touch-none select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <Canvas
        dpr={touchPlay ? [1, 1.25] : [1, 1.75]}
        camera={{ fov: 78, near: 0.08, far: 70, position: [start, 1.58, start] }}
        gl={{ antialias: !touchPlay, powerPreference: "high-performance" }}
        style={{ touchAction: "none", height: "100%", width: "100%" }}
        onCreated={({ gl }) => {
          gl.setClearColor(palette.ceiling);
          setCanvasEl(gl.domElement);
        }}
      >
        {level ? <MazeScene key={seed} level={level} /> : null}
      </Canvas>
      <Hud />
      <TouchControls />
      <Overlays canvasEl={canvasEl} />
    </main>
  );
}
