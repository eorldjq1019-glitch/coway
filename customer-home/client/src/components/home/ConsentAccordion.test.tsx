// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { ConsentAccordion, ConsentAccordionItem } from "./ConsentAccordion";

const mockItems: ConsentAccordionItem[] = [
  {
    key: "privacy",
    required: true,
    label: "[필수] 개인정보 수집 및 이용 동의",
    body: "개인정보 수집 전문 내용입니다.",
  },
  {
    key: "marketing",
    required: false,
    label: "[선택] 마케팅 정보 수신 동의",
    body: "마케팅 정보 수신 전문 내용입니다.",
  },
];

describe("ConsentAccordion Component (HOTFIX19-A)", () => {
  afterEach(() => {
    cleanup();
  });

  it("1. 전체 동의 클릭 시 모든 항목이 true로 전환된다", () => {
    const onChange = vi.fn();
    render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: false, marketing: false }}
        onChange={onChange}
      />
    );

    const masterCheckbox = screen.getByLabelText(/전체 동의/i) as HTMLInputElement;
    expect(masterCheckbox.checked).toBe(false);

    fireEvent.click(masterCheckbox);

    expect(onChange).toHaveBeenCalledWith("privacy", true);
    expect(onChange).toHaveBeenCalledWith("marketing", true);
  });

  it("2. 일부만 체크 시 마스터 체크박스가 indeterminate 상태가 된다", () => {
    const onChange = vi.fn();
    const { container } = render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: true, marketing: false }}
        onChange={onChange}
      />
    );

    const masterCheckbox = container.querySelector("#consent-master-all") as HTMLInputElement;
    expect(masterCheckbox.checked).toBe(false);
    expect(masterCheckbox.indeterminate).toBe(true);
  });

  it("3. 모든 항목 체크 시 마스터 체크박스가 checked가 되고 indeterminate는 false다", () => {
    const onChange = vi.fn();
    const { container } = render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: true, marketing: true }}
        onChange={onChange}
      />
    );

    const masterCheckbox = container.querySelector("#consent-master-all") as HTMLInputElement;
    expect(masterCheckbox.checked).toBe(true);
    expect(masterCheckbox.indeterminate).toBe(false);
  });

  it("4. Chevron 버튼 클릭 시 aria-expanded가 변경되고 전문이 토글된다", () => {
    const onChange = vi.fn();
    render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: false, marketing: false, night: false }}
        onChange={onChange}
      />
    );

    const chevronButtons = screen.getAllByRole("button");
    const privacyChevron = chevronButtons[0];

    expect(privacyChevron.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(privacyChevron);

    expect(privacyChevron.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("개인정보 수집 전문 내용입니다.")).toBeDefined();

    fireEvent.click(privacyChevron);
    expect(privacyChevron.getAttribute("aria-expanded")).toBe("false");
  });

  it("5. 체크박스 클릭 시에는 chevron이 열리지 않고 onChange만 발생한다", () => {
    const onChange = vi.fn();
    const { container } = render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: false, marketing: false, night: false }}
        onChange={onChange}
      />
    );

    const privacyCheckbox = container.querySelector("#consent-item-privacy") as HTMLInputElement;
    fireEvent.click(privacyCheckbox);

    expect(onChange).toHaveBeenCalledWith("privacy", true);

    const chevronButtons = screen.getAllByRole("button");
    expect(chevronButtons[0].getAttribute("aria-expanded")).toBe("false");
  });

  it("6. 필수 항목 미체크 시 role='alert' 문구가 렌더되고 체크 시 사라진다", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: false, marketing: false, night: false }}
        onChange={onChange}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toBeDefined();

    rerender(
      <ConsentAccordion
        items={mockItems}
        values={{ privacy: true, marketing: false, night: false }}
        onChange={onChange}
      />
    );

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("7. 헤더 클릭 시 목록이 펼쳐지고(listOpen) aria-expanded가 토글된다", () => {
    const { container } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} />
    );
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    const list = container.querySelector("#consent-items-list");
    expect(header?.getAttribute("aria-expanded")).toBe("false");
    expect(list?.getAttribute("style")).toContain("max-height: 0px");

    if (header) fireEvent.click(header);
    expect(header?.getAttribute("aria-expanded")).toBe("true");
    expect(list?.getAttribute("style")).toContain("max-height: 1200px");

    if (header) fireEvent.click(header);
    expect(header?.getAttribute("aria-expanded")).toBe("false");
  });

  it("8. 마스터 체크박스 클릭 시 목록 펼침은 토글되지 않는다 (stopPropagation)", () => {
    const { container } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} />
    );
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    const masterCheckbox = container.querySelector("#consent-master-all") as HTMLInputElement;
    expect(header?.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(masterCheckbox);
    expect(header?.getAttribute("aria-expanded")).toBe("false");
  });

  it("9. 헤더에 필수/선택 개수 요약이 표시된다", () => {
    render(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} />);
    expect(screen.getByText("필수 1 · 선택 1")).toBeDefined();
  });

  it("10. 필수 미동의 시 접힌 채로 안내 문구가 보이고 동의 시 사라진다", () => {
    const { container, rerender } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} />
    );
    const header = container.querySelector('[aria-controls="consent-items-list"]');
    expect(header?.getAttribute("aria-expanded")).toBe("false");
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("필수 약관에 동의해야 신청할 수 있어요. 눌러서 확인해 주세요.");

    rerender(<ConsentAccordion items={mockItems} values={{ privacy: true, marketing: false }} onChange={vi.fn()} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("11. hasError 전달 시에도 목록이 자동으로 펼쳐지지 않는다", () => {
    const { container, rerender } = render(
      <ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} hasError={false} />
    );
    rerender(<ConsentAccordion items={mockItems} values={{ privacy: false, marketing: false }} onChange={vi.fn()} hasError={true} />);
    expect(container.querySelector('[aria-controls="consent-items-list"]')?.getAttribute("aria-expanded")).toBe("false");
  });
});
