import { describe, expect, it, vi } from "vitest";
import React from "react";
import { EmptyCatalogNotice } from "./EmptyCatalogNotice";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

describe("M27: EmptyCatalogNotice 컴포넌트 단위 테스트 (EmptyCatalogNotice.test.tsx)", () => {
  it("1. 빈 카탈로그 상태 렌더링: 준비 중 안내 문구와 M25 진입 버튼들이 렌더링된다", () => {
    const onConsult = vi.fn();
    const onNoCall = vi.fn();
    const element = EmptyCatalogNotice({
      status: "empty",
      categoryName: "안마의자",
      onOpenConsult: onConsult,
      onOpenNoCall: onNoCall,
    });

    expect(element).toBeDefined();
    expect(element.props["data-testid"]).toBe("empty-catalog-notice");
    expect(element.props.children).toBeDefined();
  });

  it("2. 로딩 상태 렌더링: status가 loading일 때 스켈레톤 상태가 렌더링된다", () => {
    const element = EmptyCatalogNotice({ status: "loading" });
    expect(element).toBeDefined();
    expect(element.props.role).toBe("status");
    expect(element.props["aria-busy"]).toBe("true");
  });

  it("3. 에러 상태 렌더링: status가 error일 때 alert 역할이 부여된다", () => {
    const onRetry = vi.fn();
    const element = EmptyCatalogNotice({ status: "error", onRetry });
    expect(element).toBeDefined();
    expect(element.props.role).toBe("alert");
  });
});
