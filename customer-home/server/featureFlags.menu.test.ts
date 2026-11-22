import { describe, expect, it } from "vitest";
import { EXTRA_FLAGS, MENU_FLAGS } from "./db/featureFlagsExtra.js";

describe("MENUFLAG1 메뉴 스위치 기본값", () => {
  it("25개 모두 기본 켜짐·관리자 전용·MENU_ 분류이고 EXTRA_FLAGS 에 들어 있다", () => {
    expect(MENU_FLAGS).toHaveLength(25);
    const extraKeys = EXTRA_FLAGS.map((f) => f.key);
    for (const f of MENU_FLAGS) {
      expect(f.isEnabled).toBe(true);
      expect(f.targetScope).toBe("ADMIN_ONLY");
      expect(f.category.startsWith("MENU_")).toBe(true);
      expect(extraKeys).toContain(f.key);
    }
  });
  it("현황 메뉴 스위치 이름·분류", () => {
    const f = MENU_FLAGS.find((x) => x.key === "menu_partner_dashboard");
    expect(f?.name).toBe("장팀장렌탈 현황 메뉴");
    expect(f?.category).toBe("MENU_partners");
  });
});
