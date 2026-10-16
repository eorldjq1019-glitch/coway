import { describe, it, expect, vi, beforeEach } from "vitest";
import { purgeMessageJobsOlderThan, purgeMessageJobsForLead } from "./db/messageJobRetention.js";
import { purgeLeadImmediately, runLeadRetentionPurge } from "./db/retention.js";

const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockConsultationSet = vi.fn().mockResolvedValue(undefined);
let mockJobs: Array<{ id: string; consultationId?: string; recipient?: string; body?: string; createdAt?: Date; isPurged?: boolean }> = [];
let forceGetError = false;

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./db/agentIntake.js", () => ({ expireUnconfirmedAgentIntakes: vi.fn().mockResolvedValue({ expiredCount: 0 }) }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) =>
      cb({
        get: vi.fn(async () => ({ exists: false, data: () => null })),
        set: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      })
    ),
    collection: vi.fn((coll: string) => {
      if (coll === "messageJobs") {
        let cutoffDate: Date | null = null;
        let cidFilter: string | null = null;
        const qObj: any = {
          where: vi.fn((f: string, _op: string, v: any) => {
            if (f === "createdAt") cutoffDate = v?.toDate ? v.toDate() : new Date(v);
            if (f === "consultationId") cidFilter = String(v);
            return qObj;
          }),
          orderBy: vi.fn().mockReturnThis(),
          startAfter: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => {
            if (forceGetError) throw new Error("Firestore query failure");
            const docs = mockJobs.filter((j) => {
              if (cutoffDate && j.createdAt && j.createdAt.getTime() > cutoffDate.getTime()) return false;
              if (cidFilter && j.consultationId !== cidFilter) return false;
              return true;
            }).map((j) => ({
              id: j.id,
              ref: { id: j.id },
              data: () => ({ ...j }),
            }));
            return { docs };
          }),
        };
        return qObj;
      }
      if (coll === "consultationRequests") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => ({ name: "홍길동", phone: "01012345678", email: "h@test.com" }),
            }),
            set: mockConsultationSet,
            update: vi.fn().mockResolvedValue(undefined),
          })),
          where: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnValue({ get: vi.fn().mockResolvedValue({ docs: [] }) }),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: true, data: () => ({ retentionDays: 1826 }) }) })),
        add: vi.fn().mockResolvedValue({ id: "added-id" }),
      };
    }),
    batch: vi.fn(() => ({
      set: mockBatchSet,
      commit: mockBatchCommit,
    })),
  },
}));

describe("PH17b: Message Jobs Retention & Purge", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockJobs = [];
    forceGetError = false;
    mockBatchSet.mockImplementation((ref: { id: string }, data: Record<string, unknown>) => {
      const target = mockJobs.find((j) => j.id === ref.id);
      if (target) Object.assign(target, data);
    });
  });

  it("1. purgeMessageJobsOlderThan: 만료 건 2개 비식별, 최근/기파기 제외", async () => {
    const cutoff = new Date(Date.now() - 1826 * 86400000);
    const now = new Date();
    mockJobs = [
      { id: "j1", createdAt: new Date(cutoff.getTime() - 10000), recipient: "01011112222", body: "오래된문자1" },
      { id: "j2", createdAt: new Date(cutoff.getTime() - 20000), recipient: "01033334444", body: "오래된문자2" },
      { id: "j3", createdAt: new Date(cutoff.getTime() + 100000), recipient: "01055556666", body: "최신문자" },
      { id: "j4", createdAt: new Date(cutoff.getTime() - 30000), recipient: "010-****-****", body: "***", isPurged: true },
    ];
    const purgedCount = await purgeMessageJobsOlderThan(cutoff, now);
    expect(purgedCount).toBe(2);
    expect(mockBatchSet).toHaveBeenCalledTimes(2);
    expect(mockJobs[0]).toMatchObject({ recipient: "010-****-****", body: "***", isPurged: true });
    expect(mockJobs[0].purgedReason).toContain("보유기간");
    expect(mockJobs[1]).toMatchObject({ recipient: "010-****-****", body: "***", isPurged: true });
    expect(mockJobs[2].recipient).toBe("01055556666");
    expect(mockJobs[3].body).toBe("***");
  });

  it("2. purgeMessageJobsForLead: 지정 상담 ID의 문자 작업만 비식별", async () => {
    const now = new Date();
    mockJobs = [
      { id: "j1", consultationId: "c1", recipient: "01011112222", body: "문자1" },
      { id: "j2", consultationId: "c2", recipient: "01033334444", body: "문자2" },
    ];
    const count = await purgeMessageJobsForLead("c1", now);
    expect(count).toBe(1);
    expect(mockJobs[0].recipient).toBe("010-****-****");
    expect(mockJobs[0].isPurged).toBe(true);
    expect(mockJobs[0].purgedReason).toContain("즉시 파기");
    expect(mockJobs[1].recipient).toBe("01033334444");
  });

  it("3. 대상이 0건이면 commit 미호출 및 0 반환", async () => {
    mockJobs = [];
    const count = await purgeMessageJobsOlderThan(new Date(), new Date());
    expect(count).toBe(0);
    expect(mockBatchCommit).not.toHaveBeenCalled();
  });

  it("4. Firestore get() 에러 시 함수 자체에서 예외 전파", async () => {
    forceGetError = true;
    await expect(purgeMessageJobsOlderThan(new Date(), new Date())).rejects.toThrow("Firestore query failure");
  });

  it("5. 연결 확인: purgeLeadImmediately 호출 시 해당 상담의 messageJobs도 함께 비식별", async () => {
    mockJobs = [{ id: "j-conn", consultationId: "lead-1", recipient: "01055556666", body: "상담문자" }];
    await purgeLeadImmediately("lead-1");
    expect(mockConsultationSet).toHaveBeenCalled();
    expect(mockJobs[0].recipient).toBe("010-****-****",);
    expect(mockJobs[0].isPurged).toBe(true);
  });

  it("6. 연결 확인: messageJobs 처리 중 예외 발생해도 purgeLeadImmediately는 정상 완료", async () => {
    mockJobs = [{ id: "j-err", consultationId: "lead-2" }];
    forceGetError = true;
    const res = await purgeLeadImmediately("lead-2");
    expect(res).toBeDefined();
    expect(mockConsultationSet).toHaveBeenCalled();
  });

  it("7. 연결 확인: runLeadRetentionPurge 호출 시 purgeMessageJobsOlderThan 연동 실행", async () => {
    const cutoff = new Date(Date.now() - 1900 * 86400000);
    mockJobs = [{ id: "j-purge", createdAt: cutoff, recipient: "01077778888", body: "오래된문자" }];
    await runLeadRetentionPurge("system", 1826);
    expect(mockJobs[0].recipient).toBe("010-****-****",);
    expect(mockJobs[0].isPurged).toBe(true);
  });
});
