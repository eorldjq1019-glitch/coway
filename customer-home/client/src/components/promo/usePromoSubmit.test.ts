import { describe, it, expect } from "vitest";
import { buildPromoPayload } from "./usePromoSubmit";

const base = { name: "홍길동", phone: "010-1234-5678", consent: true };

describe("buildPromoPayload preferredTimeUnset", () => {
  it("preferredAt 인자가 없으면 planJson.preferredTimeUnset 이 true", () => {
    expect(buildPromoPayload({ values: base as any }).planJson).toMatchObject({
      preferredTimeUnset: true,
    });
  });

  it("preferredAt 인자가 있으면 키를 넣지 않는다", () => {
    const p = buildPromoPayload({
      values: base as any,
      preferredAt: "2026-11-01T01:00:00.000Z",
    });
    expect("preferredTimeUnset" in p.planJson).toBe(false);
  });
});
