import { describe, expect, it, vi, beforeEach } from "vitest";

// In-memory store for satisfaction tests
let surveysDb: Record<string, any> = {};
let consultationsDb: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        set: (ref: any, data: any, options?: any) => {
          ops.push(async () => { await ref.set(data, options); });
        },
        commit: async () => {
          for (const op of ops) await op();
        },
      };
    },
    collection: (colName: string) => {
      if (colName === "satisfactionSurveys") {
        return {
          doc: (id: string) => ({
            id,
            set: async (data: any, options?: { merge?: boolean }) => {
              if (options?.merge && surveysDb[id]) {
                surveysDb[id] = { ...surveysDb[id], ...data };
              } else {
                surveysDb[id] = data;
              }
              return { id };
            },
            get: async () => ({
              exists: Boolean(surveysDb[id]),
              data: () => surveysDb[id],
            }),
          }),
          where: (field: string, _op: string, val: any) => ({
            limit: (_n: number) => ({
              get: async () => {
                const docs = Object.entries(surveysDb)
                  .filter(([, v]) => v[field] === val)
                  .map(([id, data]) => ({ id, data: () => data }));
                return { empty: docs.length === 0, docs };
              },
            }),
            get: async () => {
              const docs = Object.entries(surveysDb)
                .filter(([, v]) => v[field] === val)
                .map(([id, data]) => ({ id, data: () => data }));
              return { empty: docs.length === 0, docs };
            },
          }),
        };
      }
      if (colName === "consultationRequests") {
        return {
          doc: (id: string) => ({
            set: async (data: any, options?: { merge?: boolean }) => {
              if (options?.merge && consultationsDb[id]) {
                consultationsDb[id] = { ...consultationsDb[id], ...data };
              } else {
                consultationsDb[id] = data;
              }
            },
          }),
        };
      }
      return {};
    },
  },
}));

vi.mock("./db/crm.js", () => ({
  getConsultationRequestByPortalToken: async (token: string) => {
    const found = Object.entries(consultationsDb).find(([, v]) => v.portalToken === token);
    if (!found) return null;
    return { id: found[0], ...found[1] };
  },
}));

import { decryptLeadField } from "./db/leadCrypto.js";
import { appointmentsRouter } from "./routers/appointments.js";

function createCaller() {
  const ctx: any = {
    req: { ip: "127.0.0.1" },
    user: null,
  };
  return appointmentsRouter.createCaller(ctx);
}

describe("satisfaction survey idempotency", () => {
  const consultationId = "c-sat-idempotent-100";
  const portalToken = "tok_satisfaction_test_123456789";

  beforeEach(() => {
    surveysDb = {};
    consultationsDb = {
      [consultationId]: {
        id: consultationId,
        name: "김고객",
        portalToken,
      },
    };
  });

  it("동일 상담 건에 대해 여러 번 제출해도 문서가 중복 생성되지 않고 멱등하게 갱신된다", async () => {
    const caller = createCaller();

    // 1차 제출
    const res1 = await caller.submitSatisfaction({
      portalToken,
      rating: 5,
      comment: "상담이 매우 친절했습니다.",
    });
    expect(res1.success).toBe(true);
    expect(res1.surveyId).toBe(consultationId);

    expect(Object.keys(surveysDb).length).toBe(1);
    expect(surveysDb[consultationId].rating).toBe(5);
    expect(surveysDb[consultationId].comment).toMatch(/^enc:v1:/);
    expect(decryptLeadField(surveysDb[consultationId].comment, false)).toBe("상담이 매우 친절했습니다.");

    // 2차 제출 (평점 및 후기 변경)
    const res2 = await caller.submitSatisfaction({
      portalToken,
      rating: 4,
      comment: "설치 일정 조율이 조금 늦어졌지만 만족합니다.",
    });
    expect(res2.success).toBe(true);
    expect(res2.surveyId).toBe(consultationId);

    // 문서 개수는 여전히 1개(멱등성 보장), 내용만 최신으로 갱신
    expect(Object.keys(surveysDb).length).toBe(1);
    expect(surveysDb[consultationId].rating).toBe(4);
    expect(surveysDb[consultationId].comment).toMatch(/^enc:v1:/);
    expect(decryptLeadField(surveysDb[consultationId].comment, false)).toBe("설치 일정 조율이 조금 늦어졌지만 만족합니다.");

    // getSatisfaction 조회 시 갱신된 설문 반환 확인
    const fetched = await caller.getSatisfaction({ portalToken });
    expect(fetched).not.toBeNull();
    expect(fetched?.rating).toBe(4);
    expect(fetched?.comment).toBe("설치 일정 조율이 조금 늦어졌지만 만족합니다.");
  });
});
