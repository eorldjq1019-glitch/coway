import { describe, it, expect, vi, beforeEach } from "vitest";
import { withFeedback } from "./adminMutationFeedback";
import { toast } from "sonner";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("withFeedback helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("성공 시 toast.success를 호출하고 invalidate 콜백을 실행한다", () => {
    const invalidateSpy = vi.fn();
    const customSuccessSpy = vi.fn();

    const handler = withFeedback(undefined, {
      success: "정상적으로 저장되었습니다.",
      invalidate: invalidateSpy,
      onSuccess: customSuccessSpy,
    });

    handler.onSuccess({ id: "123" });

    expect(toast.success).toHaveBeenCalledWith("정상적으로 저장되었습니다.");
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(customSuccessSpy).toHaveBeenCalledWith({ id: "123" });
  });

  it("성공 메시지가 함수인 경우 결과를 토스트에 전달한다", () => {
    const handler = withFeedback(undefined, {
      success: (data: any) => `${data.count}건이 처리되었습니다.`,
    });

    handler.onSuccess({ count: 5 });

    expect(toast.success).toHaveBeenCalledWith("5건이 처리되었습니다.");
  });

  it("실패 시 error 메시지로 toast.error를 호출한다", () => {
    const customErrorSpy = vi.fn();

    const handler = withFeedback(undefined, {
      error: "오류가 발생했습니다.",
      onError: customErrorSpy,
    });

    const errorObj = new Error("네트워크 연결 끊김");
    handler.onError(errorObj);

    expect(toast.error).toHaveBeenCalledWith("네트워크 연결 끊김");
    expect(customErrorSpy).toHaveBeenCalledWith(errorObj);
  });

  it("복수 invalidate 배열을 순차적으로 호출한다", () => {
    const fn1 = vi.fn();
    const fn2 = vi.fn();

    const handler = withFeedback(undefined, {
      invalidate: [fn1, fn2],
    });

    handler.onSuccess({});

    expect(fn1).toHaveBeenCalledTimes(1);
    expect(fn2).toHaveBeenCalledTimes(1);
  });
});
