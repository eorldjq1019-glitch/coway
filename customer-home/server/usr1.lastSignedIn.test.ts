import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import type { Request } from "express";
import { COOKIE_NAME } from "../shared/const.js";

const mockUsersStore = new Map<string, any>();
const updateSpy = vi.fn();
const setSpy = vi.fn();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        if (colName !== "users") return {} as any;

        const makeDocRef = (docId: string) => ({
          id: docId,
          get: vi.fn(async () => {
            const data = mockUsersStore.get(docId);
            return {
              exists: !!data,
              id: docId,
              data: () => data,
            };
          }),
          set: vi.fn(async (data: any, options?: { merge?: boolean }) => {
            setSpy(data, options);
            if (options?.merge && mockUsersStore.has(docId)) {
              mockUsersStore.set(docId, { ...mockUsersStore.get(docId), ...data });
            } else {
              mockUsersStore.set(docId, { ...data });
            }
          }),
          update: vi.fn(async (patch: any) => {
            updateSpy(patch);
            const current = mockUsersStore.get(docId) || {};
            mockUsersStore.set(docId, { ...current, ...patch });
          }),
        });

        return {
          doc: vi.fn((docId: string) => makeDocRef(docId)),
          where: vi.fn((field: string, _op: string, val: any) => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                const entries = Array.from(mockUsersStore.entries()).filter(
                  ([_, d]) => d[field] === val
                );
                const docs = entries.map(([id, d]) => ({
                  id,
                  data: () => d,
                  ref: makeDocRef(id),
                }));
                return { empty: docs.length === 0, docs, size: docs.length };
              }),
            })),
          })),
        };
      },
    },
  };
});

vi.mock("./db/sessions.js", () => ({
  isSessionValid: vi.fn(async () => true),
  createSessionDoc: vi.fn(async () => {}),
  touchSessionDoc: vi.fn(async () => {}),
  revokeSessionDoc: vi.fn(async () => {}),
}));

import { upsertUser } from "./db/admin.users.js";
import { shouldTouchLastSignedIn } from "./_core/sdkLastSeen.js";
import { sdk } from "./_core/sdk.js";

describe("USR1 — 마지막 로그인 덮어쓰기 방지 및 10분 주기 쓰기 제한", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    updateSpy.mockClear();
    setSpy.mockClear();
  });

  it("① lastSignedIn 없이 upsertUser(이름만) → update 인자에 lastSignedIn 키 없음", async () => {
    const existingDate = new Date("2026-01-01T00:00:00.000Z");
    mockUsersStore.set("usr-001", {
      openId: "usr-001",
      name: "기존이름",
      role: "agent",
      lastSignedIn: Timestamp.fromDate(existingDate),
    });

    await upsertUser({ openId: "usr-001", name: "새이름" });

    expect(updateSpy).toHaveBeenCalledTimes(1);
    const updateArg = updateSpy.mock.calls[0][0];
    expect(updateArg).toBeDefined();
    expect("lastSignedIn" in updateArg).toBe(false);
    expect(updateArg.name).toBe("새이름");
  });

  it("② lastSignedIn 줌 → 그 값으로 업데이트됨", async () => {
    const originalDate = new Date("2026-01-01T00:00:00.000Z");
    const newDate = new Date("2026-10-20T10:00:00.000Z");
    mockUsersStore.set("usr-002", {
      openId: "usr-002",
      name: "유저2",
      role: "agent",
      lastSignedIn: Timestamp.fromDate(originalDate),
    });

    await upsertUser({ openId: "usr-002", lastSignedIn: newDate });

    expect(updateSpy).toHaveBeenCalledTimes(1);
    const updateArg = updateSpy.mock.calls[0][0];
    expect(updateArg).toBeDefined();
    expect("lastSignedIn" in updateArg).toBe(true);
    expect(updateArg.lastSignedIn.toDate().getTime()).toBe(newDate.getTime());
  });

  it("③ 신규 생성 시 lastSignedIn 에 now 부여됨", async () => {
    const beforeCall = Date.now();
    await upsertUser({ openId: "usr-new-001", name: "신규유저" });
    const afterCall = Date.now();

    expect(setSpy).toHaveBeenCalledTimes(1);
    const setArg = setSpy.mock.calls[0][0];
    expect(setArg).toBeDefined();
    expect(setArg.lastSignedIn).toBeDefined();

    const signedTime = setArg.lastSignedIn?.toDate
      ? setArg.lastSignedIn.toDate().getTime()
      : new Date(setArg.lastSignedIn).getTime();
    expect(signedTime).toBeGreaterThanOrEqual(beforeCall - 1000);
    expect(signedTime).toBeLessThanOrEqual(afterCall + 1000);
  });

  it("④ shouldTouchLastSignedIn 4경우 (없음 · 9분 · 10분 · 11분)", () => {
    const baseNow = new Date("2026-10-20T12:00:00.000Z");

    // 1) 없음 (undefined, null) -> true
    expect(shouldTouchLastSignedIn(undefined, baseNow)).toBe(true);
    expect(shouldTouchLastSignedIn(null, baseNow)).toBe(true);

    // 2) 9분 지남 (540초 전 < 600초) -> false
    const nineMinAgo = new Date(baseNow.getTime() - 9 * 60_000);
    expect(shouldTouchLastSignedIn(nineMinAgo, baseNow)).toBe(false);

    // 3) 10분 지남 (600초 전 == 600초) -> true
    const tenMinAgo = new Date(baseNow.getTime() - 10 * 60_000);
    expect(shouldTouchLastSignedIn(tenMinAgo, baseNow)).toBe(true);

    // 4) 11분 지남 (660초 전 > 600초) -> true
    const elevenMinAgo = new Date(baseNow.getTime() - 11 * 60_000);
    expect(shouldTouchLastSignedIn(elevenMinAgo, baseNow)).toBe(true);
  });

  it("⑤ 인증된 요청 2번 연속(10분 안) → upsertUser 1회 이하", async () => {
    const twentyMinAgo = new Date(Date.now() - 20 * 60_000);
    mockUsersStore.set("usr-auth-001", {
      id: "usr-auth-001",
      openId: "usr-auth-001",
      name: "인증유저",
      role: "agent",
      sessionVersion: 1,
      createdAt: Timestamp.fromDate(twentyMinAgo),
      updatedAt: Timestamp.fromDate(twentyMinAgo),
      lastSignedIn: Timestamp.fromDate(twentyMinAgo),
    });

    const token = await sdk.signSession({
      openId: "usr-auth-001",
      name: "인증유저",
      sv: 1,
    });

    const req = {
      headers: {
        cookie: `${COOKIE_NAME}=${token}`,
      },
    } as unknown as Request;

    updateSpy.mockClear();

    // 1번째 요청
    await sdk.authenticateRequest(req);
    const callsAfterFirst = updateSpy.mock.calls.length;

    // 2번째 요청 (직후 실행, 10분 이내)
    await sdk.authenticateRequest(req);
    const totalCalls = updateSpy.mock.calls.length;

    // 2번째 요청에서는 upsertUser(update)가 실행되지 않아야 함
    expect(totalCalls).toBe(callsAfterFirst);
    // 전체 호출 횟수는 1회 이하
    expect(totalCalls).toBeLessThanOrEqual(1);
  });
});
