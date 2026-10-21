import { describe, it, expect, vi } from "vitest";
import { createControlSource } from "./controlSource.js";

const BASE_REC = {
  n: 1,
  primary: "firestore" as const,
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

describe("controlSource (단위)", () => {
  it("picks the record with higher n when both stores respond with different n", async () => {
    const source = createControlSource({
      readFs: async () => ({ ...BASE_REC, n: 1 }),
      readPg: async () => ({ ...BASE_REC, n: 2, primary: "supabase" }),
    });
    const res = await source.get();
    expect(res.status).toBe("ok");
    expect(res.record?.n).toBe(2);
    expect(res.source).toBe("pg");
  });

  it("signals conflict when n is same but primary, open, or protocol differs", async () => {
    const source = createControlSource({
      readFs: async () => ({ ...BASE_REC, n: 1, primary: "firestore" }),
      readPg: async () => ({ ...BASE_REC, n: 1, primary: "supabase" }),
    });
    const res = await source.get();
    expect(res.status).toBe("conflict");
    expect(res.record).toBeNull();
  });

  it("uses the other store and marks degraded when one fails or times out (1s)", async () => {
    const sourceFail = createControlSource({
      readFs: async () => { throw new Error("FS_ERR"); },
      readPg: async () => ({ ...BASE_REC, n: 1 }),
    });
    const resFail = await sourceFail.get();
    expect(resFail.status).toBe("degraded");
    expect(resFail.record?.n).toBe(1);
    expect(resFail.source).toBe("pg");

    const sourceTimeout = createControlSource({
      readFs: async () => ({ ...BASE_REC, n: 1 }),
      readPg: () => new Promise((resolve) => setTimeout(() => resolve(BASE_REC), 2000)),
    });
    const resTimeout = await sourceTimeout.get();
    expect(resTimeout.status).toBe("degraded");
    expect(resTimeout.record?.n).toBe(1);
    expect(resTimeout.source).toBe("fs");
  });

  it("returns unreadable when both stores fail", async () => {
    const source = createControlSource({
      readFs: async () => { throw new Error("FS_DOWN"); },
      readPg: async () => { throw new Error("PG_DOWN"); },
    });
    const res = await source.get();
    expect(res.status).toBe("unreadable");
    expect(res.record).toBeNull();
  });

  it("returns invalid when one record is malformed", async () => {
    const source = createControlSource({
      readFs: async () => ({ ...BASE_REC, n: "not_a_number" }),
      readPg: async () => ({ ...BASE_REC, n: 1 }),
    });
    const res = await source.get();
    expect(res.status).toBe("invalid");
  });

  it("5-second cache: second call in 5s makes 0 reads, force refreshes, single-flight merges concurrent calls", async () => {
    let fsReads = 0;
    let pgReads = 0;
    let clock = 1000;

    const source = createControlSource({
      readFs: async () => {
        fsReads++;
        return { ...BASE_REC, n: 1 };
      },
      readPg: async () => {
        pgReads++;
        return { ...BASE_REC, n: 1 };
      },
      now: () => clock,
    });

    const first = await source.get();
    expect(first.status).toBe("ok");
    expect(fsReads).toBe(1);
    expect(pgReads).toBe(1);

    // Call again within 5s (3s later) -> 0 additional reads
    clock += 3000;
    const second = await source.get();
    expect(second.record?.n).toBe(1);
    expect(fsReads).toBe(1);
    expect(pgReads).toBe(1);

    // force=true -> bypass cache
    const forced = await source.get({ force: true });
    expect(forced.record?.n).toBe(1);
    expect(fsReads).toBe(2);
    expect(pgReads).toBe(2);

    // Single-flight: concurrent calls share a single fetch
    clock += 10000;
    const [c1, c2] = await Promise.all([source.get(), source.get()]);
    expect(c1.record?.n).toBe(1);
    expect(c2.record?.n).toBe(1);
    expect(fsReads).toBe(3);
    expect(pgReads).toBe(3);
  });
});
