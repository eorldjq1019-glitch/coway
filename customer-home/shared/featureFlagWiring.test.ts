import { describe, expect, it, vi } from "vitest";
import { FLAG_WIRING_LABEL, flagWiringOf, isEmergencyExempt } from "./featureFlagWiring";
import "../server/db/featureFlagsExtra.js";

describe("featureFlagWiring", () => {
  it("분류", () => {
    expect(flagWiringOf("showroom_3d")).toBe("none");
    expect(flagWiringOf("online_quote")).toBe("client");
    expect(flagWiringOf("excel_data_export")).toBe("server");
    expect(flagWiringOf("ai_callcenter")).toBe("menu");
    expect(flagWiringOf("partner_code_auto_issue")).toBe("server");
    expect(flagWiringOf("agent_confirm_sms")).toBe("server");
    expect(flagWiringOf("partner_link_requires_contract")).toBe("server");
    expect(flagWiringOf("emergency_killswitch")).toBe("server");
    expect(flagWiringOf("unknown_key")).toBe("none");
  });
  it("라벨 3종", () => {
    for (const k of ["server", "menu", "client", "none"] as const) expect(FLAG_WIRING_LABEL[k].length).toBeGreaterThan(0);
  });
  it("ADMTXT1: 서버 파일을 import 하지 않아도 두 키가 server 로 나온다(화면 표시 기준)", async () => {
    vi.resetModules();
    const fresh = await import("./featureFlagWiring");
    expect(fresh.flagWiringOf("partner_code_auto_issue")).toBe("server");
    expect(fresh.flagWiringOf("agent_confirm_sms")).toBe("server");
    expect(fresh.flagWiringOf("partner_recruiting")).toBe("server");
    expect(fresh.flagWiringOf("ai_callcenter")).toBe("menu");
  });
  it("MENUFLAG1: 메뉴 키는 menu 연결이고 비상 셧다운에서 면제", () => {
    expect(flagWiringOf("menu_inbox")).toBe("menu");
    expect(flagWiringOf("menu_partner_dashboard")).toBe("menu");
    expect(isEmergencyExempt("menu_inbox")).toBe(true);
    expect(isEmergencyExempt("online_quote")).toBe(true);
    expect(isEmergencyExempt("sms_send")).toBe(false);
  });
});
