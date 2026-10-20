import { describe, expect, it, vi } from "vitest";
import {
  executeBackfill,
  planBackfill,
  determineContractedAtValue,
  isCandidateLead,
} from "./backfill-contracted-at.mjs";

function createMockFirestore(initialConsultations = [], initialAuditLogs = []) {
  const consultationsMap = new Map();
  for (const c of initialConsultations) {
    consultationsMap.set(c.id, { ...c });
  }

  const auditLogsMap = new Map();
  for (const a of initialAuditLogs) {
    auditLogsMap.set(a.id, { ...a });
  }

  let commitCalls = 0;
  let updateCalls = [];

  const mockFirestore = {
    get commitCalls() {
      return commitCalls;
    },
    get updateCalls() {
      return updateCalls;
    },
    collection(name) {
      if (name === "consultationRequests") {
        return {
          get: async () => ({
            docs: Array.from(consultationsMap.entries()).map(([id, data]) => ({
              id,
              data: () => data,
            })),
          }),
          doc(id) {
            return {
              id,
              update: async (patch) => {
                updateCalls.push({ id, patch });
                const cur = consultationsMap.get(id) || {};
                consultationsMap.set(id, { ...cur, ...patch });
              },
            };
          },
        };
      }
      if (name === "auditLogs") {
        return {
          where(field, op, val) {
            return {
              where(f2, o2, v2) {
                return {
                  get: async () => {
                    const matched = [];
                    for (const [, item] of auditLogsMap.entries()) {
                      if (item[field] === val && item[f2] === v2) {
                        matched.push({
                          id: item.id,
                          data: () => item,
                        });
                      }
                    }
                    return { docs: matched };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unknown collection: ${name}`);
    },
    batch() {
      const ops = [];
      return {
        update(ref, patch) {
          ops.push({ ref, patch });
        },
        commit: async () => {
          commitCalls++;
          for (const op of ops) {
            await op.ref.update(op.patch);
          }
        },
      };
    },
  };

  return { mockFirestore, consultationsMap, auditLogsMap };
}

describe("D1A scripts/backfill-contracted-at.mjs 단위 시험", () => {
  it("기본 미리보기(dry-run) 모드는 쓰기 0회 실행", async () => {
    const { mockFirestore } = createMockFirestore([
      { id: "c-won-1", leadStage: "won", wonAt: new Date("2026-09-01") },
      { id: "c-won-2", leadStage: "installed", updatedAt: new Date("2026-09-02") },
      { id: "c-already", leadStage: "won", contractedAt: new Date("2026-08-01") },
      { id: "c-consulting", leadStage: "consulting", updatedAt: new Date("2026-09-03") },
    ]);

    const logs = [];
    const res = await executeBackfill(mockFirestore, ["node", "backfill.mjs"], (msg) => logs.push(msg));

    expect(res.mode).toBe("preview");
    expect(res.targetCount).toBe(2);
    expect(res.writesCount).toBe(0);
    expect(mockFirestore.commitCalls).toBe(0);
    expect(mockFirestore.updateCalls).toHaveLength(0);
    expect(logs.some((l) => l.includes("미리보기"))).toBe(true);
  });

  it("--confirm 건수 불일치 또는 누락 시 실행 거부 (쓰기 0회)", async () => {
    const { mockFirestore } = createMockFirestore([
      { id: "c-won-1", leadStage: "won", wonAt: new Date("2026-09-01") },
      { id: "c-won-2", leadStage: "installed", updatedAt: new Date("2026-09-02") },
    ]);

    // 누락
    const resMissing = await executeBackfill(mockFirestore, ["node", "backfill.mjs", "--apply"], () => {});
    expect(resMissing.mode).toBe("rejected");
    expect(resMissing.reason).toBe("confirm_missing");
    expect(resMissing.writesCount).toBe(0);
    expect(mockFirestore.commitCalls).toBe(0);

    // 불일치
    const resMismatch = await executeBackfill(
      mockFirestore,
      ["node", "backfill.mjs", "--apply", "--confirm", "999"],
      () => {}
    );
    expect(resMismatch.mode).toBe("rejected");
    expect(resMismatch.reason).toBe("confirm_mismatch");
    expect(resMismatch.writesCount).toBe(0);
    expect(mockFirestore.commitCalls).toBe(0);
  });

  it("근거 우선순위 검증: wonAt -> submittedToHqAt -> hqTransferredAt -> auditLogs -> updatedAt", async () => {
    const wonDate = new Date("2026-09-01T10:00:00Z");
    const hqSubDate = new Date("2026-09-02T10:00:00Z");
    const hqTransDate = new Date("2026-09-03T10:00:00Z");
    const auditDate = new Date("2026-09-04T10:00:00Z");
    const updateDate = new Date("2026-09-05T10:00:00Z");

    const { mockFirestore } = createMockFirestore(
      [],
      [
        {
          id: "a-1",
          entityId: "lead-audit",
          action: "lead.stage_change",
          afterJson: { stage: "won" },
          createdAt: auditDate,
        },
      ]
    );

    // 1. wonAt 우선
    const r1 = await determineContractedAtValue(
      "lead-1",
      { wonAt: wonDate, submittedToHqAt: hqSubDate, updatedAt: updateDate },
      mockFirestore
    );
    expect(r1.reason).toBe("wonAt");
    expect(r1.value).toBe(wonDate);

    // 2. submittedToHqAt 우선 (wonAt 없음)
    const r2 = await determineContractedAtValue(
      "lead-2",
      { submittedToHqAt: hqSubDate, hqTransferredAt: hqTransDate, updatedAt: updateDate },
      mockFirestore
    );
    expect(r2.reason).toBe("submittedToHqAt");
    expect(r2.value).toBe(hqSubDate);

    // 3. hqTransferredAt 우선 (wonAt, submittedToHqAt 없음)
    const r3 = await determineContractedAtValue(
      "lead-3",
      { hqTransferredAt: hqTransDate, updatedAt: updateDate },
      mockFirestore
    );
    expect(r3.reason).toBe("hqTransferredAt");
    expect(r3.value).toBe(hqTransDate);

    // 4. auditLog 우선 (앞선 필드 모두 없음)
    const r4 = await determineContractedAtValue("lead-audit", { updatedAt: updateDate }, mockFirestore);
    expect(r4.reason).toBe("auditLog");
    expect(r4.value).toBe(auditDate);

    // 5. updatedAt 폴백
    const r5 = await determineContractedAtValue("lead-5", { updatedAt: updateDate }, mockFirestore);
    expect(r5.reason).toBe("updatedAt");
    expect(r5.value).toBe(updateDate);
  });

  it("--apply 와 --confirm <정확한건수> 일치 시 400건 단위 배치 쓰기 및 재조회 검증", async () => {
    const { mockFirestore } = createMockFirestore([
      { id: "lead-apply-1", leadStage: "won", wonAt: new Date("2026-09-01") },
      { id: "lead-apply-2", leadStage: "installed", updatedAt: new Date("2026-09-02") },
    ]);

    const res = await executeBackfill(
      mockFirestore,
      ["node", "backfill.mjs", "--apply", "--confirm", "2"],
      () => {}
    );

    expect(res.mode).toBe("apply");
    expect(res.targetCount).toBe(2);
    expect(res.writesCount).toBe(2);
    expect(res.remainingCount).toBe(0);
    expect(mockFirestore.commitCalls).toBe(1);
    expect(mockFirestore.updateCalls).toHaveLength(2);
  });
});
