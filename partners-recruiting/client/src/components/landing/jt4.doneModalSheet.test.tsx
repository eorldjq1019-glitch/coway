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

vi.mock("@/lib/ga4", () => ({ gaLead: () => mockGaLead() }));
vi.mock("@/lib/track", () => ({ track: (...args: any[]) => mockTrackEvent(...args) }));

describe("PL-JT4 jt4.doneModalSheet.test", () => {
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
    const [done, setDone] = useState<null | { state: "sent" | "existing"; summary: InquiryDoneModalSummary }>(null);

    return (
      <div>
        <InquirySheet
          open={sheetOpen}
          initialMethod={initialMethod}
          onClose={() => setSheetOpen(false)}
          onDone={(res) => { window.setTimeout(() => { setDone(res); }, 340); }}
        />
        <InquiryDoneModal
          open={!!done}
          state={done?.state ?? "sent"}
          summary={done?.summary ?? { name: "", phone: "", time: "", via: "" }}
          onClose={() => setDone(null)}
        />
        <button data-testid="reopen-sheet" onClick={() => setSheetOpen(true)}>다시열기</button>
      </div>
    );
  }

  it("제출 성공(sent) 시 시트 닫힘, 340ms 후 alertdialog 완료 모달 렌더 및 텍스트/요약 확인, gaLead 1회", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    fireEvent.change(container.querySelector('input[name="name"]') as HTMLInputElement, { target: { value: "테스트" } });
    fireEvent.change(container.querySelector('input[name="phone"]') as HTMLInputElement, { target: { value: "010-1234-5678" } });
    fireEvent.click(container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement);
    fireEvent.click(container.querySelector('#consent-checkbox-privacy') as HTMLInputElement);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    expect(mockSubmitMutate).toHaveBeenCalledTimes(1);

    act(() => { lastMutationOptions.onSuccess({ completionToken: "tok1", customerToken: "cust1" }); });
    expect(mockGaLead).toHaveBeenCalledTimes(1);
    expect(mockTrackEvent).toHaveBeenCalledWith("apply_submit", "landing_sheet");
    expect(screen.queryByRole("alertdialog")).toBeNull();

    act(() => { vi.advanceTimersByTime(340); });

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
    expect(dialog.textContent?.includes("공식")).toBe(false);
  });

  it("isExisting true 시 제목 '이미 접수된 신청이에요' 및 설명 '담당자가 확인 후 연락드릴게요.', 요약 dl 유지", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    fireEvent.change(container.querySelector('input[name="name"]') as HTMLInputElement, { target: { value: "기존고객" } });
    fireEvent.change(container.querySelector('input[name="phone"]') as HTMLInputElement, { target: { value: "010-9999-8888" } });
    fireEvent.click(container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement);
    fireEvent.click(container.querySelector('#consent-checkbox-privacy') as HTMLInputElement);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => { lastMutationOptions.onSuccess({ isExisting: true }); });
    act(() => { vi.advanceTimersByTime(340); });

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("이미 접수된 신청이에요");
    expect(screen.getByText("담당자가 확인 후 연락드릴게요.")).toBeDefined();
    expect(screen.getByRole("alertdialog").querySelector("dd")?.textContent).toBe("기존고객");
  });

  it("sent 뒤 시트를 다시 열면 폼 리셋, existing 뒤에는 폼 유지", () => {
    vi.useFakeTimers();
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    // 1) sent 시나리오
    fireEvent.change(container.querySelector('input[name="name"]') as HTMLInputElement, { target: { value: "홍길동" } });
    fireEvent.change(container.querySelector('input[name="phone"]') as HTMLInputElement, { target: { value: "010-1234-5678" } });
    fireEvent.click(container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement);
    fireEvent.click(container.querySelector('#consent-checkbox-privacy') as HTMLInputElement);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => { lastMutationOptions.onSuccess({ completionToken: "tok1" }); });
    act(() => { vi.advanceTimersByTime(340); });

    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    fireEvent.click(screen.getByTestId("reopen-sheet"));

    expect((container.querySelector('input[name="name"]') as HTMLInputElement).value).toBe("");
    expect((container.querySelector('input[name="phone"]') as HTMLInputElement).value).toBe("");
    expect((container.querySelector('#consent-checkbox-privacy') as HTMLInputElement).checked).toBe(false);

    // 2) existing 시나리오
    fireEvent.change(container.querySelector('input[name="name"]') as HTMLInputElement, { target: { value: "기존고객" } });
    fireEvent.change(container.querySelector('input[name="phone"]') as HTMLInputElement, { target: { value: "010-9999-8888" } });
    fireEvent.click(container.querySelector('#consent-checkbox-privacy') as HTMLInputElement);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => { lastMutationOptions.onSuccess({ isExisting: true }); });
    act(() => { vi.advanceTimersByTime(340); });

    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    fireEvent.click(screen.getByTestId("reopen-sheet"));

    expect((container.querySelector('input[name="name"]') as HTMLInputElement).value).toBe("기존고객");
    expect((container.querySelector('input[name="phone"]') as HTMLInputElement).value).toBe("010-9999-8888");
  });

  it("onError 실패 응답 시 모달 안 뜸, 기존 오류 문구 표시", () => {
    const { container } = render(<IntegratedFlow initialMethod="전화" />);

    fireEvent.change(container.querySelector('input[name="name"]') as HTMLInputElement, { target: { value: "에러테스트" } });
    fireEvent.change(container.querySelector('input[name="phone"]') as HTMLInputElement, { target: { value: "010-1234-5678" } });
    fireEvent.click(container.querySelector('input[name="time"][value="오전 9시~12시"]') as HTMLInputElement);
    fireEvent.click(container.querySelector('#consent-checkbox-privacy') as HTMLInputElement);

    fireEvent.click(screen.getByRole("button", { name: /문의 남기기/i }));
    act(() => { lastMutationOptions.onError({ message: "서버 일시 오류입니다." }); });

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("서버 일시 오류입니다.")).toBeDefined();
  });
});
