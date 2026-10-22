import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { insertEffectsPg } from "./effectsPg.js";

describe("ds.replay.pg.effectsOnce (단위)", () => {
  let db: PGlite;

  beforeEach(async () => {
    db = new PGlite();
    await db.exec("CREATE TABLE fx_effects (id text PRIMARY KEY, kind text NOT NULL, payload jsonb)");
  });

  afterEach(async () => {
    await db.close();
  });

  it("같은 effect id 두 번 → 1행, 새로 만든 id 는 첫 호출만", async () => {
    const fx = [{ id: "e1", kind: "sms", payload: { to: "x" } }, { id: "e2", kind: "push", payload: null }];
    expect(await insertEffectsPg(db, "fx_effects", fx)).toEqual(["e1", "e2"]);
    expect(await insertEffectsPg(db, "fx_effects", [fx[0] as (typeof fx)[number], { id: "e3", kind: "sms", payload: 1 }])).toEqual(["e3"]);
    expect((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM fx_effects")).rows[0]?.n).toBe(3);
  });

  it("표 이름 허용 패턴 밖은 쿼리 전에 throws, 스키마 접두 이름은 통과", async () => {
    const queries: string[] = [];
    const spy = { async query(text: string) { queries.push(text); return { rows: [] as never[] }; } };
    for (const bad of ["a;drop", "Fx", "", "x.y.z", "x y", "a-b"]) {
      await expect(insertEffectsPg(spy, bad, [{ id: "e", kind: "k", payload: 1 }])).rejects.toThrow(/Invalid effects table/);
    }
    expect(queries).toEqual([]);
    await insertEffectsPg(spy, "ds.fx_effects", [{ id: "e", kind: "k", payload: 1 }]);
    expect(queries).toHaveLength(1);
  });

  it("빈 effects 배열은 쿼리 0회", async () => {
    const queries: string[] = [];
    await insertEffectsPg({ async query(text: string) { queries.push(text); return { rows: [] as never[] }; } }, "fx_effects", []);
    expect(queries).toEqual([]);
  });
});
