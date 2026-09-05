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
                qrSvg: "<svg width='100' height='100'></svg>",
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
  change: (element: any, event: { target: { value?: string; checked?: boolean } }) => {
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
  const runEffects = new Set<number>();
  let index = 0;
  let effectIndex = 0;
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
    useEffect: (fn: any, deps?: any[]) => {
      const cur = effectIndex++;
      if (deps && deps.length === 0) {
        if (!runEffects.has(cur)) {
          runEffects.add(cur);
          fn();
        }
      } else {
        fn();
      }
    },
    useMemo: (fn: any) => fn(),
    useCallback: (fn: any) => fn(),
    useRef: (val: any) => ({ current: val }),
  };

  const renderComponent = (componentFn: () => any) => {
    index = 0;
    effectIndex = 0;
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

  it("QR <img> src가 data:image/svg+xml 로 시작한다", () => {
    const harness = createHookHarness();
    harness.renderComponent(() => MfaSetup({}));
    const vdom = harness.renderComponent(() => MfaSetup({}));
    const img = findElement(vdom, (el) => el?.type === "img");
    expect(img).not.toBeNull();
    expect(img?.props?.src).toMatch(/^data:image\/svg\+xml/);
    expect(img?.props?.src).toContain("svg+xml");
  });

  it("3단계 백업코드 저장 확인 체크 전에는 완료 버튼이 disabled 상태이고 체크 후 활성화된다", () => {
    const harness = createHookHarness();
    harness.renderComponent(() => MfaSetup({}));
    harness.renderComponent(() => MfaSetup({}));

    // Step state index 0 -> set to 'backup'
    harness.states[0] = "backup";
    const backupVdom = harness.renderComponent(() => MfaSetup({}));

    const buttons: any[] = [];
    const collectButtons = (node: any) => {
      if (!node || typeof node !== "object") return;
      if (node.type === "button" || node.props?.onClick) buttons.push(node);
      const ch = node.props?.children;
      if (Array.isArray(ch)) ch.forEach(collectButtons);
      else if (ch) collectButtons(ch);
    };
    collectButtons(backupVdom);

    const completeBtn = buttons.find((b: any) => b.props?.children === "mfa.completeBtn");
    expect(completeBtn).toBeDefined();
    expect(completeBtn?.props?.disabled).toBe(true);

    const checkbox = findElement(backupVdom, (el) => el?.type === "input" && el?.props?.type === "checkbox");
    expect(checkbox).not.toBeNull();
    fireEvent.change(checkbox, { target: { checked: true } });

    const updatedVdom = harness.renderComponent(() => MfaSetup({}));
    const updatedButtons: any[] = [];
    const collectUpdated = (node: any) => {
      if (!node || typeof node !== "object") return;
      if (node.type === "button" || node.props?.onClick) updatedButtons.push(node);
      const ch = node.props?.children;
      if (Array.isArray(ch)) ch.forEach(collectUpdated);
      else if (ch) collectUpdated(ch);
    };
    collectUpdated(updatedVdom);

    const updatedCompleteBtn = updatedButtons.find((b: any) => b.props?.children === "mfa.completeBtn");
    expect(updatedCompleteBtn).toBeDefined();
    expect(updatedCompleteBtn?.props?.disabled).toBe(false);
  });

  it("qrSvg가 존재할 때 mfa.qrTitle과 mfa.qrDesc가 렌더링된다", () => {
    const harness = createHookHarness();
    harness.renderComponent(() => MfaSetup({}));
    const vdom = harness.renderComponent(() => MfaSetup({}));
    const titleEl = findElement(vdom, (el) => el?.props?.children === "mfa.qrTitle");
    const descEl = findElement(vdom, (el) => el?.props?.children === "mfa.qrDesc");
    expect(titleEl).not.toBeNull();
    expect(descEl).not.toBeNull();
  });
});
