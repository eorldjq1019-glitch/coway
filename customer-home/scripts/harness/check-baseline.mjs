import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../..");
const baselinePath = path.join(__dirname, "line-limit-baseline.json");

if (!fs.existsSync(baselinePath)) {
  console.error("line-limit-baseline.json이 존재하지 않습니다.");
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
} catch (err) {
  console.error("JSON 파싱 실패:", err.message);
  process.exit(1);
}

if (!Array.isArray(data.files) || data.files.length < 20) {
  console.error("files 배열이 20개 이상이어야 합니다. 현재: " + (data.files?.length ?? 0));
  process.exit(1);
}

for (const entry of data.files) {
  if (!entry.path || typeof entry.lines !== "number") {
    console.error("잘못된 엔트리 형식:", entry);
    process.exit(1);
  }
  if (entry.path.includes("\\")) {
    console.error("경로에 '\\'가 포함되어 있습니다 (/만 허용): " + entry.path);
    process.exit(1);
  }
  const fullPath = path.join(baseDir, entry.path);
  if (!fs.existsSync(fullPath)) {
    console.error("실제 파일이 존재하지 않습니다: " + entry.path);
    process.exit(1);
  }
}

console.log("PASS: line-limit-baseline.json (" + data.files.length + "개 파일 검증 완료)");
process.exit(0);
