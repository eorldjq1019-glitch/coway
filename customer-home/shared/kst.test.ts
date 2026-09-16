import { describe, it, expect } from "vitest";
import { hhmmKst } from "./kst.js";

describe("shared/kst: hhmmKst", () => {
  it("UTC 시각을 KST 기준 4자리 HHmm 문자열로 정확히 변환", () => {
    // 2026-01-01 15:05:00 UTC -> KST 2026-01-02 00:05:00 -> "0005"
    const r1 = hhmmKst(new Date("2026-01-01T15:05:00Z"));
    expect(r1).toBe("0005");
    expect(r1).toHaveLength(4);
    expect(/^\d{4}$/.test(r1)).toBe(true);

    // 2026-01-01 23:59:00 UTC -> KST 2026-01-02 08:59:00 -> "0859"
    const r2 = hhmmKst(new Date("2026-01-01T23:59:00Z"));
    expect(r2).toBe("0859");
    expect(r2).toHaveLength(4);
    expect(/^\d{4}$/.test(r2)).toBe(true);

    // 2026-06-30 14:59:00 UTC -> KST 2026-06-30 23:59:00 -> "2359"
    const r3 = hhmmKst(new Date("2026-06-30T14:59:00Z"));
    expect(r3).toBe("2359");
    expect(r3).toHaveLength(4);
    expect(/^\d{4}$/.test(r3)).toBe(true);
  });
});
