import { describe, it, expect, vi, beforeEach } from "vitest";
import { runBackfill, parseArgs } from "./backfill-reward-legacy.mjs";

describe("backfill-reward-legacy", () => {
  let mockStore = {};
  let writeCount = 0;

  function createMockFirestore() {
    return {
      collection: (colName) => ({
        where: (field, op, val) => ({
          get: async () => {
            const docs = [];
            const col = mockStore[colName] || {};
            for (const [id, data] of Object.entries(col)) {
              if (op === "==" && data[field] === val) {
                docs.push({
                  id,
                  data: () => ({ ...data }),
                });
              }
            }
            return { docs };
          },
        }),
        doc: (id) => ({
          _id: id,
        }),
      }),
      batch: () => {
        const operations = [];
        return {
          update: (docRef, data) => {
            operations.push(() => {
              writeCount++;
              const id = docRef._id;
              mockStore.consultationRequests[id] = {
                ...mockStore.consultationRequests[id],
                ...data,
              };
            });
          },
          commit: async () => {
            for (const op of operations) op();
          },
        };
      },
    };
  }

  beforeEach(() => {
    writeCount = 0;
    mockStore = {
      consultationRequests: {
        req1_appr: { rewardStatus: "approved", customerName: "개인정보1", phone: "010-1111-2222" },
        req2_conf: { rewardStatus: "confirmed", customerName: "개인정보2", phone: "010-3333-4444" },
        req3_paid: { rewardStatus: "paid", customerName: "개인정보3", phone: "010-5555-6666" },
        req4_already: { rewardStatus: "approved", rewardPricingMode: "legacy" },
        req5_req: { rewardStatus: "requested" },
        req6_void: { rewardStatus: "void" },
      },
    };
  });

  it("1. 인자 파싱 (parseArgs)", () => {
    expect(parseArgs([])).toEqual({ isApply: false, confirmCount: undefined });
    expect(parseArgs(["--apply", "--confirm", "42"])).toEqual({ isApply: true, confirmCount: 42 });
  });

  it("2. 기본 미리보기 모드에서는 쓰기 0회이며 requested 및 void는 대상에서 제외됨", async () => {
    const firestore = createMockFirestore();
    const logs = [];
    const log = (msg) => logs.push(msg);

    const res = await runBackfill({ firestore, argv: [], log });

    expect(res.mode).toBe("preview");
    expect(res.totalCount).toBe(3); // req1_appr, req2_conf, req3_paid
    expect(res.statusCounts).toEqual({ approved: 1, confirmed: 1, paid: 1 });
    expect(res.writes).toBe(0);
    expect(writeCount).toBe(0);

    // 개인정보(이름/연락처)가 로그에 노출되지 않고 ID 앞 6자만 노출되는지 확인
    const logText = logs.join(" ");
    expect(logText).not.toContain("개인정보");
    expect(logText).not.toContain("010-");
    expect(logText).toContain("req1_a...");
  });

  it("3. --apply 시 건수 불일치하면 예외를 던지고 쓰기를 수행하지 않음", async () => {
    const firestore = createMockFirestore();
    const log = vi.fn();

    await expect(
      runBackfill({ firestore, argv: ["--apply", "--confirm", "99"], log })
    ).rejects.toThrow("확인 건수 불일치: 실제 대상 3건 != 입력 99건");

    expect(writeCount).toBe(0);
  });

  it("4. --apply --confirm <건수> 일치 시 400건 단위 배치 쓰기 및 재조회 검증", async () => {
    const firestore = createMockFirestore();
    const logs = [];
    const log = (msg) => logs.push(msg);

    const res = await runBackfill({ firestore, argv: ["--apply", "--confirm", "3"], log });

    expect(res.mode).toBe("apply");
    expect(res.updatedCount).toBe(3);
    expect(res.remainingCount).toBe(0);
    expect(writeCount).toBe(3);

    expect(mockStore.consultationRequests.req1_appr.rewardPricingMode).toBe("legacy");
    expect(mockStore.consultationRequests.req2_conf.rewardPricingMode).toBe("legacy");
    expect(mockStore.consultationRequests.req3_paid.rewardPricingMode).toBe("legacy");
  });
});
