// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let mockConfig: Record<string, unknown> = {};
const mockTrack = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: mockConfig, isLoading: false }) },
      track: { useMutation: () => ({ mutate: mockTrack }) },
      content: { useQuery: () => ({ data: [], isLoading: false }) },
      submitConsultation: { useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }) },
    },
  },
}));
vi.mock("@/lib/attribution", () => ({ getAttribution: () => ({}), getVisitorId: () => "visitor-v2-test" }));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));
vi.mock("@/components/landing/LandingFooter", () => ({ LandingFooter: () => null }));
vi.mock("@/components/landing/InquirySheet", () => ({
  InquirySheet: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="문의하기" /> : null),
}));

import V2Home from "./V2Home";

describe("/v2 랜딩", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfig = { kakaoChannelUrl: "https://pf.kakao.com/_t", applyContactMethods: [], commission: { byCategory: { 정수기: 300000 }, withholdingRate: 0.033, asOf: "2026-10-30" } };
  });
  afterEach(() => cleanup());

  it("관리자 단가로 히어로 금액·실수령을 계산한다 (하드코딩 아님)", () => {
    const { container } = render(<V2Home />);
    expect(container.querySelector(".v2-hero__price")?.textContent).toBe("29만원");
    expect(container.textContent).toContain("290,100원");
    expect(container.textContent).toContain("기준 2026-10-30");
  });

  it("단가가 없으면 금액 대신 문구와 '상담 때 안내'", () => {
    mockConfig = { kakaoChannelUrl: null, commission: null };
    const { container } = render(<V2Home />);
    expect(container.querySelector(".v2-hero__price")?.textContent).toBe("소개만 해도");
    expect(container.textContent).toContain("상담 때 안내");
  });

  it("신청서(/apply) 링크가 없고, 헤더·문의 버튼·하단 띠가 문의 모달을 연다", () => {
    const { container } = render(<V2Home />);
    expect(container.querySelector('a[href="/apply"]')).toBeNull();
    for (const el of [screen.getByText("무료 상담"), screen.getByRole("button", { name: "문의 남기기" }), container.querySelector("#v2Bar")]) {
      cleanup();
      render(<V2Home />);
      if (el) fireEvent.click(el.id === "v2Bar" ? (document.querySelector("#v2Bar") as Element) : screen.getByText(el.textContent ?? ""));
      expect(screen.getByRole("dialog", { name: "문의하기" })).toBeTruthy();
    }
  });

  it("카톡 버튼이 뜨고 page_view 를 /v2 로 기록한다", () => {
    const { container } = render(<V2Home />);
    expect(container.querySelector("#kakaoFloat")?.getAttribute("href")).toBe("https://pf.kakao.com/_t");
    expect(mockTrack).toHaveBeenCalledWith(expect.objectContaining({ eventType: "page_view", path: "/v2" }));
  });
});
