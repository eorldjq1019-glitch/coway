import { describe, it, expect, vi } from "vitest";
import * as authModule from "./auth.mjs";
import { trpcCall, isTokenExpiring } from "./trpc-client.mjs";

describe("isTokenExpiring", () => {
  it("만료 10분 남음 → false", () => {
    const now = 10000000;
    const expirationTime = now + 10 * 60 * 1000;
    expect(isTokenExpiring(expirationTime, now)).toBe(false);
  });

  it("4분 남음 → true", () => {
    const now = 10000000;
    const expirationTime = now + 4 * 60 * 1000;
    expect(isTokenExpiring(expirationTime, now)).toBe(true);
  });

  it("이미 지남 → true", () => {
    const now = 10000000;
    const expirationTime = now - 1000;
    expect(isTokenExpiring(expirationTime, now)).toBe(true);
  });

  it("undefined → true", () => {
    expect(isTokenExpiring(undefined)).toBe(true);
  });
});

describe("trpcCall retry behavior", () => {
  it("401 → 재로그인 → 200 이면 성공", async () => {
    let callCount = 0;
    const reloginSpy = vi.spyOn(authModule, "relogin").mockImplementation(async () => {});

    const fakePage = {
      url: () => "http://localhost:3002/admin",
      evaluate: vi.fn(async (fn, args) => {
        // Handle getAuthToken
        if (!args) return "fake-token";
        // Handle fetchFromPage
        callCount++;
        if (callCount === 1) {
          return { ok: false, status: 401, json: { error: { message: "Unauthorized" } }, text: "Unauthorized" };
        }
        return {
          ok: true,
          status: 200,
          json: { result: { data: { message: "success" } } },
          text: JSON.stringify({ result: { data: { message: "success" } } }),
        };
      }),
    };

    const res = await trpcCall(fakePage, "testEndpoint", { foo: "bar" });
    expect(res.result.data.message).toBe("success");
    expect(reloginSpy).toHaveBeenCalledTimes(1);
    expect(callCount).toBe(2);

    reloginSpy.mockRestore();
  });

  it("401 이 3번이면 재로그인 2회 후 오류", async () => {
    let callCount = 0;
    const reloginSpy = vi.spyOn(authModule, "relogin").mockImplementation(async () => {});

    const fakePage = {
      url: () => "http://localhost:3002/admin",
      evaluate: vi.fn(async (fn, args) => {
        if (!args) return "fake-token";
        callCount++;
        return {
          ok: false,
          status: 401,
          json: { error: { message: "Unauthorized" } },
          text: "Unauthorized",
        };
      }),
    };

    await expect(trpcCall(fakePage, "testEndpoint", { foo: "bar" })).rejects.toThrow("testEndpoint 401: Unauthorized");
    expect(reloginSpy).toHaveBeenCalledTimes(2);
    expect(callCount).toBe(3);

    reloginSpy.mockRestore();
  });
});
