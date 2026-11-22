import { describe, expect, it } from "vitest";
import { NAV_GROUPS } from "./adminNavGroups";
import { ADMIN_BASE } from "./adminPath";
import { MENU_FLAG_DEFS } from "@shared/adminMenuFlags";

const EXCLUDED = ["/", "/developer/features"];

describe("MENUFLAG1 사이드바와 메뉴 스위치 목록 정렬", () => {
  it("사이드바 메뉴마다 스위치가 하나씩 있고 주소·이름·묶음·순서가 같다", () => {
    const navItems = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ path: i.href.slice(ADMIN_BASE.length) || "/", label: i.label, group: g.id })));
    const expected = navItems.filter((i) => !EXCLUDED.includes(i.path));
    expect(MENU_FLAG_DEFS.map((d) => ({ path: d.path, label: d.label, group: d.group }))).toEqual(expected);
  });
});
