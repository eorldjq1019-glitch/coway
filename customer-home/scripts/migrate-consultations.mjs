import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    console.error("자격증명 없음: FIREBASE_SERVICE_ACCOUNT_JSON 환경변수가 필요합니다.");
    process.exit(2);
  }

  let sa;
  try {
    sa = JSON.parse(raw);
  } catch {
    try {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    } catch (e) {
      console.error("자격증명 없음: 서비스계정 파싱 실패 - " + (e?.message || e));
      process.exit(2);
    }
  }

  if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
    sa.private_key = sa.private_key.replace(/\\n/g, "\n");
  }

  if (!sa.client_email || !sa.private_key) {
    console.error("자격증명 없음: client_email 또는 private_key 누락");
    process.exit(2);
  }

  return sa;
}

async function main() {
  const isApply = process.argv.includes("--apply");
  console.log(`[이관 스크립트] 모드: ${isApply ? "APPLY (실제 복사)" : "DRY-RUN (조회만)"}`);

  let sa;
  try {
    sa = loadCredentials();
  } catch (err) {
    console.error("자격증명 없음:", err.message);
    process.exit(2);
  }

  const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(sa) });
  const db = getFirestore(app);

  const report = {
    mode: isApply ? "apply" : "dry-run",
    timestamp: new Date().toISOString(),
    totalSourceConsultations: 0,
    toBeCopied: 0,
    skippedExisting: 0,
    copiedConsultations: 0,
    copiedActivities: 0,
    errors: [],
  };

  try {
    const sourceSnap = await db.collection("consultations").get();
    report.totalSourceConsultations = sourceSnap.size;
    console.log(`기존 consultations 컬렉션 문서 수: ${sourceSnap.size}`);

    for (const doc of sourceSnap.docs) {
      const docId = doc.id;
      const targetDoc = await db.collection("consultationRequests").doc(docId).get();
      if (targetDoc.exists) {
        report.skippedExisting++;
        continue;
      }

      report.toBeCopied++;
      const data = doc.data();

      if (isApply) {
        let batch = db.batch();
        let opCount = 0;
        const targetRef = db.collection("consultationRequests").doc(docId);
        batch.set(targetRef, data);
        opCount++;

        const activitiesSnap = await doc.ref.collection("activities").get();
        for (const act of activitiesSnap.docs) {
          const actRef = targetRef.collection("activities").doc(act.id);
          batch.set(actRef, act.data());
          opCount++;
          if (opCount >= 450) {
            await batch.commit();
            batch = db.batch();
            opCount = 0;
          }
          report.copiedActivities++;
        }

        if (opCount > 0) {
          await batch.commit();
        }
        report.copiedConsultations++;
      }
    }
  } catch (err) {
    report.errors.push(err instanceof Error ? err.message : String(err));
    console.error("[이관 중 에러]", err);
  }

  const reportPath = path.join(process.cwd(), "scripts/migrate-consultations.report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`[완료] 결과 보고서 기록: ${reportPath}`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error("실행 실패:", err);
  process.exit(1);
});
