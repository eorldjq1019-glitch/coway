import React from "react";
(globalThis as any).React = React;
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";
import { PartnerShareLinkCard } from "./PartnerShareLinkCard";
import { PartnerMonthlySettlements } from "./PartnerMonthlySettlements";
import { PartnerReviewStatusCard } from "./PartnerReviewStatusCard";

describe("PL-PT1: PartnerShareLinkCard", () => {
  it("renders referral link, copy buttons, and notices", () => {
    const html = renderToString(
      <PartnerShareLinkCard code="TEST100" origin="https://coway.example.com" />
    );

    expect(html).toContain("https://coway.example.com/m/TEST100");
    expect(html).toContain("링크 복사");
    expect(html).toContain("안내 문구와 함께 복사");
    expect(html).toContain("공정위 지침 준수");
    expect(html).toContain("30일 동안 이 사람 추천으로 기록돼요");
  });
});

describe("PL-PT1: PartnerMonthlySettlements", () => {
  it("renders empty state when settlements array is empty", () => {
    const html = renderToString(<PartnerMonthlySettlements settlements={[]} />);
    expect(html).toContain("아직 정산 내역이 없습니다");
  });

  it("renders settlements with correct statuses, amounts, and badges", () => {
    const settlements = [
      {
        month: "2026-10",
        contracts: 3,
        grossAmount: 150000,
        withholdingTax: 4950,
        netAmount: 145050,
        status: "scheduled" as const,
        estimated: true,
      },
      {
        month: "2026-09",
        contracts: 2,
        grossAmount: 100000,
        withholdingTax: 3300,
        netAmount: 96700,
        status: "paid" as const,
        paidAt: "2026-09-25",
      },
      {
        month: "2026-08",
        contracts: 1,
        grossAmount: 50000,
        withholdingTax: 1650,
        netAmount: 48350,
        status: "review" as const,
      },
    ];

    const html = renderToString(<PartnerMonthlySettlements settlements={settlements} />);

    expect(html).toContain("2026-10");
    expect(html).toContain("150,000");
    expect(html).toContain("145,050");
    expect(html).toContain("지급 예정");
    expect(html).toContain("예상");
    expect(html).toContain("본사 확정 전 예상 금액입니다");

    expect(html).toContain("2026-09");
    expect(html).toContain("96,700");
    expect(html).toContain("지급 완료");
    expect(html).toContain("2026-09-25");

    expect(html).toContain("2026-08");
    expect(html).toContain("확인 중");
  });
});

describe("PL-PT1: PartnerReviewStatusCard", () => {
  it("renders pending status and 3 check items correctly", () => {
    const html = renderToString(
      <PartnerReviewStatusCard
        reviewStatus="pending"
        idVerified={true}
        bankAccountVerified={false}
        trainingCompleted={false}
        isLoading={false}
      />
    );

    expect(html).toContain("파트너 심사 진행 상황");
    expect(html).toContain("심사 진행 중");
    expect(html).toContain("신분증 확인");
    expect(html).toContain("계좌 사본 확인");
    expect(html).toContain("기본 교육 이수");
  });

  it("renders rejected notice asking user to contact manager", () => {
    const html = renderToString(
      <PartnerReviewStatusCard
        reviewStatus="rejected"
        idVerified={true}
        bankAccountVerified={false}
        trainingCompleted={false}
        isLoading={false}
      />
    );

    expect(html).toContain("보완 필요 (담당자에게 문의해 주세요)");
  });
});
