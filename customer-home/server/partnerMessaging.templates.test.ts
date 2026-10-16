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
          doc: (id: string) => ({
            create: async (data: any) => {
              if (templateStore.has(id)) {
                const err: any = new Error("ALREADY_EXISTS");
                err.code = 6;
                throw err;
              }
              const item = { id, ...data };
              templateStore.set(id, item);
            },
            update: async (patch: any) => {
              const item = templateStore.get(id);
              if (item) Object.assign(item, patch);
            },
          }),
        };
      }
      return {};
    },
  },
}));

import {
  ensureMessageTemplates,
  listMessageTemplates,
  upsertMessageTemplate,
} from "./db/partnerMessaging.js";

describe("customer-home partnerMessaging ensureMessageTemplates preservation", () => {
  beforeEach(() => {
    templateStore.clear();
  });

  it("(a) upsertMessageTemplate으로 thank_you 본문을 수정한 뒤 ensureMessageTemplates를 호출해도 수정된 본문이 보존된다", async () => {
    await upsertMessageTemplate({
      templateKey: "thank_you",
      name: "접수 감사 안내 (수정)",
      channel: "sms",
      body: "관리자 수정 문구",
      enabled: true,
    });

    await ensureMessageTemplates();

    const templates = await listMessageTemplates();
    const thankYou = templates.find((t) => t.templateKey === "thank_you");
    expect(thankYou).toBeDefined();
    expect(thankYou?.body).toBe("관리자 수정 문구");
    expect(thankYou?.name).toBe("접수 감사 안내 (수정)");
  });

  it("(b) 템플릿이 하나도 없을 때 ensureMessageTemplates는 기본 3개(thank_you·reminder·no_response)를 만든다", async () => {
    const created = await ensureMessageTemplates();
    expect(created.length).toBe(3);
    const keys = created.map((t) => t.templateKey).sort();
    expect(keys).toEqual(["no_response", "reminder", "thank_you"]);
  });
});
