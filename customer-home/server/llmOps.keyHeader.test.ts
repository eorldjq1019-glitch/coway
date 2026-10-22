import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const store = new Map<string, unknown>();

function assertNoUndefined(obj: unknown, path = ""): void {
  if (obj === undefined) throw new Error(`Cannot use undefined in Firestore (${path || "root"})`);
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    for (const [k, v] of Object.entries(obj)) assertNoUndefined(v, path ? `${path}.${k}` : k);
  }
}

function makeDocRef(path: string) {
  return {
    path,
    id: path.split("/").pop(),
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
    set: async (d: unknown) => { assertNoUndefined(d); store.set(path, d); },
    update: async (d: unknown) => {
      assertNoUndefined(d);
      const existing = (store.get(path) as Record<string, unknown> | undefined) ?? {};
      store.set(path, { ...existing, ...(d as Record<string, unknown>) });
    },
    delete: async () => { store.delete(path); },
    create: async (d: unknown) => {
      assertNoUndefined(d);
      if (store.has(path)) { const err: any = new Error("ALREADY_EXISTS"); err.code = 6; throw err; }
      store.set(path, d);
    },
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => makeDocRef(`${col}/${id}`),
      add: async (d: unknown) => {
        assertNoUndefined(d);
        const p = `${col}/gen_${Math.random().toString(36).slice(2, 8)}`;
        store.set(p, d);
        return makeDocRef(p);
      },
    }),
    runTransaction: async (cb: (tx: any) => Promise<unknown>) =>
      cb({
        get: async (r: { get: () => Promise<unknown> }) => r.get(),
        set: (r: { path: string }, d: unknown) => { assertNoUndefined(d); store.set(r.path, d); },
        update: (r: { path: string }, d: unknown) => {
          assertNoUndefined(d);
          const existing = (store.get(r.path) as Record<string, unknown> | undefined) ?? {};
          store.set(r.path, { ...existing, ...(d as Record<string, unknown>) });
        },
        delete: (r: { path: string }) => { store.delete(r.path); },
        create: (r: { path: string }, d: unknown) => {
          assertNoUndefined(d);
          if (store.has(r.path)) { const err: any = new Error("ALREADY_EXISTS"); err.code = 6; throw err; }
          store.set(r.path, d);
        },
      }),
  },
}));

const mockClaimAiJob = vi.fn();
const mockFailAiJob = vi.fn();
vi.mock("./db/aiJobClaim.js", () => ({
  claimAiJob: (...args: unknown[]) => mockClaimAiJob(...args),
  failAiJob: (...args: unknown[]) => mockFailAiJob(...args),
}));

const mockRecordLlmUsage = vi.fn();
vi.mock("./db/llmUsage.js", () => ({
  recordLlmUsage: (...args: unknown[]) => mockRecordLlmUsage(...args),
  summarizeLlmUsage: vi.fn(),
}));

import { llmOpsRouter } from "./routers/llmOps.js";

const presCtx = { user: { id: "p-1", openId: "pres-1", role: "president", email: "p@coway.test" } } as any;
const devCtx = { user: { id: "d-1", openId: "dev-1", role: "super_admin", email: "dev@coway.test" } } as any;

describe("llmOps key header and timeout tests", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    mockClaimAiJob.mockResolvedValue({ claimed: true, owner: "owner-test-1" });
    mockFailAiJob.mockResolvedValue(true);
    store.set("systemConfigurations/llm.gemini", { valueJson: { apiKey: "test-gemini-key-999" } });

    mockFetch = vi.fn().mockImplementation((_url: string, _init?: RequestInit) => {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ en: { name: "Coway Icon Water" } }) }] } }],
            usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 },
          }),
          { status: 200 }
        )
      );
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("translateProductText: URL 에 key= 없고 init.headers['x-goog-api-key'] 에 키가 전달됨", async () => {
    const caller = llmOpsRouter.createCaller(presCtx);
    const res = await caller.translateProductText({ name: "아이콘 정수기", targetLangs: ["en"] });

    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const callArgs = mockFetch.mock.calls[0];
    const calledUrl = String(callArgs[0]);
    expect(calledUrl).not.toContain("key=");
    expect(calledUrl).not.toContain("test-gemini-key-999");
    expect(calledUrl).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent");

    const init = callArgs[1] as RequestInit | undefined;
    const headers = init?.headers as Record<string, string> | undefined;
    expect(headers?.["x-goog-api-key"]).toBe("test-gemini-key-999");
    expect(init?.signal).toBeDefined();
  });

  it("fetch 가 AbortError 로 reject → failAiJob 1회 호출·응답 ok:false·message 에 키 미포함", async () => {
    mockClaimAiJob.mockResolvedValueOnce({ claimed: true, owner: "owner-abort-id" });
    mockFetch.mockRejectedValueOnce(new DOMException("The operation was aborted", "AbortError"));

    const caller = llmOpsRouter.createCaller(presCtx);
    const res = await caller.translateProductText({ name: "아이콘 얼음정수기", targetLangs: ["en"] });

    expect(res.ok).toBe(false);
    expect(mockFailAiJob).toHaveBeenCalledTimes(1);
    expect(mockFailAiJob).toHaveBeenCalledWith("translate", expect.any(String), "owner-abort-id");

    expect(res.message).not.toContain("test-gemini-key-999");
    expect(JSON.stringify(res)).not.toContain("test-gemini-key-999");
  });

  it("testConnection 3종: llmFetch 경유 및 각 공급자 인증 헤더 단언", async () => {
    const caller = llmOpsRouter.createCaller(devCtx);

    // 1. Gemini
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ models: [] }), { status: 200 }));
    const geminiRes = await caller.testConnection({ provider: "gemini" });
    expect(geminiRes.ok).toBe(true);
    const geminiCall = mockFetch.mock.calls[0];
    expect(String(geminiCall[0])).toBe("https://generativelanguage.googleapis.com/v1beta/models");
    expect(String(geminiCall[0])).not.toContain("key=");
    const geminiHeaders = (geminiCall[1] as RequestInit | undefined)?.headers as Record<string, string> | undefined;
    expect(geminiHeaders?.["x-goog-api-key"]).toBe("test-gemini-key-999");
    expect((geminiCall[1] as RequestInit | undefined)?.signal).toBeDefined();

    // 2. OpenAI
    mockFetch.mockClear();
    store.set("systemConfigurations/llm.openai", { valueJson: { apiKey: "test-openai-key-888" } });
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ data: [] }), { status: 200 }));
    const openaiRes = await caller.testConnection({ provider: "openai" });
    expect(openaiRes.ok).toBe(true);
    const openaiCall = mockFetch.mock.calls[0];
    expect(String(openaiCall[0])).toBe("https://api.openai.com/v1/models");
    const openaiHeaders = (openaiCall[1] as RequestInit | undefined)?.headers as Record<string, string> | undefined;
    expect(openaiHeaders?.Authorization).toBe("Bearer test-openai-key-888");
    expect((openaiCall[1] as RequestInit | undefined)?.signal).toBeDefined();

    // 3. Anthropic
    mockFetch.mockClear();
    store.set("systemConfigurations/llm.anthropic", { valueJson: { apiKey: "test-anthropic-key-777" } });
    mockFetch.mockResolvedValueOnce(new Response(JSON.stringify({ data: [] }), { status: 200 }));
    const anthropicRes = await caller.testConnection({ provider: "anthropic" });
    expect(anthropicRes.ok).toBe(true);
    const anthropicCall = mockFetch.mock.calls[0];
    expect(String(anthropicCall[0])).toBe("https://api.anthropic.com/v1/models");
    const anthropicHeaders = (anthropicCall[1] as RequestInit | undefined)?.headers as Record<string, string> | undefined;
    expect(anthropicHeaders?.["x-api-key"]).toBe("test-anthropic-key-777");
    expect(anthropicHeaders?.["anthropic-version"]).toBe("2023-06-01");
    expect((anthropicCall[1] as RequestInit | undefined)?.signal).toBeDefined();
  });
});
