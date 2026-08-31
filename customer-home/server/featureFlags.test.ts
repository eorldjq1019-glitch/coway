import { describe, it, expect } from "vitest";

// 메모리 기반 Feature Flag 가드 순수 로직 검증
interface TestFeatureFlag {
  key: string;
  name: string;
  isEnabled: boolean;
  disabledMessage: string;
}

const mockFlags: TestFeatureFlag[] = [
  { key: "showroom_3d", name: "3D 홈투어 쇼룸", isEnabled: true, disabledMessage: "점검 중" },
  { key: "online_quote", name: "온라인 견적", isEnabled: true, disabledMessage: "점검 중" },
  { key: "ai_callcenter", name: "AI 콜센터", isEnabled: true, disabledMessage: "점검 중" },
  { key: "emergency_killswitch", name: "전사 비상 셧다운", isEnabled: false, disabledMessage: "긴급 점검" },
];

function evaluateEffectiveFlag(flags: TestFeatureFlag[], key: string): boolean {
  const isEmergency = flags.find(f => f.key === "emergency_killswitch")?.isEnabled ?? false;
  if (isEmergency && key !== "emergency_killswitch") return false;
  const target = flags.find(f => f.key === key);
  return target ? target.isEnabled : true;
}

describe("Feature Flags & Developer Kill-Switch Guard", () => {
  it("기본 상태에서는 모든 일반 기능이 정상 활성화(true)되어야 한다", () => {
    expect(evaluateEffectiveFlag(mockFlags, "showroom_3d")).toBe(true);
    expect(evaluateEffectiveFlag(mockFlags, "online_quote")).toBe(true);
    expect(evaluateEffectiveFlag(mockFlags, "ai_callcenter")).toBe(true);
  });

  it("개발자가 특정 기능을 OFF로 토글하면 해당 기능만 비활성화(false)되어야 한다", () => {
    const updatedFlags = mockFlags.map(f => f.key === "ai_callcenter" ? { ...f, isEnabled: false } : f);
    expect(evaluateEffectiveFlag(updatedFlags, "ai_callcenter")).toBe(false);
    expect(evaluateEffectiveFlag(updatedFlags, "showroom_3d")).toBe(true);
  });

  it("🚨 비상 셧다운 킬스위치 발동 시 모든 서비스가 일괄 차단(false)되어야 한다", () => {
    const emergencyFlags = mockFlags.map(f => f.key === "emergency_killswitch" ? { ...f, isEnabled: true } : f);
    expect(evaluateEffectiveFlag(emergencyFlags, "showroom_3d")).toBe(false);
    expect(evaluateEffectiveFlag(emergencyFlags, "online_quote")).toBe(false);
    expect(evaluateEffectiveFlag(emergencyFlags, "ai_callcenter")).toBe(false);
    expect(evaluateEffectiveFlag(emergencyFlags, "emergency_killswitch")).toBe(true);
  });
});
