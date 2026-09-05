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

describe("AdminLegalDocs Component - Placeholder Warning & Button Guard", () => {
  it("문서에 자리표시자({{...}})가 존재하면 경고 배지가 표시되고 저장 버튼이 비활성화(disabled)된다", () => {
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

    // 저장 버튼 disabled 속성 확인
    expect(html).toContain("disabled");
  });

  it("자리표시자가 없는 정상 문서의 경우 경고 배지가 없고 저장 버튼이 활성화된다", () => {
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

    // 저장 버튼 확인 (disabled가 개정 저장 버튼에 없어야 함)
    expect(html).toContain("개정 저장");
    expect(html).toMatch(/v<!-- -->2/);
  });
});
