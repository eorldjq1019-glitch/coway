import { describe, it, expect, vi, beforeEach } from "vitest";
import { DsUnavailableError } from "./inboxTypes.js";
import { insertCompareFs, type FsInboxDb } from "./inboxFs.js";

const runTx = vi.hoisted(() =>
  vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ get: async () => ({ exists: false, data: () => undefined }), create: () => undefined, set: () => undefined })));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    doc: vi.fn((path: string) => ({ path, get: async () => ({ exists: true, data: () => ({}) }) })),
    runTransaction: runTx,
  },
}));

vi.mock("../_core/db/index.js", () => ({
  getPool: vi.fn(() => ({
    query: vi.fn(),
  })),
}));

import {
  selectInboxSide,
  createInboxDeps,
  setPrimaryCacheForTest,
  resetInboxWiringCacheForTest,
} from "./inboxWiring.js";

describe("inboxWiring (단위)", () => {
  beforeEach(() => {
    resetInboxWiringCacheForTest();
  });

  it("제어 레코드 primary=firestore 이면 side 'pg' 선택", async () => {
    const mockSource = {
      get: async () => ({ record: { primary: "firestore" as const, n: 1 }, status: "ok" as const, source: "fs" as const }),
    };
    const side = await selectInboxSide(mockSource);
    expect(side).toBe("pg");
  });

  it("제어 레코드 primary=supabase 이면 side 'fs' 선택", async () => {
    const mockSource = {
      get: async () => ({ record: { primary: "supabase" as const, n: 1 }, status: "ok" as const, source: "pg" as const }),
    };
    const side = await selectInboxSide(mockSource);
    expect(side).toBe("fs");
  });

  it("제어 레코드 읽기 실패 + 캐시 유효(29초) -> 캐시 기반 선택", async () => {
    const now = 100_000;
    setPrimaryCacheForTest({ primary: "supabase", revision: 1, readAtMs: now - 29_000 });
    const failSource = {
      get: async () => ({ record: null, status: "unreadable" as const, source: "none" as const }),
    };
    const side = await selectInboxSide(failSource, { now: () => now });
    expect(side).toBe("fs");
  });

  it("제어 레코드 읽기 실패 + 캐시 만료(31초) -> 503 DS_INBOX_UNAVAILABLE (쓰기 0)", async () => {
    const now = 100_000;
    setPrimaryCacheForTest({ primary: "supabase", revision: 1, readAtMs: now - 31_000 });
    const failSource = {
      get: async () => ({ record: null, status: "unreadable" as const, source: "none" as const }),
    };
    await expect(selectInboxSide(failSource, { now: () => now })).rejects.toThrow(DsUnavailableError);
  });

  it("제어 레코드 읽기 실패 + 캐시 없음 -> 503 DS_INBOX_UNAVAILABLE (쓰기 0)", async () => {
    const failSource = {
      get: async () => ({ record: null, status: "unreadable" as const, source: "none" as const }),
    };
    await expect(selectInboxSide(failSource)).rejects.toThrow(DsUnavailableError);
  });

  it("createInboxDeps: primary=firestore 이면 side 'pg'", async () => {
    const mockSource = {
      get: async () => ({ record: { primary: "firestore" as const, n: 1 }, status: "ok" as const, source: "fs" as const }),
    };
    const deps = await createInboxDeps({ controlSource: mockSource });
    expect(deps.side).toBe("pg");
  });

  it("createInboxDeps: primary=supabase 이면 side 'fs'", async () => {
    const mockSource = {
      get: async () => ({ record: { primary: "supabase" as const, n: 1 }, status: "ok" as const, source: "pg" as const }),
    };
    const deps = await createInboxDeps({ controlSource: mockSource });
    expect(deps.side).toBe("fs");
  });

  it("createInboxDeps: 읽기 실패·캐시 없음 -> 503 DS_INBOX_UNAVAILABLE (쓰기 0)", async () => {
    const failSource = {
      get: async () => ({ record: null, status: "unreadable" as const, source: "none" as const }),
    };
    await expect(createInboxDeps({ controlSource: failSource })).rejects.toThrow(DsUnavailableError);
  });

  it("createInboxDeps: 읽기 실패·캐시 29초 -> 캐시 side", async () => {
    const now = 100_000;
    setPrimaryCacheForTest({ primary: "supabase", revision: 1, readAtMs: now - 29_000 });
    const failSource = {
      get: async () => ({ record: null, status: "unreadable" as const, source: "none" as const }),
    };
    const deps = await createInboxDeps({ controlSource: failSource }, { now: () => now });
    expect(deps.side).toBe("fs");
  });

  it("createInboxDeps: side override 전달 시 해당 side 사용", async () => {
    const deps = await createInboxDeps({ side: "pg" });
    expect(deps.side).toBe("pg");
    expect(deps.pg).toBeDefined();
    expect(deps.fs).toBeDefined();
  });

describe("inboxWiring 트랜잭션 연결 (DS7a1 4차)", () => {
  it("createInboxDeps 의 fs 로 삽입하면 runTransaction 이 1회 호출된다", async () => {
    const deps = await createInboxDeps({ side: "fs" });
    if (!deps.fs) throw new Error("fs deps missing");
    runTx.mockClear();
    await insertCompareFs(deps.fs, { id: "w-1", kind: "lead", payloadHash: "h", payloadEnc: "e" });
    expect(runTx).toHaveBeenCalledTimes(1);
  });

  it("runTransaction 없는 db 는 타입 오류(대체 실행 경로 없음)", () => {
    // @ts-expect-error runTransaction 은 필수 멤버
    const bad: FsInboxDb = { doc: () => ({}) as never };
    expect(bad).toBeDefined();
  });
});
});
