import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const store = new Map<string, any>();
let activeTxLog: { type: string; path: string; data?: any }[] = [];

function makeDocRef(path: string): any {
  const parts = path.split("/");
  const id = parts[parts.length - 1];
  return {
    id,
    path,
    collection: (sub: string) => makeColRef(`${path}/${sub}`),
    get: vi.fn(async () => ({
      exists: store.has(path),
      id,
      data: () => store.get(path),
    })),
    set: vi.fn(async (data: any, opts?: any) => {
      const existing = opts?.merge ? store.get(path) || {} : {};
      store.set(path, { ...existing, ...data });
    }),
  };
}

function makeColRef(path: string): any {
  return {
    path,
    doc: (id?: string) => makeDocRef(id ? `${path}/${id}` : `${path}/gen-${crypto.randomUUID()}`),
    add: vi.fn(async (data: any) => {
      const id = crypto.randomUUID();
      const docPath = `${path}/${id}`;
      store.set(docPath, data);
      return makeDocRef(docPath);
    }),
  };
}

class MockTx {
  writes: { op: string; path: string; data?: any }[] = [];
  async get(ref: any) {
    activeTxLog.push({ type: "get", path: ref.path });
    const exists = store.has(ref.path);
    return {
      exists,
      id: ref.id,
      data: () => store.get(ref.path),
    };
  }
  create(ref: any, data: any) {
    activeTxLog.push({ type: "create", path: ref.path, data });
    this.writes.push({ op: "create", path: ref.path, data });
  }
  set(ref: any, data: any, opts?: any) {
    activeTxLog.push({ type: "set", path: ref.path, data });
    this.writes.push({ op: "set", path: ref.path, data, opts });
  }
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => makeColRef(name),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = new MockTx();
      const res = await cb(tx);
      for (const w of tx.writes) {
        const existing = store.get(w.path) || {};
        store.set(w.path, { ...existing, ...w.data });
      }
      return res;
    },
  },
}));

vi.mock("./db.js", () => ({
  validateReferralCode: vi.fn().mockResolvedValue({ valid: true }),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/business.org.js", () => ({
  listOrganizationUnits: vi.fn().mockResolvedValue([
    { id: "branch-a", active: 1, unitType: "branch" },
  ]),
}));

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn().mockResolvedValue({
    openId: "agent-1",
    role: "agent",
    branchId: "branch-a",
    status: "active",
  }),
}));

vi.mock("./db/slaConfig.js", () => ({
  getSlaMinutes: vi.fn().mockResolvedValue(60),
}));

import { router } from "./_core/trpc.js";
import { createManualConsultation } from "./procedures/manualConsultation.js";

const testAppRouter = router({
  createManualConsultation,
});

describe("IDM2A3 — 수기 접수 중복 판정에 작성자 확인", () => {
  const createCaller = (openId: string) =>
    testAppRouter.createCaller({
      user: { openId, name: `상담원-${openId}`, role: "agent", branchId: "branch-a" },
      req: { headers: {}, ip: "127.0.0.1" },
    } as any);

  const caller1 = createCaller("agent-1");
  const caller2 = createCaller("agent-2");

  beforeEach(() => {
    store.clear();
    activeTxLog = [];
    process.env.SENSITIVE_ENVELOPE_KEY = "test-secret-envelope-key-for-idm2a3";
  });

  const baseInput = {
    name: "홍길동",
    phone: "010-1234-5678",
    inboundChannel: "phone_inbound" as const,
    initialNote: "신규 접수 건",
  };

  it("새로 만들 때 requestCreatedBy 저장", async () => {
    const requestId = crypto.randomUUID();
    const res = await caller1.createManualConsultation({ ...baseInput, requestId });
    expect(res.success).toBe(true);

    const doc = store.get(`consultationRequests/manual-${requestId}`);
    expect(doc).toBeDefined();
    expect(doc.requestCreatedBy).toBe("agent-1");
    expect(doc.idempotencyKey).toBe(`manual-${requestId}`);
  });

  it("같은 상담원이 같은 입력 재전송 → duplicate", async () => {
    const requestId = crypto.randomUUID();
    const input = { ...baseInput, requestId };

    const res1 = await caller1.createManualConsultation(input);
    expect(res1.success).toBe(true);
    expect((res1 as any).duplicate).toBeUndefined();

    const res2 = await caller1.createManualConsultation(input);
    expect(res2.success).toBe(true);
    expect(res2.id).toBe(`manual-${requestId}`);
    expect((res2 as any).duplicate).toBe(true);
  });

  it("다른 상담원(openId 다름)이 같은 requestId·같은 입력 → CONFLICT(duplicate 아님)", async () => {
    const requestId = crypto.randomUUID();
    const input = { ...baseInput, requestId };

    const res1 = await caller1.createManualConsultation(input);
    expect(res1.success).toBe(true);

    await expect(caller2.createManualConsultation(input)).rejects.toSatisfy((err: unknown) => {
      expect(err).toBeInstanceOf(TRPCError);
      const trpcErr = err as TRPCError;
      expect(trpcErr.code).toBe("CONFLICT");
      return true;
    });
  });

  it("다른 상담원·다른 입력 → 같은 CONFLICT 문구(응답으로 구분 불가)", async () => {
    const requestId = crypto.randomUUID();
    const input = { ...baseInput, requestId };
    await caller1.createManualConsultation(input);

    let sameInputErrMessage = "";
    try {
      await caller2.createManualConsultation(input);
    } catch (err: any) {
      sameInputErrMessage = err.message;
    }

    let diffInputErrMessage = "";
    try {
      await caller2.createManualConsultation({ ...input, name: "전혀다른고객", phone: "010-9999-8888" });
    } catch (err: any) {
      diffInputErrMessage = err.message;
    }

    expect(sameInputErrMessage).toBeTruthy();
    expect(diffInputErrMessage).toBeTruthy();
    expect(sameInputErrMessage).toBe(diffInputErrMessage);
    expect(sameInputErrMessage).toBe("CONFLICT: requestId 재시도의 본문 내용이 기존 상담 접수와 일치하지 않습니다.");
  });
});
