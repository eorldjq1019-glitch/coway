// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockTrack = vi.fn();
const mockSubmit = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      track: { useMutation: () => ({ mutate: mockTrack }) },
      submitConsultation: { useMutation: () => ({ mutate: mockSubmit, isPending: false }) },
    },
  },
}));
vi.mock("@/lib/attribution", () => ({ getAttribution: () => ({ utmSource: "ig" }), getVisitorId: () => "visitor-v3-test" }));
vi.mock("@/lib/track", () => ({ track: vi.fn() }));
vi.mock("@/lib/ga4", () => ({ gaLead: vi.fn() }));

import V3Home from "./V3Home";
import { buildV3Payload } from "@/components/landingV3/useV3Counsel";

const fill = (c: HTMLElement) => {
  fireEvent.change(c.querySelector('input[name="wr_name"]')!, { target: { value: "홍길동" } });
  fireEvent.change(c.querySelector('input[name="wr_2"]')!, { target: { value: "1234" } });
  fireEvent.change(c.querySelector('input[name="wr_3"]')!, { target: { value: "5678" } });
};

describe("/v3 정수기 렌탈 랜딩", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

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
