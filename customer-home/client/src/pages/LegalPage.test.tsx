import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

let mockDoc: any = null;

vi.mock("wouter", () => ({
  useLocation: () => ["/privacy", vi.fn()],
  Link: ({ children, href, className }: any) => <a href={href} className={className}>{children}</a>,
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const messages: Record<string, string> = {
        "legal.goHome": "홈으로 돌아가기",
        "legal.preparing": "약관 문서를 준비 중입니다.",
      };
      return messages[key] || key;
    },
  }),
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    legal: {
      get: {
        useQuery: () => ({
          data: mockDoc,
          isLoading: false,
          error: null,
        }),
      },
    },
  },
}));

import { LegalPage } from "./LegalPage";

describe("LegalPage Component - Placeholder Guard", () => {
  it("문서에 자리표시자({{...}})가 존재하면 '준비 중' 안내 및 noindex 메타 태그가 렌더링된다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 {{COMPANY_NAME}}은 개인정보를 보호합니다.",
    };

    const html = renderToString(<LegalPage />);

    // '준비 중' 문구 표시
    expect(html).toContain("약관 문서를 준비 중입니다.");
    // noindex 메타 태그 포함
    expect(html).toContain('name="robots"');
    expect(html).toContain('content="noindex"');
    // 실제 본문 마크다운은 노출되지 않아야 함
    expect(html).not.toContain("제1조");
  });

  it("자리표시자가 없는 정상 문서의 경우 본문이 렌더링되고 noindex 메타가 포함되지 않는다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 코웨이 공식대리점은 개인정보를 보호합니다.",
    };

    const html = renderToString(<LegalPage />);

    // 본문 정상 렌더링
    expect(html).toContain("코웨이 공식대리점은 개인정보를 보호합니다.");
    // '준비 중' 문구 및 noindex 메타 제외
    expect(html).not.toContain("약관 문서를 준비 중입니다.");
    expect(html).not.toContain('content="noindex"');
  });
});
