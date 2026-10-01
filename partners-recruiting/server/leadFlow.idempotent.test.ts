import { describe, it, expect, vi, beforeEach } from "vitest";
import { CONSULTATIONS, OPERATOR_NOTIFICATIONS, CONSULTATION_ACTIVITIES } from "../shared/collections.js";

const { store, mockFirestore } = vi.hoisted(() => {
  type MockDoc = { id: string; data: Record<string, any> };
  const store: Record<string, MockDoc[]> = {};
  let autoId = 1;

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
        create: async (data: Record<string, any>) => { if ((store[colName] ?? []).some((d) => d.id === docId)) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 }); (store[colName] ??= []).push({ id: docId, data: { ...data, id: docId } }); },
        update: async (patch: Record<string, any>) => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          if (found) Object.assign(found.data, patch);
        },
      }),
      where: (field: string, op: string, val: any) => {
        const toSnapDoc = (d: MockDoc) => ({ id: d.id, data: () => d.data, ref: { update: async (patch: Record<string, any>) => { Object.assign(d.data, patch); } } });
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
        const toSnapDoc = (d: MockDoc) => ({ id: d.id, data: () => d.data, ref: { update: async (patch: Record<string, any>) => { Object.assign(d.data, patch); } } });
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
    runTransaction: async (fn: (tx: any) => Promise<any>) => fn({ get: async (ref: any) => ref.get(), create: (ref: any, data: Record<string, any>) => { void ref.create(data); } }),
    getAll: async (...refs: Array<{ id: string }>) => {
      return refs.map((ref) => {
        const found = (store["users"] ?? []).find((u) => u.id === ref.id);
        return { id: ref.id, exists: Boolean(found), data: () => found?.data };
      });
    },
  };

  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../../customer-home/server/_core/firestore.js", () => ({ firestore: mockFirestore }));

import { appRouter } from "./routers.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { decryptLeadField } from "./db/leadCrypto.js";

describe("partners-recruiting submitConsultation idempotent & notification branch scope", () => {
  beforeEach(() => {
    store[CONSULTATIONS] = [];
    store["users"] = [
      { id: "agent-1", data: { id: "agent-1", name: "파트너매니저", role: "agent" } },
    ];
    store["referralCodes"] = [
      { id: "CWREF01", data: { id: "CWREF01", code: "CWREF01", enabled: true, branchId: "branch-A" } },
    ];
    store[OPERATOR_NOTIFICATIONS] = [];
    store[CONSULTATION_ACTIVITIES] = [];
    store["trackingEvents"] = [];
    store["consultationEvents"] = [];
    store["messageTemplates"] = [];
    store["messageJobs"] = [];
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

  it("(a) 한 번 신청하면 OPERATOR_NOTIFICATIONS에 정확히 1건, id=lead_new_${id}, branchId=branch-A, type=lead_new, targetRoles=['manager','admin','agent']", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.public.submitConsultation(leadInput);
    const notifs = store[OPERATOR_NOTIFICATIONS] ?? [];
    expect(notifs.length).toBe(1);
    const notif = notifs[0];
    expect(notif?.id).toBe(`lead_new_${result.id}`);
    expect(notif?.data.branchId).toBe("branch-A");
    expect(notif?.data.type).toBe("lead_new");
    expect(notif?.data.targetRoles).toEqual(["manager", "admin", "agent"]);

    const jobs = store["messageJobs"] ?? [];
    expect(jobs.length).toBe(3);
    const expectedJobIds = [`${result.id}_thank_you`, `${result.id}_reminder`, `${result.id}_no_response`].sort();
    expect(jobs.map((j) => j.id).sort()).toEqual(expectedJobIds);
    for (const j of jobs) {
      expect(decryptLeadField(j.data.recipient)).toBe(leadInput.phone);
      expect(decryptLeadField(j.data.body)).toContain(leadInput.name);
    }
  });

  it("(b) 같은 idempotencyKey로 submitConsultation 두 번 호출 시 CONSULTATIONS 1건, OPERATOR_NOTIFICATIONS 1건, trackingEvents form_submitted 1건, 토큰 일치", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const res1 = await caller.public.submitConsultation(leadInput);
    const res2 = await caller.public.submitConsultation(leadInput);

    expect(store[CONSULTATIONS]?.length).toBe(1);
    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(1);
    const formSubmitted = (store["trackingEvents"] ?? []).filter((e) => e.data.eventType === "form_submitted");
    expect(formSubmitted.length).toBe(1);

    expect(res2.id).toBe(res1.id);
    expect(res2.completionToken).toBe(res1.completionToken);
    expect(res2.customerToken).toBe(res1.customerToken);

    expect(store["messageJobs"]?.length).toBe(3);
    const queuedEvents = (store["consultationEvents"] ?? []).filter((e) => e.data.eventType === "automations_queued");
    expect(queuedEvents.length).toBe(1);
  });
});
