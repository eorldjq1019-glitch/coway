import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

const mockDocStore = new Map<string, any>();
let txLock = Promise.resolve();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id: string) => ({
        id,
        get: vi.fn(async () => {
          const val = mockDocStore.get(`${colName}/${id}`);
          return { exists: !!val, data: () => val };
        }),
        set: vi.fn(async (data: any) => mockDocStore.set(`${colName}/${id}`, data)),
        update: vi.fn(async (patch: any) => {
          const cur = mockDocStore.get(`${colName}/${id}`) || {};
          mockDocStore.set(`${colName}/${id}`, { ...cur, ...patch });
        }),
      })),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn(async () => ({ docs: [] })),
    })),
    runTransaction: vi.fn(async (updateFn: any) => {
      const prev = txLock;
      let release: () => void;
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
          update: vi.fn((ref: any, data: any) => {
            const key = `consultationRequests/${ref.id}`;
            const cur = mockDocStore.get(key) || {};
            mockDocStore.set(key, { ...cur, ...data });
          }),
          set: vi.fn((ref: any, data: any) => {
            mockDocStore.set(`rate_guard/${ref.id}`, data);
          }),
        };
        return await updateFn(tx);
      } finally {
        release!();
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
    it("(a) 빈 락 동시 acquire 시 첫 요청만 획득하고 두 번째는 락 감지", async () => {
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      const r1 = await acquireConsultationLock("c-1", "agent-1", "상담원1");
      expect(r1.isLocked).toBe(false);
      expect(r1.lockedBy.openId).toBe("agent-1");

      const r2 = await acquireConsultationLock("c-1", "agent-2", "상담원2");
      expect(r2.isLocked).toBe(true);
      expect(r2.lockedBy.openId).toBe("agent-1");
    });

    it("(b) 15분 만료된 락은 새 상담원이 획득 성공", async () => {
      const expiredMs = Date.now() - 16 * 60 * 1000;
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1",
        lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(expiredMs) },
      });
      const r2 = await acquireConsultationLock("c-1", "agent-2", "상담원2");
      expect(r2.isLocked).toBe(false);
      expect(r2.lockedBy.openId).toBe("agent-2");
    });

    it("(c) 타인 유효 락에 대한 heartbeat 시도는 예외로 거절", async () => {
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1",
        lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(Date.now()) },
      });
      await expect(
        heartbeatConsultationLock("c-1", "agent-2", "상담원2")
      ).rejects.toThrow("락 소유자만 하트비트를 갱신할 수 있습니다.");
    });

    it("(d) 16분 만료된 자기 락에 대한 heartbeat 시도는 만료로 거절", async () => {
      const expiredMs = Date.now() - 16 * 60 * 1000;
      mockDocStore.set("consultationRequests/c-1", {
        id: "c-1",
        lockedBy: { openId: "agent-1", name: "상담원1", lockedAt: Timestamp.fromMillis(expiredMs) },
      });
      await expect(
        heartbeatConsultationLock("c-1", "agent-1", "상담원1")
      ).rejects.toThrow("만료된 락은 하트비트로 갱신할 수 없습니다");
    });

    it("(e) 동시 2건 직렬화 시 단 하나만 락 획득", async () => {
      mockDocStore.set("consultationRequests/c-1", { id: "c-1", status: "new" });
      const [r1, r2] = await Promise.all([
        acquireConsultationLock("c-1", "agent-1", "상담원1"),
        acquireConsultationLock("c-1", "agent-2", "상담원2"),
      ]);
      const acquiredCount = [r1, r2].filter((r) => !r.isLocked).length;
      expect(acquiredCount).toBe(1);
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
    it("(a) 주민번호/계좌번호 키 차단", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      await expect(
        buildOrUpdateIntakePacket("c-1", { residentRegistrationNumber: "900101-1234567" })
      ).rejects.toThrow("주민등록번호");

      await expect(
        buildOrUpdateIntakePacket("c-1", { accountNumber: "123456789012" })
      ).rejects.toThrow("계좌번호");
    });

    it("(b) birthOrRegNo 필드에 13자리 주민번호 패턴 입력 시 거부", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      await expect(
        buildOrUpdateIntakePacket("c-1", { birthOrRegNo: "9001011234567" })
      ).rejects.toThrow("민감정보 패턴");
    });

    it("(c) note 값 패턴(공백 주민번호, 대시 주민번호, 12자리 계좌번호) 차단", async () => {
      const { buildOrUpdateIntakePacket } = await import("./db/intakePackets.js");
      await expect(
        buildOrUpdateIntakePacket("c-1", { note: "고객 주민번호: 900101 1234567" })
      ).rejects.toThrow("민감정보 패턴");

      await expect(
        buildOrUpdateIntakePacket("c-1", { note: "환불계좌 123456789012 입니다" })
      ).rejects.toThrow("민감정보 패턴");
    });
  });
});
