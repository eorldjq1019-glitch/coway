import { describe, it, expect, beforeEach } from "vitest";
import {
  reserveAttempt,
  recordSuccess,
  resetAuthLocksForTests,
  getLockDocForTests,
  lockDocId,
  pwSubject,
  getActivePwLockStart,
  setLockOpenId,
} from "./authLock.js";

describe("authLock pw extension (server/authLock.pw.test.ts)", () => {
  beforeEach(() => {
    resetAuthLocksForTests();
  });

  it("1. 'A@B.com ' 5회 reserveAttempt 시 getActivePwLockStart가 5번째 시도의 now 반환", async () => {
    const raw = "A@B.com ";
    const subject = pwSubject(raw);
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, undefined, now);
    }
    const start = await getActivePwLockStart("a@b.com", now);
    expect(start).toBe(now);
  });

  it("2. 4회만 시도하면 getActivePwLockStart는 null", async () => {
    const raw = "A@B.com ";
    const subject = pwSubject(raw);
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) {
      await reserveAttempt("pw", subject, undefined, now);
    }
    const start = await getActivePwLockStart("a@b.com", now);
    expect(start).toBeNull();
  });

  it("3. 5회 뒤 now + 5*60_000 + 1 로 getActivePwLockStart 호출 시 null (잠금 풀림)", async () => {
    const raw = "A@B.com ";
    const subject = pwSubject(raw);
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, undefined, now);
    }
    const unlocked = await getActivePwLockStart("a@b.com", now + 5 * 60_000 + 1);
    expect(unlocked).toBeNull();
  });

  it("4. recordSuccess('pw', subject) 뒤 getActivePwLockStart는 null", async () => {
    const raw = "A@B.com ";
    const subject = pwSubject(raw);
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, undefined, now);
    }
    await recordSuccess("pw", subject);
    const start = await getActivePwLockStart("a@b.com", now);
    expect(start).toBeNull();
  });

  it("5. 5회 뒤 setLockOpenId(id, 'uid-1') 호출 시 openId가 'uid-1'로 저장됨", async () => {
    const raw = "A@B.com ";
    const subject = pwSubject(raw);
    const id = lockDocId("pw", subject);
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      await reserveAttempt("pw", subject, undefined, now);
    }
    await setLockOpenId(id, "uid-1");
    expect(getLockDocForTests(id)?.openId).toBe("uid-1");
  });
});
