import { describe, it, expect } from "vitest";
import { decidePurgeMode } from "./userPurge.js";

describe("decidePurgeMode 계정 파기 정책 검증", () => {
  it("자기 자신의 계정은 삭제할 수 없다 (isSelf: true -> blocked)", () => {
    const result = decidePurgeMode({
      targetRole: "agent",
      actorRole: "president",
      isSelf: true,
      hasActivity: false,
    });
    expect(result.mode).toBe("blocked");
    expect(result.reason).toContain("자기 자신");
  });

  it("개발자(super_admin) 계정은 삭제할 수 없다 (targetRole: super_admin -> blocked)", () => {
    const result = decidePurgeMode({
      targetRole: "super_admin",
      actorRole: "president",
      isSelf: false,
      hasActivity: false,
    });
    expect(result.mode).toBe("blocked");
    expect(result.reason).toContain("개발자");
  });

  it("대표 또는 개발자가 아닌 실행자는 삭제할 수 없다 (actorRole: manager/agent -> blocked)", () => {
    const resultManager = decidePurgeMode({
      targetRole: "agent",
      actorRole: "manager",
      isSelf: false,
      hasActivity: false,
    });
    expect(resultManager.mode).toBe("blocked");
    expect(resultManager.reason).toContain("대표 또는 개발자만");

    const resultAgent = decidePurgeMode({
      targetRole: "agent",
      actorRole: "agent",
      isSelf: false,
      hasActivity: false,
    });
    expect(resultAgent.mode).toBe("blocked");
  });

  it("활동 이력이 있으면 하드 삭제가 차단되고 익명화된다 (hasActivity: true -> anonymize)", () => {
    const result = decidePurgeMode({
      targetRole: "agent",
      actorRole: "president",
      isSelf: false,
      hasActivity: true,
    });
    expect(result.mode).toBe("anonymize");
    expect(result.mode).not.toBe("hard_delete");
    expect(result.reason).toContain("익명화");
  });

  it("활동 이력이 없고 조건 충족 시 완전 삭제된다 (그 외 -> hard_delete)", () => {
    const result = decidePurgeMode({
      targetRole: "agent",
      actorRole: "president",
      isSelf: false,
      hasActivity: false,
    });
    expect(result.mode).toBe("hard_delete");
    expect(result.reason).toContain("완전");
  });

  it("경계 케이스: 활동 이력이 있어도 targetRole이 super_admin이면 blocked가 이긴다", () => {
    const result = decidePurgeMode({
      targetRole: "super_admin",
      actorRole: "president",
      isSelf: false,
      hasActivity: true,
    });
    expect(result.mode).toBe("blocked");
  });

  it("경계 케이스: 활동 이력이 있어도 isSelf가 true면 blocked가 이긴다", () => {
    const result = decidePurgeMode({
      targetRole: "president",
      actorRole: "president",
      isSelf: true,
      hasActivity: true,
    });
    expect(result.mode).toBe("blocked");
  });

  it("동급 삭제 차단: 대표가 다른 대표 삭제 시 blocked (targetRole: president, actorRole: president)", () => {
    const result = decidePurgeMode({
      targetRole: "president",
      actorRole: "president",
      isSelf: false,
      hasActivity: false,
    });
    expect(result.mode).toBe("blocked");
    expect(result.reason).toContain("자신과 동급이거나 상위 등급");
  });

  it("옛 developer 역할 대상 삭제 차단: 정규화되어 super_admin으로 보호된다", () => {
    const result = decidePurgeMode({
      targetRole: "developer",
      actorRole: "president",
      isSelf: false,
      hasActivity: false,
    });
    expect(result.mode).toBe("blocked");
    expect(result.reason).toContain("개발자");
  });

  it("하위 등급 삭제 허용: 대표가 상담원 삭제 시 hard_delete 허용", () => {
    const result = decidePurgeMode({
      targetRole: "agent",
      actorRole: "president",
      isSelf: false,
      hasActivity: false,
    });
    expect(result.mode).toBe("hard_delete");
  });
});