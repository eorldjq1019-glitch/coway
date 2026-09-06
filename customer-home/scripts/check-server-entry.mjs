import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");

console.log("🔍 [check-server-entry] node --experimental-strip-types 로 api/index.ts import 진입 검사 시도...");

const env = {
  ...process.env,
  NODE_ENV: "production",
  JWT_SECRET: "dummy_jwt_secret_must_be_32_characters_long_min!!",
};
delete env.FIREBASE_SERVICE_ACCOUNT_JSON;

const proc = spawnSync(
  process.execPath,
  ["--experimental-strip-types", "-e", "import('./api/index.ts')"],
  {
    cwd: baseDir,
    env,
    encoding: "utf-8",
  }
);

if (proc.status === 0) {
  console.log("✅ [check-server-entry] PASS: 서버 진입 import 성공");
  process.exit(0);
} else {
  console.error("❌ [check-server-entry] FAIL: 서버 진입 import 실패 (출력):");
  console.error(proc.stderr || proc.stdout);
  process.exit(proc.status || 1);
}
