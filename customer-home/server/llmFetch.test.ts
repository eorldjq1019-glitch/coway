import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { llmFetch } from "./_core/llmFetch.js";

describe("llmFetch", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          return resolve(new Response("ok", { status: 200 }));
        }
        if (signal.aborted) {
          return reject(signal.reason ?? new DOMException("This operation was aborted", "AbortError"));
        }
        signal.addEventListener("abort", () => {
          reject(signal.reason ?? new DOMException("This operation was aborted", "AbortError"));
        }, { once: true });
      });
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("실제 짧은 timeoutMs(50)로 호출 시 abort 이벤트 발생으로 reject되며 signal.aborted === true", async () => {
    let capturedSignal: AbortSignal | undefined;
    mockFetch.mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal;
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return resolve(new Response("ok"));
        if (signal.aborted) return reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        signal.addEventListener("abort", () => {
          reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        }, { once: true });
      });
    });

    await expect(llmFetch("https://example.com/api", {}, 50)).rejects.toThrow();
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("호출자 signal 결합: timeoutMs 60000 + 호출자 AbortController abort() 시 즉시 reject 및 전달된 합성 signal.aborted === true", async () => {
    let capturedSignal: AbortSignal | undefined;
    mockFetch.mockImplementation((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal;
      return new Promise<Response>((resolve, reject) => {
        const signal = init?.signal;
        if (!signal) return resolve(new Response("ok"));
        if (signal.aborted) return reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        signal.addEventListener("abort", () => {
          reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        }, { once: true });
      });
    });

    const ac = new AbortController();
    const fetchPromise = llmFetch("https://example.com/api", { signal: ac.signal }, 60_000);
    ac.abort();

    await expect(fetchPromise).rejects.toThrow();
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("정상 호출 시 응답 그대로 반환", async () => {
    mockFetch.mockResolvedValueOnce(new Response("mock success payload", { status: 200 }));

    const res = await llmFetch("https://example.com/api", { method: "POST" }, 5_000);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("mock success payload");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("URL 쿼리에 API 키 포함 시 호출 전 즉시 throw 및 fetch 0회 (키 값 미포함)", async () => {
    const forbiddenUrls = [
      "https://example.com/api?key=abc",
      "https://example.com/api?KEY=abc",
      "https://example.com/api?%6b%65%79=abc",
      "https://example.com/api?key=",
      "https://example.com/api?a=1&key=x&key=y",
      "https://example.com/api?api_key=z",
    ];

    for (const u of forbiddenUrls) {
      let caughtError: unknown;
      try {
        await llmFetch(u, {});
      } catch (err) {
        caughtError = err;
      }

      expect(caughtError).toBeInstanceOf(Error);
      const errMsg = (caughtError as Error).message;
      expect(errMsg).toBe("llmFetch: API key must be sent in a header");
      expect(errMsg).not.toContain("abc");
    }

    expect(mockFetch).toHaveBeenCalledTimes(0);
  });
});
