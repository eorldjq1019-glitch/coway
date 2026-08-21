import { describe, expect, it } from "vitest";
import { canAccessAdminRoute } from "./adminAccess";

describe("admin route access", () => {
  it("allows all operating roles to open lead and message preparation views", () => {
    expect(canAccessAdminRoute("agent", "/admin/leads")).toBe(true);
    expect(canAccessAdminRoute("manager", "/admin/messages")).toBe(true);
    expect(canAccessAdminRoute("admin", "/admin/messages")).toBe(true);
  });

  it("reserves content and campaign analysis for managers and administrators", () => {
    expect(canAccessAdminRoute("agent", "/admin/content")).toBe(false);
    expect(canAccessAdminRoute("manager", "/admin/campaigns")).toBe(true);
  });

  it("reserves operational settings and unknown administrative paths for administrators", () => {
    expect(canAccessAdminRoute("manager", "/admin/settings")).toBe(false);
    expect(canAccessAdminRoute("admin", "/admin/settings")).toBe(true);
    expect(canAccessAdminRoute("agent", "/admin/unknown")).toBe(false);
    expect(canAccessAdminRoute(null, "/admin")).toBe(false);
  });
});
