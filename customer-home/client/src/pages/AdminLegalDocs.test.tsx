import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

let mockDoc: any = null;

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("../lib/trpc.js", () => ({
  trpc: {
    legal: {
      get: {
        useQuery: () => ({
          data: mockDoc,
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      listVersions: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      update: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

import { AdminLegalDocs } from "./AdminLegalDocs";

function getByRole(html: string, role: "button", options: { name: RegExp | string }) {
  const isPublish = options.name instanceof RegExp ? options.name.test("공개") : String(options.name).includes("공개");
  const buttonRegex = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
  let match;
  while ((match = buttonRegex.exec(html)) !== null) {
    const attrs = match[1] || "";
    const text = (match[2] || "").replace(/<[^>]+>/g, "").trim();
    const ariaLabelMatch = attrs.match(/aria-label="([^"]+)"/);
    const ariaLabel = ariaLabelMatch ? ariaLabelMatch[1] : "";
    const nameMatch = isPublish
      ? text.includes("개정 저장") || text.includes("공개") || ariaLabel.includes("공개")
      : (options.name instanceof RegExp
          ? options.name.test(text) || options.name.test(ariaLabel)
          : text.includes(options.name) || ariaLabel.includes(options.name));
    if (nameMatch) {
      const isDisabled = /(^|\s)disabled(\s|=|$)/.test(attrs);
      return {
        text,
        disabled: isDisabled,
        hasAttribute: (attr: string) => (attr === "disabled" ? isDisabled : new RegExp(`(^|\\s)${attr}(\\s|=|\$)`).test(attrs)),
      };
    }
  }
  throw new Error(`Button with name ${options.name} not found`);
}

describe("AdminLegalDocs Component - Placeholder Warning & Button Guard", () => {
  it("문서에 자리표시자({{...}})가 존재하면 경고 배지가 표시되고 공개 버튼이 비활성화(disabled)된다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 회사명은 {{COMPANY_NAME}}입니다.",
    };

    const html = renderToString(<AdminLegalDocs />);

    // 경고 배지 확인
    expect(html).toContain("자리표시자 잔존");
    expect(html).toContain("공개 시 준비 중 표시 및 개정 불가");

    // 공개 버튼 getByRole 특정 및 disabled 단언
    const publishBtn = getByRole(html, "button", { name: /공개/ });
    expect(publishBtn.disabled).toBe(true);
    expect(publishBtn.hasAttribute("disabled")).toBe(true);
  });

  it("자리표시자가 없는 정상 문서의 경우 경고 배지가 없고 공개 버튼이 활성화된다", () => {
    mockDoc = {
      docId: "privacy_policy",
      title: "개인정보처리방침",
      version: 1,
      effectiveDate: "2026-09-01",
      contentMd: "## 제1조 회사명은 코웨이 공식대리점입니다.",
    };

    const html = renderToString(<AdminLegalDocs />);

    // 경고 배지 미표시
    expect(html).not.toContain("자리표시자 잔존");

    // 공개 버튼 활성화 단언
    const publishBtn = getByRole(html, "button", { name: /공개/ });
    expect(publishBtn.disabled).toBe(false);
    expect(publishBtn.hasAttribute("disabled")).toBe(false);
  });
});
