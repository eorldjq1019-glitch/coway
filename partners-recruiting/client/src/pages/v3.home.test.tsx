// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockTrack = vi.fn();
const mockSubmit = vi.fn();
let mockConfig: Record<string, unknown> = {};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: mockConfig, isLoading: false }) },
      track: { useMutation: () => ({ mutate: mockTrack }) },
      submitConsultation: { useMutation: () => ({ mutate: mockSubmit, isPending: false }) },
    },
  },
}));
vi.mock("@/lib/attribution", () => ({ getAttribution: () => ({ utmSource: "ig" }), getVisitorId: () => "visitor-v3-test" }));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));
vi.mock("@/lib/ga4", () => ({ gaLead: vi.fn() }));

import V3Home from "./V3Home";
import { BUSINESS_INFO_DEFAULTS } from "@shared/businessInfoDefaults";
import { buildV3Payload } from "@/components/landingV3/useV3Counsel";

const fill = (c: HTMLElement) => {
  fireEvent.change(c.querySelector('input[name="wr_name"]')!, { target: { value: "홍길동" } });
  fireEvent.change(c.querySelector('input[name="wr_2"]')!, { target: { value: "1234" } });
  fireEvent.change(c.querySelector('input[name="wr_3"]')!, { target: { value: "5678" } });
};

describe("/v3 정수기 렌탈 랜딩", () => {
  beforeEach(() => { vi.clearAllMocks(); mockConfig = {}; window.localStorage.clear(); });
  afterEach(() => cleanup());

  it("동의 문구는 앱 방침(서버가 기록하는 글)과 같다 — 샘플의 90일·회사 이메일이 아님", () => {
    const { container } = render(<V3Home />);
    fireEvent.click(container.querySelector("#v3Bar")!);
    const terms = screen.getByRole("dialog", { name: "제품 상담 신청서" }).querySelector(".terms-list")!.textContent!;
    expect(terms).toContain("상담 종료일로부터 5년");
    expect(terms).toContain("이름, 휴대전화번호, 상담 희망 시간");
    expect(terms).not.toContain("90일");
    expect(terms).not.toContain("회사 이메일");
  });

  it("금액 문구는 관리자 랜딩 문구, 사업자 정보는 관리자 설정을 따른다 (없으면 기본값)", () => {
    mockConfig = { landingTexts: { "v3.bar.cta": "최대 20만원 받고 정수기 렌탈", "v3.hero.title": "정수기 렌탈\n**20만원**" }, businessInfo: { companyName: "테스트상사", ceoName: "홍대표", bizNumber: "123-45-67890" } };
    const { container } = render(<V3Home />);
    expect(container.querySelector("#v3Bar")!.textContent).toContain("최대 20만원");
    expect(container.querySelector(".hero h1 .v3-em")!.textContent).toBe("20만원");
    const ft = container.querySelector("footer.ft")!.textContent!;
    expect(ft).toContain("테스트상사");
    expect(ft).toContain("123-45-67890");
    expect(container.querySelector(".products .asof")!.textContent).toContain("기준");
  });

  it("관리자 사업자 정보가 없으면 v1·v2 와 같은 기본 사업자(BUSINESS_INFO_DEFAULTS)를 쓴다", () => {
    const { container } = render(<V3Home />);
    const ft = container.querySelector("footer.ft")!.textContent!;
    expect(ft).toContain(BUSINESS_INFO_DEFAULTS.companyName);
    expect(ft).toContain(BUSINESS_INFO_DEFAULTS.bizNumber);
    expect(ft).not.toContain("783-61-00917");
  });

  it("샘플 구성(제품 5 · 사은품 12 · FAQ 4)을 그리고 page_view 를 /v3 로 기록한다", () => {
    const { container } = render(<V3Home />);
    expect(container.querySelectorAll(".pcard")).toHaveLength(5);
    expect(container.querySelectorAll(".ggrid figure")).toHaveLength(12);
    expect(container.querySelectorAll(".faq-item")).toHaveLength(4);
    expect(mockTrack).toHaveBeenCalledWith(expect.objectContaining({ eventType: "page_view", path: "/v3" }));
  });

  it("FAQ 는 한 번에 하나만 펼친다", () => {
    const { container } = render(<V3Home />);
    const qs = container.querySelectorAll(".faq-q");
    fireEvent.click(qs[0]); fireEvent.click(qs[1]);
    expect(container.querySelectorAll(".faq-item.open")).toHaveLength(1);
    expect(qs[1].getAttribute("aria-expanded")).toBe("true");
  });

  it("필수 칸·동의 전엔 제출이 막히고, 채우면 앱 리드(kind rental)로 보낸다", () => {
    const { container } = render(<V3Home />);
    fireEvent.click(container.querySelector("#v3Bar")!);
    const dialog = screen.getByRole("dialog", { name: "제품 상담 신청서" });
    const btn = dialog.querySelector(".submit-btn") as HTMLButtonElement;
    fill(dialog);
    expect(btn.disabled).toBe(true);
    fireEvent.click(dialog.querySelector("#agreeTerm-1")!);
    expect(btn.disabled).toBe(false);
    fireEvent.submit(dialog.querySelector("form")!);
    expect(mockSubmit).toHaveBeenCalledWith(expect.objectContaining({
      name: "홍길동", phone: "010-1234-5678", kind: "rental", preferredContactMethod: "전화", utmSource: "ig",
    }));
  });

  it("맞춤형 견적 선택값이 상담 모달 메모·관심상품으로 넘어간다", () => {
    const { container } = render(<V3Home />);
    const pick = (step: number, text: string) => {
      fireEvent.click(container.querySelector(`.fsel[data-step="${step}"] > button`)!);
      fireEvent.click(screen.getByText(text, { selector: "li" }));
    };
    pick(1, "정수기"); pick(2, "정수전용"); pick(3, "스탠드 형태의");
    fireEvent.click(screen.getByRole("button", { name: "상담 요청" }));
    const dialog = screen.getByRole("dialog", { name: "제품 상담 신청서" });
    expect((dialog.querySelector('input[name="wr_content"]') as HTMLInputElement).value).toBe("필요제품 : 정수기, 기능 : 정수전용, 형태 : 스탠드 형태의");
    expect((dialog.querySelector("#cta_chk1") as HTMLInputElement).checked).toBe(true);
  });

  it("제휴카드 모달에서 상담 신청으로 넘어간다", () => {
    render(<V3Home />);
    fireEvent.click(screen.getByRole("button", { name: /제휴카드 혜택 보기/ }));
    fireEvent.click(screen.getByRole("button", { name: "상담 신청하기" }));
    expect(screen.queryByRole("dialog", { name: "코웨이 제휴카드 할인혜택 안내" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "제품 상담 신청서" })).toBeTruthy();
  });
});

describe("buildV3Payload", () => {
  const base = { name: " 김철수 ", p1: "011", p2: "123", p3: "4567", interests: [] as string[], memo: "", agree: true, company: "" };
  it("관심상품이 없으면 '미선택', 메모 앞에 출처 표시", () => {
    const p = buildV3Payload({ ...base, memo: "저녁 통화" }, {}, "00000000-0000-4000-8000-000000000000");
    expect(p).toMatchObject({ name: "김철수", phone: "011-123-4567", interestCategories: ["미선택"], note: "[v3 정수기 랜딩] 저녁 통화" });
    expect(p).not.toHaveProperty("website");
  });
  it("숨은 칸(company)이 채워지면 website 로 넘겨 서버가 봇으로 거른다", () => {
    expect(buildV3Payload({ ...base, company: "bot" }, {}, "k")).toMatchObject({ website: "bot" });
  });
});
