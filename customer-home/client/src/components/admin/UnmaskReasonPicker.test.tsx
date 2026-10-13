// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
afterEach(cleanup);
import { UnmaskReasonPicker } from "./UnmaskReasonPicker";

function setup() {
  const onPick = vi.fn(), onCancel = vi.fn();
  render(<UnmaskReasonPicker open onPick={onPick} onCancel={onCancel} />);
  return { onPick, onCancel };
}

describe("UnmaskReasonPicker", () => {
  it("문자 발송 클릭 → onPick 1회", () => {
    const { onPick } = setup();
    fireEvent.click(screen.getByText("문자 발송"));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith("문자 발송");
  });
  it("기타: 1자는 확인 비활성, 입력 후 확인 → 기타: 고객 요청", () => {
    const { onPick } = setup();
    fireEvent.click(screen.getByText("기타"));
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "가" } });
    expect((screen.getByText("확인") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: "고객 요청" } });
    fireEvent.click(screen.getByText("확인"));
    expect(onPick).toHaveBeenCalledWith("기타: 고객 요청");
  });
  it("취소 → onCancel 1회, onPick 0회", () => {
    const { onPick, onCancel } = setup();
    fireEvent.click(screen.getByText("취소"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});
