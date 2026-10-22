import { describe, it, expect, beforeEach } from "vitest";
import { submitWithInbox } from "./inboxSubmit.js";
import { DsKeyReusedError, DsUnavailableError, type InboxSubmitDeps } from "./inboxTypes.js";
import {
  createInboxDeps,
  setPrimaryCacheForTest,
  resetInboxWiringCacheForTest,
} from "./inboxWiring.js";

const VALID_KEY = "12345678-1234-4234-8234-123456789012";

function mockDeps(): InboxSubmitDeps {
  let storedRow: any = null;
  return {
    primary: async () => { throw new Error("primary outage"); },
    encrypt: (s) => `enc:${s}`,
    side: "pg",
    pg: {
      query: async (text: string, values?: unknown[]) => {
        if (text.includes("INSERT")) {
          if (storedRow) return { rows: [], rowCount: 0 };
          storedRow = { payload_hash: values?.[2], received_at: "2026-10-22T09:00:00.000Z" };
          return { rows: [{ received_at: storedRow.received_at }], rowCount: 1 };
        }
        return { rows: [storedRow], rowCount: 1 };
      },
    },
    remainingMs: () => 15000,
  };
}

describe("partners-recruiting inbox.smoke (단위)", () => {
  beforeEach(() => {
    resetInboxWiringCacheForTest();
  });

  it("같은 키 다른 본문 시 409 DsKeyReusedError 가 발생한다", async () => {
    const deps = mockDeps();
    const ack1 = await submitWithInbox(deps, { key: VALID_KEY, kind: "partner_application", body: { name: "Bob" } });
    expect(ack1.mode).toBe("inbox");

    await expect(
      submitWithInbox(deps, { key: VALID_KEY, kind: "partner_application", body: { name: "Charlie" } })
    ).rejects.toThrow(DsKeyReusedError);
  });

  it("분류 안 되는 오류 시 접수함 ACK 로 폴백한다", async () => {
    const deps = mockDeps();
    deps.primary = async () => { throw new Error("Unclassified network reset"); };
    const ack = await submitWithInbox(deps, { key: VALID_KEY, kind: "partner_application", body: { a: 1 } });
    expect(ack.mode).toBe("inbox");
  });

  it("주 호출 시한 초과(hang) 시 접수함 ACK 로 폴백한다", async () => {
    const deps = mockDeps();
    deps.timeoutMsPrimary = 50;
    deps.primary = () => new Promise((_, reject) => setTimeout(() => reject(new Error("hang")), 200));
    const ack = await submitWithInbox(deps, { key: VALID_KEY, kind: "partner_application", body: { a: 1 } });
    expect(ack.mode).toBe("inbox");
  });

  it("partners createInboxDeps: primary=firestore 이면 side 'pg'", async () => {
    const mock = { get: async () => ({ record: { primary: "firestore" as const } }) };
    const deps = await createInboxDeps({ controlSource: mock });
    expect(deps.side).toBe("pg");
  });

  it("partners createInboxDeps: primary=supabase 이면 side 'fs'", async () => {
    const mock = { get: async () => ({ record: { primary: "supabase" as const } }) };
    const deps = await createInboxDeps({ controlSource: mock });
    expect(deps.side).toBe("fs");
  });

  it("partners createInboxDeps: 읽기 실패·캐시 없음 -> 503 DS_INBOX_UNAVAILABLE (쓰기 0)", async () => {
    const fail = { get: async () => ({ record: null }) };
    await expect(createInboxDeps({ controlSource: fail })).rejects.toThrow(DsUnavailableError);
  });

  it("partners createInboxDeps: 읽기 실패·캐시 29초 -> 캐시 side", async () => {
    const now = 200_000;
    setPrimaryCacheForTest({ primary: "supabase", revision: 1, readAtMs: now - 29_000 });
    const fail = { get: async () => ({ record: null }) };
    const deps = await createInboxDeps({ controlSource: fail }, { now: () => now });
    expect(deps.side).toBe("fs");
  });
});
