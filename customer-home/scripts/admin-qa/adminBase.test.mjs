import { describe, it, expect } from "vitest";
import { ADMIN_BASE, toAdminUrl } from "./adminBase.mjs";

describe("adminBase", () => {
  it("ADMIN_BASE starts with / and is not /admin", () => {
    expect(ADMIN_BASE.startsWith("/")).toBe(true);
    expect(ADMIN_BASE).not.toBe("/admin");
  });

  it("rewrites /admin/login to ADMIN_BASE/login", () => {
    expect(toAdminUrl("http://localhost:3002/admin/login")).toBe(`http://localhost:3002${ADMIN_BASE}/login`);
  });

  it("rewrites /admin to ADMIN_BASE", () => {
    expect(toAdminUrl("http://localhost:3002/admin")).toBe(`http://localhost:3002${ADMIN_BASE}`);
  });

  it("rewrites /admin/customers?x=1 containing ADMIN_BASE + /customers?x=1", () => {
    const res = toAdminUrl("http://localhost:3002/admin/customers?x=1");
    expect(res).toContain(`${ADMIN_BASE}/customers?x=1`);
    expect(res).toBe(`http://localhost:3002${ADMIN_BASE}/customers?x=1`);
  });

  it("leaves /administrator unchanged", () => {
    expect(toAdminUrl("http://localhost:3002/administrator")).toBe("http://localhost:3002/administrator");
  });

  it("leaves /api/admin/x unchanged", () => {
    expect(toAdminUrl("http://localhost:3002/api/admin/x")).toBe("http://localhost:3002/api/admin/x");
  });

  it("rewrites /admin/inbox to ADMIN_BASE + /inbox", () => {
    expect(toAdminUrl("/admin/inbox")).toBe(`${ADMIN_BASE}/inbox`);
  });
});
