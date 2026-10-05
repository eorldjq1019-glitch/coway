// @vitest-environment jsdom
import React from "react";
(globalThis as typeof globalThis & { React?: typeof React }).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PromoLifestyle } from "./PromoLifestyle";
import ko from "@/locales/ko.json";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => (ko as Record<string, string>)[key] ?? key,
    language: "ko",
  }),
}));

describe("PromoLifestyle component", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders 5 lazy images starting with /assets/life/ and renders captions and note", () => {
    const { container } = render(<PromoLifestyle />);

    // ① img 가 5개다
    const images = container.querySelectorAll("img");
    expect(images.length).toBe(5);

    // ② 모두 loading="lazy" 다
    images.forEach((img) => {
      expect(img.getAttribute("loading")).toBe("lazy");
    });

    // ③ src 가 /assets/life/ 로 시작한다
    images.forEach((img) => {
      const src = img.getAttribute("src") ?? "";
      expect(src.startsWith("/assets/life/")).toBe(true);
    });

    // ④ ko 캡션 5개와 안내문이 렌더된다
    expect(screen.getByText("카페 얼음정수기")).toBeDefined();
    expect(screen.getByText("노블 공기청정기2")).toBeDefined();
    expect(screen.getByText("침실 케어 패키지")).toBeDefined();
    expect(screen.getByText("스킨플러스 연수기")).toBeDefined();
    expect(screen.getByText("의류청정기 더블케어")).toBeDefined();
    expect(
      screen.getByText("이미지는 코웨이 공식 제품 이미지이며 실제 설치 환경과 다를 수 있습니다.")
    ).toBeDefined();
  });
});
