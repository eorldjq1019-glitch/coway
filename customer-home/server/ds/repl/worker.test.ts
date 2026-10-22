import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { replicatePath, type CollectionPolicy, type ReplicateDeps } from "./worker.js";
import type { PgPool, PgClient } from "./pgSink.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dsPolicy = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../../scripts/db/ds-policy.json"), "utf8")
);

describe("ds.repl.worker (단위)", () => {
  const basePolicy: Record<string, CollectionPolicy> = {
    users: { copy: "full", excludeFields: ["mfa"] },
    "activities(하위)": { copy: "full" },
    "sessions(하위)": { copy: "exclude" },
  };

  const makeFakePool = (queryFn?: (text: string, values?: readonly unknown[]) => Promise<{ rows: unknown[]; rowCount?: number | null }>): PgPool => {
    const q = queryFn ?? (async (text: string) => {
      if (text.includes("fs.meta")) {
        return { rows: [{ value: { n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null } }] };
      }
      return { rows: [] };
    });
    return {
      connect: async () => ({
        query: q as PgClient["query"],
        release: () => {},
      }),
    };
  };

  const makeFakeDeps = (overrides?: Partial<ReplicateDeps>): ReplicateDeps => ({
    db: {
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({ name: "test" }),
          createTime: { seconds: 1, nanoseconds: 0 },
          updateTime: { seconds: 1, nanoseconds: 1000 },
          readTime: { seconds: 1, nanoseconds: 1000 },
        }),
      }),
    },
    pg: makeFakePool(),
    policy: basePolicy,
    alert: () => {},
    ...overrides,
  });

  it("경로 변형 및 정책 판정 검증", async () => {
    const deps = makeFakeDeps();
    expect((await replicatePath("a/b/c", deps)).result).toBe("ignored_path");
    expect((await replicatePath("a//b", deps)).result).toBe("ignored_path");
    expect((await replicatePath("/users/u1", deps)).result).toBe("ignored_path");
    expect((await replicatePath("users/u1/sessions/s1", deps)).result).toBe("excluded");

    // 정책에 없는 컬렉션 -> unknown_collection
    const unknownRes = await replicatePath("unknownCol/id1", deps);
    expect(unknownRes.result).toBe("unknown_collection");
  });

  it("실제 ds-policy.json 로드하여 정책 분기 검증", async () => {
    const deps = makeFakeDeps({ policy: dsPolicy as Record<string, CollectionPolicy> });
    expect((await replicatePath("users/u1/sessions/s1", deps)).result).toBe("excluded");
    expect((await replicatePath("consultationRequests/c1/activities/a1", deps)).result).toBe("applied_live");
  });

  it("재조회 및 읽기 1회 보장, 읽기 예외 시 싱크 미호출", async () => {
    let readCount = 0;
    const db = {
      doc: () => ({
        get: async () => {
          readCount++;
          return {
            exists: true,
            data: () => ({ name: "live_db" }),
            createTime: { seconds: 1, nanoseconds: 0 },
            updateTime: { seconds: 2, nanoseconds: 0 },
            readTime: { seconds: 2, nanoseconds: 0 },
          };
        },
      }),
    };
    const deps = makeFakeDeps({ db });
    const res = await replicatePath("users/u1", deps);
    expect(res.result).toBe("applied_live");
    expect(readCount).toBe(1);

    const failingDb = { doc: () => ({ get: async () => { throw new Error("FS_READ_FAIL"); } }) };
    await expect(replicatePath("users/u1", makeFakeDeps({ db: failingDb }))).rejects.toThrow("FS_READ_FAIL");
  });

  it("users 컬렉션 mfa 필드 제외 확인", async () => {
    let capturedData: unknown = null;
    const pg = makeFakePool(async (text: string, values?: readonly unknown[]) => {
      if (text.includes("fs.meta")) {
        return { rows: [{ value: { n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null } }] };
      }
      if (text.includes("INSERT INTO fs.docs")) {
        capturedData = JSON.parse(values?.[4] as string);
      }
      return { rows: [] };
    });
    const db = {
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({ name: "Alice", mfa: { secret: "xyz" } }),
          createTime: { seconds: 1, nanoseconds: 0 },
          updateTime: { seconds: 1, nanoseconds: 0 },
          readTime: { seconds: 1, nanoseconds: 0 },
        }),
      }),
    };
    await replicatePath("users/u1", makeFakeDeps({ db, pg }));
    expect(capturedData).toEqual({ name: "Alice" });
  });

  it("순서·중복·지연 시 최종 상태가 항상 가장 큰 버전", async () => {
    const inMemStore: { v: number; deleted: boolean } = { v: 0, deleted: false };
    const runSequence = async (versions: { v: number; del?: boolean }[]) => {
      for (const { v, del } of versions) {
        const snap = {
          exists: !del,
          data: () => ({ val: v }),
          createTime: { seconds: 1, nanoseconds: 0 },
          updateTime: { seconds: v, nanoseconds: 0 },
          readTime: { seconds: v, nanoseconds: 0 },
        };
        const db = { doc: () => ({ get: async () => snap }) };
        const pg = makeFakePool(async (text: string) => {
          if (text.includes("fs.meta")) {
            return { rows: [{ value: { n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null } }] };
          }
          if (text.startsWith("DELETE FROM fs.docs")) {
            inMemStore.v = v;
            inMemStore.deleted = true;
            return { rows: [] };
          }
          if (text.includes("SELECT") && text.includes("FROM fs.docs")) {
            if (inMemStore.v > 0 && !inMemStore.deleted) {
              return { rows: [{ collection: "users", parent_path: "", id: "u1", data: { val: inMemStore.v }, doc_hash: `h${inMemStore.v}`, src_n: 1, src_us: inMemStore.v * 1_000_000 }] };
            }
            return { rows: [] };
          }
          if (text.includes("FROM ds.tombstones")) {
            if (inMemStore.deleted) return { rows: [{ tomb_n: 1, tomb_us: inMemStore.v * 1_000_000 }] };
            return { rows: [] };
          }
          if (text.includes("INSERT INTO fs.docs")) {
            inMemStore.v = v;
            inMemStore.deleted = false;
          }
          return { rows: [] };
        });
        await replicatePath("users/u1", makeFakeDeps({ db, pg }));
      }
    };

    inMemStore.v = 0;
    await runSequence([{ v: 1 }, { v: 2 }, { v: 3 }]);
    expect(inMemStore.v).toBe(3);

    inMemStore.v = 0;
    await runSequence([{ v: 3 }, { v: 2 }, { v: 1 }]);
    expect(inMemStore.v).toBe(3);

    inMemStore.v = 0;
    await runSequence([{ v: 3 }, { v: 4, del: true }, { v: 1 }]);
    expect(inMemStore.v).toBe(4);
    expect(inMemStore.deleted).toBe(true);
  });
});
