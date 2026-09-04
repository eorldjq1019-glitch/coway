import { toast } from "sonner";

export interface FeedbackOptions<TData = any, TError = any> {
  success?: string | ((data: TData) => string);
  error?: string | ((err: TError) => string);
  invalidate?: (() => void | Promise<any>) | Array<() => void | Promise<any>>;
  onSuccess?: (data: TData) => void;
  onError?: (err: TError) => void;
}

/**
 * 공용 관리자 뮤테이션 피드백 헬퍼 (withFeedback)
 * onSuccess: 토스트 알림 표시 + 관련 쿼리 invalidate + 커스텀 콜백
 * onError: 토스트 에러 알림 + 커스텀 콜백
 */
export function withFeedback<TData = any, TError = any>(
  _utils?: any,
  options: FeedbackOptions<TData, TError> = {}
) {
  return {
    onSuccess: (data: TData) => {
      if (options.success) {
        const msg = typeof options.success === "function" ? options.success(data) : options.success;
        if (msg) toast.success(msg);
      }
      if (options.invalidate) {
        if (Array.isArray(options.invalidate)) {
          for (const fn of options.invalidate) {
            try {
              fn();
            } catch {
              // ignore invalidation errors
            }
          }
        } else if (typeof options.invalidate === "function") {
          try {
            options.invalidate();
          } catch {
            // ignore invalidation errors
          }
        }
      }
      options.onSuccess?.(data);
    },
    onError: (err: any) => {
      let msg = "요청 처리에 실패했습니다.";
      if (typeof options.error === "function") {
        msg = options.error(err);
      } else if (err?.message) {
        msg = err.message;
      } else if (typeof options.error === "string") {
        msg = options.error;
      }
      toast.error(msg);
      options.onError?.(err);
    },
  };
}
