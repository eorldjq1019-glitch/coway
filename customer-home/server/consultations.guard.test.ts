import { describe, it, expect } from "vitest";
import { checkPhoneRateGuard, hashPhoneNumber } from "./db/rateGuard.js";

describe("M30: 상담 신청 보안 가드 검증 (consultations.guard.test.ts)", () => {
  it("1. 전화번호 해시 정규화 무결성 (공백/하이픈 제거 후 SHA-256 생성)", () => {
    const h1 = hashPhoneNumber("010-1234-5678");
    const h2 = hashPhoneNumber("010 1234 5678");
    const h3 = hashPhoneNumber("01012345678");
    expect(h1).toBe(h2);
    expect(h2).toBe(h3);
    expect(h1.length).toBe(32);
  });

  it("2. 같은 전화번호로 10분 내 재신청 시 checkPhoneRateGuard 차단", async () => {
    const mockStore = new Map<string, any>();
    const createMockDoc = (docId: string) => ({
      id: docId,
      get: async () => {
        const data = mockStore.get(docId);
        return { exists: !!data, data: () => data };
      },
      set: async (val: any) => {
        mockStore.set(docId, val);
      },
    });
    const mockDb = {
      collection: (col: string) => {
        expect(col).toBe("rate_guard");
        return { doc: (docId: string) => createMockDoc(docId) };
      },
      runTransaction: async (fn: any) => fn({
        get: async (ref: any) => ref.get(),
        set: (ref: any, val: any) => { mockStore.set(ref.id, val); },
      }),
    };

    const baseTime = Date.now();
    // 첫 번째 신청 -> 통과
    const res1 = await checkPhoneRateGuard("010-9999-8888", baseTime, mockDb);
    expect(res1.allowed).toBe(true);

    // 5분 후 동일 번호 재신청 -> 차단 (allowed: false)
    const res2 = await checkPhoneRateGuard("010-9999-8888", baseTime + 5 * 60 * 1000, mockDb);
    expect(res2.allowed).toBe(false);
    expect(res2.remainingMs).toBeGreaterThan(0);

    // 11분 후 동일 번호 재신청 -> 10분 경과로 통과 (allowed: true)
    const res3 = await checkPhoneRateGuard("010-9999-8888", baseTime + 11 * 60 * 1000, mockDb);
    expect(res3.allowed).toBe(true);
  });

  it("3. 다른 전화번호는 독립적으로 통과", async () => {
    const mockStore = new Map<string, any>();
    const createMockDoc = (id: string) => ({
      id,
      get: async () => ({ exists: mockStore.has(id), data: () => mockStore.get(id) }),
      set: async (val: any) => mockStore.set(id, val),
    });
    const mockDb = {
      collection: () => ({ doc: (id: string) => createMockDoc(id) }),
      runTransaction: async (fn: any) => fn({
        get: async (ref: any) => ref.get(),
        set: (ref: any, val: any) => { mockStore.set(ref.id, val); },
      }),
    };

    const now = Date.now();
    const r1 = await checkPhoneRateGuard("010-1111-2222", now, mockDb);
    const r2 = await checkPhoneRateGuard("010-3333-4444", now, mockDb);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
  });
});
