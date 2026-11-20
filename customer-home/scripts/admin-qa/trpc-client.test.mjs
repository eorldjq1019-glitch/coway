import { describe, it, expect, vi } from "vitest";
import * as authModule from "./auth.mjs";
import { trpcCall, trpcCallNode, isTokenExpiring } from "./trpc-client.mjs";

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

describe("trpcCallNode query 옵션", () => {
  const page = { evaluate: vi.fn(async () => "tk"), url: () => "http://localhost:3002/x" };

  it("FLAGQA1B: query 옵션이면 GET 이고 input 을 주소에 싣는다", async () => {
    const fetchSpy = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ result: { data: { json: { ok: 1 } } } }) }));
    vi.stubGlobal("fetch", fetchSpy);
    const res = await trpcCallNode(page, "partnerAdmin.searchPartners", { query: "qa" }, "http://localhost:3002", { query: true });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(url).toBe("http://localhost:3002/api/trpc/partnerAdmin.searchPartners?input=" + encodeURIComponent(JSON.stringify({ json: { query: "qa" } })));
    expect(init.headers.Authorization).toBe("Bearer tk");
    expect(res.result.data).toEqual({ ok: 1 });
    vi.unstubAllGlobals();
  });

  it("FLAGQA1B: query 옵션에 input 이 없으면 주소에 input 을 붙이지 않는다", async () => {
    const fetchSpy = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ result: { data: { json: [] } } }) }));
    vi.stubGlobal("fetch", fetchSpy);
    await trpcCallNode(page, "partnerAdmin.leads", undefined, "http://localhost:3002", { query: true });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("http://localhost:3002/api/trpc/partnerAdmin.leads");
    expect(init.method).toBe("GET");
    vi.unstubAllGlobals();
  });

  it("FLAGQA1B: 옵션이 없으면 예전처럼 POST 에 본문", async () => {
    const fetchSpy = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ result: { data: { json: { success: true } } } }) }));
    vi.stubGlobal("fetch", fetchSpy);
    await trpcCallNode(page, "featureFlags.toggle", { key: "k", isEnabled: false }, "http://localhost:3002");
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("http://localhost:3002/api/trpc/featureFlags.toggle");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ json: { key: "k", isEnabled: false } }));
    vi.unstubAllGlobals();
  });

  it("FLAGQA1B: query 호출이 403 이면 status 403 오류", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 403, json: async () => ({ error: { json: { message: "꺼진 기능입니다(파트너 모집)" } } }) })));
    await expect(trpcCallNode(page, "partnerAdmin.leads", undefined, "http://localhost:3002", { query: true })).rejects.toMatchObject({ status: 403 });
    vi.unstubAllGlobals();
  });
});
