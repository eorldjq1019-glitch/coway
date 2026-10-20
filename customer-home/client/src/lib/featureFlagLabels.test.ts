import { describe, it, expect } from "vitest";
import {
  formatFlagCategory,
  formatFlagScope,
  formatFlagStatus,
  formatFlagSwitch,
} from "./featureFlagLabels";

describe("featureFlagLabels", () => {
  it("기능 플래그 분류를 한국어로 매핑한다 (SHOWROOM→고객 화면, SYSTEM→시스템 등)", () => {
    expect(formatFlagCategory("SHOWROOM")).toBe("고객 화면");
    expect(formatFlagCategory("SYSTEM")).toBe("시스템");
    expect(formatFlagCategory("COMMERCE")).toBe("상담·견적");
    expect(formatFlagCategory("AI_CTI")).toBe("AI 상담");
    expect(formatFlagCategory("PARTNERS")).toBe("파트너스");
  });

  it("분류 표에 없는 값은 원문 그대로 반환한다", () => {
    expect(formatFlagCategory("UNKNOWN_CATEGORY")).toBe("UNKNOWN_CATEGORY");
  });

  it("대상 범위를 한국어로 매핑한다 (ADMIN_ONLY→관리자만, ALL→전체 등)", () => {
    expect(formatFlagScope("ADMIN_ONLY")).toBe("관리자만");
    expect(formatFlagScope("ALL")).toBe("전체");
    expect(formatFlagScope("CLIENT_ONLY")).toBe("고객만");
  });

  it("대상 표에 없는 값은 원문 그대로 반환한다", () => {
    expect(formatFlagScope("SPECIAL_AUDIENCE")).toBe("SPECIAL_AUDIENCE");
  });

  it("상태 및 스위치 값을 한국어로 매핑한다 (LIVE→켜짐, LOCKED→꺼짐)", () => {
    expect(formatFlagStatus("LIVE")).toBe("켜짐");
    expect(formatFlagStatus("LOCKED")).toBe("꺼짐");
    expect(formatFlagStatus("UNKNOWN")).toBe("UNKNOWN");
    expect(formatFlagSwitch(true)).toBe("켜짐");
    expect(formatFlagSwitch(false)).toBe("꺼짐");
  });
});
