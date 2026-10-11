import { describe, it, expect, vi, beforeEach } from "vitest";
import { MESSAGE_TEMPLATES, CONSULTATIONS, MESSAGE_JOBS, CONSULTATION_EVENTS } from "../shared/collections.js";

const { store, mockFirestore } = vi.hoisted(() => {
  type MockDoc = { id: string; data: Record<string, any> };
  const store: Record<string, MockDoc[]> = {};
  let autoId = 1;

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        id: docId,
        get: async () => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          return { exists: Boolean(found), id: docId, data: () => found?.data };
        },
        update: async (patch: Record<string, any>) => {
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          if (found) Object.assign(found.data, patch);
        },
      }),
      where: (field: string, _op: string, val: any) => ({
        limit: (_n: number) => ({
          get: async () => {
            const list = (store[colName] ?? []).filter((d) => d.data[field] === val);
            return {
              empty: list.length === 0,
              docs: list.map((d) => ({
                id: d.id,
                data: () => d.data,
                ref: { update: async (patch: Record<string, any>) => { Object.assign(d.data, patch); } },
              })),
            };
          },
        }),
      }),
      orderBy: (_field: string, _dir?: string) => ({
        get: async () => {
          const list = store[colName] ?? [];
          return {
            empty: list.length === 0,
            docs: list.map((d) => ({ id: d.id, data: () => d.data })),
          };
        },
      }),
      add: async (data: Record<string, any>) => {
        const id = `${colName}-${autoId++}`;
        if (!store[colName]) store[colName] = [];
        store[colName].push({ id, data: { ...data, id } });
        return { id };
      },
    }),
    runTransaction: async (fn: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: { id: string }) => {
          const col = store["messageJobs"] ?? [];
          const found = col.find((d) => d.id === ref.id);
          return { exists: Boolean(found), id: ref.id, data: () => found?.data };
        },
        create: (ref: { id: string }, data: Record<string, any>) => {
          if (!store["messageJobs"]) store["messageJobs"] = [];
          if (store["messageJobs"].some((d) => d.id === ref.id)) throw new Error("ALREADY_EXISTS");
          store["messageJobs"].push({ id: ref.id, data: { ...data, id: ref.id } });
        },
      };
      return await fn(tx);
    },
  };

  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { encryptLeadField, decryptLeadField } from "./db/leadCrypto.js";
import { queueLeadAutomations, ensureMessageTemplates } from "./db/messaging.js";

describe("partners messaging queueLeadAutomations & ensureMessageTemplates", () => {
  const leadId = "lead-test-101";
  const plainName = "홍길동";
  const plainPhone = "010-1234-5678";

  beforeEach(() => {
    store[MESSAGE_TEMPLATES] = [];
    store[CONSULTATIONS] = [
      {
        id: leadId,
        data: {
          id: leadId,
          name: encryptLeadField(plainName),
          phone: encryptLeadField(plainPhone),
          preferredTime: "오후 2시",
          preferredTimeSlot: "오후 2시~3시",
          preferredContactMethod: "전화",
        },
      },
    ];
    store[MESSAGE_JOBS] = [];
    store[CONSULTATION_EVENTS] = [];
  });

  it("(a) (자동 3종 중단) 호출 시 messageJobs 및 이벤트 0건 생성", async () => {
    await queueLeadAutomations(leadId);
    const jobs = store[MESSAGE_JOBS] ?? [];
    expect(jobs.length).toBe(0);
    const events = store[CONSULTATION_EVENTS] ?? [];
    expect(events.length).toBe(0);
  });

  it("(b) (자동 3종 중단) 재호출 시에도 0건 유지", async () => {
    await queueLeadAutomations(leadId);
    await queueLeadAutomations(leadId);
    expect(store[MESSAGE_JOBS]?.length ?? 0).toBe(0);
  });

  it("(e) ensureMessageTemplates: 관리자가 수정한 본문 보존 및 누락 템플릿만 생성", async () => {
    store[MESSAGE_TEMPLATES] = [
      {
        id: "tmpl-custom",
        data: {
          id: "tmpl-custom",
          templateKey: "thank_you",
          name: "접수 감사 안내",
          channel: "sms",
          body: "관리자 수정 문구",
          enabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ];
    const tmpls = await ensureMessageTemplates();
    const thankYou = tmpls.find((t) => t.templateKey === "thank_you");
    expect(thankYou?.body).toBe("관리자 수정 문구");
    expect(tmpls.length).toBe(3);
    expect(tmpls.some((t) => t.templateKey === "reminder")).toBe(true);
    expect(tmpls.some((t) => t.templateKey === "no_response")).toBe(true);
  });
});
