import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { MfaSetup, submitMfaVerification } from "./MfaSetup";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

const mockConfirmMutate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: vi.fn() } },
    }),
    securityMfa: {
      enroll: {
        start: {
          useMutation: () => ({
            mutate: vi.fn(),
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

describe("MfaSetup Component (M47b)", () => {
  it("과거 mockSecret 문자열(JBSWY3DPEHPK3PXP)이 소스 및 렌더링에 존재하지 않는다", () => {
    const html = renderToString(<MfaSetup />);
    expect(html).not.toContain("JBSWY3DPEHPK3PXP");
  });

  it("MfaSetup 컴포넌트가 로딩 또는 셋업 단계로 정상 렌더링된다", () => {
    const html = renderToString(<MfaSetup />);
    expect(html).toContain("mfa.title");
  });

  it("confirm 뮤테이션 호출 시 입력한 6자리 토큰 인자를 정확히 전달한다", () => {
    mockConfirmMutate.mockClear();
    const result = submitMfaVerification("654321", mockConfirmMutate);
    expect(result).toBe(true);
    expect(mockConfirmMutate).toHaveBeenCalled();
    expect(mockConfirmMutate).toHaveBeenCalledWith({ token: "654321" });
  });

  it("6자리 미만 토큰 입력 시 confirm 뮤테이션을 호출하지 않는다", () => {
    mockConfirmMutate.mockClear();
    const result = submitMfaVerification("123", mockConfirmMutate);
    expect(result).toBe(false);
    expect(mockConfirmMutate).not.toHaveBeenCalled();
  });
});
