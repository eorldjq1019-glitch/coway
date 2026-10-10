import { describe, it, expect, vi } from "vitest";
import { runLinkRevoke } from "./linkRevokeRunner.js";
import { decideRevokeExitCode } from "./linkRevokePlan.js";

const mockDeleteSymbol = Symbol("FieldValue.delete");
const fakeDeps = {
  FieldValue: { delete: () => mockDeleteSymbol },
  FieldPath: { documentId: () => "__name__" },
  now: () => "2026-10-11T00:00:00.000Z",
};

interface FakeDoc {
  id: string;
  data: Record<string, any>;
  updateTime?: string;
  updateFn?: (payload: any, options?: any) => Promise<void>;
}

function createFakeDb(collections: Record<string, FakeDoc[]>) {
  const store = new Map<string, Map<string, FakeDoc>>();
  for (const [colName, list] of Object.entries(collections)) {
    const colMap = new Map<string, FakeDoc>();
    list.forEach((d) => {
      colMap.set(d.id, { id: d.id, data: { ...d.data }, updateTime: d.updateTime, updateFn: d.updateFn });
    });
    store.set(colName, colMap);
  }

  return {
    collection: (colName: string) => {
      const colMap = store.get(colName) || new Map<string, FakeDoc>();

      const makeQuery = (
        currentDocs: FakeDoc[],
        _orderField?: string,
        _limitNum?: number,
        _startAfterDoc?: any
      ) => {
        let sortedDocs = [...currentDocs].sort((a, b) => a.id.localeCompare(b.id));

        return {
          orderBy: (_field: string) => makeQuery(sortedDocs, _field, _limitNum, _startAfterDoc),
          limit: (n: number) => makeQuery(sortedDocs, _orderField, n, _startAfterDoc),
          startAfter: (afterDoc: any) => {
            return makeQuery(sortedDocs, _orderField, _limitNum, afterDoc);
          },
          get: async () => {
            let resultDocs = sortedDocs;
            if (_startAfterDoc) {
              const afterId = _startAfterDoc.id;
              const idx = resultDocs.findIndex((d) => d.id === afterId);
              resultDocs = idx >= 0 ? resultDocs.slice(idx + 1) : resultDocs;
            }
            if (_limitNum != null) {
              resultDocs = resultDocs.slice(0, _limitNum);
            }

            return {
              docs: resultDocs.map((d) => ({
                id: d.id,
                data: () => d.data,
                updateTime: d.updateTime ?? "2026-10-10T12:00:00.000Z",
                ref: {
                  update: async (payload: any, options: any) => {
                    if (d.updateFn) {
                      await d.updateFn(payload, options);
                    }
                    for (const [k, v] of Object.entries(payload)) {
                      if (v === mockDeleteSymbol) {
                        delete d.data[k];
                      } else {
                        d.data[k] = v;
                      }
                    }
                  },
                },
              })),
            };
          },
        };
      };

      const allDocs = Array.from(colMap.values());
      return makeQuery(allDocs);
    },
  };
}

describe("linkRevokeRunner — 실행부 통합 및 엣지 케이스 테스트", () => {
  it("페이지 크기(page=2)로 5개 문서가 3페이지로 나뉘어 전수 스캔되는지 확인", async () => {
    const docs: FakeDoc[] = [1, 2, 3, 4, 5].map((i) => ({
      id: `doc-${i}`,
      data: { portalToken: `token-${i}` },
    }));

    const db = createFakeDb({ consultationRequests: docs });
    const summary = await runLinkRevoke(
      db,
      { mode: "dry-run", target: "consultations", page: 2 },
      fakeDeps
    );

    expect(summary.scanned).toBe(5);
    expect(summary.candidates).toBe(5);
    expect(summary.skipped).toBe(0);
  });

  it("(a) dry-run 모드는 update를 0회 실행함", async () => {
    const updateSpy = vi.fn();
    const docs: FakeDoc[] = [
      { id: "c-1", data: { portalToken: "plain-1" }, updateFn: updateSpy },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "dry-run", target: "consultations" },
      fakeDeps
    );

    expect(summary.scanned).toBe(1);
    expect(summary.candidates).toBe(1);
    expect(summary.written).toBe(0);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("(b) apply 모드는 평문 칸만 FieldValue.delete 로 update, { lastUpdateTime: updateTime } 전달", async () => {
    let capturedPayload: any = null;
    let capturedOpts: any = null;

    const docs: FakeDoc[] = [
      {
        id: "c-1",
        data: { portalToken: "plain-1", customerName: "홍길동" },
        updateTime: "2026-10-10T12:00:00.000Z",
        updateFn: async (payload, opts) => {
          capturedPayload = payload;
          capturedOpts = opts;
        },
      },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "apply", target: "consultations", project: "test-proj" },
      fakeDeps
    );

    expect(summary.written).toBe(1);
    expect(capturedPayload).toEqual({ portalToken: mockDeleteSymbol });
    expect(capturedOpts).toEqual({ lastUpdateTime: "2026-10-10T12:00:00.000Z" });
  });

  it("(c) update 가 {code: 9} (FAILED_PRECONDITION) 던지면 conflicts 1, exit 1 반환", async () => {
    const docs: FakeDoc[] = [
      {
        id: "c-1",
        data: { portalToken: "plain-1" },
        updateFn: async () => {
          const err: any = new Error("FAILED_PRECONDITION");
          err.code = 9;
          throw err;
        },
      },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "apply", target: "consultations", project: "test-proj" },
      fakeDeps
    );

    expect(summary.conflicts).toBe(1);
    expect(summary.written).toBe(0);

    const exitCode = decideRevokeExitCode(summary, "apply");
    expect(exitCode).toBe(1);
  });

  it("(d) apply 후 remainingAfter 0 이면 exit code 0 반환", async () => {
    const docs: FakeDoc[] = [
      { id: "c-1", data: { portalToken: "plain-1" } },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "apply", target: "consultations", project: "test-proj" },
      fakeDeps
    );

    expect(summary.written).toBe(1);
    expect(summary.remainingAfter).toBe(0);

    const exitCode = decideRevokeExitCode(summary, "apply");
    expect(exitCode).toBe(0);
  });

  it("(e) limit=1 apply 에서 후보 3개면 written 1, remainingAfter 2, exit code 1 반환", async () => {
    const docs: FakeDoc[] = [
      { id: "c-1", data: { portalToken: "plain-1" } },
      { id: "c-2", data: { portalToken: "plain-2" } },
      { id: "c-3", data: { portalToken: "plain-3" } },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "apply", target: "consultations", limit: 1, project: "test-proj" },
      fakeDeps
    );

    expect(summary.written).toBe(1);
    expect(summary.stoppedByLimit).toBe(true);
    expect(summary.remainingAfter).toBe(2);

    const exitCode = decideRevokeExitCode(summary, "apply");
    expect(exitCode).toBe(1);
  });

  it("(f) enc:v1 값과 ...TokenHash 칸은 update 인자에 포함되지 않음", async () => {
    let capturedPayload: any = null;
    const docs: FakeDoc[] = [
      {
        id: "c-1",
        data: {
          portalToken: "plain-token-123",
          confirmationToken: "enc:v1:encrypted-val",
          portalTokenHash: "hash-val-456",
        },
        updateFn: async (payload) => {
          capturedPayload = payload;
        },
      },
    ];
    const db = createFakeDb({ consultationRequests: docs });

    await runLinkRevoke(
      db,
      { mode: "apply", target: "consultations", project: "test-proj" },
      fakeDeps
    );

    expect(capturedPayload).toEqual({ portalToken: mockDeleteSymbol });
    expect(capturedPayload).not.toHaveProperty("confirmationToken");
    expect(capturedPayload).not.toHaveProperty("portalTokenHash");
  });

  it("(g) partnerTokens: revokedAt 이 이미 존재하는 문서는 update 0회", async () => {
    const updateSpy = vi.fn();
    const docs: FakeDoc[] = [
      { id: "pt-1", data: { partnerId: "p-1", revokedAt: "2026-10-10T00:00:00.000Z" }, updateFn: updateSpy },
    ];
    const db = createFakeDb({ partnerPortalTokens: docs });

    const summary = await runLinkRevoke(
      db,
      { mode: "apply", target: "partnerTokens", project: "test-proj" },
      fakeDeps
    );

    expect(summary.candidates).toBe(0);
    expect(summary.skipped).toBe(1);
    expect(summary.written).toBe(0);
    expect(updateSpy).not.toHaveBeenCalled();
  });
});
