import { S3Client, ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";
import {
  parseArgs,
  isDeletablePrefix,
  shortenSensitiveKey,
  formatDeleteFailure,
  SENSITIVE_PREFIXES,
} from "./r2SensitivePlan.mjs";

const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
} = process.env;

const parsed = parseArgs(process.argv.slice(2), R2_BUCKET_NAME);

if (parsed.help) {
  console.log(`사용법: node scripts/r2-list-sensitive-objects.mjs [옵션]
옵션:
  --help, -h                  사용법 출력 후 종료 (R2 접속 없음)
  --show-keys                 키 목록 축약 출력 (접두사/…/<마지막 8자>, 최대 50개)
  --delete                    민감 객체 삭제 실행 (auditLogs 제외)
  --confirm-bucket <버킷이름> 삭제 대상 버킷 이름 일치 확인 (필수)
  --bucket <버킷이름>         대상 버킷 이름 지정 (기본값: R2_BUCKET_NAME)`);
  process.exit(0);
}

if (parsed.isDelete && !parsed.canDelete) {
  console.error(`❌ 삭제 거부: ${parsed.deleteError}`);
  process.exit(2);
}

const bucket = parsed.bucket || R2_BUCKET_NAME;
const missing = [];
if (!R2_ACCOUNT_ID) missing.push("R2_ACCOUNT_ID");
if (!R2_ACCESS_KEY_ID) missing.push("R2_ACCESS_KEY_ID");
if (!R2_SECRET_ACCESS_KEY) missing.push("R2_SECRET_ACCESS_KEY");
if (!bucket) missing.push("R2_BUCKET_NAME");

if (missing.length > 0) {
  console.error(`❌ R2 자격증명 누락: ${missing.join(", ")}`);
  process.exit(1);
}

const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

async function listAllObjects(prefix) {
  let continuationToken = undefined;
  const allObjects = [];
  do {
    const res = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      })
    );
    if (res.Contents && res.Contents.length > 0) {
      allObjects.push(...res.Contents);
    }
    continuationToken = res.NextContinuationToken;
  } while (continuationToken);
  return allObjects;
}

async function main() {
  const summary = {
    bucket,
    timestamp: new Date().toISOString(),
    isDelete: parsed.canDelete,
    prefixes: {},
    deleted: parsed.canDelete ? { success: 0, failed: 0, errors: [] } : null,
  };

  for (const prefix of SENSITIVE_PREFIXES) {
    const objects = await listAllObjects(prefix);
    let totalBytes = 0;
    let oldest = null;
    let newest = null;
    const sampleKeys = [];

    for (const obj of objects) {
      if (!obj.Key) continue;
      totalBytes += obj.Size || 0;
      if (obj.LastModified) {
        const d = obj.LastModified.toISOString();
        if (!oldest || d < oldest) oldest = d;
        if (!newest || d > newest) newest = d;
      }
      if (sampleKeys.length < 50) {
        sampleKeys.push(obj.Key);
      }
    }

    const prefixEntry = {
      count: objects.length,
      totalBytes,
      oldestDate: oldest,
      newestDate: newest,
    };
    if (parsed.showKeys) {
      prefixEntry.sampleKeys = sampleKeys.map((k) => shortenSensitiveKey(k, prefix));
    }
    summary.prefixes[prefix] = prefixEntry;

    if (parsed.canDelete && isDeletablePrefix(prefix)) {
      for (const obj of objects) {
        if (!obj.Key) continue;
        try {
          await s3Client.send(
            new DeleteObjectCommand({ Bucket: bucket, Key: obj.Key })
          );
          summary.deleted.success++;
        } catch (err) {
          summary.deleted.failed++;
          if (summary.deleted.errors.length < 20) {
            summary.deleted.errors.push(
              formatDeleteFailure(obj.Key, prefix, err)
            );
          }
        }
      }
    }
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error("❌ 실행 실패:", err);
  process.exit(1);
});
