import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Hud } from "./Hud";
import { CELL } from "./maze";
import { MazeScene } from "./Scene";
import { Overlays, tryLock } from "./Overlays";
import { palette } from "./palette";
import { bootLevel, installInput, pauseRun, sim, startRun } from "./runtime";
import { useGame } from "./store";
import { TouchControls, isTouchPlay } from "./TouchControls";
import { UpdateBanner } from "./UpdateBanner";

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
      const wasLocked = sim.locked;
      sim.locked = document.pointerLockElement === canvasEl;
      // Esc로 포인터 락이 풀리면 keydown이 오지 않는 브라우저가 많아, 락 상실 자체를 일시정지로 본다.
      // 클리어/붙잡힘 때는 phase가 먼저 바뀌므로 여기서 다시 일시정지되지 않는다.
      if (wasLocked && !sim.locked && sim.phase === "playing" && !isTouchPlay()) pauseRun();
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
        camera={{ fov: 68, near: 0.08, far: 70, position: [start, 1.58, start] }}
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
      <UpdateBanner />
    </main>
  );
}
