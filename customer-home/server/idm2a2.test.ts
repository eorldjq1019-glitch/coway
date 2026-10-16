import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHash } from "crypto";
import { requestHash } from "./db/requestHash.js";
import { saveEstimate } from "./db/estimates.js";

const capturedWrites: { type: string; path: string; data: Record<string, unknown> }[] = [];

vi.mock("./_core/firestore.js", () => {
  const makeDoc = (path: string) => ({
    path,
    id: path.split("/").pop() ?? "doc-id",
    collection: (sub: string) => makeCol(`${path}/${sub}`),
    set: vi.fn(async (data: Record<string, unknown>) => {
      capturedWrites.push({ type: "doc.set", path, data });
    }),
  });

  const makeCol = (colPath: string) => ({
    path: colPath,
    doc: (id?: string) => makeDoc(`${colPath}/${id ?? "gen-" + Math.random().toString(36).slice(2)}`),
    add: vi.fn(async (data: Record<string, unknown>) => {
      const id = "add-" + Math.random().toString(36).slice(2);
      const p = `${colPath}/${id}`;
      capturedWrites.push({ type: "col.add", path: p, data });
      return makeDoc(p);
    }),
  });

  return {
    firestore: {
      collection: (name: string) => makeCol(name),
      runTransaction: async (cb: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          get: vi.fn(async () => ({
            exists: false,
            data: () => undefined,
          })),
          create: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
            capturedWrites.push({ type: "tx.create", path: ref.path, data });
          }),
          set: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
            capturedWrites.push({ type: "tx.set", path: ref.path, data });
          }),
        };
        return cb(tx);
      },
    },
  };
});

describe("IDM2A2 — requestHash 비밀키화", () => {
  const origKey = process.env.SENSITIVE_ENVELOPE_KEY;

  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "test-secret-envelope-key-for-idm2a2";
  });

  afterEach(() => {
    if (origKey !== undefined) {
      process.env.SENSITIVE_ENVELOPE_KEY = origKey;
    } else {
      delete process.env.SENSITIVE_ENVELOPE_KEY;
    }
  });

  it("같은 입력·같은 키 → 같은 값", () => {
    const input = { customerName: "홍길동", phone: "010-1234-5678", amount: 35000 };
    const h1 = requestHash(input);
    const h2 = requestHash(input);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("키가 다르면 다른 값", () => {
    const input = { customerName: "홍길동", phone: "010-1234-5678" };
    process.env.SENSITIVE_ENVELOPE_KEY = "key-alpha-for-test";
    const h1 = requestHash(input);
    process.env.SENSITIVE_ENVELOPE_KEY = "key-beta-for-test";
    const h2 = requestHash(input);
    expect(h1).not.toBe(h2);
  });

  it("createHash('sha256').update(같은 JSON) 결과와 다름 (키 없는 해시가 아님)", () => {
    const input = { customerName: "홍길동", phone: "010-1234-5678" };
    const h = requestHash(input);
    const unkeyedSha256 = createHash("sha256")
      .update(JSON.stringify(input))
      .digest("hex");
    expect(h).not.toBe(unkeyedSha256);
  });

  it("키 비면 throw (SENSITIVE_ENVELOPE_KEY missing for requestHash)", () => {
    delete process.env.SENSITIVE_ENVELOPE_KEY;
    expect(() => requestHash({ name: "홍길동" })).toThrow(
      "SENSITIVE_ENVELOPE_KEY missing for requestHash"
    );
    process.env.SENSITIVE_ENVELOPE_KEY = "";
    expect(() => requestHash({ name: "홍길동" })).toThrow(
      "SENSITIVE_ENVELOPE_KEY missing for requestHash"
    );
  });
});

describe("IDM2A2 — 견적 저장 시 undefined 필드 제거", () => {
  beforeEach(() => {
    capturedWrites.length = 0;
    process.env.SENSITIVE_ENVELOPE_KEY = "test-secret-envelope-key-for-idm2a2";
  });

  function hasUndefinedValue(obj: unknown): boolean {
    if (!obj || typeof obj !== "object") return false;
    for (const [, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v === undefined) return true;
      if (typeof v === "object" && v !== null && hasUndefinedValue(v)) return true;
    }
    return false;
  }

  it("requestId 있음 경로: planJson.notes=undefined 저장해도 tx 쓰기 데이터에 undefined 없음", async () => {
    const consultationId = "c-with-req-id";
    const requestId = "req-custom-id-123";
    const res = await saveEstimate({
      consultationId,
      planJson: { term: "36개월", monthlyTotal: 30000, notes: undefined },
      monthlyTotal: 30000,
      createdBy: "agent-1",
      requestId,
    });
    expect(res).toBe(requestId);

    const txCreate = capturedWrites.find((w) => w.type === "tx.create");
    expect(txCreate).toBeDefined();
    const createPlan = txCreate?.data?.planJson as Record<string, unknown> | undefined;
    expect(createPlan).toBeDefined();
    expect(hasUndefinedValue(createPlan)).toBe(false);
    expect("notes" in (createPlan ?? {})).toBe(false);

    const txSet = capturedWrites.find((w) => w.type === "tx.set");
    expect(txSet).toBeDefined();
    const setPlan = txSet?.data?.planJson as Record<string, unknown> | undefined;
    expect(setPlan).toBeDefined();
    expect(hasUndefinedValue(setPlan)).toBe(false);
    expect("notes" in (setPlan ?? {})).toBe(false);
  });

  it("requestId 없음 경로: planJson.notes=undefined 저장해도 쓰기 데이터에 undefined 없음", async () => {
    const consultationId = "c-no-req-id";
    const res = await saveEstimate({
      consultationId,
      planJson: { term: "24개월", monthlyTotal: 25000, notes: undefined },
      monthlyTotal: 25000,
      createdBy: "agent-1",
    });
    expect(res).toBeDefined();

    const colAdd = capturedWrites.find((w) => w.type === "col.add");
    expect(colAdd).toBeDefined();
    const addPlan = colAdd?.data?.planJson as Record<string, unknown> | undefined;
    expect(addPlan).toBeDefined();
    expect(hasUndefinedValue(addPlan)).toBe(false);
    expect("notes" in (addPlan ?? {})).toBe(false);

    const docSet = capturedWrites.find((w) => w.type === "doc.set");
    expect(docSet).toBeDefined();
    const setPlan = docSet?.data?.planJson as Record<string, unknown> | undefined;
    expect(setPlan).toBeDefined();
    expect(hasUndefinedValue(setPlan)).toBe(false);
    expect("notes" in (setPlan ?? {})).toBe(false);
  });
});
