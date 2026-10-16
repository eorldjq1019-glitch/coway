import "dotenv/config";
import { Redis } from "@upstash/redis";

export const KNOWN_TAGS = [
  "reviews",
  "categories",
  "banners",
  "sysconf",
  "product",
  "growth",
];

export async function flushPublicCache(options = {}) {
  const apply = Boolean(options.apply);
  const url = options.url || process.env.UPSTASH_REDIS_REST_URL;
  const token = options.token || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn("⚠️ Redis credentials missing (UPSTASH_REDIS_REST_URL / TOKEN).");
    return { targetKeys: [], deletedCount: 0, preview: !apply };
  }

  const redis = options.redis || new Redis({ url, token });
  const keysToDelete = new Set();

  // 1. catalog:v1
  keysToDelete.add("catalog:v1");

  // 2. Member keys from known index sets
  for (const tag of KNOWN_TAGS) {
    const indexKey = `pub:v1:index:${tag}`;
    try {
      const members = await redis.smembers(indexKey);
      if (Array.isArray(members)) {
        for (const m of members) {
          if (typeof m === "string") {
            keysToDelete.add(`pub:v1:${m}`);
          }
        }
      }
      keysToDelete.add(indexKey);
    } catch {
      // Non-blocking lookup
    }
  }

  const targetList = Array.from(keysToDelete);
  let deletedCount = 0;

  if (apply) {
    if (targetList.length > 0) {
      const results = await Promise.allSettled(targetList.map((k) => redis.del(k)));
      deletedCount = results.filter((r) => r.status === "fulfilled" && Number(r.value) > 0).length;
      if (deletedCount === 0 && targetList.length > 0) {
        // Fallback for mock or multi-del returning non-count
        deletedCount = results.filter((r) => r.status === "fulfilled").length;
      }
    }
    console.log(`[flush-public-cache] 지운 키 수: ${deletedCount} (대상: ${targetList.length})`);
  } else {
    console.log(`[flush-public-cache] 미리보기: ${targetList.length}개 키 삭제 예정 (--apply 옵션 필요)`);
    for (const k of targetList) {
      console.log(`  - ${k}`);
    }
  }

  return { targetKeys: targetList, deletedCount: apply ? deletedCount : 0, preview: !apply };
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("flush-public-cache.mjs") ||
    import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}`);

if (isDirectRun) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node scripts/flush-public-cache.mjs [--apply]");
    console.log("  --apply   실제 Redis 공개 캐시 키 삭제 (지정하지 않으면 미리보기만 수행)");
    console.log("  --help    도움말 출력");
    process.exit(0);
  }

  const apply = args.includes("--apply");
  flushPublicCache({ apply })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[flush-public-cache] 실패:", err);
      process.exit(1);
    });
}
