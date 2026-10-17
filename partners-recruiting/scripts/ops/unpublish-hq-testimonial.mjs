import fs from "node:fs";
import dotenv from "dotenv";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const ENV_PATH = "A:/안티그래비티/코웨이/partners-recruiting/.env.local";
const TARGET_IDS = ["FW3V5qs3Q66vTRB1HRd5"];
const COLLECTION_NAME = "contentItems";

function loadServiceAccount() {
  if (fs.existsSync(ENV_PATH)) {
    dotenv.config({ path: ENV_PATH });
  } else {
    dotenv.config();
  }

  let raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw && fs.existsSync(ENV_PATH)) {
    const fileContent = fs.readFileSync(ENV_PATH, "utf-8");
    const lines = fileContent.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("FIREBASE_SERVICE_ACCOUNT_JSON=")) {
        raw = trimmed.slice("FIREBASE_SERVICE_ACCOUNT_JSON=".length).trim();
        break;
      }
    }
  }

  if (!raw) {
    throw new Error(`FIREBASE_SERVICE_ACCOUNT_JSON not found in ${ENV_PATH} or process.env`);
  }

  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1);
  }

  let sa;
  try {
    sa = JSON.parse(raw);
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf-8"));
    } catch (err) {
      throw new Error("Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON as JSON or base64");
    }
  }

  if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
    sa.private_key = sa.private_key.replace(/\\n/g, "\n");
  }

  if (sa.project_id !== "coway-2026") {
    throw new Error(`Invalid project_id: ${sa.project_id} (expected coway-2026)`);
  }

  return sa;
}

async function countPublishedHqTestimonials(db) {
  const snap = await db
    .collection(COLLECTION_NAME)
    .where("contentType", "==", "testimonial")
    .where("published", "==", true)
    .get();

  let count = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    const quote = data.quote || "";
    if (quote.includes("본사")) {
      count++;
    }
  }
  return count;
}

async function main() {
  const isApply = process.argv.includes("--apply");
  console.log(`[후기 비공개 스크립트] 모드: ${isApply ? "APPLY (실제 적용)" : "PREVIEW (미리보기/쓰기 없음)"}`);

  const sa = loadServiceAccount();
  const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(sa) });
  const db = getFirestore(app);

  console.log(`대상 문서 ID 목록: ${JSON.stringify(TARGET_IDS)}`);

  for (const docId of TARGET_IDS) {
    const docRef = db.collection(COLLECTION_NAME).doc(docId);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      console.log(`[SKIP] 문서가 존재하지 않습니다: ${docId}`);
      continue;
    }

    const data = docSnap.data();
    const contentType = data.contentType;
    const quote = data.quote || "";
    const currentPublished = data.published;
    const author = data.name || data.title || "알 수 없음";

    console.log(`[문서 조회] ID: ${docId}, contentType: ${contentType}, 작성자: ${author}, published: ${currentPublished}`);
    console.log(`[후기 내용 요약] ${quote.slice(0, 80)}...`);

    if (contentType !== "testimonial") {
      console.log(`[SKIP] contentType이 'testimonial'이 아닙니다: ${contentType}`);
      continue;
    }

    if (!quote.includes("본사")) {
      console.log(`[SKIP] quote에 '본사'가 포함되어 있지 않습니다.`);
      continue;
    }

    if (!isApply) {
      console.log(`[PREVIEW] 비공개 대상 확인 완료. ID: ${docId}, 현재 published: ${currentPublished} -> 변경 예정: false`);
    } else {
      const before = currentPublished;
      await docRef.update({
        published: false,
        updatedAt: FieldValue.serverTimestamp(),
        unpublishedReason: "owner-2026-10-17-hq-mention",
      });

      const updatedSnap = await docRef.get();
      const updatedData = updatedSnap.data();
      const after = updatedData.published;

      console.log(`[APPLY 완료] 결과:`, JSON.stringify({ id: docId, before, after }, null, 2));
    }
  }

  const remainingHqCount = await countPublishedHqTestimonials(db);
  console.log(`[검증] published 이면서 본사 포함 후기 수: ${remainingHqCount}`);
}

main().catch((err) => {
  console.error("실행 실패:", err.message);
  process.exit(1);
});
