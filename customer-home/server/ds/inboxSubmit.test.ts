import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { submitWithInbox, type InboxSubmitDeps, type InboxSubmitInput } from "./inboxSubmit.js";
import {
  DsInboxInputError,
  DsKeyReusedError,
  DsUnavailableError,
  canonicalPayloadHash,
} from "./inboxTypes.js";

const VALID_KEY = "12345678-1234-4234-8234-123456789012";

function mockDeps(overrides: Partial<InboxSubmitDeps> = {}): InboxSubmitDeps {
  let storedRow: any = null;
  return {
    primary: async () => ({ receivedAt: "2026-10-22T09:00:00.000Z" }),
    encrypt: async (s: string) => `enc:${s}`,
    side: "pg",
    pg: {
      query: async (text: string, values?: unknown[]) => {
        if (text.includes("INSERT")) {
          if (storedRow) return { rows: [], rowCount: 0 };
          storedRow = { payload_hash: values?.[2], received_at: "2026-10-22T09:00:01.000Z" };
          return { rows: [{ received_at: storedRow.received_at }], rowCount: 1 };
        }
        return { rows: [storedRow], rowCount: 1 };
      },
    },
    remainingMs: () => 15000,
    isBreakerOpen: () => false,
    ...overrides,
  };
}

describe("submitWithInbox (단위)", () => {
  it("ds.inbox.sameKeyDiffBody (단위): 409 및 onKeyReused 호출", async () => {
    let reusedInfo: any = null;
    const deps = mockDeps({
      primary: async () => { throw new Error("primary outage"); },
      onKeyReused: (info) => { reusedInfo = info; },
    });
    const inp1: InboxSubmitInput = { key: VALID_KEY, kind: "lead", body: { name: "Alice" } };
    expect((await submitWithInbox(deps, inp1)).mode).toBe("inbox");

    const inp2: InboxSubmitInput = { key: VALID_KEY, kind: "lead", body: { name: "Bob" } };
    await expect(submitWithInbox(deps, inp2)).rejects.toThrow(DsKeyReusedError);
    expect(reusedInfo).toEqual({ id: VALID_KEY, kind: "lead" });
  });

  it("ds.inbox.reset (단위): ECONNRESET 즉시 실패 시 접수함 ACK", async () => {
    let primaryCalls = 0;
    const deps = mockDeps({
      primary: async () => { primaryCalls++; throw new Error("read ECONNRESET"); },
    });
    const ack = await submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } });
    expect(ack.mode).toBe("inbox");
    expect(primaryCalls).toBe(1);
  });

  it("ds.inbox.hang (단위): 4000ms 시한 초과 후 접수함 저장 및 늦은 reject 방어", async () => {
    vi.useFakeTimers();
    try {
      let lateRejectCalled = false;
      const deps = mockDeps({
        primary: () => new Promise((_, reject) => {
          setTimeout(() => { lateRejectCalled = true; reject(new Error("late primary failure")); }, 4500);
        }),
      });
      const promise = submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } });
      await vi.advanceTimersByTimeAsync(4001);
      expect((await promise).mode).toBe("inbox");
      await vi.advanceTimersByTimeAsync(1000);
      expect(lateRejectCalled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ds.inbox.unclassifiedError (단위): 미분류 오류 전부 접수함 저장", async () => {
    const errors = [new Error("boom"), {}, null, "str", { code: 13 }, { code: 2 }, new TRPCError({ code: "INTERNAL_SERVER_ERROR" })];
    for (const err of errors) {
      const deps = mockDeps({ primary: async () => { throw err; } });
      expect((await submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).mode).toBe("inbox");
    }
  });

  it("primary 가 동기 throw 시 접수함 1건·ACK mode inbox", async () => {
    const deps = mockDeps({ primary: () => { throw new Error("sync crash"); } });
    expect((await submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).mode).toBe("inbox");
  });

  it("업무 오류 허용 목록(BAD_REQUEST 등): 그대로 re-throw, 접수함 쓰기 0회", async () => {
    let inboxWrites = 0;
    const deps = mockDeps({
      primary: async () => { throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid payload" }); },
      encrypt: () => { inboxWrites++; return "enc"; },
    });
    await expect(submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).rejects.toThrow(TRPCError);
    expect(inboxWrites).toBe(0);
  });

  it("시간 예산 및 차단기: 8999ms 또는 차단기 열림 시 주 호출 0회", async () => {
    let primaryCalled = false;
    const deps1 = mockDeps({
      remainingMs: () => 8999,
      primary: async () => { primaryCalled = true; return { receivedAt: "" }; },
    });
    expect((await submitWithInbox(deps1, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).mode).toBe("inbox");
    expect(primaryCalled).toBe(false);

    const deps2 = mockDeps({
      remainingMs: () => 15000,
      isBreakerOpen: () => true,
      primary: async () => { primaryCalled = true; return { receivedAt: "" }; },
    });
    expect((await submitWithInbox(deps2, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).mode).toBe("inbox");
    expect(primaryCalled).toBe(false);
  });

  it("차단기 조회 reject 시 열린 것으로 간주하고 접수함 저장", async () => {
    let primaryCalled = false;
    const deps = mockDeps({
      isBreakerOpen: async () => { throw new Error("breaker crash"); },
      primary: async () => { primaryCalled = true; return { receivedAt: "" }; },
    });
    expect((await submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).mode).toBe("inbox");
    expect(primaryCalled).toBe(false);
  });

  it("차단기 조회 무응답 시 500ms 후 열린 것으로 간주하고 접수함 저장", async () => {
    vi.useFakeTimers();
    try {
      let primaryCalled = false;
      const deps = mockDeps({
        isBreakerOpen: () => new Promise(() => {}),
        primary: async () => { primaryCalled = true; return { receivedAt: "" }; },
      });
      const promise = submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } });
      await vi.advanceTimersByTimeAsync(501);
      expect((await promise).mode).toBe("inbox");
      expect(primaryCalled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("encrypt 가 영원히 안 끝남: 4초 뒤 503 DS_UNAVAILABLE", async () => {
    vi.useFakeTimers();
    try {
      const deps = mockDeps({
        primary: async () => { throw new Error("primary outage"); },
        encrypt: () => new Promise(() => {}),
      });
      const promise = submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } });
      const assertion = expect(promise).rejects.toThrow(DsUnavailableError);
      await vi.advanceTimersByTimeAsync(4001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("둘 다 실패 시 503 DS_UNAVAILABLE", async () => {
    const deps = mockDeps({
      primary: async () => { throw new Error("p-fail"); },
      pg: { query: async () => { throw new Error("pg-fail"); } },
    });
    await expect(submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 } })).rejects.toThrow(DsUnavailableError);
  });

  it("키 모양 불량 및 대문자 UUID 정규화 검증", async () => {
    const deps = mockDeps();
    for (const bad of ["", "   ", "--------", "not-a-uuid", VALID_KEY + "x", "bad/key"]) {
      await expect(submitWithInbox(deps, { key: bad, kind: "lead", body: { a: 1 } })).rejects.toThrow(DsInboxInputError);
    }
    const upperAck = await submitWithInbox(deps, { key: VALID_KEY.toUpperCase(), kind: "lead", body: { a: 1 } });
    expect(upperAck.id).toBe(VALID_KEY.toLowerCase());
  });

  it("대상 id: 빈 문자열·공백·문자열 아님은 거부, null 은 허용", async () => {
    const deps = mockDeps();
    for (const bad of ["", "   ", 5 as any]) {
      await expect(submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 }, targetId: bad })).rejects.toThrow(DsInboxInputError);
    }
    await expect(submitWithInbox(deps, { key: VALID_KEY, kind: "lead", body: { a: 1 }, targetId: null })).resolves.toMatchObject({ ok: true });
  });

  it("본문 해시 안정성: 키 정렬·undefined 무시·NFC 정규화·빈 객체 거부", () => {
    expect(() => canonicalPayloadHash({})).toThrow(DsInboxInputError);
    expect(() => canonicalPayloadHash(null)).toThrow(DsInboxInputError);
    expect(() => canonicalPayloadHash([])).toThrow(DsInboxInputError);
    expect(() => canonicalPayloadHash("str")).toThrow(DsInboxInputError);

    expect(canonicalPayloadHash({ b: 2, a: 1 })).toBe(canonicalPayloadHash({ a: 1, b: 2, c: undefined }));
    expect(canonicalPayloadHash({ name: "\uAC00" })).toBe(canonicalPayloadHash({ name: "\u1100\u1161" }));
  });
});
