import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React, { useState } from "react";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { InquirySheet } from "./InquirySheet";
import { InquiryDoneModal, type InquiryDoneModalSummary } from "./InquiryDoneModal";

let lastMutationOptions: any = null;
const mockSubmitMutate = vi.fn();
const mockGaLead = vi.fn();
const mockTrack = vi.fn();
const mockTrackEvent = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      submitConsultation: {
        useMutation: (opts: any) => {
          lastMutationOptions = opts;
          return {
            mutate: mockSubmitMutate,
            isLoading: false,
          };
        },
      },
      config: {
        useQuery: () => ({ data: { applyContactMethods: ["전화", "문자", "카카오톡"] } }),
      },
      track: {
        useMutation: () => ({ mutate: mockTrack }),
      },
    },
  },
}));

vi.mock("@/lib/ga4", () => ({
  gaLead: () => mockGaLead(),
}));

vi.mock("@/lib/track", () => ({
  track: (...args: any[]) => mockTrackEvent(...args),
}));

describe("PL-JT4 jt4.doneModal.test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastMutationOptions = null;
    document.documentElement.className = "";
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.documentElement.className = "";
  });

  function IntegratedFlow({ initialMethod }: { initialMethod?: string }) {
    const [sheetOpen, setSheetOpen] = useState(true);
    const [done, setDone] = useState<null | {
      state: "sent" | "existing";
      summary: InquiryDoneModalSummary;
    }>(null);

    return (
      <div>
        <InquirySheet
          open={sheetOpen}
          initialMethod={initialMethod}
          onClose={() => setSheetOpen(false)}
          onDone={(res) => {
            window.setTimeout(() => {
              setDone(res);
            }, 340);
          }}
        />
        <InquiryDoneModal
          open={!!done}
          state={done?.state ?? "sent"}
          summary={done?.summary ?? { name: "", phone: "", time: "", via: "" }}
          onClose={() => setDone(null)}
        />
        <button data-testid="reopen-sheet" onClick={() => setSheetOpen(true)}>
          다시열기
        </button>
      </div>
    );
  }

  it("제출 성공(sent) 시 시트 닫힘, 340ms 후 alertdialog 완료 모달 렌더 및 텍스트/요약 확인, gaLead 1회", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const phoneInput = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const timeRadio = container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement;
    const consent = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "테스트" } });
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });
    fireEvent.click(timeRadio);
    fireEvent.click(consent);

    const submitBtn = screen.getByRole("button", { name: /문의 남기기/i });
    fireEvent.click(submitBtn);

    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);

    // 성공 콜백 트리거
    act(() => {
      lastMutationOptions.onSuccess({ completionToken: "tok1", customerToken: "cust1" });
    });

    expect(mockGaLead).toHaveBeenCalledTimes(1);
    expect(mockTrackEvent).toHaveBeenCalledWith("apply_submit", "landing_sheet");

    // 시트는 닫혔으나 340ms 전에는 모달 아직 없음
    expect(screen.queryByRole("alertdialog")).toBeNull();

    // 340ms 경과
    act(() => {
      vi.advanceTimersByTime(340);
    });

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toBeDefined();

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("신청을 완료했습니다");
    expect(screen.getByText("오전 9시~12시에 전화로 담당자가 연락드릴게요. 신청만으로 가입·결제되지 않아요.")).toBeDefined();

    const dtElements = dialog.querySelectorAll("dt");
    const ddElements = dialog.querySelectorAll("dd");
    expect(dtElements[0].textContent).toBe("이름");
    expect(ddElements[0].textContent).toBe("테스트");
    expect(dtElements[1].textContent).toBe("연락처");
    expect(ddElements[1].textContent).toBe("010-1234-5678");
    expect(dtElements[2].textContent).toBe("희망 시간");
    expect(ddElements[2].textContent).toBe("오전 9시~12시");
    expect(dtElements[3].textContent).toBe("연락 방법");
    expect(ddElements[3].textContent).toBe("전화");

    const buttons = dialog.querySelectorAll("button");
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent).toBe("확인");
    expect(buttons[0].className).toContain("btn--primary");

    // '공식' 글자 0회 검증
    expect(dialog.textContent?.includes("공식")).toBe(false);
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

  it("isExisting true 시 제목 '이미 접수된 신청이에요' 및 설명 '담당자가 확인 후 연락드릴게요.', 요약 dl 유지", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const phoneInput = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const timeRadio = container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement;
    const consent = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "기존고객" } });
    fireEvent.change(phoneInput, { target: { value: "010-9999-8888" } });
    fireEvent.click(timeRadio);
    fireEvent.click(consent);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));

    act(() => {
      lastMutationOptions.onSuccess({ isExisting: true });
    });

    act(() => {
      vi.advanceTimersByTime(340);
    });

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("이미 접수된 신청이에요");
    expect(screen.getByText("담당자가 확인 후 연락드릴게요.")).toBeDefined();

    const dialog = screen.getByRole("alertdialog");
    expect(dialog.querySelector("dd")?.textContent).toBe("기존고객");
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

  it("sent 뒤 시트를 다시 열면 폼 리셋, existing 뒤에는 폼 유지", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    // 1) sent 시나리오
    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const phoneInput = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const timeRadio = container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement;
    const consent = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "홍길동" } });
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });
    fireEvent.click(timeRadio);
    fireEvent.click(consent);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => {
      lastMutationOptions.onSuccess({ completionToken: "tok1" });
    });
    act(() => {
      vi.advanceTimersByTime(340);
    });

    // 모달 닫기
    fireEvent.click(screen.getByRole("button", { name: "확인" }));

    // 시트 다시 열기
    fireEvent.click(screen.getByTestId("reopen-sheet"));
    const reopenedName = container.querySelector('input[name="name"]') as HTMLInputElement;
    const reopenedPhone = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const reopenedConsent = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    expect(reopenedName.value).toBe("");
    expect(reopenedPhone.value).toBe("");
    expect(reopenedConsent.checked).toBe(false);

    // 2) existing 시나리오
    fireEvent.change(reopenedName, { target: { value: "기존고객" } });
    fireEvent.change(reopenedPhone, { target: { value: "010-9999-8888" } });
    fireEvent.click(reopenedConsent);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => {
      lastMutationOptions.onSuccess({ isExisting: true });
    });
    act(() => {
      vi.advanceTimersByTime(340);
    });

    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    fireEvent.click(screen.getByTestId("reopen-sheet"));

    const keptName = container.querySelector('input[name="name"]') as HTMLInputElement;
    const keptPhone = container.querySelector('input[name="phone"]') as HTMLInputElement;
    expect(keptName.value).toBe("기존고객");
    expect(keptPhone.value).toBe("010-9999-8888");
  });

  it("onError 실패 응답 시 모달 안 뜸, 기존 오류 문구 표시", () => {
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const phoneInput = container.querySelector('input[name="phone"]') as HTMLInputElement;
    const timeRadio = container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement;
    const consent = container.querySelector('#consent-checkbox-privacy') as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "에러테스트" } });
    fireEvent.change(phoneInput, { target: { value: "010-1234-5678" } });
    fireEvent.click(timeRadio);
    fireEvent.click(consent);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));

    act(() => {
      lastMutationOptions.onError({ message: "서버 일시 오류입니다." });
    });

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("서버 일시 오류입니다.")).toBeDefined();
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
