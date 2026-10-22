import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS, OPERATOR_NOTIFICATIONS, PARTNER_LEAD_GUARDS, PARTNER_LEAD_ALIASES } from "../shared/collections.js";

const { store, calls, fs } = vi.hoisted(() => {
  const store: Record<string, Record<string, Record<string, any>>> = {};
  const calls = { lookups: 0 };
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
import { tryComputePhoneHash } from "../shared/phoneHash.js";

const input = (key: string) => ({
  name: "홍길동", phone: "010-9876-5432", preferredTime: "오후 2시~4시", preferredTimeSlot: "오후 3시~4시", preferredContactMethod: "전화",
  consent: true, marketingConsent: true, nightConsent: true, idempotencyKey: key,
});
const call = (key: string) => appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any).public.submitConsultation(input(key) as any);

describe("partner reapply via submitConsultation", () => {
  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-sensitive-envelope-key-for-idempotency-testing-32bytes!";
    for (const k of Object.keys(store)) delete store[k];
    calls.lookups = 0;
    resetRateLimitForTests();
  });
  const seedLead = () => {
    const ph = tryComputePhoneHash("010-9876-5432");
    store[PARTNER_LEAD_GUARDS] = { [ph as string]: { leadId: "L1", createdAt: Timestamp.fromDate(new Date(Date.now() - 86_400_000)) } };
    store[CONSULTATIONS] = { L1: { source: "partner_application", phoneHash: ph, branchId: "b1", name: "orig" } };
  };

  it("same idempotency key as existing doc: no assignment lookups, isExisting true", async () => {
    await call("323e4567-e89b-12d3-a456-426614174002");
    calls.lookups = 0;
    const res: any = await call("323e4567-e89b-12d3-a456-426614174002");
    expect(calls.lookups).toBe(0);
    expect(res.isExisting).toBe(true);
  });

  it("merge: no core create, no lookups, no tokens, reapply notification with original branch", async () => {
    seedLead();
    const res: any = await call("423e4567-e89b-12d3-a456-426614174003");
    expect(calls.lookups).toBe(0);
    expect(Object.keys(store[CONSULTATIONS])).toEqual(["L1"]);
    expect(res.isExisting).toBe(true);
    for (const k of ["id", "completionToken", "customerToken"]) expect(res[k]).toBeUndefined();
    const notif = store[OPERATOR_NOTIFICATIONS]["lead_reapply_L1_423e4567-e89b-12d3-a456-426614174003"];
    expect(notif.type).toBe("lead_reapply");
    expect(notif.branchId).toBe("b1");
  });

  it("retry after notification failure with same key yields one notification", async () => {
    seedLead();
    const key = "523e4567-e89b-12d3-a456-426614174004";
    const orig = fs.collection;
    let fail = true;
    fs.collection = ((col: string) => {
      const c: any = orig(col);
      if (col === OPERATOR_NOTIFICATIONS && fail) return { ...c, doc: () => ({ create: async () => { fail = false; throw new Error("down"); } }) };
      return c;
    }) as any;
    await expect(call(key)).rejects.toThrow();
    fs.collection = orig;
    await call(key);
    expect(Object.keys(store[OPERATOR_NOTIFICATIONS])).toEqual([`lead_reapply_L1_${key}`]);
    expect(store[PARTNER_LEAD_ALIASES][key]?.leadId).toBe("L1");
  });

  it("non-merge keeps lead_new notification id", async () => {
    const res: any = await call("623e4567-e89b-12d3-a456-426614174005");
    expect(Object.keys(store[OPERATOR_NOTIFICATIONS])).toHaveLength(1);
    expect(store[OPERATOR_NOTIFICATIONS][`lead_new_${Object.keys(store[CONSULTATIONS])[0]}`]).toBeDefined();
    expect(res.isExisting).toBe(false);
  });
});
