import { useEffect, useRef } from "react";
import { CELL, isWall } from "./maze";
import { css } from "./palette";
import { sim } from "./runtime";

function cellId(c: number, r: number, w: number) {
  return r * w + c;
}

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = () => {
      const level = sim.level;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssSize = canvas.clientWidth || 168;
      if (canvas.width !== Math.floor(cssSize * dpr)) {
        canvas.width = Math.floor(cssSize * dpr);
        canvas.height = Math.floor(cssSize * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = cssSize;
      ctx.clearRect(0, 0, s, s);
      ctx.fillStyle = css.ink;
      ctx.beginPath();
      ctx.roundRect(0, 0, s, s, 12);
      ctx.fill();

      if (!level) {
        raf = requestAnimationFrame(draw);
        return;
      }

      const pad = 10;
      const inner = s - pad * 2;
      const cell = inner / Math.max(level.w, level.h);
      const ox = pad + (inner - level.w * cell) / 2;
      const oy = pad + (inner - level.h * cell) / 2;

      for (let r = 0; r < level.h; r++) {
        for (let c = 0; c < level.w; c++) {
          if (!sim.visited.has(cellId(c, r, level.w))) continue;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (isWall(level, c, r)) {
            ctx.fillStyle = css.coral;
            ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
          } else {
            ctx.fillStyle = (c + r) % 2 === 0 ? css.sand : css.sandDark;
            ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
          }
        }
      }

      for (const gem of level.collectibles) {
        if (sim.collected.has(gem.id)) continue;
        if (!sim.visited.has(cellId(gem.c, gem.r, level.w))) continue;
        ctx.fillStyle = css.accent;
        ctx.beginPath();
        ctx.arc(ox + (gem.c + 0.5) * cell, oy + (gem.r + 0.5) * cell, Math.max(1.6, cell * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }

      if (sim.hintT > 0 && sim.hintPath.length) {
        ctx.strokeStyle = css.accent;
        ctx.lineWidth = Math.max(2, cell * 0.34);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        sim.hintPath.forEach((p, i) => {
          const x = ox + (p.c + 0.5) * cell;
          const y = oy + (p.r + 0.5) * cell;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      if (sim.hintT > 0 || sim.visited.has(cellId(level.exit.c, level.exit.r, level.w))) {
        ctx.strokeStyle = css.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(
          ox + (level.exit.c + 0.5) * cell,
          oy + (level.exit.r + 0.5) * cell,
          Math.max(2.2, cell * 0.32),
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }

      const px = ox + (sim.x / CELL) * cell;
      const py = oy + (sim.z / CELL) * cell;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-sim.yaw);
      ctx.fillStyle = css.ink;
      ctx.beginPath();
      ctx.moveTo(0, -cell * 0.55);
      ctx.lineTo(cell * 0.38, cell * 0.42);
      ctx.lineTo(0, cell * 0.18);
      ctx.lineTo(-cell * 0.38, cell * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = css.cream;
      ctx.beginPath();
      ctx.moveTo(0, -cell * 0.42);
      ctx.lineTo(cell * 0.26, cell * 0.3);
      ctx.lineTo(0, cell * 0.1);
      ctx.lineTo(-cell * 0.26, cell * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      for (const h of sim.hunters) {
        ctx.fillStyle = h.stun > 0 ? css.accent : css.coral;
        ctx.beginPath();
        ctx.arc(ox + (h.x / CELL) * cell, oy + (h.z / CELL) * cell, Math.max(2.2, cell * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="pointer-events-none rounded-xl border border-border bg-ink/80 p-1.5 shadow-panel">
      <canvas ref={ref} className="block size-28 rounded-md sm:size-40" aria-label="미니맵" />
    </div>
  );
}
