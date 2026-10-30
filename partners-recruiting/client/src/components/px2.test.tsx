import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import App from "../App";
import { ConsultBar } from "./ConsultBar";
import { HeroScrollSequence } from "./HeroScrollSequence";
import { HeroCollage } from "./HeroCollage";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({
          data: [
            {
              eyebrow: "가전렌탈 세컨드잡",
              headline: "약정 끝난 정수기,\n소개만 해도 수수료.",
              statLine:
                "내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.",
            },
          ],
        }),
      },
      config: { useQuery: () => ({ data: { commission: { perUnitKrw: 150000, byCategory: {}, withholdingRate: 0.033, asOf: "2026-09", selfRentalAllowed: true } } }) },
    },
  },
}));

describe("PL-PX2 Regression Tests", () => {
  afterEach(() => {
    cleanup();
  });

  it("1. index.css @theme에 --color-card 및 --color-card-foreground 정의가 존재한다", () => {
    const cssPath = path.resolve(__dirname, "../index.css");
    const content = fs.readFileSync(cssPath, "utf-8");
    expect(content).toMatch(/--color-card:\s*var\(--color-background\);/);
    expect(content).toMatch(/--color-card-foreground:\s*var\(--color-foreground\);/);
  });

  it("1. ConsultBar 가 렌더될 때 bg-card 클래스를 유지한다", () => {
    const { container } = render(<ConsultBar />);
    const cardEl = container.querySelector(".bg-card");
    expect(cardEl).not.toBeNull();
    expect(cardEl?.className).toContain("bg-card");
  });

  it("6. HeroScrollSequence와 HeroCollage에 '* 자세한 조건은 상담 시 안내' 각주 문구가 1회씩 렌더된다", () => {
    const { unmount: unmountSeq } = render(<HeroScrollSequence prefersReducedMotion={true} />);
    const matchesSeq = screen.getAllByText("* 자세한 조건은 상담 시 안내");
    expect(matchesSeq.length).toBe(1);
    unmountSeq();

    render(<HeroCollage prefersReducedMotion={true} />);
    const matchesCollage = screen.getAllByText("* 자세한 조건은 상담 시 안내");
    expect(matchesCollage.length).toBe(1);
  });
});
