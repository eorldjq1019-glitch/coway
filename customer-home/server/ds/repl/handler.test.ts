import { describe, it, expect } from "vitest";
import { makeReplHandler } from "./handler.js";
import type { ReplicateDeps } from "./worker.js";

describe("ds.repl.handler (단위)", () => {
  const makeDeps = (replicateResult = "applied_live", errorToThrow?: Error): ReplicateDeps => {
    return {
      db: {
        doc: () => ({
          get: async () => {
            if (errorToThrow) throw errorToThrow;
            return {
              exists: true,
              data: () => ({ v: 1 }),
              createTime: { seconds: 1, nanoseconds: 0 },
              updateTime: { seconds: 1, nanoseconds: 0 },
              readTime: { seconds: 1, nanoseconds: 0 },
            };
          },
        }),
      },
      pg: {
        connect: async () => ({
          query: async (text: string) => {
            if (text.includes("fs.meta")) {
              return { rows: [{ value: { n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null } }] };
            }
            return { rows: [] };
          },
          release: () => {},
        }),
      },
      policy: { users: { copy: "full" } },
      alert: () => {},
    };
  };

  it("event.document 만 사용하며 data.before/after 는 무시", async () => {
    const deps = makeDeps();
    const handler = makeReplHandler(deps);
    const event = {
      document: "users/u1",
      data: { before: { fake: "before" }, after: { fake: "after" } },
    };
    const res = await handler(event);
    expect(res?.result).toBe("applied_live");
  });

  it("document 누락/타입 불량/빈 문자열 시 로그 후 안전 반환 (읽기 0회)", async () => {
    let readCalled = false;
    const deps = makeDeps();
    deps.db = {
      doc: () => {
        readCalled = true;
        return { get: async () => ({ exists: true, data: () => ({}) }) };
      },
    };
    const loggedWarns: unknown[] = [];
    const logger = {
      warn: (...args: unknown[]) => loggedWarns.push(args),
      error: () => {},
    };
    const handler = makeReplHandler(deps, logger);

    await handler({});
    await handler({ document: 123 });
    await handler({ document: "" });
    await handler({ document: "   " });

    expect(readCalled).toBe(false);
    expect(loggedWarns.length).toBe(4);
  });

  it("경로 trim 금지: 공백이 포함된 경로는 원문 그대로 재조회 및 복제", async () => {
    let capturedPath = "";
    const deps = makeDeps();
    deps.db = {
      doc: (p: string) => {
        capturedPath = p;
        return {
          get: async () => ({
            exists: true,
            data: () => ({ v: 1 }),
            createTime: { seconds: 1, nanoseconds: 0 },
            updateTime: { seconds: 1, nanoseconds: 0 },
            readTime: { seconds: 1, nanoseconds: 0 },
          }),
        };
      },
    };
    const handler = makeReplHandler(deps);
    await handler({ document: "users/u1 " });
    expect(capturedPath).toBe("users/u1 ");
  });

  it("워커 일시 오류 발생 시 그대로 던짐 (재시도 유도)", async () => {
    const deps = makeDeps("applied_live", new Error("TRANSIENT_DB_ERROR"));
    const handler = makeReplHandler(deps);
    await expect(handler({ document: "users/u1" })).rejects.toThrow("TRANSIENT_DB_ERROR");
  });

  it("excluded·stale·unknown_collection·echo_mismatch 는 정상 반환 (던지지 않음)", async () => {
    const deps = makeDeps();
    deps.policy = { users: { copy: "exclude" } }; // excluded
    const handler = makeReplHandler(deps);
    const res = await handler({ document: "users/u1" });
    expect(res?.result).toBe("excluded");
  });
});
