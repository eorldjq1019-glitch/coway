import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { CONSULTATIONS, CONSULTATION_EVENTS, PARTNER_LEAD_GUARDS, PARTNER_LEAD_ALIASES } from "../shared/collections.js";

const h = vi.hoisted(() => {
  const store: Record<string, Record<string, Record<string, any>>> = {};
  const state = { txCount: 0, outside: 0, failEvent: false, evSeq: 0 };
  const ref = (col: string, id: string) => ({ col, id, get: async () => { const d = store[col]?.[id]; return { exists: Boolean(d), data: () => d }; } });
  const fs: any = {
    collection: (col: string) => ({
      doc: (id?: string) => ref(col, id ?? `auto-${state.evSeq++}`),
    }),
    runTransaction: async (fn: (tx: any) => Promise<unknown>) => {
      state.txCount++;
      const pending: Array<() => void> = [];
      const tx = {
        get: async (r: any) => { const d = store[r.col]?.[r.id]; return { exists: Boolean(d), data: () => d }; },
        create: (r: any, data: any) => { if (state.failEvent && r.col === "consultationEvents") throw new Error("boom"); pending.push(() => { (store[r.col] ??= {})[r.id] = data; }); },
        set: (r: any, data: any) => pending.push(() => { (store[r.col] ??= {})[r.id] = data; }),
        update: (r: any, data: any) => pending.push(() => { (store[r.col] ??= {})[r.id] = { ...store[r.col]?.[r.id], ...data }; }),
      };
      const res = await fn(tx);
      pending.forEach((p) => p());
      return res;
    },
  };
  return { store, state, fs };
});

import { resolvePartnerReapply } from "./db/leadReapply.js";

const NOW = new Date("2026-10-01T00:00:00Z");
const ago = (ms: number) => Timestamp.fromDate(new Date(NOW.getTime() - ms));
const DAY = 86_400_000;
const run = (key: string, phoneHash: string | null = "ph1") => resolvePartnerReapply(h.fs, { idempotencyKey: key, phoneHash, referralCode: null, now: NOW });
const seed = (col: string, id: string, data: Record<string, any>) => { (h.store[col] ??= {})[id] = data; };
const lead = (extra: Record<string, any> = {}) => ({ source: "partner_application", phoneHash: "ph1", branchId: "b1", ...extra });

describe("resolvePartnerReapply", () => {
  beforeEach(() => {
    for (const k of Object.keys(h.store)) delete h.store[k];
    Object.assign(h.state, { txCount: 0, failEvent: false, evSeq: 0 });
  });

  it("merges within 30 days: update 1, create alias+event, reapplied true", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "L1", createdAt: ago(10 * DAY) });
    seed(CONSULTATIONS, "L1", lead());
    const res = await run("K2");
    expect(res).toEqual({ leadId: "L1", reapplied: true, branchId: "b1" });
    expect(h.store[PARTNER_LEAD_ALIASES]?.K2?.leadId).toBe("L1");
    expect(Object.values(h.store[CONSULTATION_EVENTS] ?? {})).toHaveLength(1);
    const updated = h.store[CONSULTATIONS].L1;
    expect(updated.reopenedAt).toBeDefined();
    for (const k of ["name", "phone", "preferredTime"]) expect(updated).not.toHaveProperty(k);
  });

  it("same key again resolves via alias without a transaction", async () => {
    seed(PARTNER_LEAD_ALIASES, "K2", { leadId: "L1", branchId: "b1" });
    expect(await run("K2")).toEqual({ leadId: "L1", reapplied: true, branchId: "b1" });
    expect(h.state.txCount).toBe(0);
  });

  it("event create failure throws and commits nothing", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "L1", createdAt: ago(DAY) });
    seed(CONSULTATIONS, "L1", lead());
    h.state.failEvent = true;
    await expect(run("K2")).rejects.toThrow("boom");
    expect(h.store[PARTNER_LEAD_ALIASES]).toBeUndefined();
    expect(h.store[CONSULTATIONS].L1.reopenedAt).toBeUndefined();
  });

  it("no guard: creates guard for this key", async () => {
    expect(await run("K1")).toEqual({ leadId: null, reapplied: false, branchId: null });
    expect(h.store[PARTNER_LEAD_GUARDS].ph1.leadId).toBe("K1");
  });

  it("guard owned by own key: no writes, no CONFLICT, no merge (lead missing or present)", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "K1", createdAt: ago(30_000) });
    expect((await run("K1")).leadId).toBeNull();
    seed(CONSULTATIONS, "K1", lead());
    expect((await run("K1")).reapplied).toBe(false);
    expect(h.store[PARTNER_LEAD_ALIASES]).toBeUndefined();
    expect(h.store[CONSULTATION_EVENTS]).toBeUndefined();
  });

  it("guard 31 days old: guard reset to new key", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "L1", createdAt: ago(31 * DAY) });
    seed(CONSULTATIONS, "L1", lead());
    expect(await run("K2")).toEqual({ leadId: null, reapplied: false, branchId: null });
    expect(h.store[PARTNER_LEAD_GUARDS].ph1.leadId).toBe("K2");
  });

  it("other key guard 30s old, lead missing: CONFLICT, no writes", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "K1", createdAt: ago(30_000) });
    await expect(run("K2")).rejects.toSatisfy((e: unknown) => e instanceof TRPCError && e.code === "CONFLICT");
    expect(h.store[PARTNER_LEAD_GUARDS].ph1.leadId).toBe("K1");
  });

  it("lead missing for 3 minutes: guard reset", async () => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "K1", createdAt: ago(3 * 60_000) });
    expect((await run("K2")).leadId).toBeNull();
    expect(h.store[PARTNER_LEAD_GUARDS].ph1.leadId).toBe("K2");
  });

  it.each([
    ["home_tour source", lead({ source: "home_tour" })],
    ["purged phoneHash", { source: "partner_application", branchId: "b1" }],
  ])("%s: guard reset, no merge", async (_n, doc) => {
    seed(PARTNER_LEAD_GUARDS, "ph1", { leadId: "L1", createdAt: ago(DAY) });
    seed(CONSULTATIONS, "L1", doc);
    expect((await run("K2")).reapplied).toBe(false);
    expect(h.store[PARTNER_LEAD_GUARDS].ph1.leadId).toBe("K2");
  });

  it("null phoneHash: no transaction", async () => {
    expect(await run("K1", null)).toEqual({ leadId: null, reapplied: false, branchId: null });
    expect(h.state.txCount).toBe(0);
  });

  it("K1 then K2: CONFLICT until K1 lead exists, then merges", async () => {
    await run("K1");
    seed(PARTNER_LEAD_GUARDS, "ph1", { ...h.store[PARTNER_LEAD_GUARDS].ph1, createdAt: ago(30_000) });
    await expect(run("K2")).rejects.toBeInstanceOf(TRPCError);
    seed(CONSULTATIONS, "K1", lead());
    expect(await run("K2")).toEqual({ leadId: "K1", reapplied: true, branchId: "b1" });
  });
});
