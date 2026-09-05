import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { MfaSetup } from "./MfaSetup";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

const mockConfirmMutate = vi.fn();
const mockStartMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    securityMfa: {
      enroll: {
        start: {
          useMutation: (opts?: any) => ({
            mutate: () => {
              mockStartMutate();
              opts?.onSuccess?.({
                secret: "SECKEY1234567890",
                otpauthUrl: "otpauth://totp/Coway:test",
                backupCodes: ["ABCDE-12345", "FGHIJ-67890"],
              });
            },
            isPending: false,
          }),
        },
        confirm: {
          useMutation: () => ({
            mutate: mockConfirmMutate,
            isPending: false,
          }),
        },
      },
    },
  },
}));

function findElement(node: any, predicate: (el: any) => boolean): any {
  if (!node || typeof node !== "object") return null;
  if (predicate(node)) return node;
  const children = node.props?.children;
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
  } else if (children) {
    return findElement(children, predicate);
  }
  return null;
}

const fireEvent = {
  change: (element: any, event: { target: { value: string } }) => {
    if (typeof element?.props?.onChange === "function") {
      element.props.onChange(event);
    }
  },
  submit: (element: any, event: { preventDefault?: () => void } = {}) => {
    if (typeof element?.props?.onSubmit === "function") {
      element.props.onSubmit({ preventDefault: vi.fn(), ...event });
    }
  },
};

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
    useEffect: (fn: any) => {
      fn();
    },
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

describe("MfaSetup Component (M47b)", () => {
  beforeEach(() => {
    mockConfirmMutate.mockClear();
    mockStartMutate.mockClear();
  });

  it("과거 mockSecret 문자열(JBSWY3DPEHPK3PXP)이 소스 및 렌더링에 존재하지 않는다", () => {
    const html = renderToString(<MfaSetup />);
    expect(html).not.toContain("JBSWY3DPEHPK3PXP");
  });

  it("MfaSetup 컴포넌트가 로딩 또는 셋업 단계로 정상 렌더링된다", () => {
    const html = renderToString(<MfaSetup />);
    expect(html).toContain("mfa.title");
  });

  it("컴포넌트를 렌더하고 입력·제출 이벤트(fireEvent)로 confirmMutation.mutate({token}) 호출을 단언한다", () => {
    const harness = createHookHarness();

    // 1. Initial render triggers useEffect -> startMutation -> step: 'setup'
    harness.renderComponent(() => MfaSetup({}));

    // 2. Second render in setup state
    const vdom = harness.renderComponent(() => MfaSetup({}));
    const input = findElement(vdom, (el) => el?.type === "input");
    expect(input).not.toBeNull();

    // 3. fireEvent.change to input 6 digits
    fireEvent.change(input, { target: { value: "654321" } });

    // 4. Third render with updated token and fireEvent.submit
    const updatedVdom = harness.renderComponent(() => MfaSetup({}));
    const form = findElement(updatedVdom, (el) => el?.type === "form");
    expect(form).not.toBeNull();
    fireEvent.submit(form);

    expect(mockConfirmMutate).toHaveBeenCalledTimes(1);
    expect(mockConfirmMutate).toHaveBeenCalledWith({ token: "654321" });
  });

  it("6자리 미만 토큰 입력 시 제출해도 confirmMutation.mutate를 호출하지 않는다", () => {
    const harness = createHookHarness();
    harness.renderComponent(() => MfaSetup({}));

    const vdom = harness.renderComponent(() => MfaSetup({}));
    const input = findElement(vdom, (el) => el?.type === "input");
    fireEvent.change(input, { target: { value: "123" } });

    const updatedVdom = harness.renderComponent(() => MfaSetup({}));
    const form = findElement(updatedVdom, (el) => el?.type === "form");
    fireEvent.submit(form);

    expect(mockConfirmMutate).not.toHaveBeenCalled();
  });
});
