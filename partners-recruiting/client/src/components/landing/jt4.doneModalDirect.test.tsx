import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { InquiryDoneModal } from "./InquiryDoneModal";

describe("PL-JT4 jt4.doneModalDirect.test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.className = "";
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.documentElement.className = "";
  });

  it("via '카카오톡' 시 받침에 따라 '카카오톡으로', '문자 메시지로', '전화로' 조사 생성", () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "홍길동", phone: "010-1111-2222", time: "오후 2시~6시", via: "카카오톡" }}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText(/카카오톡으로 담당자가 연락드릴게요/)).toBeDefined();
    unmount();

    render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "홍길동", phone: "010-1111-2222", time: "오후 2시~6시", via: "문자 메시지" }}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText(/문자 메시지로 담당자가 연락드릴게요/)).toBeDefined();
  });

  it("확인 버튼 클릭, 어둠(.dm-dim) 클릭, Esc 시 모달 닫힘 및 lp-lock 제거", () => {
    const handleClose = vi.fn();
    const { rerender } = render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "테스트", phone: "010-1111-2222", time: "언제나", via: "전화" }}
        onClose={handleClose}
      />
    );

    expect(document.documentElement.classList.contains("lp-lock")).toBe(true);

    // 확인 클릭
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(handleClose).toHaveBeenCalledTimes(1);

    // dim 클릭
    const dim = document.querySelector(".dm-dim") as HTMLElement;
    fireEvent.click(dim);
    expect(handleClose).toHaveBeenCalledTimes(2);

    // Esc 키다운
    fireEvent.keyDown(window, { key: "Escape" });
    expect(handleClose).toHaveBeenCalledTimes(3);

    // 닫힘 렌더링 시 lp-lock 제거 확인
    rerender(
      <InquiryDoneModal
        open={false}
        state="sent"
        summary={{ name: "테스트", phone: "010-1111-2222", time: "언제나", via: "전화" }}
        onClose={handleClose}
      />
    );
    expect(document.documentElement.classList.contains("lp-lock")).toBe(false);
  });

  it("모달 열릴 시 확인 버튼 자동 포커스 및 Tab 트랩", () => {
    render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "테스트", phone: "010-1111-2222", time: "언제나", via: "전화" }}
        onClose={vi.fn()}
      />
    );

    const btn = screen.getByRole("button", { name: "확인" });
    expect(document.activeElement).toBe(btn);

    const tabEvent = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    window.dispatchEvent(tabEvent);
    expect(document.activeElement).toBe(btn);
  });

  it("time '시간 조율 희망' 및 via '전화' / '카카오톡' 일 때 맞춤 설명 문구 검증", () => {
    const { rerender } = render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "조율희망", phone: "010-1234-5678", time: "시간 조율 희망", via: "전화" }}
        onClose={vi.fn()}
      />
    );
    expect(
      screen.getByText("담당자가 전화로 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요.")
    ).toBeDefined();

    rerender(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "조율희망", phone: "010-1234-5678", time: "시간 조율 희망", via: "카카오톡" }}
        onClose={vi.fn()}
      />
    );
    expect(
      screen.getByText("담당자가 카카오톡으로 연락해 편한 시간을 맞춰 드릴게요. 신청만으로 가입·결제되지 않아요.")
    ).toBeDefined();
  });

  it("모달 열린 채 부모가 새 onClose 로 다시 렌더돼도 html.lp-lock 유지 및 remove 미호출", () => {
    const removeSpy = vi.spyOn(document.documentElement.classList, "remove");
    const { rerender } = render(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "테스트", phone: "010-1111-2222", time: "오전 9시~12시", via: "전화" }}
        onClose={() => {}}
      />
    );

    expect(document.documentElement.classList.contains("lp-lock")).toBe(true);
    expect(removeSpy).not.toHaveBeenCalled();

    // 부모가 매 렌더 새 onClose 함수를 넘겨서 rerender 발생
    rerender(
      <InquiryDoneModal
        open={true}
        state="sent"
        summary={{ name: "테스트", phone: "010-1111-2222", time: "오전 9시~12시", via: "전화" }}
        onClose={() => {}}
      />
    );

    expect(document.documentElement.classList.contains("lp-lock")).toBe(true);
    expect(removeSpy).not.toHaveBeenCalled();

    removeSpy.mockRestore();
  });
});
