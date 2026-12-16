import { Clock, Pause, Shield, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { Minimap } from "./Minimap";
import { pauseRun, sim } from "./runtime";
import { useGame } from "./store";

function formatTime(t: number) {
  const tenths = Math.floor(Math.max(0, t) * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-ink/80 px-3 py-2 shadow-panel">
      {children}
    </div>
  );
}

export function Hud() {
  const phase = useGame((s) => s.phase);
  const time = useGame((s) => s.time);
  const floor = useGame((s) => s.floor);
  const score = useGame((s) => s.score);
  const blast = useGame((s) => s.blast);
  const shield = useGame((s) => s.shield);
  const dash = useGame((s) => s.dash);
  const danger = useGame((s) => s.danger);
  const invuln = useGame((s) => s.invuln);
  const touch = useGame((s) => s.touchPlay);

  if (phase === "menu") return null;

  return (
    <div className="hud-pad pointer-events-none absolute inset-0 z-10">
      {phase === "playing" && danger > 0.04 ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: `inset 0 0 ${Math.round(70 + danger * 90)}px color-mix(in oklab, var(--color-coral) ${Math.round(18 + danger * 42)}%, transparent)`,
          }}
        />
      ) : null}
      {phase === "playing" && invuln > 0.05 ? (
        <div className="pointer-events-none absolute inset-3 rounded-2xl border-2 border-cream/50" />
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Chip>
            <span className="font-mono text-sm tabular-nums text-accent">{floor}층</span>
            <span className="font-mono text-sm tabular-nums text-cream">{score}</span>
          </Chip>
          <Chip>
            <Clock className="size-4 text-accent" strokeWidth={2} />
            <span className="font-mono text-sm tabular-nums tracking-tight text-cream">{formatTime(time)}</span>
          </Chip>
          <Chip>
            <span className="size-2.5 rounded-full bg-accent" />
            <span className="font-mono text-sm tabular-nums text-cream">{blast}</span>
            <Shield className="size-4 text-cream" strokeWidth={2} />
            <span className="font-mono text-sm tabular-nums text-cream">{shield}</span>
            <Zap className="size-4 text-coral" strokeWidth={2} />
            <span className="font-mono text-sm tabular-nums text-cream">{dash}</span>
          </Chip>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Minimap />
          {phase === "playing" ? (
            <button
              type="button"
              className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-xl border border-border bg-ink/80 text-cream shadow-panel"
              onClick={() => {
                sim.locked = false;
                document.exitPointerLock?.();
                pauseRun();
              }}
              aria-label="일시정지"
            >
              <Pause className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      {phase === "playing" ? (
        <>
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="relative size-5">
              <span className="absolute left-1/2 top-0 h-2 w-px -translate-x-1/2 bg-cream/80" />
              <span className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 bg-cream/80" />
              <span className="absolute left-0 top-1/2 h-px w-2 -translate-y-1/2 bg-cream/80" />
              <span className="absolute right-0 top-1/2 h-px w-2 -translate-y-1/2 bg-cream/80" />
            </div>
          </div>
          {!touch ? (
            <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center text-xs text-cream-dim">
              F 공격 · Q 무적 · E 대시 · Shift 달리기는 소리가 납니다
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
