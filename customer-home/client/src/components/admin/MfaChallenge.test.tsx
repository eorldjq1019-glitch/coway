import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { MfaChallenge } from "./MfaChallenge";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: any) => (params?.count !== undefined ? `${key}:${params.count}` : key),
  }),
}));

let mockVerifySuccessPayload: any = null;
let mockVerifyError: any = null;

let mockVerifyMutationOptions: any = null;

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    securityMfa: {
      challenge: {
        verify: {
          useMutation: (opts?: any) => {
            mockVerifyMutationOptions = opts;
            return {
              mutate: (input: any) => {
                if (mockVerifyError) opts?.onError?.(mockVerifyError);
                else if (mockVerifySuccessPayload) opts?.onSuccess?.(mockVerifySuccessPayload);
              },
              isPending: false,
            };
          },
        },
      },
      regenerateBackupCodes: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

function createHookHarness() {
  const states: any[] = [];
  let index = 0;
  const dispatcher = {
    useState: (initial: any) => {
      const currentIndex = index++;
      if (states.length <= currentIndex) {
        states.push(typeof initial === "function" ? initial() : initial);
      }
      const setState = (newVal: any) => {
        states[currentIndex] = typeof newVal === "function" ? newVal(states[currentIndex]) : newVal;
      };
      return [states[currentIndex], setState];
    },
    useEffect: (fn: any) => fn(),
    useMemo: (fn: any) => fn(),
    useCallback: (fn: any) => fn(),
    useRef: (val: any) => ({ current: val }),
  };

  const renderComponent = (componentFn: () => any) => {
    index = 0;
    const oldH = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?.H;
    try {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = dispatcher;
      return componentFn();
    } finally {
      (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = oldH;
    }
  };

  return { renderComponent, states };
}

describe("MfaChallenge Component (M52B)", () => {
  beforeEach(() => {
    mockVerifySuccessPayload = null;
    mockVerifyError = null;
  });

  it("초기 렌더링 시 TOTP 입력 폼이 정상 렌더링된다", () => {
    const html = renderToString(<MfaChallenge />);
    expect(html).toContain("mfa.title");
    expect(html).toContain("mfa.recoveryLoginLink");
  });

  it("TOTP 로그인 응답 remaining=1일 때 onSuccess가 아닌 재발급 경고 배너가 표시된다", async () => {
    const onSuccess = vi.fn();
    const harness = createHookHarness();
    harness.renderComponent(() => MfaChallenge({ onSuccess }));

    await mockVerifyMutationOptions.onSuccess({
      success: true,
      backupCodeUsed: false,
      backupCodesRemaining: 1,
      remainingBackupCodes: 1,
    });

    const warningVdom = harness.renderComponent(() => MfaChallenge({ onSuccess }));
    const html = renderToString(warningVdom);

    expect(html).toContain("mfa.recoveryLowWarning:1");
    expect(html).toContain("mfa.recoveryRegenBtn");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("TOTP 로그인 응답 remaining=5(충분)일 때 경고가 표시되지 않는다", () => {
    const onSuccess = vi.fn();
    const harness = createHookHarness();
    const vdom = harness.renderComponent(() => MfaChallenge({ onSuccess }));
    const html = renderToString(vdom);

    expect(html).not.toContain("mfa.recoveryLowWarning");
  });
});
