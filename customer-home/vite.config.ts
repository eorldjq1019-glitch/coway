import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
import { siteUrlPlugin } from "./vite/siteUrlPlugin";
import { manualChunks } from "./vite/chunks";

const plugins = [react(), tailwindcss(), siteUrlPlugin()];

export default defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // 한국어 외 로케일 청크는 초기 preload 대상에서 제외한다.
    // 언어 전환 시 loadLocale()이 동적으로 받아오므로 기능에는 영향이 없고,
    // 한국어 방문자가 쓰지 않는 약 720KB를 초기 전송에서 덜어낸다.
    modulePreload: {
      resolveDependencies: (_url: string, deps: string[]) =>
        deps.filter((dep) => !/\blocale-(?!ko\b)[a-z]{2}\b/.test(dep)),
    },
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, "client", "index.html"),
        ops: path.resolve(import.meta.dirname, "client", "ops-f4zbc3ay.html"),
      },
      output: {
        manualChunks,
      },
    },
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1",
    ],
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
