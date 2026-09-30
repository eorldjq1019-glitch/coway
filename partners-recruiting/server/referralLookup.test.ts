import { describe, it, expect, vi, beforeEach } from "vitest";
import { REFERRAL_CODES } from "../shared/collections.js";

// ------------------------------------------------------------------
// Firestore mock (같은 패턴: idempotency.test.ts / leadFlow.parity.test.ts)
// ------------------------------------------------------------------
type MockDoc = { id: string; data: Record<string, unknown> };

const { store, mockFirestore, state } = vi.hoisted(() => {
  const store: Record<string, MockDoc[]> = {};
  const state = { throwOnCollection: false };

  function makeDocRef(colName: string, docId: string) {
    return {
      id: docId,
      exists: false as boolean,
      data: () => undefined as Record<string, unknown> | undefined,
      get: async () => {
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
      if (state.throwOnCollection) throw new Error("Firestore unavailable");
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
  state.throwOnCollection = false;
});

describe("resolveReferralCode", () => {
  // (a) 활성 코드 → code·branchId 반환, 소문자·공백 입력 정규화
  it("활성 코드를 찾으면 정규화된 code와 branchId를 반환한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWREF01", data: { code: "CWREF01", enabled: true, branchId: "branch-A" } },
    ];
    const result = await resolveReferralCode("cwref01");
    expect(result.code).toBe("CWREF01");
    expect(result.branchId).toBe("branch-A");
    expect(result.invalid).toBe(false);
  });

  it("소문자·공백 입력을 대문자로 정규화해 조회한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWREF99", data: { code: "CWREF99", enabled: true, branchId: "branch-B" } },
    ];
    const result = await resolveReferralCode("  cwref99  ");
    expect(result.code).toBe("CWREF99");
    expect(result.branchId).toBe("branch-B");
    expect(result.raw).toBe("cwref99");
    expect(result.invalid).toBe(false);
  });

  // (b) 문서 id 조회 폴백
  it("필드 조회 실패 시 문서 id 조회 폴백으로 찾는다", async () => {
    // 필드 조회(where code==)에 안 걸리고, doc("CWFALLB") 로만 존재
    store[REFERRAL_CODES] = [
      { id: "CWFALLB", data: { enabled: true, branchId: "branch-fallback" } },
    ];
    const result = await resolveReferralCode("CWFALLB");
    expect(result.code).toBe("CWFALLB");
    expect(result.branchId).toBe("branch-fallback");
    expect(result.invalid).toBe(false);
  });

  // (c) 없는 코드 → code: null, invalid: true, raw 보존
  it("없는 코드는 invalid: true, code: null, raw를 보존한다", async () => {
    const result = await resolveReferralCode("NOPE99");
    expect(result.code).toBeNull();
    expect(result.invalid).toBe(true);
    expect(result.raw).toBe("NOPE99");
    expect(result.branchId).toBeNull();
  });

  // (d) 빈 문자열 / undefined → 전부 null, invalid: false
  it("빈 문자열 입력은 전부 null, invalid: false를 반환한다", async () => {
    const result = await resolveReferralCode("");
    expect(result.code).toBeNull();
    expect(result.branchId).toBeNull();
    expect(result.raw).toBeNull();
    expect(result.invalid).toBe(false);
  });

  it("undefined 입력은 전부 null, invalid: false를 반환한다", async () => {
    const result = await resolveReferralCode(undefined);
    expect(result.code).toBeNull();
    expect(result.branchId).toBeNull();
    expect(result.raw).toBeNull();
    expect(result.invalid).toBe(false);
  });

  // (e) enabled: false 문서는 무효
  it("enabled: false 코드는 invalid: true를 반환한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWDISABLED", data: { code: "CWDISABLED", enabled: false, branchId: "branch-X" } },
    ];
    const result = await resolveReferralCode("CWDISABLED");
    expect(result.code).toBeNull();
    expect(result.invalid).toBe(true);
  });

  // (f) 코드 문서에 branchId가 없으면 branchId: null이고 code는 유지
  it("코드 문서에 branchId가 없으면 branchId: null이고 code는 유지한다", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWNOBRANCH", data: { code: "CWNOBRANCH", enabled: true } },
    ];
    const result = await resolveReferralCode("CWNOBRANCH");
    expect(result.code).toBe("CWNOBRANCH");
    expect(result.branchId).toBeNull();
    expect(result.invalid).toBe(false);
  });

  // (g) Firestore 예외 → 신청을 막지 않고 invalid: false, raw 보존
  it("Firestore 예외 발생 시 fail-open으로 invalid: false, raw를 보존한다", async () => {
    state.throwOnCollection = true;
    try {
      const result = await resolveReferralCode("ERRCODE");
      expect(result.code).toBeNull();
      expect(result.branchId).toBeNull();
      expect(result.invalid).toBe(false);
      expect(result.raw).toBe("ERRCODE");
    } finally {
      state.throwOnCollection = false;
    }
  });
});
