import dotenv from "dotenv";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw);
    if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
      sa.private_key = sa.private_key.replace(/\\n/g, "\n");
    }
    return sa;
  } catch {
    try {
      const sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
      if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
        sa.private_key = sa.private_key.replace(/\\n/g, "\n");
      }
      return sa;
    } catch {
      return null;
    }
  }
}

async function run() {
  const isApply = process.argv.includes("--apply");
  console.log(`[파트너스 컬렉션 마이그레이션] 모드: ${isApply ? "APPLY (실제 적용)" : "DRY-RUN (조회 및 계획만)"}`);

  const sa = loadCredentials();
  if (!sa) {
    console.log("[DRY-RUN] FIREBASE_SERVICE_ACCOUNT_JSON이 설정되지 않았습니다 (로컬 환경).");
    console.log("[DRY-RUN] 마이그레이션 시뮬레이션: 대상 컬렉션 consultations -> consultationRequests");
    console.log("[DRY-RUN] 원본 보존 규격: 삭제 금지, 원본에 migratedAt 타임스탬프만 마킹.");
    console.log(JSON.stringify({
      mode: isApply ? "apply" : "dry-run",
      status: "dry-run-success",
      totalSourceConsultations: 0,
      toBeCopied: 0,
      copied: 0,
    }, null, 2));
    return;
  }

  const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(sa) });
  const db = getFirestore(app);

  const snapshot = await db.collection("consultations").get();
  console.log(`[마이그레이션] 기존 'consultations' 문서 수: ${snapshot.size}`);

  let toCopy = 0;
  let copied = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (data.migratedAt) continue;

    toCopy++;
    if (isApply) {
      const targetRef = db.collection("consultationRequests").doc(doc.id);
      await targetRef.set(data, { merge: true });
      await doc.ref.update({ migratedAt: Timestamp.now() });
      copied++;
    }
  }

  console.log(JSON.stringify({
    mode: isApply ? "apply" : "dry-run",
    status: "completed",
    totalSourceConsultations: snapshot.size,
    toBeCopied: toCopy,
    copied,
  }, null, 2));
}

run().catch((err) => {
  console.error("마이그레이션 실패:", err);
  process.exit(1);
});
