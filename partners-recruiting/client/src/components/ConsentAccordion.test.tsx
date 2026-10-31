import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ConsentAccordion, type ConsentItem } from "./ConsentAccordion";

const mockItems: ConsentItem[] = [
  { key: "privacy", required: true, label: "개인정보 수집 및 이용 동의", body: "개인정보 수집 및 이용 목적, 보유기간 5년 안내 전문입니다." },
  { key: "marketing", required: false, label: "광고성 정보 수신 동의", body: "마케팅 안내 수신 채널(문자, 알림톡, 전화), 보유기간 2년 안내 전문입니다." },
  { key: "night", required: false, label: "야간 광고성 정보 수신 동의", body: "21:00~08:00 야간 전송 안내 전문입니다." },
];

describe("ConsentAccordion", () => {
  afterEach(() => { cleanup(); });

  it("전체 동의 클릭 시 모든 항목이 토글된다", () => {
    const onChange = vi.fn();
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={onChange} />);

    const masterCheckbox = screen.getByLabelText("약관 전체 동의") as HTMLInputElement;
    expect(masterCheckbox.checked).toBe(false);

    fireEvent.click(masterCheckbox);
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange).toHaveBeenCalledWith("privacy", true);
    expect(onChange).toHaveBeenCalledWith("marketing", true);
    expect(onChange).toHaveBeenCalledWith("night", true);
  });

  it("일부 항목만 체크되면 indeterminate 상태가 된다", () => {
    const { unmount } = render(<ConsentAccordion items={mockItems} values={{ privacy: true, marketing: false, night: false }} onChange={vi.fn()} />);
    const masterCheckbox = screen.getByLabelText("약관 전체 동의") as HTMLInputElement;
    expect(masterCheckbox.checked).toBe(false);
    expect(masterCheckbox.indeterminate).toBe(true);
    unmount();

    render(<ConsentAccordion items={mockItems} values={{ privacy: true, marketing: true, night: true }} onChange={vi.fn()} />);
    const checkedMaster = screen.getByLabelText("약관 전체 동의") as HTMLInputElement;
    expect(checkedMaster.checked).toBe(true);
    expect(checkedMaster.indeterminate).toBe(false);
  });

  it("chevron 클릭 시 전문이 펼쳐지고 aria-expanded가 갱신된다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);

    const chevronBtn = screen.getByLabelText("개인정보 수집 및 이용 동의 전문 펼치기");
    expect(chevronBtn.getAttribute("aria-expanded")).toBe("false");

    const bodyRegion = document.getElementById("consent-body-privacy");
    expect(bodyRegion?.className).toContain("max-h-0");

    fireEvent.click(chevronBtn);
    expect(chevronBtn.getAttribute("aria-expanded")).toBe("true");
    expect(bodyRegion?.className).toContain("max-h-96");
    expect(screen.getByText(/개인정보 수집 및 이용 목적/)).toBeDefined();
  });

  it("필수 항목 미체크 시 role=alert 경고가 표시된다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} hasError={true} />);
    const alert = screen.getByRole("alert");
    expect(alert).toBeDefined();
    expect(alert.textContent).toContain("필수 동의 항목입니다.");
  });

  it("hasError 없이 필수 항목 미체크 시 role=alert 경고가 없다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("모바일 375 레이아웃 클래스(break-keep, shrink-0, truncate 배제)가 적용되어 있다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);

    const span = document.getElementById("consent-item-privacy");
    expect(span?.className).toContain("whitespace-normal");
    expect(span?.className).toContain("break-keep");
    expect(span?.className).toContain("leading-snug");
    expect(span?.className).not.toContain("truncate");

    const badge = span?.querySelector("span");
    expect(badge?.className).toContain("shrink-0");

    const masterStrong = screen.getByText("약관 전체 동의");
    expect(masterStrong.className).toContain("break-keep");
    expect(masterStrong.className).not.toContain("whitespace-nowrap");
  });

  it("헤더 클릭 시 목록이 펼쳐지고(listOpen) aria-expanded가 토글된다", () => {
    const { container } = render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    const list = container.querySelector("#consent-items-list");
    expect(header?.getAttribute("aria-expanded")).toBe("false");
    expect(list?.className).toContain("max-h-0");

    if (header) fireEvent.click(header);
    expect(header?.getAttribute("aria-expanded")).toBe("true");
    expect(list?.className).toContain("max-h-[1200px]");

    if (header) fireEvent.click(header);
    expect(header?.getAttribute("aria-expanded")).toBe("false");
  });

  it("마스터 체크박스로 전체 동의 시 목록이 펼쳐지고(PL-JT1), 전체 해제 시에는 접히지 않는다", () => {
    const { container, rerender } = render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    const masterCheckbox = screen.getByLabelText("약관 전체 동의");
    expect(header?.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(masterCheckbox);
    expect(header?.getAttribute("aria-expanded")).toBe("true");

    rerender(<ConsentAccordion items={mockItems} values={{ privacy: true, marketing: true, night: true }} onChange={vi.fn()} />);
    fireEvent.click(masterCheckbox);
    expect(header?.getAttribute("aria-expanded")).toBe("true");
  });

  it("헤더 우측에 필수/선택 개수 요약이 표시된다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />);
    expect(screen.getByText("필수 1 · 선택 2")).toBeDefined();
  });

  it("hasError 전달 시에도 목록이 자동으로 펼쳐지지 않고 접힌 채로 남는다", () => {
    const { container, rerender } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} hasError={false} />
    );
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    expect(header?.getAttribute("aria-expanded")).toBe("false");

    rerender(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} hasError={true} />
    );
    expect(header?.getAttribute("aria-expanded")).toBe("false");
  });

  it("필수 미동의 상태에서 블록이 접힌 채로 남고 안내 문구가 보인다", () => {
    const { container, rerender } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false, night: false }} onChange={vi.fn()} />
    );
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    const list = container.querySelector("#consent-items-list");
    expect(header?.getAttribute("aria-expanded")).toBe("false");
    expect(list?.className).toContain("max-h-0");

    const statusNotice = screen.getByRole("status");
    expect(statusNotice).toBeDefined();
    expect(statusNotice.textContent).toContain("필수 약관에 동의해야 신청할 수 있어요. 눌러서 확인해 주세요.");

    rerender(
      <ConsentAccordion items={mockItems} values={{ privacy: true, marketing: false, night: false }} onChange={vi.fn()} />
    );
    expect(screen.queryByRole("status")).toBeNull();
  });
});
