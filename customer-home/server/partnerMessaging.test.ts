import { describe, expect, it, vi, beforeEach } from "vitest";
import { decryptLeadField } from "./db/leadCrypto.js";

const templateStore = new Map<string, any>();
const jobStore = new Map<string, any>();
const eventStore: any[] = [];
const consultationStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (fn: any) => {
      const tx = {
        get: async (ref: any) => ({ exists: jobStore.has(ref.id), data: () => jobStore.get(ref.id) }),
        create: (ref: any, data: any) => { jobStore.set(ref.id, data); },
      };
      return await fn(tx);
    },
    collection: (colName: string) => {
      if (colName === "messageTemplates") {
        return {
          orderBy: () => ({ get: async () => ({ docs: Array.from(templateStore.values()).map((t) => ({ id: t.id, data: () => t })) }) }),
          where: (_field: string, _op: string, key: string) => ({
            limit: () => ({
              get: async () => {
                const found = Array.from(templateStore.values()).filter((t) => t.templateKey === key);
                return { docs: found.map((f) => ({ ref: { update: async (patch: any) => { Object.assign(f, patch); } }, data: () => f })) };
              },
            }),
          }),
          add: async (data: any) => {
            const id = `tmpl-${templateStore.size + 1}`;
            templateStore.set(id, { id, ...data });
            return { id };
          },
        };
      }
      if (colName === "consultationRequests") {
        return { doc: (id: string) => ({ id, get: async () => ({ exists: consultationStore.has(id), data: () => consultationStore.get(id) }) }) };
      }
      if (colName === "messageJobs") {
        return { doc: (id: string) => ({ id, get: async () => ({ exists: jobStore.has(id), data: () => jobStore.get(id) }) }) };
      }
      if (colName === "consultationEvents") {
        return { add: async (data: any) => { eventStore.push(data); return { id: `evt-${eventStore.length}` }; } };
      }
      return {} as any;
    },
  },
}));

import {
  renderMessageTemplate,
  getAutomationSchedule,
  ensureMessageTemplates,
  upsertMessageTemplate,
  listMessageTemplates,
  queueLeadAutomations,
  updateMessageJobStatus,
} from "./db/partnerMessaging.js";

describe("partnerMessaging 템플릿 렌더링 및 스케줄링 검증", () => {
  beforeEach(() => {
    templateStore.clear();
    jobStore.clear();
    eventStore.length = 0;
    consultationStore.clear();
  });

  it("renderMessageTemplate: {{name}} 및 {{time}} 변수가 치환된다", () => {
    const raw = "[코웨이] {{name}} 고객님, {{time}} 상담 예약입니다.";
    const rendered = renderMessageTemplate(raw, {
      name: "홍길동",
      preferredTime: "오후 2시",
      preferredTimeSlot: "14:00~15:00",
    });
    expect(rendered).toBe("[코웨이] 홍길동 고객님, 14:00~15:00 상담 예약입니다.");
  });

  it("getAutomationSchedule: thank_you(즉시), reminder(1시간), no_response(24시간) 오프셋 계산", () => {
    const now = new Date("2026-09-05T10:00:00Z");
    const t0 = getAutomationSchedule("thank_you", now);
    expect(t0.getTime() - now.getTime()).toBe(0);

    const t1 = getAutomationSchedule("reminder", now);
    expect(t1.getTime() - now.getTime()).toBe(60 * 60 * 1000);

    const t2 = getAutomationSchedule("no_response", now);
    expect(t2.getTime() - now.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("ensureMessageTemplates & upsertMessageTemplate: 템플릿 자동 생성 및 수정", async () => {
    const created = await ensureMessageTemplates();
    expect(created.length).toBeGreaterThanOrEqual(3);

    await upsertMessageTemplate({
      templateKey: "custom_promo",
      name: "추석 특판 안내",
      channel: "sms",
      body: "추석 맞이 특별 프로모션!",
      enabled: true,
    });

    const all = await listMessageTemplates();
    expect(all.some((t) => t.templateKey === "custom_promo")).toBe(true);
  });

  it("queueLeadAutomations: 일부 작업이 이미 존재하는 경우 해당 작업만 건너뛰고 새 작업 생성 및 events 기록", async () => {
    consultationStore.set("lead-101", {
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "14:00",
    });
    await ensureMessageTemplates();

    // First call: creates all enabled templates
    const firstRes = await queueLeadAutomations("lead-101");
    expect(firstRes.createdCount).toBeGreaterThan(0);
    expect(firstRes.skippedCount).toBe(0);
    expect(eventStore.length).toBe(1);
    expect(eventStore[0].eventType).toBe("automations_queued");

    // Remove one job to simulate partial existence
    const jobKeys = Array.from(jobStore.keys());
    const removedKey = jobKeys[0];
    jobStore.delete(removedKey);

    // Second call: only the missing job is created, existing ones are skipped without throwing
    const secondRes = await queueLeadAutomations("lead-101");
    expect(secondRes.createdCount).toBe(1);
    expect(secondRes.skippedCount).toBe(jobKeys.length - 1);
    expect(eventStore.length).toBe(2);
  });

  it("queueLeadAutomations: 모든 작업이 이미 존재하는 경우 전건 건너뜀 (createdCount: 0, skippedCount > 0)", async () => {
    consultationStore.set("lead-102", {
      name: "이몽룡",
      phone: "010-9876-5432",
      preferredTime: "15:00",
    });
    await ensureMessageTemplates();

    const firstRes = await queueLeadAutomations("lead-102");
    expect(firstRes.createdCount).toBeGreaterThan(0);

    // Call again with all jobs still existing
    const secondRes = await queueLeadAutomations("lead-102");
    expect(secondRes.createdCount).toBe(0);
    expect(secondRes.skippedCount).toBe(firstRes.createdCount);
  });

  it("updateMessageJobStatus: 없는 jobId → code: NOT_FOUND throw", async () => {
    await expect(updateMessageJobStatus("non-existent-job", "failed", "error"))
      .rejects.toMatchObject({ code: "NOT_FOUND", message: "메시지 작업을 찾을 수 없습니다." });
  });

  it("queueLeadAutomations: 저장된 messageJobs의 recipient·body가 enc:v1:로 시작하고 복호화 시 원래 번호·이름 포함", async () => {
    consultationStore.set("lead-enc-1", {
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "14:00",
    });
    await ensureMessageTemplates();

    await queueLeadAutomations("lead-enc-1");
    const jobs = Array.from(jobStore.values());
    expect(jobs.length).toBeGreaterThan(0);
    for (const job of jobs) {
      expect(job.recipient).toMatch(/^enc:v1:/);
      expect(job.body).toMatch(/^enc:v1:/);
      expect(decryptLeadField(job.recipient)).toBe("010-1234-5678");
      expect(decryptLeadField(job.body)).toContain("홍길동");
    }
  });
});
