import { useEffect, useRef, useState, type PointerEvent } from "react";
import { sim, useBlast, useDash, useShield } from "./runtime";
import { useGame } from "./store";

export function isTouchPlay() {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const noHover = window.matchMedia("(hover: none)").matches;
  const narrow = window.matchMedia("(max-width: 900px)").matches;
  return coarse || noHover || narrow;
}

function useTouchPlay() {
  const setTouchPlay = useGame((s) => s.setTouchPlay);
  const touchPlay = useGame((s) => s.touchPlay);

  useEffect(() => {
    const sync = () => setTouchPlay(isTouchPlay());
    sync();
    const coarse = window.matchMedia("(pointer: coarse)");
    const hover = window.matchMedia("(hover: none)");
    const narrow = window.matchMedia("(max-width: 900px)");
    coarse.addEventListener("change", sync);
    hover.addEventListener("change", sync);
    narrow.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      coarse.removeEventListener("change", sync);
      hover.removeEventListener("change", sync);
      narrow.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, [setTouchPlay]);

  return touchPlay;
}

function radial(dx: number, dy: number, max: number, dead = 0.16) {
  const mag = Math.hypot(dx, dy);
  if (mag < max * dead) return { x: 0, y: 0, kx: 0, ky: 0 };
  const clamped = mag > max ? max : mag;
  const nx = (dx / mag) * clamped;
  const ny = (dy / mag) * clamped;
  const scale = (clamped / max - dead) / (1 - dead);
  return { x: nx, y: ny, kx: (dx / mag) * scale, ky: (dy / mag) * scale };
}

function Stick({
  side,
  label,
  onValue,
}: {
  side: "left" | "right";
  label: string;
  onValue: (x: number, y: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const pid = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const apply = (e: PointerEvent<HTMLDivElement>) => {
    const el = root.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const max = rect.width * 0.34;
    const rawX = e.clientX - (rect.left + rect.width / 2);
    const rawY = e.clientY - (rect.top + rect.height / 2);
    const v = radial(rawX, rawY, max);
    setKnob({ x: v.x, y: v.y });
    onValue(v.kx, v.ky);
  };

  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (pid.current !== e.pointerId) return;
    pid.current = null;
    setKnob({ x: 0, y: 0 });
    onValue(0, 0);
  };

  return (
    <div className={`touch-stick ${side === "left" ? "touch-stick-left" : "touch-stick-right"}`}>
      <div
        ref={root}
        className="relative aspect-square w-full touch-none rounded-full border border-border bg-ink/60"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          pid.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          apply(e);
        }}
        onPointerMove={(e) => {
          if (pid.current !== e.pointerId) return;
          e.preventDefault();
          apply(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div
          className="absolute left-1/2 top-1/2 size-12 rounded-full bg-cream/85 shadow-panel"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>
      <p className="mt-1.5 text-center text-xs font-medium tracking-wide text-cream/80">{label}</p>
    </div>
  );
}

export function TouchControls() {
  const touch = useTouchPlay();
  const phase = useGame((s) => s.phase);
  const blast = useGame((s) => s.blast);
  const shield = useGame((s) => s.shield);
  const dash = useGame((s) => s.dash);

  useEffect(() => {
    if (phase !== "playing") {
      sim.touchMX = 0;
      sim.touchMY = 0;
      sim.touchLX = 0;
      sim.touchLY = 0;
    }
  }, [phase]);

  if (!touch || phase !== "playing") return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <Stick
        side="left"
        label="이동"
        onValue={(x, y) => {
          sim.touchMX = x;
          sim.touchMY = -y;
        }}
      />
      <Stick
        side="right"
        label="시선"
        onValue={(x, y) => {
          sim.touchLX = x;
          sim.touchLY = y;
        }}
      />
      <div className="pointer-events-auto absolute bottom-[11rem] left-1/2 flex -translate-x-1/2 gap-1.5">
        <button type="button" className="h-11 min-w-14 rounded-xl bg-accent px-2 text-[13px] font-semibold text-ink shadow-panel active:scale-95" onClick={() => useBlast()}>
          공격 {blast}
        </button>
        <button type="button" className="h-11 min-w-14 rounded-xl bg-cream px-2 text-[13px] font-semibold text-ink shadow-panel active:scale-95" onClick={() => useShield()}>
          무적 {shield}
        </button>
        <button type="button" className="h-11 min-w-14 rounded-xl bg-coral px-2 text-[13px] font-semibold text-ink shadow-panel active:scale-95" onClick={() => useDash()}>
          대시 {dash}
        </button>
      </div>
    </div>
  );
}
