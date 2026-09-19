import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  acquireConsultationLock,
  heartbeatConsultationLock,
  unlockConsultation,
  forceUnlockConsultation,
} from "./db/consultationLocks.js";
import { claimLeadWithLock } from "./db/leadInbox.js";

interface MockDocState {
  data: Record<string, any>;
}

const mockDocStore = new Map<string, MockDocState>();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn(() => ({
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => {
            const state = mockDocStore.get(docId);
            return {
              exists: !!state,
              data: () => state?.data ?? null,
            };
          }),
          update: vi.fn(async (updateData: any) => {
            const state = mockDocStore.get(docId) ?? { data: {} };
            for (const [key, val] of Object.entries(updateData)) {
              if (val && typeof val === "object" && (val as any).isDelete) {
                delete state.data[key];
              } else {
                state.data[key] = val;
              }
            }
            mockDocStore.set(docId, state);
          }),
        })),
      })),
      runTransaction: vi.fn(async (updateFn: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async (docRef: any) => {
            const state = mockDocStore.get(docRef.id);
            return {
              exists: !!state,
              data: () => state?.data ?? null,
            };
          }),
          update: vi.fn((docRef: any, updateData: any) => {
            const state = mockDocStore.get(docRef.id) ?? { data: {} };
            for (const [key, val] of Object.entries(updateData)) {
              if (val && typeof val === "object" && (val as any).isDelete) {
                delete state.data[key];
              } else {
                state.data[key] = val;
              }
            }
            mockDocStore.set(docRef.id, state);
          }),
        };
        return await updateFn(tx);
      }),
    },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  getFirestore: vi.fn(() => ({})),
  Timestamp: {
    fromMillis: (ms: number) => ({
      toMillis: () => ms,
      toDate: () => new Date(ms),
    }),
  },
  FieldValue: {
    delete: () => ({ isDelete: true }),
  },
}));

vi.mock("./db/collections.js", () => {
  return {
    CONSULTATIONS: "consultationRequests",
    consultationDoc: (id: string) => {
      const state = mockDocStore.get(id);
      return {
        id,
        get: vi.fn(async () => ({
          exists: !!state,
          data: () => state?.data ?? null,
        })),
        update: vi.fn(async (updateData: any) => {
          const cur = mockDocStore.get(id) ?? { data: {} };
          for (const [key, val] of Object.entries(updateData)) {
            if (val && typeof val === "object" && (val as any).isDelete) {
              delete cur.data[key];
            } else {
              cur.data[key] = val;
            }
          }
          mockDocStore.set(id, cur);
        }),
      };
    },
  };
});

vi.mock("./db/admin.js", () => ({
  createAuditLog: vi.fn(async () => {}),
}));

describe("M35c: consultationLocks & leadInbox transaction lock tests", () => {
  beforeEach(() => {
    mockDocStore.clear();
    mockDocStore.set("lead-1", {
      data: { id: "lead-1", customerName: "테스트고객", status: "new" },
    });
    vi.clearAllMocks();
  });

  it("동시 acquireConsultationLock 요청 시 첫 번째만 획득하고 두 번째는 잠금 감지", async () => {
    let acquiredCount = 0;
    const res1 = await acquireConsultationLock("lead-1", "agent-1", "상담원1");
    if (!res1.isLocked) acquiredCount++;
    expect(res1.isLocked).toBe(false);
    expect(res1.lockedBy.openId).toBe("agent-1");

    let conflictCount = 0;
    await expect(
      acquireConsultationLock("lead-1", "agent-2", "상담원2")
    ).rejects.toSatisfy((err: any) => {
      if (err.code === "CONFLICT") conflictCount++;
      return err.code === "CONFLICT";
    });
    expect(acquiredCount).toBe(1);
    expect(conflictCount).toBe(1);
  });

  it("claimLeadWithLock: 선점 중인 건을 다른 상담원이 요청하면 예외 발생", async () => {
    const claim1 = await claimLeadWithLock("lead-1", "agent-1", "상담원1");
    expect(claim1.assigneeId).toBe("agent-1");

    await expect(
      claimLeadWithLock("lead-1", "agent-2", "상담원2")
    ).rejects.toSatisfy((err: any) => err.code === "CONFLICT");
  });

  it("heartbeat: 락 소유자만 연장 가능하고 타인은 에러", async () => {
    await acquireConsultationLock("lead-1", "agent-1", "상담원1");

    const hb = await heartbeatConsultationLock("lead-1", "agent-1", "상담원1");
    expect(hb.success).toBe(true);

    await expect(
      heartbeatConsultationLock("lead-1", "agent-2", "상담원2")
    ).rejects.toThrow("락 소유자만 하트비트를 갱신할 수 있습니다.");
  });

  it("unlock & forceUnlock: 락 해제 후 다른 상담원이 선점 가능", async () => {
    await acquireConsultationLock("lead-1", "agent-1", "상담원1");
    await unlockConsultation("lead-1", "agent-1");

    // unlock 후 재선점 성공
    const res2 = await acquireConsultationLock("lead-1", "agent-2", "상담원2");
    expect(res2.isLocked).toBe(false);
    expect(res2.lockedBy.openId).toBe("agent-2");

    // 관리자 강제 해제
    await forceUnlockConsultation("lead-1", "오랜 부재로 강제 해제", "admin-1");
    const res3 = await acquireConsultationLock("lead-1", "agent-3", "상담원3");
    expect(res3.isLocked).toBe(false);
    expect(res3.lockedBy.openId).toBe("agent-3");
  });

  it("정상 Timestamp인 경우 15분 미만이면 선점 충돌(CONFLICT) 발생", async () => {
    mockDocStore.set("lead-normal-time", {
      data: {
        id: "lead-normal-time",
        lockedBy: {
          openId: "agent-1",
          name: "상담원1",
          lockedAt: {
            toMillis: () => Date.now(),
          },
        },
      },
    });

    await expect(
      acquireConsultationLock("lead-normal-time", "agent-2", "상담원2")
    ).rejects.toSatisfy((err: any) => err.code === "CONFLICT");
  });

  it("깨진 값(잘못된 문자열 등)으로 lockedAt 파싱 실패 시 락을 유효한 것으로 처리하여 CONFLICT 발생", async () => {
    mockDocStore.set("lead-broken-lock", {
      data: {
        id: "lead-broken-lock",
        lockedBy: {
          openId: "agent-1",
          name: "상담원1",
          lockedAt: "invalid-date-string-cannot-be-parsed",
        },
      },
    });

    await expect(
      acquireConsultationLock("lead-broken-lock", "agent-2", "상담원2")
    ).rejects.toSatisfy((err: any) => err.code === "CONFLICT");
  });
});
