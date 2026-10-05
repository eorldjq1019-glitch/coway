import { describe, it, expect } from "vitest";
import { planLegacyDelete } from "./legacyConsultationDeletePlan";

describe("planLegacyDelete", () => {
  it("[] -> EMPTY", () => {
    const res = planLegacyDelete([], 10);
    expect(res).toEqual({ ok: false, reason: "EMPTY", count: 0 });
  });

  it("['a', 'b'], 10 -> ok 2개", () => {
    const res = planLegacyDelete(["a", "b"], 10);
    expect(res).toEqual({ ok: true, ids: ["a", "b"] });
  });

  it("['a', 'a'] -> ok 1개 (중복 제거)", () => {
    const res = planLegacyDelete(["a", "a"], 10);
    expect(res).toEqual({ ok: true, ids: ["a"] });
  });

  it("11개, 10 -> TOO_MANY count 11", () => {
    const ids = Array.from({ length: 11 }, (_, i) => `id-${i}`);
    const res = planLegacyDelete(ids, 10);
    expect(res).toEqual({ ok: false, reason: "TOO_MANY", count: 11 });
  });
});
