import { describe, it, expect } from "vitest";
import {
  formatMessageStatus,
  formatTemplateKey,
  formatMessageError,
  isSmsSendActive,
} from "./messageLabels";

describe("messageLabels", () => {
  it("상태값을 한국어 배지 문구로 매핑한다 (대기·보냄·실패·취소됨)", () => {
    expect(formatMessageStatus("ready")).toBe("대기");
    expect(formatMessageStatus("draft")).toBe("대기");
    expect(formatMessageStatus("sent")).toBe("보냄");
    expect(formatMessageStatus("failed")).toBe("실패");
    expect(formatMessageStatus("cancelled")).toBe("취소됨");
    expect(formatMessageStatus("CANCELLED")).toBe("취소됨");
  });

  it("모르는 상태값은 원문 그대로 반환한다", () => {
    expect(formatMessageStatus("custom_state")).toBe("custom_state");
  });

  it("서식 키를 한국어 서식 이름으로 매핑한다", () => {
    expect(formatTemplateKey("thank_you")).toBe("접수 감사 안내");
    expect(formatTemplateKey("reminder")).toBe("상담 전 알림");
    expect(formatTemplateKey("no_response")).toBe("부재중 후속 안내");
  });

  it("모르는 서식 키는 fallbackName 또는 원문 키를 반환한다", () => {
    expect(formatTemplateKey("unknown_key", "기본 안내")).toBe("기본 안내");
    expect(formatTemplateKey("unknown_key")).toBe("unknown_key");
  });

  it("오류 문구를 짧게 정돈한다", () => {
    expect(formatMessageError("최근 오류: 자동 발송 중단(2026-10-11 결정)")).toBe(
      "최근 오류: 자동 발송 중단됨(10-11 결정)"
    );
    expect(formatMessageError("통신 장애 발생")).toBe("통신 장애 발생");
  });

  describe("Hub sms_send 스위치 상태 판정", () => {
    it("로딩 중일 때는 아직 상태를 모르므로 꺼짐(false)으로 판정", () => {
      expect(isSmsSendActive([], true)).toBe(false);
    });

    it("sms_send 꺼짐 → false", () => {
      expect(isSmsSendActive([{ key: "sms_send", isEnabled: false }], false)).toBe(false);
    });

    it("sms_send 켜짐 → true", () => {
      expect(isSmsSendActive([{ key: "sms_send", isEnabled: true }], false)).toBe(true);
    });

    it("플래그 목록에 sms_send가 정의되지 않은 환경(목 등)에서는 이전 동작 호환", () => {
      expect(isSmsSendActive([], false)).toBe(true);
    });
  });
});
