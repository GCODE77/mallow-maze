import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// 배포마다 바뀌는 버전 식별자. GitHub Actions에서는 커밋 SHA, 로컬 빌드는 빌드 시각.
const githubSha = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env?.GITHUB_SHA;
const appVersion = githubSha?.slice(0, 12) ?? `local-${Date.now().toString(36)}`;

// dist/version.json 생성 — 실행 중인 앱이 이 파일을 확인해 새 배포를 감지한다.
function versionJson(): Plugin {
  return {
    name: "version-json",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version: appVersion }),
      });
    },
  };
}

export default defineConfig({
  base: "/mallow-maze/",
  plugins: [react(), tailwindcss(), versionJson()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
