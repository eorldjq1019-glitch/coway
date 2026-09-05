import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const fontsDestDir = path.join(rootDir, "client/public/fonts");

if (!fs.existsSync(fontsDestDir)) {
  fs.mkdirSync(fontsDestDir, { recursive: true });
}

// 1. Pretendard Variable
const pretendardSrc = path.join(rootDir, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2");
const pretendardDest = path.join(fontsDestDir, "PretendardVariable.woff2");
if (fs.existsSync(pretendardSrc)) {
  fs.copyFileSync(pretendardSrc, pretendardDest);
  console.log("✅ Copied PretendardVariable.woff2 to client/public/fonts");
} else if (fs.existsSync(pretendardDest)) {
  console.warn("⚠️ Pretendard source not found, using committed copy in client/public/fonts");
} else {
  console.error("❌ Pretendard source and copy not found:", pretendardSrc);
}

// 2. Plus Jakarta Sans Latin 600
const jakartaSrc = path.join(rootDir, "node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2");
const jakartaDest = path.join(fontsDestDir, "plus-jakarta-sans-latin-600-normal.woff2");
if (fs.existsSync(jakartaSrc)) {
  fs.copyFileSync(jakartaSrc, jakartaDest);
  console.log("✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts");
} else if (fs.existsSync(jakartaDest)) {
  console.warn("⚠️ Plus Jakarta Sans source not found, using committed copy in client/public/fonts");
} else {
  console.error("❌ Plus Jakarta Sans source and copy not found:", jakartaSrc);
}

// 3. Clean up legacy ChosunGu if present
const chosunGuDir = path.join(fontsDestDir, "ChosunGu");
if (fs.existsSync(chosunGuDir)) {
  fs.rmSync(chosunGuDir, { recursive: true, force: true });
  console.log("🧹 Removed legacy ChosunGu font directory");
}
