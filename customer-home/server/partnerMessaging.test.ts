import { describe, expect, it, vi, beforeEach } from "vitest";

const templateStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "messageTemplates") {
        return {
          orderBy: () => ({
            get: async () => ({
              docs: Array.from(templateStore.values()).map((t) => ({
                id: t.id,
                data: () => t,
              })),
            }),
          }),
          where: (_field: string, _op: string, key: string) => ({
            limit: () => ({
              get: async () => {
                const found = Array.from(templateStore.values()).filter((t) => t.templateKey === key);
                return {
                  docs: found.map((f) => ({
                    ref: {
                      update: async (patch: any) => {
                        Object.assign(f, patch);
                      },
                    },
                    data: () => f,
                  })),
                };
              },
            }),
          }),
          add: async (data: any) => {
            const id = `tmpl-${templateStore.size + 1}`;
            const item = { id, ...data };
            templateStore.set(id, item);
            return { id };
          },
        };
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
} from "./db/partnerMessaging.js";

describe("partnerMessaging 템플릿 렌더링 및 스케줄링 검증", () => {
  beforeEach(() => {
    templateStore.clear();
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
});
