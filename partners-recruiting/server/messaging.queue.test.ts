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

  it("(a) 첫 호출: 작업 3건 평문 수신번호/이름, enc:v1: 부재, scheduled 상태, automations_queued 이벤트 1건", async () => {
    await queueLeadAutomations(leadId);
    const jobs = store[MESSAGE_JOBS] ?? [];
    expect(jobs.length).toBe(3);
    const jobIds = jobs.map((j) => j.id).sort();
    expect(jobIds).toEqual([
      `${leadId}_no_response`,
      `${leadId}_reminder`,
      `${leadId}_thank_you`,
    ].sort());
    for (const j of jobs) {
      expect(j.data.recipient).toMatch(/^enc:v1:/);
      expect(j.data.body).toMatch(/^enc:v1:/);
      expect(decryptLeadField(j.data.recipient)).toBe(plainPhone);
      expect(decryptLeadField(j.data.body)).toContain(plainName);
      expect(decryptLeadField(j.data.body)).not.toContain("enc:v1:");
      expect(j.data.status).toBe("scheduled");
    }
    const events = (store[CONSULTATION_EVENTS] ?? []).filter((e) => e.data.eventType === "automations_queued");
    expect(events.length).toBe(1);
  });

  it("(b) 두 번째 호출: 작업은 여전히 3건이고 automations_queued 이벤트는 늘지 않는다(1건 유지)", async () => {
    await queueLeadAutomations(leadId);
    await queueLeadAutomations(leadId);
    expect(store[MESSAGE_JOBS]?.length).toBe(3);
    const events = (store[CONSULTATION_EVENTS] ?? []).filter((e) => e.data.eventType === "automations_queued");
    expect(events.length).toBe(1);
  });

  it("(c) 첫 호출 뒤 thank_you 상태 sent 및 attemptCount 1 변경 후 재호출해도 상태 보존", async () => {
    await queueLeadAutomations(leadId);
    const thankYou = (store[MESSAGE_JOBS] ?? []).find((j) => j.id === `${leadId}_thank_you`);
    expect(thankYou).toBeDefined();
    if (thankYou) {
      thankYou.data.status = "sent";
      thankYou.data.attemptCount = 1;
    }
    await queueLeadAutomations(leadId);
    const after = (store[MESSAGE_JOBS] ?? []).find((j) => j.id === `${leadId}_thank_you`);
    expect(after?.data.status).toBe("sent");
    expect(after?.data.attemptCount).toBe(1);
  });

  it("(d) 작업 하나 삭제 후 호출 시 해당 작업만 재생성되고 이벤트 1건 증가", async () => {
    await queueLeadAutomations(leadId);
    const idx = (store[MESSAGE_JOBS] ?? []).findIndex((j) => j.id === `${leadId}_reminder`);
    expect(idx).toBeGreaterThanOrEqual(0);
    store[MESSAGE_JOBS].splice(idx, 1);
    expect(store[MESSAGE_JOBS].length).toBe(2);

    await queueLeadAutomations(leadId);
    expect(store[MESSAGE_JOBS].length).toBe(3);
    const recreated = (store[MESSAGE_JOBS] ?? []).find((j) => j.id === `${leadId}_reminder`);
    expect(recreated).toBeDefined();
    const events = (store[CONSULTATION_EVENTS] ?? []).filter((e) => e.data.eventType === "automations_queued");
    expect(events.length).toBe(2);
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
