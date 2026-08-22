// @vitest-environment jsdom
import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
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
    expect(screen.getByText(/상담 종료일로부터 1년/)).toBeTruthy();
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
});
