import { describe, it, expect } from "vitest";
import { buildConsultationSyncPayload } from "./syncPayload.js";

describe("buildConsultationSyncPayload", () => {
  it("이름이 비었으면 ok:false를 반환한다", () => {
    const result = buildConsultationSyncPayload("id-001", {
      name: "",
      phone: "010-1234-5678",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("missing_required_field");
    }
  });

  it("전화번호가 비었으면 ok:false를 반환한다", () => {
    const result = buildConsultationSyncPayload("id-002", {
      name: "홍길동",
      phone: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("missing_required_field");
    }
  });

  it("정상 입력이면 ok:true이고 가짜 데이터가 없다", () => {
    const result = buildConsultationSyncPayload("id-003", {
      name: "김철수",
      phone: "010-9876-5432",
      email: "test@example.com",
      preferredChannel: "phone",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      const json = JSON.stringify(result.payload);
      expect(json).not.toContain("010-0000-0000");
      expect(json).not.toContain("***");
    }
  });
});
