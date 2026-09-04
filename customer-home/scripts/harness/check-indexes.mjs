import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function loadDefinedIndexes(indexesFilePath) {
  if (!fs.existsSync(indexesFilePath)) {
    throw new Error(`firestore.indexes.json 파일을 찾을 수 없습니다: ${indexesFilePath}`);
  }
  const raw = fs.readFileSync(indexesFilePath, "utf-8");
  const data = JSON.parse(raw);
  return data.indexes || [];
}

export function checkIndexes(baseDir, customIndexesPath) {
  const rootDir = path.resolve(baseDir, "..");
  const indexesPath = customIndexesPath || path.resolve(rootDir, "firestore.indexes.json");
  const definedIndexes = loadDefinedIndexes(indexesPath);

  const serverDir = path.resolve(baseDir, "server");
  const files = [];

  function walk(dir) {
    for (const item of fs.readdirSync(dir)) {
      const full = path.join(dir, item);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (item.endsWith(".ts") && !item.endsWith(".test.ts")) files.push(full);
    }
  }

  if (fs.existsSync(serverDir)) {
    walk(serverDir);
  }

  // Required composite index signatures that must be present in firestore.indexes.json
  const requiredSignatures = [
    { collection: "consultationActivities", fields: ["consultationId", "createdAt"] },
    { collection: "customerNotificationJobs", fields: ["consultationId", "createdAt"] },
    { collection: "installationAssessments", fields: ["consultationId", "createdAt"] },
    { collection: "privacyRequests", fields: ["consultationId", "createdAt"] },
    { collection: "appNotifications", fields: ["targetRole", "isRead", "createdAt"] },
    { collection: "partner_documents", fields: ["partnerId", "uploadedAt"] },
    { collection: "promotionRules", fields: ["active", "createdAt"] },
    { collection: "scheduledPublicationRuns", fields: ["sceneId", "createdAt"] },
    { collection: "privacy_consents", fields: ["referralCode", "ipHash", "createdAt"] },
    { collection: "contentItems", fields: ["locale", "contentType", "published"] },
    { collection: "consultationRequests", fields: ["phone", "createdAt"] },
    { collection: "consultationRequests", fields: ["assigneeId", "createdAt"] },
    { collection: "consultationRequests", fields: ["branchId", "updatedAt"] },
    { collection: "appointments", fields: ["agentId", "status", "scheduledAt"] },
    { collection: "agentAttendances", fields: ["openId", "date"] },
    { collection: "agentAttendances", fields: ["branchId", "date"] },
    { collection: "users", fields: ["role", "branchId"] },
    { collection: "sceneProductOrders", fields: ["status", "sceneId"] },
    { collection: "analytics_events", fields: ["app", "ts"] },
    { collection: "auditLogs", fields: ["actorId", "createdAt"] },
  ];

  const missing = [];

  for (const req of requiredSignatures) {
    const hasMatch = definedIndexes.some((idx) => {
      if (idx.collectionGroup !== req.collection) return false;
      const idxFields = (idx.fields || []).map((f) => f.fieldPath);
      // Check if all required fields are present in the index in order
      return req.fields.every((rf, i) => idxFields[i] === rf);
    });

    if (!hasMatch) {
      missing.push(`${req.collection} -> [${req.fields.join(", ")}]`);
    }
  }

  if (missing.length > 0) {
    return {
      pass: false,
      error: `누락된 복합 인덱스 (${missing.length}건): ${missing.join("; ")}`,
      missing,
    };
  }

  return { pass: true, count: requiredSignatures.length };
}

export function checkIndexesGate(baseDir) {
  try {
    const res = checkIndexes(baseDir);
    if (!res.pass) {
      return {
        name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)",
        pass: false,
        error: res.error,
      };
    }
    return {
      name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)",
      pass: true,
    };
  } catch (err) {
    return {
      name: "복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)",
      pass: false,
      error: err.message,
    };
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const baseDir = path.resolve(__dirname, "../..");
  const result = checkIndexes(baseDir);
  if (result.pass) {
    console.log(`✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 ${result.count}개 필수 인덱스 정의 확인)`);
    process.exit(0);
  } else {
    console.error(`❌ [FAIL] ${result.error}`);
    process.exit(1);
  }
}
