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
          const existingIndex = store[colName].findIndex((d) => d.id === docId);
          if (existingIndex >= 0 && options?.merge) {
            Object.assign(store[colName][existingIndex].data, data);
          } else if (existingIndex >= 0) {
            store[colName][existingIndex].data = { ...data, id: docId };
          } else {
            store[colName].push({ id: docId, data: { ...data, id: docId } });
          }
        },
        update: async (patch: Record<string, any>) => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          if (found) Object.assign(found.data, patch);
        },
      }),
      where: (field: string, op: string, val: any) => {
        let filtered = store[colName] ?? [];
        if (op === "==") filtered = filtered.filter((d) => d.data[field] === val);
        else if (op === "in" && Array.isArray(val)) filtered = filtered.filter((d) => val.includes(d.data[field]));
        return {
          limit: (_n: number) => ({
            get: async () => ({
              empty: filtered.length === 0,
              size: filtered.length,
              docs: filtered.map((d) => ({ id: d.id, data: () => d.data })),
            }),
          }),
          count: () => ({ get: async () => ({ data: () => ({ count: filtered.length }) }) }),
          get: async () => ({
            empty: filtered.length === 0,
            size: filtered.length,
            docs: filtered.map((d) => ({ id: d.id, data: () => d.data })),
          }),
        };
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

    expect(store[CONSULTATION_ACTIVITIES]?.length).toBeGreaterThanOrEqual(1);
    expect(store[CONSULTATION_ACTIVITIES][0].data.consultationId).toBe(result.id);

    expect(store[OPERATOR_NOTIFICATIONS]?.length).toBe(1);
    expect(store[OPERATOR_NOTIFICATIONS][0].data).toMatchObject({
      type: "lead_new",
      title: "새 공식대리점 상담 신청",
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
  });
});
