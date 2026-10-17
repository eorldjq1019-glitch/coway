// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost:3000" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Event = dom.window.Event;
(globalThis as any).HTMLButtonElement = dom.window.HTMLButtonElement;

let clipboardText = "";
if (globalThis.navigator) {
  Object.defineProperty(globalThis.navigator, "clipboard", {
    value: { writeText: vi.fn((txt: string) => { clipboardText = txt; }) },
    configurable: true,
  });
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { PartnerTokenIssuer } from "./PartnerTokenIssuer";

let issueSuccessCallback: ((data: { token: string }) => void) | null = null;

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (_key: string, opts?: { defaultValue?: string }) => opts?.defaultValue || _key,
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    partnerPortal: {
      issueToken: {
        useMutation: (opts: any) => {
          issueSuccessCallback = opts.onSuccess;
          return {
            mutate: () => {
              opts.onSuccess({ token: "live_secret_token_999" });
            },
            isPending: false,
          };
        },
      },
    },
    partnerAdmin: {
      markPortalLinkSent: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
      activePortalTokens: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      revokePortalToken: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

describe("PartnerTokenIssuer Component (M55-C / HOTFIX5)", () => {
  beforeEach(() => {
    cleanup();
    clipboardText = "";
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("1. 토큰 미발급 상태에서 문자 문구 복사 버튼이 disabled 상태여야 한다", () => {
    const { getByText } = render(
      <PartnerTokenIssuer partnerId="partner_test_1" code="CODE_TEST" partnerName="김파트너" />
    );

    const smsBtn = getByText("문자 문구").closest("button");
    expect(smsBtn).toBeDefined();
    expect(smsBtn?.disabled).toBe(true);
  });

  it("2. 토큰 발급 후 문자 문구 복사 버튼이 활성화되고 문구에 실제 토큰 URL이 포함되며 /temp는 존재하지 않아야 한다", () => {
    const { getByText } = render(
      <PartnerTokenIssuer partnerId="partner_test_1" code="CODE_TEST" partnerName="김파트너" />
    );

    const issueBtn = getByText("새 포털 링크 만들어 복사").closest("button");
    expect(issueBtn).toBeDefined();
    fireEvent.click(issueBtn!);

    const smsBtn = getByText("문자 문구").closest("button");
    expect(smsBtn?.disabled).toBe(false);

    fireEvent.click(smsBtn!);
    expect(clipboardText).toContain("/partner/p/live_secret_token_999");
    expect(clipboardText).not.toContain("/temp");
    expect(clipboardText).toContain("김파트너");
  });
});
