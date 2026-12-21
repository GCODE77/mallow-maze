import { RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useGame } from "./store";

// 새 버전 알림 배너.
// 배포된 version.json이 지금 실행 중인 빌드(__APP_VERSION__)와 다르면 하단에 띄운다.
// 1분마다 + 앱으로 돌아올 때(visibilitychange) 확인한다.
// 플레이 중에는 조이스틱을 가리지 않도록 메뉴·일시정지 등 플레이가 아닐 때만 보인다.
export function UpdateBanner() {
  const phase = useGame((s) => s.phase);
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const dismissed = useRef<string | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: unknown };
        const v = typeof data.version === "string" ? data.version : null;
        if (alive && v && v !== __APP_VERSION__ && v !== dismissed.current) {
          setNewVersion(v);
        }
      } catch {
        // 오프라인 등 — 다음 확인 때 다시 시도한다.
      }
    };
    void check();
    const id = window.setInterval(() => void check(), 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!newVersion || phase === "playing") return null;

  const reload = () => {
    // ?v=를 붙여 캐시된 옛 index.html이 아닌 새 버전을 받게 한다.
    const url = new URL(window.location.href);
    url.searchParams.set("v", newVersion);
    window.location.assign(url.toString());
  };

  return (
    <div
      role="status"
      className="absolute inset-x-3 z-50 flex items-center gap-2 rounded-2xl border border-border bg-ink-2/95 py-2 pl-4 pr-2 shadow-panel"
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-cream">
        새 버전이 있어요
      </p>
      <button
        type="button"
        onClick={reload}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-ink active:scale-95"
      >
        <RefreshCw className="size-4" aria-hidden />
        새로고침
      </button>
      <button
        type="button"
        aria-label="새 버전 알림 닫기"
        onClick={() => {
          dismissed.current = newVersion;
          setNewVersion(null);
        }}
        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-cream-dim active:scale-95"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}
