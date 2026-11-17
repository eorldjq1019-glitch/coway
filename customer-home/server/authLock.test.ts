import { describe, it, expect, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import {
  reserveAttempt,
  refundAttempt,
  recordSuccess,
  unlock,
  lockDocId,
  resetAuthLocksForTests,
  getLockDocForTests,
  LOCK_DURATIONS_MS,
  LOCK_IDLE_RESET_MS,
} from "./authLock.js";

describe("authLock engine", () => {
  beforeEach(() => {
    resetAuthLocksForTests();
  });

  it("5번째 차감에서 1단계 5분 잠금", async () => {
    const subject = "test-user-1";
    const T = 1_000_000;

    for (let i = 0; i < 4; i++) {
      const res = await reserveAttempt("otp", subject, undefined, T);
      expect(res.stage).toBe(0);
      expect(res.lockedNow).toBe(false);
    }

    const fifth = await reserveAttempt("otp", subject, undefined, T);
    expect(fifth).toEqual({
      id: lockDocId("otp", subject),
      stage: 1,
      lockedNow: true,
    });

    await expect(
      reserveAttempt("otp", subject, undefined, T + 1000)
    ).rejects.toThrow(TRPCError);

    try {
      await reserveAttempt("otp", subject, undefined, T + 1000);
      expect.fail("should have thrown");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toContain("5분");
    }
  });

  it("잠긴 동안 시도는 횟수 불변", async () => {
    const subject = "test-user-2";
    const T = 1_000_000;

    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, T);
    }

    for (let i = 0; i < 10; i++) {
      await expect(
        reserveAttempt("otp", subject, undefined, T + 2000)
      ).rejects.toThrow(TRPCError);
    }

    const doc = getLockDocForTests(lockDocId("otp", subject));
    expect(doc?.fails).toBe(0);
    expect(doc?.stage).toBe(1);
  });

  it("해제 후 다시 5회면 2단계 10분, 그다음 3단계 30분, 그다음 4단계 영구", async () => {
    const subject = "test-user-3";
    let now = 1_000_000;

    // Stage 1: 5 fails -> locked 5 min
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, now);
    }
    const doc1 = getLockDocForTests(lockDocId("otp", subject));
    expect(doc1?.stage).toBe(1);
    expect(doc1?.lockedUntil).toBe(now + LOCK_DURATIONS_MS[0]);

    // Move past stage 1 lock
    now = (doc1?.lockedUntil ?? now) + 1;

    // Stage 2: 5 fails -> locked 10 min
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, now);
    }
    const doc2 = getLockDocForTests(lockDocId("otp", subject));
    expect(doc2?.stage).toBe(2);
    expect(doc2?.lockedUntil).toBe(now + 600000);

    // Move past stage 2 lock
    now = (doc2?.lockedUntil ?? now) + 1;

    // Stage 3: 5 fails -> locked 30 min
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, now);
    }
    const doc3 = getLockDocForTests(lockDocId("otp", subject));
    expect(doc3?.stage).toBe(3);
    expect(doc3?.lockedUntil).toBe(now + 1800000);

    // Move past stage 3 lock
    now = (doc3?.lockedUntil ?? now) + 1;

    // Stage 4: 5 fails -> permanent (lockedUntil === null)
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, now);
    }
    const doc4 = getLockDocForTests(lockDocId("otp", subject));
    expect(doc4?.stage).toBe(4);
    expect(doc4?.lockedUntil).toBeNull();

    // In stage 4, any reserve throws permanent message
    try {
      await reserveAttempt("otp", subject, undefined, now + 1000);
      expect.fail("should throw permanent message");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toBe("보안을 위해 잠겼습니다. 관리자에게 문의하세요.");
    }
  });

  it("성공하면 0으로", async () => {
    const subject = "test-user-4";
    const T = 1_000_000;

    for (let i = 0; i < 3; i++) {
      await reserveAttempt("otp", subject, undefined, T);
    }

    await recordSuccess("otp", subject, T + 1000);

    const doc = getLockDocForTests(lockDocId("otp", subject));
    expect(doc === null || (doc.fails === 0 && doc.stage === 0)).toBe(true);
  });

  it("24시간 실패 없으면 0으로", async () => {
    const subject = "test-user-5";
    const T = 1_000_000;

    // Stage 1 lock
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("otp", subject, undefined, T);
    }

    // Now after 24 hours + 1 ms without failures
    const nextNow = T + LOCK_IDLE_RESET_MS + 1;
    const res = await reserveAttempt("otp", subject, undefined, nextNow);
    expect(res.stage).toBe(0);

    const doc = getLockDocForTests(lockDocId("otp", subject));
    expect(doc?.fails).toBe(1);
    expect(doc?.stage).toBe(0);
  });

  it("4단계는 24시간 뒤에도 그대로", async () => {
    const subject = "test-user-6";
    let now = 1_000_000;

    // Drive to stage 4
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 5; i++) {
        await reserveAttempt("otp", subject, undefined, now);
      }
      const d = getLockDocForTests(lockDocId("otp", subject));
      if (d?.lockedUntil) {
        now = d.lockedUntil + 1;
      }
    }

    // Even 48 hours later, still rejected with permanent message
    try {
      await reserveAttempt("otp", subject, undefined, now + 48 * 3600_000);
      expect.fail("should have thrown permanent lock");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("TOO_MANY_REQUESTS");
      expect(err.message).toBe("보안을 위해 잠겼습니다. 관리자에게 문의하세요.");
    }
  });

  it("동시 요청 10건 중 5건만 통과", async () => {
    const subject = "test-user-7";
    const T = 1_000_000;

    const promises = Array.from({ length: 10 }, () =>
      reserveAttempt("otp", subject, undefined, T)
    );

    const results = await Promise.allSettled(promises);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled.length).toBe(5);
    expect(rejected.length).toBe(5);
  });

  it("refund 는 차감을 되돌린다", async () => {
    const subject = "test-user-8";
    const T = 1_000_000;

    await reserveAttempt("otp", subject, undefined, T);
    const r2 = await reserveAttempt("otp", subject, undefined, T);

    await refundAttempt(r2, T + 10);
    const docAfter1 = getLockDocForTests(lockDocId("otp", subject));
    expect(docAfter1?.fails).toBe(1);

    // 3 more reserves (fails becomes 2, 3, 4)
    await reserveAttempt("otp", subject, undefined, T + 20);
    await reserveAttempt("otp", subject, undefined, T + 30);
    await reserveAttempt("otp", subject, undefined, T + 40);

    // 5th reserve triggers lockNow
    const r5 = await reserveAttempt("otp", subject, undefined, T + 50);
    expect(r5.lockedNow).toBe(true);

    await refundAttempt(r5, T + 60);
    const docAfterRefundLock = getLockDocForTests(lockDocId("otp", subject));
    expect(docAfterRefundLock?.stage).toBe(0);
    expect(docAfterRefundLock?.lockedUntil).toBeNull();
    expect(docAfterRefundLock?.fails).toBe(4);
  });

  it("unlock 은 4단계도 초기화", async () => {
    const subject = "test-user-9";
    let now = 1_000_000;

    // Drive to stage 4
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 5; i++) {
        await reserveAttempt("otp", subject, undefined, now);
      }
      const d = getLockDocForTests(lockDocId("otp", subject));
      if (d?.lockedUntil) {
        now = d.lockedUntil + 1;
      }
    }

    const id = lockDocId("otp", subject);
    const prev = await unlock(id, now + 100);
    expect(prev?.stage).toBe(4);

    // reserve attempt passes
    const next = await reserveAttempt("otp", subject, undefined, now + 200);
    expect(next.stage).toBe(0);
  });
});
