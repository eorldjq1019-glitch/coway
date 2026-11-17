import { describe, it, expect, vi, beforeEach } from "vitest";
import { CONSULTATIONS, OPERATOR_NOTIFICATIONS } from "../shared/collections.js";

const { store, calls, fs } = vi.hoisted(() => {
  const store: Record<string, Record<string, Record<string, any>>> = {};
  const calls = { lookups: 0, orgUnitGets: 0 };
  const ref = (col: string, id: string) => ({
    col, id,
    get: async () => { const d = store[col]?.[id]; return { exists: Boolean(d), id, data: () => d }; },
    create: async (data: any) => {
      if (store[col]?.[id]) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
      (store[col] ??= {})[id] = { ...data, id };
    },
    set: async (data: any) => { (store[col] ??= {})[id] = { ...data, id }; },
    update: async (data: any) => { store[col][id] = { ...store[col][id], ...data }; },
  });
  const query = (col: string): any => ({
    where: () => query(col),
    limit: () => query(col),
    count: () => ({ get: async () => { calls.lookups++; return { data: () => ({ count: 0 }) }; } }),
    get: async () => {
      if (col === "organizationUnits") calls.orgUnitGets++;
      if (col !== "trackingEvents" && col !== "siteSettings") calls.lookups++;
      const docs = Object.entries(store[col] ?? {}).map(([id, d]) => ({ id, data: () => d, ref: ref(col, id) }));
      return { empty: docs.length === 0, size: docs.length, docs };
    },
  });
  const fs = {
    collection: (col: string) => ({ ...query(col), doc: (id?: string) => ref(col, id ?? `auto-${Math.random()}`), add: async (d: any) => { const id = `a-${Math.random()}`; (store[col] ??= {})[id] = d; return { id }; } }),
    runTransaction: async (fn: (tx: any) => Promise<unknown>) => fn({
      get: async (r: any) => r.get(),
      create: (r: any, d: any) => { void r.create(d); },
      set: (r: any, d: any) => { void r.set(d); },
      update: (r: any, d: any) => { void r.update(d); },
    }),
  };
  return { store, calls, fs };
});

vi.mock("./_core/firestore.js", () => ({ firestore: fs }));

import { appRouter } from "./routers.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const input = (key: string) => ({
  name: "홍길동", phone: "010-9876-5432", preferredTime: "오후 2시~4시", preferredTimeSlot: "오후 3시~4시", preferredContactMethod: "전화",
  consent: true, marketingConsent: true, nightConsent: true, idempotencyKey: key,
});
const call = (key: string) => appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any).public.submitConsultation(input(key) as any);

describe("sole organization unit flow", () => {
  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-sensitive-envelope-key-for-idempotency-testing-32bytes!";
    for (const k of Object.keys(store)) delete store[k];
    calls.lookups = 0;
    calls.orgUnitGets = 0;
    resetRateLimitForTests();
  });

  it("N1 새 신청은 단일 조직 id 로 저장", async () => {
    store.organizationUnits = { U1: { active: 1 } };
    await call("523e4567-e89b-12d3-a456-426614174005");
    expect(store[CONSULTATIONS]["523e4567-e89b-12d3-a456-426614174005"].branchId).toBe("U1");
  });

  it("N2 새 신청 알림도 같은 지점", async () => {
    store.organizationUnits = { U1: { active: 1 } };
    await call("523e4567-e89b-12d3-a456-426614174005");
    const notifications = Object.values(store[OPERATOR_NOTIFICATIONS] ?? {});
    expect(notifications.some((n: any) => n.branchId === "U1")).toBe(true);
  });

  it("N3 같은 키로 다시 보내면 조직 조회 0회", async () => {
    store.organizationUnits = { U1: { active: 1 } };
    await call("523e4567-e89b-12d3-a456-426614174005");
    calls.orgUnitGets = 0;
    const res: any = await call("523e4567-e89b-12d3-a456-426614174005");
    expect(calls.orgUnitGets).toBe(0);
    expect(res.isExisting).toBe(true);
  });

  it("N4 조직이 둘이면 null", async () => {
    store.organizationUnits = { U1: { active: 1 }, U2: { active: 1 } };
    await call("523e4567-e89b-12d3-a456-426614174006");
    expect(store[CONSULTATIONS]["523e4567-e89b-12d3-a456-426614174006"].branchId).toBeNull();
  });

  it("N5 본사와 지점이 있으면 본사 id 로 저장", async () => {
    store.organizationUnits = { H: { active: 1, unitType: "headquarters" }, B: { active: 1, unitType: "branch" } };
    await call("523e4567-e89b-12d3-a456-426614174007");
    expect(store[CONSULTATIONS]["523e4567-e89b-12d3-a456-426614174007"].branchId).toBe("H");
  });
});
