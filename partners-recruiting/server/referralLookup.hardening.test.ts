import { describe, it, expect, vi, beforeEach } from "vitest";
import { REFERRAL_CODES } from "../shared/collections.js";

type MockDoc = { id: string; data: Record<string, unknown> };

const { store, mockFirestore, state } = vi.hoisted(() => {
  const store: Record<string, MockDoc[]> = {};
  const state = { calls: 0, failOn: null as null | "field" | "doc" };

  function makeDocRef(colName: string, docId: string) {
    return {
      id: docId,
      exists: false as boolean,
      data: () => undefined as Record<string, unknown> | undefined,
      get: async () => {
        if (state.failOn === "doc") {
          return Promise.reject(new Error("doc get failed"));
        }
        const found = (store[colName] ?? []).find((d) => d.id === docId);
        return {
          exists: Boolean(found),
          id: docId,
          data: () => found?.data,
        };
      },
    };
  }

  function makeQuery(colName: string, filters: Array<[string, string, unknown]>) {
    const q = {
      where: (field: string, op: string, val: unknown) =>
        makeQuery(colName, [...filters, [field, op, val]]),
      limit: (_n: number) => ({
        get: async () => {
          if (state.failOn === "field") {
            return Promise.reject(new Error("field get failed"));
          }
          let docs = store[colName] ?? [];
          for (const [field, op, val] of filters) {
            if (op === "==") docs = docs.filter((d) => d.data[field] === val);
            else if (op === "in" && Array.isArray(val))
              docs = docs.filter((d) => (val as unknown[]).includes(d.data[field]));
          }
          return {
            empty: docs.length === 0,
            size: docs.length,
            docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
          };
        },
      }),
      get: async () => {
        let docs = store[colName] ?? [];
        for (const [field, op, val] of filters) {
          if (op === "==") docs = docs.filter((d) => d.data[field] === val);
          else if (op === "in" && Array.isArray(val))
            docs = docs.filter((d) => (val as unknown[]).includes(d.data[field]));
        }
        return {
          empty: docs.length === 0,
          size: docs.length,
          docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
        };
      },
    };
    return q;
  }

  const mockFirestore = {
    collection: (colName: string) => {
      state.calls += 1;
      return {
        where: (field: string, op: string, val: unknown) =>
          makeQuery(colName, [[field, op, val]]),
        doc: (docId: string) => makeDocRef(colName, docId),
      };
    },
  };

  return { store, mockFirestore, state };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { resolveReferralCode } from "./db/referralLookup.js";

beforeEach(() => {
  store[REFERRAL_CODES] = [];
  state.calls = 0;
  state.failOn = null;
});

describe("referralLookup hardening", () => {
  it("필드 조회 전용: 문서 id와 다른 코드도 필드 조회 경로로 찾는다", async () => {
    store[REFERRAL_CODES] = [
      { id: "auto-abc123", data: { code: "CWAUTO1", enabled: true, branchId: "branch-C" } },
    ];
    const result = await resolveReferralCode("cwauto1");
    expect(result.code).toBe("CWAUTO1");
    expect(result.branchId).toBe("branch-C");
    expect(result.invalid).toBe(false);
  });

  it("필드 조회 비활성: enabled: false인 코드는 invalid: true를 반환한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "auto-off", data: { code: "CWOFF1", enabled: false } },
    ];
    const result = await resolveReferralCode("CWOFF1");
    expect(result.code).toBeNull();
    expect(result.invalid).toBe(true);
  });

  it("형식 불가능 입력은 Firestore를 호출하지 않고 invalid: true로 반환한다", async () => {
    const inputs = ["AB/CD", "a b", "../x", "__X__", "X".repeat(40)];
    for (const raw of inputs) {
      state.calls = 0;
      const res = await resolveReferralCode(raw);
      expect(res.code).toBeNull();
      expect(res.invalid).toBe(true);
      expect(res.raw).toBe(raw.trim());
      expect(state.calls).toBe(0);
    }
  });

  it("branchId 방어: branchId가 빈 문자열이거나 숫자인 경우 null로 처리한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWB1", data: { code: "CWB1", enabled: true, branchId: "" } },
      { id: "CWB2", data: { code: "CWB2", enabled: true, branchId: 123 } },
    ];
    const res1 = await resolveReferralCode("CWB1");
    expect(res1.code).toBe("CWB1");
    expect(res1.branchId).toBeNull();

    const res2 = await resolveReferralCode("CWB2");
    expect(res2.code).toBe("CWB2");
    expect(res2.branchId).toBeNull();
  });

  it("비동기 실패: 필드 조회 및 문서 조회 실패 시 fail-open 및 console.warn 1회", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    state.failOn = "field";
    const resField = await resolveReferralCode("CWX1");
    expect(resField.code).toBeNull();
    expect(resField.invalid).toBe(false);
    expect(resField.raw).toBe("CWX1");
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockClear();
    state.failOn = "doc";
    const resDoc = await resolveReferralCode("CWX1");
    expect(resDoc.code).toBeNull();
    expect(resDoc.invalid).toBe(false);
    expect(resDoc.raw).toBe("CWX1");
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();
  });
});
