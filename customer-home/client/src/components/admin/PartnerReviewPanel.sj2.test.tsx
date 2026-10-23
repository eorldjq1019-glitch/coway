// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost:3000" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, cleanup, screen } from "@testing-library/react";
import { PartnerReviewPanel } from "./PartnerReviewPanel";
import { toast } from "sonner";

let mutateFn = vi.fn();
let lastMutationOpts: any = null;

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: { defaultValue?: string }) => opts?.defaultValue || key,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerReview: {
      submitReview: {
        useMutation: (opts: any) => {
          lastMutationOpts = opts;
          return {
            mutate: (args: any) => mutateFn(args),
            isPending: false,
          };
        },
      },
    },
  },
}));

describe("PL-SJ2 PartnerReviewPanel 심사 체크 및 토스트 테스트", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    lastMutationOpts = null;
  });

  it("5. 초기 렌더 시 신분증 및 계좌 체크박스가 둘 다 해제(false) 상태이고, '승인 권고' 버튼은 비활성화된다", () => {
    const { container } = render(<PartnerReviewPanel partnerId="p-001" partnerName="홍길동" />);

    const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(checkboxes.length).toBe(3);
    // 신분증, 계좌 체크박스 모두 false 여야 함
    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(false);
    expect(checkboxes[2].checked).toBe(false);

    // 승인 버튼 (마지막 button) 찾기
    const buttons = container.querySelectorAll("button");
    const approveBtn = buttons[buttons.length - 1];
    expect(approveBtn.disabled).toBe(true);
  });

  it("5. 신분증 확인만 체크하면 계좌 사본 확인이 false여도 승인 버튼이 활성화된다", () => {
    const { container } = render(<PartnerReviewPanel partnerId="p-001" partnerName="홍길동" />);

    const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    // 신분증 체크박스 클릭
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);

    const buttons = container.querySelectorAll("button");
    const approveBtn = buttons[buttons.length - 1];
    expect(approveBtn.disabled).toBe(false);
  });

  it("5. 신분증 확인이 체크 해제되면 승인 버튼이 다시 비활성화된다", () => {
    const { container } = render(<PartnerReviewPanel partnerId="p-001" partnerName="홍길동" />);

    const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    // 계좌만 체크
    fireEvent.click(checkboxes[1]);
    expect(checkboxes[0].checked).toBe(false);
    expect(checkboxes[1].checked).toBe(true);

    const buttons = container.querySelectorAll("button");
    const approveBtn = buttons[buttons.length - 1];
    expect(approveBtn.disabled).toBe(true);
  });

  it("2. 심사 완료 시 토스트는 '심사 의견이 기록되었습니다. 실제 승인은 정식 승인 버튼으로 진행하세요' 안내를 표시한다", () => {
    render(<PartnerReviewPanel partnerId="p-001" partnerName="홍길동" />);

    expect(lastMutationOpts).toBeDefined();
    lastMutationOpts.onSuccess({}, { reviewStatus: "approved" });

    expect(toast.success).toHaveBeenCalledWith(
      expect.stringContaining("홍길동 님의 심사 의견이 기록되었습니다. 실제 승인은 '정식 승인' 버튼으로 진행하세요.")
    );
  });
});
