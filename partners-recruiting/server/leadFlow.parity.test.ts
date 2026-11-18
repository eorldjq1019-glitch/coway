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
                return { empty: docs.length === 0, size: docs.length, docs: docs.map((d) => ({ id: d.id, data: () => d.data })) };
              },
            }),
            count: () => ({ get: async () => ({ data: () => ({ count: run().length }) }) }),
            get: async () => {
              const docs = run();
              return { empty: docs.length === 0, size: docs.length, docs: docs.map((d) => ({ id: d.id, data: () => d.data })) };
            },
          };
        };
        return createQuery([[field, op, val]]);
      },
      orderBy: (_field: string, _dir?: string) => {
        const list = store[colName] ?? [];
        return {
          get: async () => ({
            empty: list.length === 0,
            size: list.length,
            docs: list.map((d) => ({ id: d.id, data: () => d.data })),
          }),
          limit: (n: number) => ({
            get: async () => {
              const limited = list.slice(0, n);
              return { empty: limited.length === 0, size: limited.length, docs: limited.map((d) => ({ id: d.id, data: () => d.data })) };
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
import { listPartnerLeads } from "../../customer-home/server/db/partnerLeads.js";

describe("partners-recruiting submitConsultation -> customer-home listPartnerLeads parity", () => {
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
  });

  it("partners submitConsultation이 생성한 리드를 customer-home listPartnerLeads가 source/leadStage 포함하여 조회한다", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.public.submitConsultation({
      name: "홍길동",
      phone: "010-9876-5432",
      preferredTime: "오후 2시~4시",
      preferredTimeSlot: "오후 3시~4시",
      preferredContactMethod: "전화",
      referralCode: "CWREF01",
      utmSource: "partner_campaign",
      utmMedium: "cpc",
      utmCampaign: "recruiting_2026",
      utmContent: "video_a",
      consent: true,
      marketingConsent: true,
      nightConsent: true,
      idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
    });

    expect(result.id).toBe("123e4567-e89b-12d3-a456-426614174000");

    const rawDoc = store[CONSULTATIONS].find((d) => d.id === result.id);
    expect(rawDoc?.data?.marketingConsentAt).toBeDefined();
    expect(rawDoc?.data?.nightConsentAt).toBeDefined();
    expect(typeof rawDoc?.data?.portalToken).toBe("string");
    expect(rawDoc?.data?.portalToken.length).toBeGreaterThan(10);
    expect(typeof rawDoc?.data?.confirmationToken).toBe("string");
    expect(rawDoc?.data?.confirmationToken.length).toBeGreaterThan(10);
    expect(rawDoc?.data?.slaDueAt).toBeDefined();
    expect(rawDoc?.data?.contactPreference).toMatchObject({ mode: "call" });
    expect(rawDoc?.data?.branchId).toBe("branch-A");
    expect(rawDoc?.data?.referralCodeRaw).toBe("CWREF01");
    expect(rawDoc?.data?.referralCodeInvalid).toBe(false);

    expect(store[CONSULTATION_ACTIVITIES]?.length).toBeGreaterThanOrEqual(1);
    expect(store[CONSULTATION_ACTIVITIES][0].data.consultationId).toBe(result.id);

    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(1);
    expect(store[OPERATOR_NOTIFICATIONS][0].data).toMatchObject({
      type: "lead_new",
      title: "새 세컨드잡 지원",
      consultationId: result.id,
    });

    const leads = await listPartnerLeads(10);
    expect(leads.length).toBe(1);

    const lead = leads[0];
    expect(lead.id).toBe(result.id);
    expect(lead.name).toBe("홍길동");
    expect(lead.phone).toBe("010-9876-5432");
    expect(lead.source).toBe("partner_application");
    expect(lead.leadStage).toBe("new");
    expect(lead.status).toBe("new");
    expect(lead.referralCode).toBe("CWREF01");
    expect(lead.utmSource).toBe("partner_campaign");
    expect(lead.utmMedium).toBe("cpc");
    expect(lead.utmCampaign).toBe("recruiting_2026");
    expect(lead.utmContent).toBe("video_a");
    expect(store["trackingEvents"].find((e) => e.data.eventType === "form_submitted")?.data.referralCode).toBe("CWREF01");
  });

  it("없는 추천인 코드 NOPE99로 신청하면 신청은 성공하고 referralCode는 null, raw는 NOPE99, invalid는 true, branchId는 null이다", async () => {
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.public.submitConsultation({
      name: "이순신",
      phone: "010-1234-5678",
      preferredTime: "오전 10시~12시",
      preferredTimeSlot: "오전 11시~12시",
      preferredContactMethod: "전화",
      referralCode: "NOPE99",
      consent: true, marketingConsent: false, nightConsent: false,
      idempotencyKey: "223e4567-e89b-12d3-a456-426614174001",
    });

    expect(result.id).toBe("223e4567-e89b-12d3-a456-426614174001");
    const rawDoc = store[CONSULTATIONS].find((d) => d.id === result.id);
    expect(rawDoc?.data?.referralCode).toBeNull();
    expect(rawDoc?.data?.referralCodeRaw).toBe("NOPE99");
    expect(rawDoc?.data?.referralCodeInvalid).toBe(true);
    expect(rawDoc?.data?.branchId).toBeNull();
    expect(store["trackingEvents"].find((e) => e.data.eventType === "form_submitted")?.data.referralCode).toBeNull();
  });
});
