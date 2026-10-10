import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("eWiring static file checks for FX-E", () => {
  const readClientFile = (relPath: string) => {
    const fullPath = path.join(__dirname, "../client/src", relPath);
    return fs.readFileSync(fullPath, "utf-8");
  };

  it("checks AdminUserApproval.tsx contains admin.forceLogout", () => {
    const content = readClientFile("pages/AdminUserApproval.tsx");
    expect(content).toContain("admin.forceLogout");
  });

  it("checks AdminReferralSettlementCard.tsx or ReferralCodeToggleList.tsx contains setReferralCodeEnabled", () => {
    const cardContent = readClientFile("components/admin/AdminReferralSettlementCard.tsx");
    const listContent = readClientFile("components/admin/ReferralCodeToggleList.tsx");
    const combined = cardContent + "\n" + listContent;
    expect(combined).toContain("setReferralCodeEnabled");
  });

  it("checks AppointmentCreateForm.tsx contains appointments.create and buildAppointmentInput", () => {
    const content = readClientFile("components/admin/AppointmentCreateForm.tsx");
    expect(content).toContain("appointments.create");
    expect(content).toContain("buildAppointmentInput");
  });

  it("checks AdminSystem.tsx contains <AdminIntakeSchemaEditor", () => {
    const content = readClientFile("pages/AdminSystem.tsx");
    expect(content).toContain("<AdminIntakeSchemaEditor");
  });

  it("checks AdminIntakeSchemaEditor.tsx contains select, checkbox, soleProprietor, nonProfit, and lacks portalIntakeSchema", () => {
    const content = readClientFile("components/admin/AdminIntakeSchemaEditor.tsx");
    expect(content).toContain('"select"');
    expect(content).toContain('"checkbox"');
    expect(content).toContain("soleProprietor");
    expect(content).toContain("nonProfit");
    expect(content).not.toContain("portalIntakeSchema");
  });

  it("checks AppointmentCalendar.tsx does not contain agentId || \"all\"", () => {
    const content = readClientFile("components/admin/AppointmentCalendar.tsx");
    expect(content).not.toContain('agentId || "all"');
  });
});
