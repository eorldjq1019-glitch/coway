import { describe, it, expect, vi, beforeEach } from "vitest";
import { CONSULTATIONS, OPERATOR_NOTIFICATIONS } from "../shared/collections.js";
import { toPublicSubmitResult, toPublicCampaign, clampPublicContent } from "./publicMappers.js";

const { store, mockFirestore, notificationCreateHook } = vi.hoisted(() => {
  type MockDoc = { id: string; data: Record<string, any> };
  const store: Record<string, MockDoc[]> = {};
  let autoId = 1;
  const notificationCreateHook = {
    shouldThrowOnce: false,
    hasThrown: false,
  };

  function createCollectionMock(colName: string) {
    return {
      doc: (docId: string) => ({
        id: docId,
        get: async () => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          return { exists: Boolean(found), id: docId, data: () => found?.data };
        },
        set: async (data: Record<string, any>, options?: { merge?: boolean }) => {
          if (!store[colName]) store[colName] = [];
          const idx = store[colName].findIndex((d) => d.id === docId);
          if (idx >= 0 && options?.merge) Object.assign(store[colName][idx].data, data);
          else if (idx >= 0) store[colName][idx].data = { ...data, id: docId };
          else store[colName].push({ id: docId, data: { ...data, id: docId } });
        },
        create: async (data: Record<string, any>) => {
          if (colName === OPERATOR_NOTIFICATIONS && notificationCreateHook.shouldThrowOnce && !notificationCreateHook.hasThrown) {
            notificationCreateHook.hasThrown = true;
            throw new Error("Simulated transient network failure");
          }
          if ((store[colName] ?? []).some((d) => d.id === docId)) {
            throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          }
          (store[colName] ??= []).push({ id: docId, data: { ...data, id: docId } });
        },
        update: async (patch: Record<string, any>) => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          if (found) Object.assign(found.data, patch);
        },
      }),
      where: (field: string, op: string, val: any) => {
        const toSnapDoc = (d: MockDoc) => ({
          id: d.id,
          data: () => d.data,
          ref: { update: async (patch: Record<string, any>) => { Object.assign(d.data, patch); } },
        });
        const createQuery = (fList: Array<[string, string, any]>) => {
          const run = () => {
            let res = store[colName] ?? [];
            for (const [f, o, v] of fList) {
              if (o === "==") res = res.filter((d) => d.data[f] === v);
              else if (o === "in" && Array.isArray(v)) res = res.filter((d) => v.includes(d.data[f]));
            }
            return res;
          };
          return {
            where: (f: string, o: string, v: any) => createQuery([...fList, [f, o, v]]),
            limit: (_n: number) => ({
              get: async () => {
                const docs = run();
                return { empty: docs.length === 0, size: docs.length, docs: docs.map(toSnapDoc) };
              },
            }),
            count: () => ({ get: async () => ({ data: () => ({ count: run().length }) }) }),
            get: async () => {
              const docs = run();
              return { empty: docs.length === 0, size: docs.length, docs: docs.map(toSnapDoc) };
            },
          };
        };
        return createQuery([[field, op, val]]);
      },
      orderBy: (_field: string, _dir?: string) => {
        const toSnapDoc = (d: MockDoc) => ({
          id: d.id,
          data: () => d.data,
          ref: { update: async (patch: Record<string, any>) => { Object.assign(d.data, patch); } },
        });
        const list = store[colName] ?? [];
        return {
          get: async () => ({
            empty: list.length === 0,
            size: list.length,
            docs: list.map(toSnapDoc),
          }),
          limit: (n: number) => ({
            get: async () => {
              const limited = list.slice(0, n);
              return { empty: limited.length === 0, size: limited.length, docs: limited.map(toSnapDoc) };
            },
          }),
        };
      },
      add: async (data: Record<string, any>) => {
        const id = `lead-doc-${autoId++}`;
        if (!store[colName]) store[colName] = [];
        store[colName].push({ id, data: { ...data, id } });
        return { id };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => createCollectionMock(colName),
    runTransaction: async (fn: (tx: any) => Promise<any>) =>
      fn({
        get: async (ref: any) => ref.get(),
        create: (ref: any, data: Record<string, any>) => { void ref.create(data); },
      }),
    getAll: async (...refs: Array<{ id: string }>) => {
      return refs.map((ref) => {
        const found = (store["users"] ?? []).find((u) => u.id === ref.id);
        return { id: ref.id, exists: Boolean(found), data: () => found?.data };
      });
    },
  };

  return { store, mockFirestore, notificationCreateHook };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../../customer-home/server/_core/firestore.js", () => ({ firestore: mockFirestore }));

import { appRouter } from "./routers.js";
import { resetRateLimitForTests } from "./rateLimit.js";

describe("publicMappers and submitConsultation public leak prevention (PL-W1A-1)", () => {
  beforeEach(() => {
    store[CONSULTATIONS] = [];
    store["users"] = [
      { id: "agent-1", data: { id: "agent-1", name: "파트너매니저", role: "agent" } },
    ];
    store["referralCodes"] = [
      { id: "CWREF01", data: { id: "CWREF01", code: "CWREF01", enabled: true, branchId: "branch-A" } },
    ];
    store[OPERATOR_NOTIFICATIONS] = [];
    store["trackingEvents"] = [];
    store["consultationEvents"] = [];
    store["messageJobs"] = [];
    notificationCreateHook.shouldThrowOnce = false;
    notificationCreateHook.hasThrown = false;
    resetRateLimitForTests();
  });

  const leadInput = {
    name: "홍길동",
    phone: "010-9876-5432",
    preferredTime: "오후 2시~4시",
    preferredTimeSlot: "오후 3시~4시",
    preferredContactMethod: "전화",
    referralCode: "CWREF01",
    utmSource: "partner_campaign",
    utmMedium: "cpc",
    utmCampaign: "recruiting_2026",
    consent: true,
    marketingConsent: true,
    nightConsent: true,
    idempotencyKey: "323e4567-e89b-12d3-a456-426614174002",
  };

  it("toPublicSubmitResult: maps new and existing consultations correctly", () => {
    const newDoc = {
      isExisting: false,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
      confirmToken: "conf-tok",
      portalToken: "port-tok",
      assignedToUserId: "usr-1",
      name: "홍길동",
      phone: "010-9876-5432",
    };
    const resNew = toPublicSubmitResult(newDoc);
    expect(resNew).toEqual({
      isExisting: false,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
    });
    expect(Object.keys(resNew).sort()).toEqual(["completionToken", "createdAt", "customerToken", "id", "isExisting"].sort());

    const existingDoc = {
      isExisting: true,
      id: "lead-1",
      createdAt: new Date("2026-10-23T00:00:00Z"),
      completionToken: "comp-tok",
      customerToken: "cust-tok",
      confirmToken: "conf-tok",
      portalToken: "port-tok",
      assignedToUserId: "usr-1",
      name: "홍길동",
      phone: "010-9876-5432",
    };
    const resExisting = toPublicSubmitResult(existingDoc);
    expect(resExisting).toEqual({
      isExisting: true,
      createdAt: new Date("2026-10-23T00:00:00Z"),
    });
    expect(Object.keys(resExisting).sort()).toEqual(["createdAt", "isExisting"].sort());
  });

  it("router: retry with same idempotencyKey returns isExisting: true and no tokens/assignedToUserId/phone", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const res1 = await caller.public.submitConsultation(leadInput);
    expect(res1.isExisting).toBe(false);

    const res2 = await caller.public.submitConsultation(leadInput);
    expect(res2.isExisting).toBe(true);

    const raw = JSON.stringify(res2);
    expect(raw).not.toContain("completionToken");
    expect(raw).not.toContain("customerToken");
    expect(raw).not.toContain("confirmToken");
    expect(raw).not.toContain("portalToken");
    expect(raw).not.toContain("assignedToUserId");
    expect(raw).not.toContain("010-9876-5432");

    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(1);
    expect(store["messageJobs"]?.length ?? 0).toBe(0);
  });

  it("router: retry after notification create failure succeeds and creates 1 notification", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    notificationCreateHook.shouldThrowOnce = true;

    await expect(caller.public.submitConsultation(leadInput)).rejects.toThrow("Simulated transient network failure");
    expect(store[CONSULTATIONS]?.length).toBe(1);
    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(0);

    const resRetry = await caller.public.submitConsultation(leadInput);
    expect(resRetry.isExisting).toBe(true);
    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(1);
  });

  it("router: create 경합 (ALREADY_EXISTS) 경로 라우터 호출 -> 기존 응답 모양", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    // Pre-insert doc to simulate another worker winning race
    store[CONSULTATIONS] = [{
      id: "323e4567-e89b-12d3-a456-426614174002",
      data: {
        id: "323e4567-e89b-12d3-a456-426614174002",
        name: "홍길동",
        phone: "enc_010-9876-5432",
        createdAt: new Date("2026-10-22T00:00:00Z"),
      },
    }];
    const res = await caller.public.submitConsultation(leadInput);
    expect(res.isExisting).toBe(true);
    expect(Object.keys(res).sort()).toEqual(["createdAt", "isExisting"].sort());
  });

  it("toPublicCampaign: 허용목록 5키만 유지하고 광고비(spendKrw) 및 메타데이터 제외", () => {
    const raw = {
      slug: "event-2026",
      headline: "헤드라인",
      subheadline: "서브헤드라인",
      referralCode: "CWREF01",
      utmCampaign: "utm_c",
      spendKrw: 5000000,
      enabled: true,
      name: "내부캠페인명",
    };
    const pub = toPublicCampaign(raw);
    expect(pub).toEqual({
      slug: "event-2026",
      headline: "헤드라인",
      subheadline: "서브헤드라인",
      referralCode: "CWREF01",
      utmCampaign: "utm_c",
    });
    expect(Object.keys(pub!).sort()).toEqual(["headline", "referralCode", "slug", "subheadline", "utmCampaign"].sort());
    expect(toPublicCampaign(null)).toBeNull();
    expect(toPublicCampaign(undefined)).toBeNull();
  });

  it("clampPublicContent: 150건 입력 시 최대 100건만 반환", () => {
    const items = Array.from({ length: 150 }, (_, i) => ({ id: i }));
    const clamped = clampPublicContent(items, 100);
    expect(clamped.length).toBe(100);
    expect(clamped[0].id).toBe(0);
    expect(clamped[99].id).toBe(99);
  });

  it("public.content: 61회째 호출 시 429 TOO_MANY_REQUESTS", async () => {
    const caller = appRouter.createCaller({ req: { ip: "192.168.1.50" } } as any);
    for (let i = 1; i <= 60; i++) {
      const res = await caller.public.content({ type: "faq", locale: "ko" });
      expect(Array.isArray(res)).toBe(true);
    }
    await expect(caller.public.content({ type: "faq", locale: "ko" })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });
});
