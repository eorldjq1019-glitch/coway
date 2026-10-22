import { describe, it, expect, vi } from "vitest";
import { insertCompareFs, type FsInboxDb } from "./inboxFs.js";

const runTx = vi.hoisted(() =>
  vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ get: async () => ({ exists: false, data: () => undefined }), create: () => undefined, set: () => undefined })));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    doc: vi.fn((path: string) => ({ path, get: async () => ({ exists: true, data: () => ({}) }) })),
    runTransaction: runTx,
  },
}));

vi.mock("./inboxPool.js", () => ({
  getInboxPool: vi.fn(() => ({ query: vi.fn() })),
}));

import { createInboxDeps } from "./inboxWiring.js";

describe("inboxWiring 트랜잭션 연결 (DS7a1 4차)", () => {
  it("createInboxDeps 의 fs 로 삽입하면 runTransaction 이 1회 호출된다", async () => {
    const deps = await createInboxDeps({ side: "fs" });
    if (!deps.fs) throw new Error("fs deps missing");
    runTx.mockClear();
    await insertCompareFs(deps.fs, { id: "w-1", kind: "lead", payloadHash: "h", payloadEnc: "e" });
    expect(runTx).toHaveBeenCalledTimes(1);
  });

  it("runTransaction 없는 db 는 타입 오류(대체 실행 경로 없음)", () => {
    // @ts-expect-error runTransaction 은 필수 멤버
    const bad: FsInboxDb = { doc: () => ({}) as never };
    expect(bad).toBeDefined();
  });
});
