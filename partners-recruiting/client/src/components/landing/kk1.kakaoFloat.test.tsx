// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingBar } from "./LandingBar";

let mockConfigData: Record<string, unknown> = {};
const mockTrack = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: mockConfigData, isLoading: false }) },
      track: { useMutation: () => ({ mutate: mockTrack }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF-KK1" }),
  getVisitorId: () => "visitor-kk1",
}));

const KAKAO = "https://pf.kakao.com/_test";

describe("PL-KK1 우측 하단 카카오톡 바로 상담 버튼", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConfigData = { kakaoChannelUrl: KAKAO, applyContactMethods: [] };
  });
  afterEach(() => cleanup());

  it("주소가 있고 카카오 허용이면 새 탭 링크 1개", () => {
    const { container } = render(<LandingBar />);
    const links = container.querySelectorAll("a#kakaoFloat");
    expect(links.length).toBe(1);
    expect(links[0]?.getAttribute("href")).toBe(KAKAO);
    expect(links[0]?.getAttribute("target")).toBe("_blank");
  });

  it("주소가 없으면 렌더하지 않는다", () => {
    mockConfigData = { kakaoChannelUrl: null, applyContactMethods: [] };
    const { container } = render(<LandingBar />);
    expect(container.querySelector("#kakaoFloat")).toBeNull();
  });

  it("연락 방법에 카카오톡이 없으면 렌더하지 않는다", () => {
    mockConfigData = { kakaoChannelUrl: KAKAO, applyContactMethods: ["전화"] };
    const { container } = render(<LandingBar />);
    expect(container.querySelector("#kakaoFloat")).toBeNull();
  });

  it("클릭하면 kakao_click 을 1회 기록한다", () => {
    const { container } = render(<LandingBar />);
    const link = container.querySelector("#kakaoFloat");
    expect(link).not.toBeNull();
    if (link) fireEvent.click(link);
    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockTrack).toHaveBeenCalledWith(expect.objectContaining({ eventType: "kakao_click", path: "/#kakao-float" }));
  });

  it("입력칸 포커스 중에는 숨고, 벗어나면 다시 보인다", () => {
    const input = document.createElement("input");
    input.type = "text";
    document.body.appendChild(input);
    const { container } = render(<LandingBar />);
    act(() => { input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })); });
    expect(container.querySelector("#kakaoFloat")).toBeNull();
    act(() => { input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(container.querySelector("#kakaoFloat")).not.toBeNull();
    input.remove();
  });
});
