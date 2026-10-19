import { describe, it, expect, vi, beforeEach } from "vitest";
import { memoUserForRequest, _resetUserMemoMapForTests } from "./requestUserMemo.js";

describe("requestUserMemo — 요청 단위 사용자 조회 재사용", () => {
  beforeEach(() => {
    _resetUserMemoMapForTests();
  });

  it("1. 같은 req 객체로 3번 호출 시 loader는 1회만 호출되고 동일한 결과를 반환한다", async () => {
    const req = { headers: {} };
    const mockUser = { openId: "user-123", role: "agent" };
    const loader = vi.fn(async () => mockUser);

    const [res1, res2, res3] = await Promise.all([
      memoUserForRequest(req, loader),
      memoUserForRequest(req, loader),
      memoUserForRequest(req, loader),
    ]);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(res1).toEqual(mockUser);
    expect(res2).toEqual(mockUser);
    expect(res3).toEqual(mockUser);

    // 순차 호출 시에도 동일하게 1회 유지
    const res4 = await memoUserForRequest(req, loader);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(res4).toEqual(mockUser);
  });

  it("2. 서로 다른 req 객체는 각각 독립적으로 loader를 호출한다", async () => {
    const reqA = { id: "req-A" };
    const reqB = { id: "req-B" };
    const loaderA = vi.fn(async () => ({ openId: "user-A" }));
    const loaderB = vi.fn(async () => ({ openId: "user-B" }));

    const resA = await memoUserForRequest(reqA, loaderA);
    const resB = await memoUserForRequest(reqB, loaderB);

    expect(loaderA).toHaveBeenCalledTimes(1);
    expect(loaderB).toHaveBeenCalledTimes(1);
    expect(resA).toEqual({ openId: "user-A" });
    expect(resB).toEqual({ openId: "user-B" });
  });

  it("3. loader 실패 시 다음 호출은 재시도하여 성공할 수 있다 (실패는 기억하지 않음)", async () => {
    const req = { id: "req-fail" };
    let attempt = 0;
    const loader = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("DB 연결 일시 오류");
      }
      return { openId: "user-recovered" };
    });

    // 첫 번째 호출: 실패
    await expect(memoUserForRequest(req, loader)).rejects.toThrow("DB 연결 일시 오류");
    expect(loader).toHaveBeenCalledTimes(1);

    // 두 번째 호출: 실패를 기억하지 않으므로 loader를 다시 호출하여 성공
    const res = await memoUserForRequest(req, loader);
    expect(loader).toHaveBeenCalledTimes(2);
    expect(res).toEqual({ openId: "user-recovered" });
  });

  it("4. req가 null 또는 undefined인 경우 loader를 직접 호출한다", async () => {
    const loader = vi.fn(async () => ({ openId: "no-req" }));

    const resNull = await memoUserForRequest(null, loader);
    const resUndef = await memoUserForRequest(undefined, loader);

    expect(loader).toHaveBeenCalledTimes(2);
    expect(resNull).toEqual({ openId: "no-req" });
    expect(resUndef).toEqual({ openId: "no-req" });
  });
});
