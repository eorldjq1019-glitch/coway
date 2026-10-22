import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getInboxPool, setInboxPoolForTest, closeInboxPool } from "./inboxPool.js";

describe("inboxPool (단위)", () => {
  const origUrl = process.env.SUPABASE_DB_URL;

  beforeEach(() => {
    setInboxPoolForTest(null);
  });

  afterEach(async () => {
    await closeInboxPool();
    if (origUrl !== undefined) {
      process.env.SUPABASE_DB_URL = origUrl;
    } else {
      delete process.env.SUPABASE_DB_URL;
    }
  });

  it("SUPABASE_DB_URL 없으면 getInboxPool 은 null 을 반환한다", () => {
    delete process.env.SUPABASE_DB_URL;
    const pool = getInboxPool();
    expect(pool).toBeNull();
  });

  it("setInboxPoolForTest 로 테스트용 풀을 주입할 수 있다", () => {
    const mockPool = {
      query: async () => ({ rows: [], rowCount: 0 }),
    };
    setInboxPoolForTest(mockPool);
    expect(getInboxPool()).toBe(mockPool);
  });

  it("SUPABASE_DB_URL 이 있으면 Pool 객체를 생성한다", async () => {
    process.env.SUPABASE_DB_URL = "postgresql://localhost:5432/postgres";
    const pool = getInboxPool();
    expect(pool).toBeDefined();
    expect(typeof pool?.query).toBe("function");
    await closeInboxPool();
  });
});
