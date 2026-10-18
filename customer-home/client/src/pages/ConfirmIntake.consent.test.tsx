// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost/confirm/test-token" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";

let render: any, fireEvent: any, cleanup: any;
let ConfirmIntake: any;

beforeAll(async () => {
  const rtl = await import("@testing-library/react");
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  cleanup = rtl.cleanup;
  const mod = await import("./ConfirmIntake");
  ConfirmIntake = mod.ConfirmIntake;
});

beforeEach(() => {
  cleanup?.();
  document.body.innerHTML = "<div id='root'></div>";
  vi.clearAllMocks();
});

vi.mock("wouter", () => ({
  useRoute: () => [true, { token: "sample-token-123" }],
  useLocation: () => ["/confirm/sample-token-123", vi.fn()],
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "confirmIntake.title": "상담 신청 확인",
        "confirmIntake.subtitle": "신청 내역을 확인해 주세요",
        "confirmIntake.loading": "로딩 중...",
        "confirmIntake.customer": "고객명",
        "confirmIntake.phone": "연락처",
        "confirmIntake.productInterest": "관심 제품",
        "confirmIntake.expiryWarning": "72시간 후 자동 만료",
        "confirmIntake.confirmButton": "상담 신청 확정",
        "confirmIntake.submitting": "처리 중...",
        "confirmIntake.successTitle": "상담 신청 확정 완료",
        "confirmIntake.successMessage": "상담 신청이 확정되었습니다.",
        "confirmIntake.confirmedSuffix": " 고객님의 상담이 확정되었습니다.",
        "confirmIntake.goHome": "홈으로 이동",
      };
      return dict[key] || key;
    },
  }),
}));

describe("ConfirmIntake Consent & Confirmation UI (AGT1c)", () => {
  it("두 체크 전 버튼 비활성, 모두 동의로 활성, POST 본문에 두 플래그 전송", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string, opts?: any) => {
      if (url.includes("/api/agent/confirm/sample-token-123")) {
        return {
          ok: true,
          json: async () => ({
            status: "agent_pending_confirmation",
            name: "홍길동",
            phone: "010-****-5678",
            productInterest: ["아이콘 정수기2"],
          }),
        };
      }
      if (url === "/api/agent/confirm" && opts?.method === "POST") {
        return {
          ok: true,
          json: async () => ({ ok: true, status: "confirmed" }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });
    globalThis.fetch = fetchMock as any;

    const { findByText, getByRole, getAllByRole } = render(<ConfirmIntake />);

    // 1. 데이터 로드 대기
    await findByText("홍길동");

    // 2. 체크박스 3개 (모두 동의, 개인정보, 이용약관)
    const checkboxes = getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes.length).toBe(3);
    const [agreeAllBox, privacyBox, termsBox] = checkboxes;

    // 초기 상태: 미체크, 확인 버튼 비활성
    expect(agreeAllBox.checked).toBe(false);
    expect(privacyBox.checked).toBe(false);
    expect(termsBox.checked).toBe(false);

    const confirmButton = getByRole("button", { name: /상담 신청 확정/i }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    // 3. 개인정보만 체크 시 여전히 비활성
    fireEvent.click(privacyBox);
    expect(privacyBox.checked).toBe(true);
    expect(termsBox.checked).toBe(false);
    expect(confirmButton.disabled).toBe(true);

    // 4. 이용약관 체크 시 둘 다 체크되어 활성화
    fireEvent.click(termsBox);
    expect(termsBox.checked).toBe(true);
    expect(agreeAllBox.checked).toBe(true);
    expect(confirmButton.disabled).toBe(false);

    // 5. 모두 동의 해제 시 둘 다 해제되고 비활성화
    fireEvent.click(agreeAllBox);
    expect(agreeAllBox.checked).toBe(false);
    expect(privacyBox.checked).toBe(false);
    expect(termsBox.checked).toBe(false);
    expect(confirmButton.disabled).toBe(true);

    // 6. 모두 동의 클릭 시 둘 다 체크되고 활성화
    fireEvent.click(agreeAllBox);
    expect(agreeAllBox.checked).toBe(true);
    expect(privacyBox.checked).toBe(true);
    expect(termsBox.checked).toBe(true);
    expect(confirmButton.disabled).toBe(false);

    // 7. 확정 클릭 시 POST 본문에 token, privacyAgreed: true, termsAgreed: true 포함
    fireEvent.click(confirmButton);

    expect(fetchMock).toHaveBeenCalledWith("/api/agent/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: "sample-token-123",
        privacyAgreed: true,
        termsAgreed: true,
      }),
    });

    await findByText("상담 신청 확정 완료");
  });
});
