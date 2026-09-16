import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { checkPhoneRateGuard } from "./db/rateGuard.js";

const mockDocStore = new Map<string, any>();
let txLock = Promise.resolve();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id: string) => ({
        id,
        get: vi.fn(async () => { const val = mockDocStore.get(`${colName}/${id}`); return { exists: !!val, data: () => val }; }),
        set: vi.fn(async (data: any) => mockDocStore.set(`${colName}/${id}`, data)),
        update: vi.fn(async (patch: any) => { const cur = mockDocStore.get(`${colName}/${id}`) || {}; mockDocStore.set(`${colName}/${id}`, { ...cur, ...patch }); }),
      })),
      where: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), get: vi.fn(async () => ({ docs: [] })),
    })),
    runTransaction: vi.fn(async (updateFn: any) => {
      const prev = txLock;
      let release: (() => void) | undefined;
      txLock = new Promise<void>((r) => { release = r; });
      await prev;
      try {
        const tx = {
          get: vi.fn(async (refOrQuery: any) => {
            if (refOrQuery?.id) {
              const val = mockDocStore.get(`consultationRequests/${refOrQuery.id}`) || mockDocStore.get(`rate_guard/${refOrQuery.id}`);
              return { exists: !!val, data: () => val };
            }
            return { docs: [] };
          }),
          update: vi.fn((ref: any, data: any) => { const key = `consultationRequests/${ref.id}`; mockDocStore.set(key, { ...(mockDocStore.get(key) || {}), ...data }); }),
          set: vi.fn((ref: any, data: any) => { mockDocStore.set(`rate_guard/${ref.id}`, data); }),
        };
        return await updateFn(tx);
      } finally {
        if (release) release();
      }
    }),
  },
}));

vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: (id: string) => ({ id, collection: vi.fn() }),
}));

vi.mock("./db/admin.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-1"),
}));

import { acquireConsultationLock, heartbeatConsultationLock } from "./db/consultationLocks.js";
import { maskPhoneNumber } from "./db/crmActivities.js";
import { normalizePhoneKr } from "../shared/phoneNormalize.js";

describe("COWAY-FIX-A2 Atomic Transactions & Validations", () => {
  beforeEach(() => {
    mockDocStore.clear();
    vi.clearAllMocks();
  });

  describe("1. 락 트랜잭션 동시성 (consultationLocks)", () => {
    it("(a) 빈 락 동시 acquire 시 첫 요청만 획득하고 두 번째는 CONFLICT throw", async () => {
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      const r1 = await acquireConsultationLock("c-1", "agent-1", "상담원1");
      expect(r1.isLocked).toBe(false);
      expect(r1.lockedBy.openId).toBe("agent-1");

      try {
        await acquireConsultationLock("c-1", "agent-2", "상담원2");
        expect.unreachable("락 충돌 시 CONFLICT throw 되어야 합니다.");
      } catch (err: any) {
        expect(err.code).toBe("CONFLICT");
      }
    });

    it("(b) 15분 만료된 락은 새 상담원이 획득 성공", async () => {
      const expiredMs = Date.now() - 16 * 60 * 1000;
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1", lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(expiredMs) },
      });
      const r2 = await acquireConsultationLock("c-1", "agent-2", "상담원2");
      expect(r2.isLocked).toBe(false);
      expect(r2.lockedBy.openId).toBe("agent-2");
    });

    it("(c) 타인 유효 락에 대한 heartbeat 시도는 예외로 거절", async () => {
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1", lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(Date.now()) },
      });
      await expect(heartbeatConsultationLock("c-1", "agent-2", "상담원2")).rejects.toThrow("락 소유자만 하트비트를 갱신할 수 있습니다.");
    });

    it("(d) 16분 만료된 자기 락에 대한 heartbeat 시도는 만료로 거절", async () => {
      const expiredMs = Date.now() - 16 * 60 * 1000;
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1", lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(expiredMs) },
      });
      await expect(heartbeatConsultationLock("c-1", "agent-1", "상담원1")).rejects.toThrow("만료된 락은 하트비트로 갱신할 수 없습니다");
    });

    it("(e) 동시 2건 직렬화 시 단 하나만 락 획득 (나머지는 CONFLICT)", async () => {
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      const results = await Promise.allSettled([
        acquireConsultationLock("c-1", "agent-1", "상담원1"),
        acquireConsultationLock("c-1", "agent-2", "상담원2"),
      ]);
      const successCount = results.filter((r) => r.status === "fulfilled").length;
      expect(successCount).toBe(1);
    });
  });

  describe("2. 전화번호 정규화 및 마스킹 검증", () => {
    it("(a) +82, 0082 및 하이픈/공백 정규화 동치", () => {
      expect(normalizePhoneKr("+821012345678")).toBe("01012345678");
      expect(normalizePhoneKr("+82 10 1234 5678")).toBe("01012345678");
      expect(normalizePhoneKr("010-1234-5678")).toBe("01012345678");
      expect(normalizePhoneKr("00821012345678")).toBe("01012345678");
    });

    it("(b) 마스킹 통일 검증", () => {
      expect(maskPhoneNumber("010-1234-5678")).toBe("010-****-5678");
      expect(maskPhoneNumber("010 1234 5678")).toBe("010-****-5678");
      expect(maskPhoneNumber("02-1234-5678")).toBe("02-****-5678");
      expect(maskPhoneNumber("02-123-4567")).toBe("021****4567");
    });
  });

  describe("3. 민감정보 평문 저장 방어 및 값 패턴 차단", () => {
    it("(a) { rrn: '9001011234567' } 400 거부", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      await expect(buildOrUpdateIntakePacket("c-1", { rrn: "9001011234567" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(buildOrUpdateIntakePacket("c-1", { residentRegistrationNumber: "900101-1234567" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(buildOrUpdateIntakePacket("c-1", { accountNumber: "123456789012" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("(b) birthOrRegNo 필드에 13자리 주민번호 패턴 입력 시 거부", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      await expect(buildOrUpdateIntakePacket("c-1", { birthOrRegNo: "9001011234567" })).rejects.toThrow("민감정보 패턴");
    });

    it("(c) note 값 패턴 차단 및 { memo: '01012345678' } 200, { memo: '9001011234567' } 400, { phone: '+821012345678' } 200", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      await expect(buildOrUpdateIntakePacket("c-1", { note: "고객 주민번호: 900101 1234567" })).rejects.toThrow("민감정보 패턴");
      await expect(buildOrUpdateIntakePacket("c-1", { note: "환불계좌 123456789012 입니다" })).rejects.toThrow("민감정보 패턴");
      const okMemo = await buildOrUpdateIntakePacket("c-1", { memo: "01012345678" });
      expect(okMemo).toBeDefined();
      await expect(buildOrUpdateIntakePacket("c-1", { memo: "9001011234567" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      const okPhone = await buildOrUpdateIntakePacket("c-1", { phone: "+821012345678" });
      expect(okPhone).toBeDefined();
    });

    it("(d) 배열 필드(notes) 내 원소의 주민번호 패턴 차단 (BAD_REQUEST 400)", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      try {
        await buildOrUpdateIntakePacket("c-1", { notes: ["900101-1234567"] });
        expect.unreachable("배열 내 주민번호는 BAD_REQUEST로 거부되어야 합니다.");
      } catch (err: any) {
        expect(err.code).toBe("BAD_REQUEST");
        expect(err.message).toMatch(/민감정보 패턴/);
      }
    });

    it("(e) +82 및 0082 전화번호 후보는 계좌번호 오탐 없이 정상 허용 (400 아님)", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      const res1 = await buildOrUpdateIntakePacket("c-1", { phone: "+821012345678" });
      expect(res1).toBeDefined();
      const res2 = await buildOrUpdateIntakePacket("c-1", { emergencyPhone: "00821012345678" });
      expect(res2).toBeDefined();
    });
  });

  describe("4. 레이트가드 장애 시 예외 전파 검증", () => {
    it("get reject 시 429(TOO_MANY_REQUESTS)가 아닌 INTERNAL로 전파", async () => {
      const rejectTx = { get: vi.fn().mockRejectedValue(new Error("Firestore connection aborted")), set: vi.fn() };
      const rejectDb = { collection: () => ({ doc: () => ({ id: "hash" }) }), runTransaction: vi.fn(async (fn: any) => fn(rejectTx)) };
      try {
        await checkPhoneRateGuard("010-1234-5678", Date.now(), rejectDb);
        expect.unreachable("get reject 시 오류가 throw 되어야 합니다.");
      } catch (err: any) {
        expect(err.code).not.toBe("TOO_MANY_REQUESTS");
        expect(err.code).toBe("INTERNAL_SERVER_ERROR");
      }
    });
  });
});
