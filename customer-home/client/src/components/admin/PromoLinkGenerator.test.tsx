import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockList = [
  {
    slug: "spring01",
    name: "봄맞이 인스타 프로모션",
    nameKey: "봄맞이 인스타 프로모션",
    utmSource: "instagram",
    utmMedium: "cpc",
    utmCampaign: "spring2026",
    branchId: "branch-gangnam",
    createdById: "mgr-1",
    createdByName: "김팀장",
    createdAt: new Date("2026-04-01T10:00:00Z"),
    consultationCount: 7,
  },
];

const mockInvalidate = vi.fn();
const mockMutateAsync = vi.fn();
let mockCountsData: Record<string, number | null> = { spring01: 7 };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      promoLink: {
        list: { invalidate: mockInvalidate },
      },
    }),
    promoLink: {
      list: {
        useQuery: () => ({
          data: mockList,
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
      counts: {
        useQuery: () => ({
          data: mockCountsData,
          isLoading: false,
        }),
      },
      create: {
        useMutation: () => ({
          mutateAsync: mockMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "adminPromoLink.title": "고객 랜딩 프로모션 링크",
        "adminPromoLink.hint": "홈투어 체험 랜딩(/p/{코드}) 링크를 생성하고 관리합니다.",
        "adminPromoLink.generate": "새 코드 생성",
        "adminPromoLink.copy": "주소 복사",
        "adminPromoLink.copied": "복사 완료",
      };
      return dict[key] || key;
    },
  }),
}));

import { PromoLinkGenerator } from "./PromoLinkGenerator";
import { PromoLinkForm } from "./PromoLinkForm";
import { PromoLinkList } from "./PromoLinkList";

describe("PL1: PromoLinkGenerator client component test", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. PromoLinkGenerator renders form and list without crashing", () => {
    const html = renderToString(<PromoLinkGenerator />);
    expect(html).toContain("고객 랜딩 프로모션 링크");
    expect(html).toContain("저장된 프로모션 링크");
  });

  it("2. Form contains full Korean labels and correct placeholders", () => {
    const html = renderToString(<PromoLinkForm />);
    expect(html).toContain("링크 이름(예: 4월 인스타 광고)");
    expect(html).toContain("채널 (utm_source)");
    expect(html).toContain("유형 (utm_medium)");
    expect(html).toContain("캠페인 (utm_campaign)");
    expect(html).toContain("링크 주소 코드");
    expect(html).toContain("placeholder=\"예: 4월 인스타 광고\"");
    expect(html).toContain("placeholder=\"예: instagram\"");
    expect(html).toContain("placeholder=\"예: cpc\"");
    expect(html).toContain("placeholder=\"예: spring-2026\"");
  });

  it("3. 화면 renderToString에 영어 단독 라벨이 없다 (Slug, utm_source 등 혼자 쓰이지 않음)", () => {
    const formHtml = renderToString(<PromoLinkForm />);
    const listHtml = renderToString(<PromoLinkList />);
    const genHtml = renderToString(<PromoLinkGenerator />);

    // Must NOT have standalone labels
    expect(formHtml).not.toMatch(/>\s*Slug\s*</);
    expect(formHtml).not.toMatch(/>\s*utm_source\s*</);
    expect(formHtml).not.toMatch(/>\s*utm_medium\s*</);
    expect(formHtml).not.toMatch(/>\s*utm_campaign\s*</);

    expect(listHtml).not.toMatch(/>\s*Slug\s*</);
    expect(listHtml).not.toMatch(/>\s*utm_source\s*</);

    expect(genHtml).not.toMatch(/>\s*Slug\s*</);
    expect(genHtml).not.toMatch(/>\s*utm_source\s*</);
  });

  it("4. PromoLinkList renders columns, link names, creator, and consultation count", () => {
    const html = renderToString(<PromoLinkList />);
    expect(html).toContain("봄맞이 인스타 프로모션");
    expect(html).toContain("spring01");
    expect(html).toContain("instagram");
    expect(html).toContain("cpc");
    expect(html).toContain("spring2026");
    expect(html).toContain("김팀장");
    expect(html).toContain("신청 수(재신청 포함)");
    expect(html).toContain("7");
    expect(html).toContain("건");
    expect(html).toContain("주소 복사");
  });

  it("5. PromoLinkList renders '—' when count is null (오류 시 확인 불가)", () => {
    mockCountsData = { spring01: null };
    const html = renderToString(<PromoLinkList />);
    expect(html).toContain("—");
    mockCountsData = { spring01: 7 };
  });
});
