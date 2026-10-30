import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { LandingText } from "./LandingText";
import { LandingTextProvider } from "./useLandingTexts";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({ data: null, isLoading: false }),
      },
    },
  },
}));

describe("LandingText & useLandingTexts", () => {
  beforeEach(() => {
    cleanup();
  });

  it("저장값 없음 -> 카탈로그 기본값으로 렌더링된다", () => {
    render(
      <LandingTextProvider texts={{}}>
        <LandingText k="what.title" />
      </LandingTextProvider>
    );
    expect(screen.getByText(/영업 말고/)).toBeDefined();
    const mark = screen.getByText("소개만");
    expect(mark).toBeDefined();
    expect(mark.className).toBe("mark");
  });

  it("저장값이 있으면 그 자리에 바꾼 글자가 렌더링된다", () => {
    render(
      <LandingTextProvider texts={{ "what.title": "바꾼 제목" }}>
        <LandingText k="what.title" />
      </LandingTextProvider>
    );
    expect(screen.getByText("바꾼 제목")).toBeDefined();
    expect(screen.queryByText(/영업 말고/)).toBeNull();
  });

  it("**강조** 문법이 highlightClass span 으로 변환된다", () => {
    const { container } = render(
      <LandingTextProvider texts={{ "what.title": "앞글자 **강조글자** 뒷글자" }}>
        <LandingText k="what.title" />
      </LandingTextProvider>
    );
    const span = container.querySelector("span.mark");
    expect(span).not.toBeNull();
    expect(span?.textContent).toBe("강조글자");
  });

  it("<script> 태그나 HTML 이 해석되지 않고 순수 텍스트로 안전하게 렌더링된다", () => {
    const { container } = render(
      <LandingTextProvider texts={{ "what.title": "<script>alert(1)</script>" }}>
        <LandingText k="what.title" />
      </LandingTextProvider>
    );
    expect(container.querySelectorAll("script").length).toBe(0);
    expect(screen.getByText("<script>alert(1)</script>")).toBeDefined();
  });

  it("카탈로그 밖의 키나 정의되지 않은 경우 빈 텍스트 혹은 fallback 처리", () => {
    const { container } = render(
      <LandingTextProvider texts={{ "invalid.key": "무시" }}>
        <LandingText k="invalid.key" />
      </LandingTextProvider>
    );
    expect(container.textContent).toBe("");
  });
});
