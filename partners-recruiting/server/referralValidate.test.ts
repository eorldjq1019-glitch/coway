import { describe, it, expect, vi, beforeEach } from "vitest";
import { REFERRAL_CODES } from "../shared/collections.js";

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
        if (state.throwOnCollection) throw new Error("Firestore unavailable");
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
    return {
      where: (field: string, op: string, val: unknown) =>
        makeQuery(colName, [...filters, [field, op, val]]),
      limit: (_n: number) => ({
        get: async () => {
          if (state.throwOnCollection) throw new Error("Firestore unavailable");
          let docs = store[colName] ?? [];
          for (const [field, op, val] of filters) {
            if (op === "==") docs = docs.filter((d) => d.data[field] === val);
          }
          return {
            empty: docs.length === 0,
            size: docs.length,
            docs: docs.map((d) => ({ id: d.id, data: () => d.data })),
          };
        },
      }),
    };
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

import { appRouter } from "./routers.js";
import { resetRateLimitForTests } from "./rateLimit.js";

describe("public.validateReferral", () => {
  beforeEach(() => {
    store[REFERRAL_CODES] = [];
    state.throwOnCollection = false;
    resetRateLimitForTests();
  });

  const createCaller = (ip = "127.0.0.1") =>
    appRouter.createCaller({ req: { ip } } as any);

  it("① 존재하는 코드 → { status: 'valid' }", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWREF01", data: { code: "CWREF01", enabled: true, branchId: "branch-A" } },
    ];
    const caller = createCaller();
    const res = await caller.public.validateReferral({ code: "CWREF01" });
    expect(res).toEqual({ status: "valid" });
  });

  it("② 형식은 맞지만 DB 에 없는 코드 → 'invalid'", async () => {
    const caller = createCaller();
    const res = await caller.public.validateReferral({ code: "NOTEXIST" });
    expect(res).toEqual({ status: "invalid" });
  });

  it("③ 형식 불가능 값(__x__, 특수문자 등) → 'invalid'", async () => {
    const caller = createCaller();
    const res = await caller.public.validateReferral({ code: "__x__" });
    expect(res).toEqual({ status: "invalid" });
  });

  it("④ Firestore 조회가 예외를 던지는 상황(fail-open) → 'unknown'", async () => {
    state.throwOnCollection = true;
    const caller = createCaller();
    const res = await caller.public.validateReferral({ code: "CWREF01" });
    expect(res).toEqual({ status: "unknown" });
  });

  it("⑤ 응답 객체의 키가 정확히 ['status'] 하나 (branchId 등 노출 없음)", async () => {
    store[REFERRAL_CODES] = [
      { id: "CWREF01", data: { code: "CWREF01", enabled: true, branchId: "branch-A" } },
    ];
    const caller = createCaller();
    const res = await caller.public.validateReferral({ code: "CWREF01" });
    expect(Object.keys(res)).toEqual(["status"]);
  });

  it("⑥ 입력 ''(빈 문자열)은 입력 검증 실패(BAD_REQUEST)", async () => {
    const caller = createCaller();
    await expect(caller.public.validateReferral({ code: "" })).rejects.toThrow();
  });

  it("⑦ 레이트리밋: 분당 30회 초과 시 TOO_MANY_REQUESTS", async () => {
    const caller = createCaller("192.168.1.100");
    for (let i = 0; i < 30; i++) {
      await caller.public.validateReferral({ code: "CODE" });
    }
    await expect(caller.public.validateReferral({ code: "CODE" })).rejects.toThrowError(
      /요청이 너무 많습니다/
    );
  });
});
