import { describe, it, expect, vi, beforeEach } from "vitest";
import { DsUnavailableError } from "./inboxTypes.js";

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    doc: vi.fn((path: string) => ({ path })),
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

  it("createInboxDeps 기본 조립 확인", () => {
    const deps = createInboxDeps({ side: "pg" });
    expect(deps.side).toBe("pg");
    expect(typeof deps.remainingMs).toBe("function");
    expect(typeof deps.isBreakerOpen).toBe("function");
    expect(deps.pg).toBeDefined();
    expect(deps.fs).toBeDefined();
  });
});
