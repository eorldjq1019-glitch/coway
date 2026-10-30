// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, fireEvent, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingCalc } from "./LandingCalc.tsx";
import { LandingHeader } from "./LandingHeader";
import { LandingBar } from "./LandingBar";
import { LandingSteps } from "./LandingSteps";
import { InquirySheet } from "./InquirySheet";

const mockSubmitMutate = vi.fn();

vi.mock("wouter", () => ({ useLocation: () => ["", vi.fn()] }));
vi.mock("@/lib/ga4", () => ({ gaLead: vi.fn() }));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: { useMutation: () => ({ mutate: mockSubmitMutate, isPending: false }) },
      config: {
        useQuery: () => ({
          data: {
            commission: { perUnitKrw: 300000, byCategory: { 정수기: 300000 }, withholdingRate: 0.033, asOf: "2026-10" },
            applyContactMethods: ["전화", "문자", "카카오톡"],
            applyLockedWeekdays: [],
          },
          isLoading: false,
        }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
    },
  },
}));
vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-TEST" }),
  getVisitorId: () => "visitor-test",
  isReferralVerified: () => true,
}));

describe("PL-BR2B Landing Behaviors", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("① 칩 줄 마우스 드래그 스크롤 & 4px 초과 시 클릭 취소 / 터치 무시", () => {
    const { container } = render(<LandingCalc />);
    const apl = container.querySelector("#apl") as HTMLDivElement;
    apl.scrollLeft = 0;
    fireEvent(apl, new PointerEvent("pointerdown", { bubbles: true, clientX: 100, pointerType: "mouse" }));
    fireEvent(apl, new PointerEvent("pointermove", { bubbles: true, clientX: 50, pointerType: "mouse" }));
    expect(apl.scrollLeft).toBe(50);
    const firstChip = apl.querySelector('button[data-add="정수기"]') as HTMLButtonElement;
    const clickEv = new MouseEvent("click", { bubbles: true, cancelable: true });
    firstChip.dispatchEvent(clickEv);
    expect(clickEv.defaultPrevented).toBe(true);
    fireEvent(window, new PointerEvent("pointerup", { bubbles: true }));

    fireEvent(apl, new PointerEvent("pointerdown", { bubbles: true, clientX: 100, pointerType: "mouse" }));
    fireEvent(apl, new PointerEvent("pointermove", { bubbles: true, clientX: 98, pointerType: "mouse" }));
    const clickEvSmall = new MouseEvent("click", { bubbles: true, cancelable: true });
    firstChip.dispatchEvent(clickEvSmall);
    expect(clickEvSmall.defaultPrevented).toBe(false);
    fireEvent(window, new PointerEvent("pointerup", { bubbles: true }));

    const prevScroll = apl.scrollLeft;
    fireEvent(apl, new PointerEvent("pointerdown", { bubbles: true, clientX: 100, pointerType: "touch" }));
    fireEvent(apl, new PointerEvent("pointermove", { bubbles: true, clientX: 50, pointerType: "touch" }));
    expect(apl.scrollLeft).toBe(prevScroll);
  });

  it("② IntersectionObserver #faq 가 보이면 헤더 #faq 에만 .is-on", () => {
    let cb: (entries: any[]) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class { constructor(c: any) { cb = c; } observe() {} unobserve() {} disconnect() {} });
    const { container } = render(<LandingHeader />);
    expect(container.querySelector('.tabs a[href="#what"]')?.classList.contains("is-on")).toBe(true);
    act(() => { cb([{ target: { id: "faq" }, isIntersecting: true }]); });
    expect(container.querySelector('.tabs a[href="#faq"]')?.classList.contains("is-on")).toBe(true);
    expect(container.querySelector('.tabs a[href="#what"]')?.classList.contains("is-on")).toBe(false);
  });

  it("③ .mh 가 안 보이면 .top 에 .is-on", () => {
    let cb: (entries: any[]) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class { constructor(c: any) { cb = c; } observe() {} unobserve() {} disconnect() {} });
    const mh = document.createElement("div"); mh.className = "mh"; document.body.appendChild(mh);
    const { container } = render(<LandingBar />);
    const toTop = container.querySelector("#toTop");
    expect(toTop?.classList.contains("is-on")).toBe(false);
    act(() => { cb([{ isIntersecting: false }]); });
    expect(toTop?.classList.contains("is-on")).toBe(true);
    act(() => { cb([{ isIntersecting: true }]); });
    expect(toTop?.classList.contains("is-on")).toBe(false);
    document.body.removeChild(mh);
  });

  it("④ 단계 점 4개, 3초 자동 넘김, reduced-motion 이면 정지", () => {
    vi.useFakeTimers();
    const { container } = render(<LandingSteps />);
    expect(container.querySelectorAll("#phoneDots button")[0].getAttribute("aria-current")).toBe("true");
    act(() => { vi.advanceTimersByTime(3000); });
    expect(container.querySelectorAll("#phoneDots button")[1].getAttribute("aria-current")).toBe("true");

    cleanup();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("prefers-reduced-motion: reduce"), media: q, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
    const { container: cRed } = render(<LandingSteps />);
    expect(cRed.querySelectorAll("#phoneDots button")[0].getAttribute("aria-current")).toBe("true");
    act(() => { vi.advanceTimersByTime(3000); });
    expect(cRed.querySelectorAll("#phoneDots button")[0].getAttribute("aria-current")).toBe("true");
  });

  it("⑤ 시트 손잡이 100px 초과 끌기만 onClose 1회", () => {
    const handleClose = vi.fn();
    const { container } = render(<InquirySheet open={true} onClose={handleClose} />);
    const grab = container.querySelector(".sheet__grab") as HTMLDivElement;
    fireEvent(grab, new PointerEvent("pointerdown", { bubbles: true, clientY: 100 }));
    fireEvent(grab, new PointerEvent("pointermove", { bubbles: true, clientY: 150 }));
    fireEvent(grab, new PointerEvent("pointerup", { bubbles: true, clientY: 150 }));
    expect(handleClose).not.toHaveBeenCalled();

    fireEvent(grab, new PointerEvent("pointerdown", { bubbles: true, clientY: 100 }));
    fireEvent(grab, new PointerEvent("pointermove", { bubbles: true, clientY: 220 }));
    fireEvent(grab, new PointerEvent("pointerup", { bubbles: true, clientY: 220 }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("⑥ 문의 시트 전체 동의 / 필수 동의 제출 payload 및 버튼 활성 검증", () => {
    const { container } = render(<InquirySheet open={true} onClose={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText("이름을 입력해 주세요"), { target: { value: "홍길동" } });
    fireEvent.change(screen.getByPlaceholderText("010-0000-0000"), { target: { value: "010-1234-5678" } });
    fireEvent.click(screen.getByLabelText("오전 9시~12시"));

    const submitBtn = screen.getByRole("button", { name: "문의 남기기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    const form = container.querySelector("#inqForm") as HTMLFormElement;
    fireEvent.submit(form);
    expect(mockSubmitMutate).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector("#consent-checkbox-privacy") as HTMLInputElement);
    expect(submitBtn.disabled).toBe(false);
    fireEvent.submit(form);
    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);
    expect(mockSubmitMutate).toHaveBeenLastCalledWith(expect.objectContaining({ name: "홍길동", consent: true, marketingConsent: false }));

    fireEvent.click(container.querySelector('input[aria-label="약관 전체 동의"]') as HTMLInputElement);
    fireEvent.submit(form);
    expect(mockSubmitMutate).toHaveBeenCalledTimes(2);
    expect(mockSubmitMutate).toHaveBeenLastCalledWith(expect.objectContaining({ name: "홍길동", consent: true, marketingConsent: true }));
  });
});
