import { Clock, Map, MousePointer2, Move, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import { playClick, setMuted } from "./audio";
import { loadBestFloor, loadBestScore } from "./persist";
import { backToMenu, nextFloor, restartRun, resumeRun, sim, startRun } from "./runtime";
import { useGame } from "./store";
import { isTouchPlay } from "./TouchControls";

function formatTime(t: number) {
  const tenths = Math.floor(Math.max(0, t) * 10);
  const m = Math.floor(tenths / 600);
  const s = (tenths % 600) / 10;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function Kbd({ children }: { children: string }) {
  return (
    <span className="inline-flex min-w-7 items-center justify-center rounded-sm border border-border bg-ink-3 px-1.5 py-0.5 font-mono text-[11px] font-medium text-cream">
      {children}
    </span>
  );
}

function PrimaryButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-12 min-w-44 items-center justify-center rounded-xl bg-cream px-6 text-sm font-medium text-ink transition-transform duration-150 hover:bg-sand active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function GhostButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-ink-2 px-5 text-sm font-medium text-cream transition-transform duration-150 hover:bg-ink-3 active:scale-[0.98]"
    >
      {children}
    </button>
  );
}

function tryLock(el: HTMLElement | null) {
  if (!el || isTouchPlay()) return;
  const req = el.requestPointerLock as (opts?: { unadjustedMovement?: boolean }) => Promise<void> | void;
  try {
    const result = req.call(el, { unadjustedMovement: true });
    if (result && typeof (result as Promise<void>).catch === "function") {
      void (result as Promise<void>).catch(() => {
        el.requestPointerLock();
      });
    }
  } catch {
    /* pointer lock is desktop-only */
  }
}

export function Overlays({ canvasEl }: { canvasEl: HTMLElement | null }) {
  const phase = useGame((s) => s.phase);
  const time = useGame((s) => s.time);
  const score = useGame((s) => s.score);
  const floor = useGame((s) => s.floor);
  const bestScore = useGame((s) => s.bestScore) ?? loadBestScore();
  const bestFloor = useGame((s) => s.bestFloor) || loadBestFloor();
  const muted = useGame((s) => s.muted);
  const touchPlay = useGame((s) => s.touchPlay);

  if (phase === "playing") {
    if (touchPlay) return null;
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-4">
        <p className="rounded-lg border border-border bg-ink/70 px-3 py-1.5 text-xs text-cream-dim">
          {sim.locked ? "Esc 로 일시정지" : "화면을 클릭하면 시선을 돌릴 수 있어요"}
        </p>
      </div>
    );
  }

  if (phase === "paused") {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/70 px-5">
        <div className="overlay-card w-full max-w-md rounded-2xl border border-border bg-ink-2 p-6 shadow-panel sm:p-8">
          <p className="text-xs font-medium tracking-wide text-cream-dim uppercase">일시정지</p>
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-cream">잠깐 쉬어 가요</h2>
          <p className="mt-2 text-sm leading-relaxed text-cream-dim">
            추격자는 잠깐 멈춥니다. 벽은 그대로 단단해요.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton
              onClick={() => {
                playClick();
                resumeRun();
                tryLock(canvasEl);
              }}
            >
              이어하기
            </PrimaryButton>
            <GhostButton
              onClick={() => {
                playClick();
                backToMenu();
              }}
            >
              메뉴
            </GhostButton>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "cleared") {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/74 px-5">
        <div className="overlay-card w-full max-w-md rounded-2xl border border-border bg-ink-2 p-6 shadow-panel sm:p-8">
          <p className="text-xs font-medium tracking-wide text-accent uppercase">{floor}층 탈출</p>
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-cream">포탈을 뚫었어요</h2>
          <p className="mt-2 text-sm leading-relaxed text-cream-dim">
            다음 층은 더 크고, 추격자는 더 빨라집니다. 아이템은 그대로 들고 가요.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-ink p-4">
              <dt className="flex items-center gap-1.5 text-xs text-cream-dim">
                <Clock className="size-3.5" /> 시간
              </dt>
              <dd className="mt-1 font-mono text-xl tabular-nums text-cream">{formatTime(time)}</dd>
            </div>
            <div className="rounded-xl border border-border bg-ink p-4">
              <dt className="flex items-center gap-1.5 text-xs text-cream-dim">
                <Trophy className="size-3.5" /> 점수
              </dt>
              <dd className="mt-1 font-mono text-xl tabular-nums text-cream">{score}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton
              onClick={() => {
                playClick();
                nextFloor();
                tryLock(canvasEl);
              }}
            >
              다음 층
            </PrimaryButton>
            <GhostButton
              onClick={() => {
                playClick();
                backToMenu();
              }}
            >
              메뉴
            </GhostButton>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "caught") {
    const freshBest = score > 0 && bestScore != null && score >= bestScore;
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/74 px-5">
        <div className="overlay-card w-full max-w-md rounded-2xl border border-border bg-ink-2 p-6 shadow-panel sm:p-8">
          <p className="text-xs font-medium tracking-wide text-coral uppercase">붙잡힘</p>
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-cream">젤리가 따라잡았어요</h2>
          <p className="mt-2 text-sm leading-relaxed text-cream-dim">
            {Math.max(0, floor - 1)}층을 빠져나왔습니다. 민트는 기절, 크림은 무적, 산호는 대시입니다.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-ink p-4">
              <dt className="text-xs text-cream-dim">점수</dt>
              <dd className="mt-1 font-mono text-xl tabular-nums text-cream">
                {score}
                {freshBest ? <span className="ml-2 text-xs text-accent">신기록</span> : null}
              </dd>
            </div>
            <div className="rounded-xl border border-border bg-ink p-4">
              <dt className="text-xs text-cream-dim">최고 층</dt>
              <dd className="mt-1 font-mono text-xl tabular-nums text-cream">{Math.max(bestFloor, Math.max(0, floor - 1))}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton
              onClick={() => {
                playClick();
                restartRun();
                tryLock(canvasEl);
              }}
            >
              다시 도망
            </PrimaryButton>
            <GhostButton
              onClick={() => {
                playClick();
                backToMenu();
              }}
            >
              메뉴
            </GhostButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-ink/55 px-5 pb-8 pt-16 sm:items-center sm:pb-0">
      <div className="overlay-card w-full max-w-lg rounded-2xl border border-border bg-ink-2/95 p-6 shadow-panel sm:p-8">
        <p className="text-xs font-medium tracking-[0.18em] text-accent uppercase">추격 미로</p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-cream sm:text-5xl">
          Mallow Maze
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-cream-dim sm:text-base">
          1층부터 산호 젤리가 쫓아옵니다. 민트는 기절 공격, 크림은 무적, 산호는 돌진 대시. 층이 오를수록 미로와 추격자가 거칠어져요. 걷면 조용하고, 달리면 소리가 납니다.
        </p>

        <ul className="mt-6 space-y-2.5 text-sm text-cream">
          {touchPlay ? (
            <>
              <li className="flex items-center gap-3">
                <Move className="size-4 text-accent" />
                <span className="text-cream-dim">왼쪽 스틱으로 걷기</span>
              </li>
              <li className="flex items-center gap-3">
                <MousePointer2 className="size-4 text-accent" />
                <span className="text-cream-dim">오른쪽 스틱으로 둘러보기</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-3">
                <span className="flex gap-1">
                  <Kbd>W</Kbd>
                  <Kbd>A</Kbd>
                  <Kbd>S</Kbd>
                  <Kbd>D</Kbd>
                </span>
                <span className="text-cream-dim">이동 · Shift 는 시끄러움</span>
              </li>
              <li className="flex items-center gap-3">
                <MousePointer2 className="size-4 text-accent" />
                <span className="text-cream-dim">마우스 시점 · Esc 일시정지</span>
              </li>
            </>
          )}
          <li className="flex items-center gap-3">
            <Map className="size-4 text-accent" />
            <span className="text-cream-dim">
              {touchPlay ? "가운데 버튼으로 공격 · 무적 · 대시" : "F 공격 · Q 무적 · E 대시"}
            </span>
          </li>
        </ul>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <PrimaryButton
            onClick={() => {
              playClick();
              setMuted(muted);
              startRun();
              tryLock(canvasEl);
            }}
          >
            도망 시작
          </PrimaryButton>
          <button
            type="button"
            className="text-sm text-cream-dim underline-offset-4 hover:text-cream hover:underline"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              useGame.getState().setMuted(next);
            }}
          >
            {muted ? "소리 꺼짐" : "소리 켜짐"}
          </button>
        </div>
      </div>
    </div>
  );
}

export { tryLock };
