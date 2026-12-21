import { Clock, Lightbulb, Map, MousePointer2, Move, RotateCcw, Star, Trophy, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { playClick, setMuted } from "./audio";
import { DIFFICULTY, SENSITIVITY, loadBestFloor, loadBestScore, saveMuted, type Difficulty, type Sensitivity } from "./persist";
import { backToMenu, nextFloor, restartRun, resumeRun, setDifficulty, setSensitivity, sim, startRun } from "./runtime";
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

function SensitivityPicker() {
  const sensitivity = useGame((s) => s.sensitivity);
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-cream-dim uppercase">컨트롤 감도</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="컨트롤 감도 선택">
        {(Object.keys(SENSITIVITY) as Sensitivity[]).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={sensitivity === v}
            onClick={() => {
              playClick();
              setSensitivity(v);
            }}
            className={`rounded-xl border px-2 py-2 text-sm font-semibold transition-colors ${
              sensitivity === v
                ? "border-accent bg-accent/20 text-cream"
                : "border-border bg-ink text-cream-dim hover:bg-ink-3"
            }`}
          >
            {SENSITIVITY[v].label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-cream-dim">기본은 낮음이라 시선이 천천히 돌아 덜 어지러워요.</p>
    </div>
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
  const difficulty = useGame((s) => s.difficulty);
  const lastStars = useGame((s) => s.lastStars);
  const lastBonus = useGame((s) => s.lastBonus);
  const lastFloorTime = useGame((s) => s.lastFloorTime);
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
    useGame.getState().setMuted(next);
  };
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
          <div className="mt-5">
            <SensitivityPicker />
          </div>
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
                restartRun();
                tryLock(canvasEl);
              }}
            >
              <RotateCcw className="mr-1.5 size-4" /> 처음부터
            </GhostButton>
            <GhostButton
              onClick={() => {
                playClick();
                backToMenu();
              }}
            >
              메뉴
            </GhostButton>
            <GhostButton onClick={toggleMute}>
              {muted ? <VolumeX className="mr-1.5 size-4" /> : <Volume2 className="mr-1.5 size-4" />}
              {muted ? "소리 켜기" : "소리 끄기"}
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
          <div className="mt-3 flex items-center gap-1" aria-label={`별 ${lastStars}개`}>
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`size-7 ${n <= lastStars ? "fill-sand text-sand" : "text-cream-dim/40"}`}
              />
            ))}
            <span className="ml-2 text-sm text-cream-dim">
              {formatTime(lastFloorTime)} 클리어 · 시간 보너스 +{lastBonus}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-cream-dim">
            다음 층은 더 크고, 추격자는 더 빨라집니다. 하트 1개와 힌트 1개를 회복하고 가요.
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
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-cream">하트가 다 닳았어요</h2>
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
      <div className="overlay-card max-h-[calc(100dvh-7rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-ink-2/95 p-5 shadow-panel sm:max-h-none sm:p-8">
        <p className="text-xs font-medium tracking-[0.18em] text-accent uppercase">추격 미로</p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-cream sm:text-5xl">
          Mallow Maze
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-cream-dim sm:text-base">
          1층부터 산호 젤리가 쫓아옵니다. 민트는 기절 공격, 크림은 무적, 산호는 돌진 대시. 층이 오를수록 미로와 추격자가 거칠어져요. 걷면 조용하고, 달리면 소리가 납니다.
        </p>

        <div className="mt-5 rounded-xl border border-border bg-ink p-4">
          <p className="text-sm font-medium text-cream">목표: 하트가 다 닳기 전에 민트 포탈로 탈출하기</p>
          <p className="mt-1 text-xs leading-relaxed text-cream-dim">
            젤리에게 닿으면 하트 1개가 줄고 잠깐 무적이 돼요. 층을 깨면 하트 1개가 회복돼요. 막히면 힌트로 포탈 길을 잠깐 볼 수 있어요.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-3 px-2.5 py-1.5 text-cream">
              <Trophy className="size-3.5 text-sand" /> 최고 점수 {bestScore ?? "-"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-3 px-2.5 py-1.5 text-cream">
              <Map className="size-3.5 text-accent" /> 최고 층 {bestFloor || "-"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-3 px-2.5 py-1.5 text-cream">
              <Lightbulb className="size-3.5 text-sand" /> 힌트 {DIFFICULTY[difficulty].hints}개
            </span>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs font-medium tracking-wide text-cream-dim uppercase">난이도</p>
          <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="난이도 선택">
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={difficulty === d}
                onClick={() => {
                  playClick();
                  setDifficulty(d);
                }}
                className={`rounded-xl border px-2 py-2.5 text-left transition-colors ${
                  difficulty === d
                    ? "border-accent bg-accent/20 text-cream"
                    : "border-border bg-ink text-cream-dim hover:bg-ink-3"
                }`}
              >
                <span className="block text-sm font-semibold">{DIFFICULTY[d].label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug">{DIFFICULTY[d].desc}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <SensitivityPicker />
        </div>

        <ul className="mt-5 space-y-2.5 text-sm text-cream">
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
              {touchPlay ? "버튼으로 공격 · 무적 · 대시 · 힌트" : "F 공격 · Q 무적 · E 대시 · H 힌트"}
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
            aria-label={muted ? "소리 켜기" : "소리 끄기"}
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-ink-2 px-4 text-sm font-medium text-cream hover:bg-ink-3"
            onClick={toggleMute}
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            {muted ? "소리 꺼짐" : "소리 켜짐"}
          </button>
        </div>
      </div>
    </div>
  );
}

export { tryLock };
