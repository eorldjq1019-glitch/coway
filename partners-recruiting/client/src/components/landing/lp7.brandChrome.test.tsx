import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { SiteHeader } from "../SiteHeader";
import Apply from "../../pages/Apply";
import { buildSharePayload } from "../../lib/share";

vi.mock("wouter", () => ({
  useLocation: () => ["/", vi.fn()],
  Link: (props: any) => React.createElement("a", { href: props.href, onClick: props.onClick, ...props }, props.children),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
      config: { useQuery: () => ({ data: null }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({ referralCode: "REF123" }),
  getVisitorId: () => "test-visitor-id",
  isReferralVerified: () => true,
}));

vi.mock("@/components/TextSizeControl", () => ({
  TextSizeControl: () => <div data-testid="text-size-control" />,
}));

vi.mock("@/components/SiteFooter", () => ({
  SiteFooter: () => <div data-testid="site-footer" />,
}));

describe("PL-LP7 brandChrome", () => {
  it("(a) SiteHeader 렌더 시 /landing/logo.png img(alt '장팀장렌탈') 1개, 링크 aria-label '장팀장렌탈 홈으로 이동', 코웨이 원형 로고 없음", () => {
    const { container } = render(<SiteHeader />);
    const link = screen.getByLabelText("장팀장렌탈 홈으로 이동");
    expect(link).toBeDefined();

    const logoImgs = container.querySelectorAll("img[src='/landing/logo.png']");
    expect(logoImgs.length).toBe(1);
    expect(logoImgs[0].getAttribute("alt")).toBe("장팀장렌탈");

    const cowayCircle = container.querySelector("img[src*='coway-logo-circle']");
    expect(cowayCircle).toBeNull();

    expect(link.textContent).not.toContain("코웨이");
  });

  it("(b) Apply 렌더 시 상단에 /landing/logo.png 이 있고 coway-logo-circle 없음", () => {
    const { container } = render(<Apply />);
    const logoImg = container.querySelector("img[src='/landing/logo.png']");
    expect(logoImg).not.toBeNull();
    expect(logoImg?.getAttribute("alt")).toBe("장팀장렌탈");

    const cowayCircle = container.querySelector("img[src*='coway-logo-circle']");
    expect(cowayCircle).toBeNull();
  });

  it("(c) index.css 원문에서 :root 블록의 --color-primary: #4154FF", () => {
    const cssPath = path.resolve(__dirname, "../../index.css");
    const content = fs.readFileSync(cssPath, "utf-8");
    const rootBlockMatch = content.match(/:root\s*\{([\s\S]*?)\}/);
    expect(rootBlockMatch).not.toBeNull();
    const rootBlock = rootBlockMatch ? rootBlockMatch[1] : "";
    expect(rootBlock).toMatch(/--color-primary:\s*#4154FF;/);
  });

  it("(d) share 기본 제목 '장팀장렌탈 | 가전렌탈 세컨드잡', 기본 본문 확인", () => {
    const payload = buildSharePayload();
    expect(payload.title).toBe("장팀장렌탈 | 가전렌탈 세컨드잡");
    expect(payload.text).toContain(
      "약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원으로 시작하는 가전렌탈 세컨드잡."
    );
  });
});
