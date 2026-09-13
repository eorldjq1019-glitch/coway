// @vitest-environment jsdom
import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrivacyConsentDialog } from "./PrivacyConsentDialog";

function DialogHarness() {
  const [open, setOpen] = useState(true);
  const [accepted, setAccepted] = useState(false);
  return <><button type="button" onClick={() => setOpen(true)}>다시 열기</button><PrivacyConsentDialog open={open} onOpenChange={setOpen} onAccept={() => { setAccepted(true); setOpen(false); }} /><output>{open ? "모달 열림" : "모달 닫힘"} · {accepted ? "동의 완료" : "미동의"}</output></>;
}

afterEach(cleanup);

describe("PrivacyConsentDialog", () => {
  it("shows collection, purpose, retention and refusal information", () => {
    render(<DialogHarness />);
    expect(screen.getByRole("heading", { name: "개인정보 수집 및 이용 동의" })).toBeTruthy();
    expect(screen.getByText("보유·이용 기간")).toBeTruthy();
    expect(screen.getByText(/상담 종료일로부터 5년/)).toBeTruthy();
    expect(document.querySelector(".privacy-dialog-body")).toBeTruthy();
  });

  it("closes, reopens and accepts the privacy notice", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    await user.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.getByText(/모달 닫힘/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "다시 열기" }));
    expect(screen.getByText(/모달 열림/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "내용 확인하고 동의하기" }));
    expect(screen.getByText(/모달 닫힘 · 동의 완료/)).toBeTruthy();
  });

  it("동의 미체크/미완료 상태에서는 제출이 차단된다 (unchecked consent blocks form submission)", () => {
    const handleSubmit = vi.fn();
    function FormHarness() {
      const [consented, setConsented] = useState(false);
      const [dialogOpen, setDialogOpen] = useState(false);
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!consented) return;
            handleSubmit();
          }}
        >
          <button type="button" onClick={() => setDialogOpen(true)}>약관 보기</button>
          <PrivacyConsentDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onAccept={() => {
              setConsented(true);
              setDialogOpen(false);
            }}
          />
          <button type="submit" disabled={!consented}>상담 신청하기</button>
          <output>{consented ? "동의 완료" : "미동의"}</output>
        </form>
      );
    }
    render(<FormHarness />);
    const submitBtn = screen.getByRole("button", { name: "상담 신청하기" }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
    fireEvent.click(submitBtn);
    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("미동의")).toBeTruthy();
  });
});
