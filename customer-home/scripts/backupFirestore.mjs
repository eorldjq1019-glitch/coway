import dotenv from "dotenv";
import firestorePkg from "@google-cloud/firestore";

const { v1 } = firestorePkg;

// `.env` 및 `.env.local` 환경변수 로드
dotenv.config();
dotenv.config({ path: ".env.local" });

async function runBackup() {
  const bucket = process.env.FIRESTORE_BACKUP_BUCKET?.trim();

  if (!bucket) {
    console.error(
      "❌ [ERROR] FIRESTORE_BACKUP_BUCKET 환경변수가 설정되지 않았습니다.\n" +
        "Firestore 정기 백업을 실행하려면 .env 또는 .env.local에 FIRESTORE_BACKUP_BUCKET=gs://<bucket-name> 형식으로 설정해야 합니다."
    );
    process.exit(1);
  }

  let credentials;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      credentials = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch (err) {
      console.error(
        "❌ [ERROR] FIREBASE_SERVICE_ACCOUNT_JSON 파싱 실패:",
        err.message
      );
      process.exit(1);
    }
  }

  const projectId =
    credentials?.project_id ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID;

  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not configured");
  }

  const clientOptions = {};
  if (credentials) {
    clientOptions.credentials = credentials;
    clientOptions.projectId = projectId;
  } else if (projectId) {
    clientOptions.projectId = projectId;
  }

  const client = new v1.FirestoreAdminClient(clientOptions);

  const formattedBucket = bucket.startsWith("gs://") ? bucket : `gs://${bucket}`;
  const databaseName = client.databasePath(projectId, "(default)");

  console.log(`🚀 Firestore 백업 요청 시작...`);
  console.log(` - 프로젝트 ID: ${projectId}`);
  console.log(` - 대상 GCS 버킷: ${formattedBucket}`);

  try {
    const [operation] = await client.exportDocuments({
      name: databaseName,
      outputUriPrefix: formattedBucket,
      collectionIds: [],
    });

    console.log(`⏳ 백업 오퍼레이션 시작됨: ${operation.name}`);
    console.log(`작업 완료를 기다리는 중...`);

    const [response] = await operation.promise();
    console.log(`✅ Firestore 백업 완료!`);
    console.log(` - 결과 경로: ${response.outputUriPrefix}`);

    // system_meta/backups 메타 문서에 최종 백업 시각 기록
    try {
      const { Firestore } = firestorePkg;
      const db = new Firestore(clientOptions);
      await db.collection("system_meta").doc("backups").set({
        lastBackupAt: new Date(),
        status: "success",
        outputUri: response.outputUriPrefix,
      }, { merge: true });
      console.log(` - 메타데이터 기록 완료: system_meta/backups`);
    } catch (e) {
      console.warn(`[WARN] system_meta/backups 기록 실패:`, e.message);
    }
  } catch (error) {
    console.error("❌ [ERROR] Firestore 백업 실행 중 오류 발생:", error);
    process.exit(1);
  }
}

runBackup();
