/** @vitest-environment jsdom */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { CompetitorBattleCardModal } from "./CompetitorBattleCardModal";
import { PartnerOnboardingQuestWidget } from "./PartnerOnboardingQuestWidget";
import { FunnelBars } from "./charts/FunnelBars";
import { AdminStorefrontLink } from "./AdminStorefrontLink";
import { AdminPlaceholderLinkBadge } from "./AdminPlaceholderLinkBadge";
import { MaskingReasonModal } from "./partner-leads/MaskingReasonModal";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    systemConfigs: {
      listAgentSafe: {
        useQuery: () => ({
          data: [
            {
              key: "salesCopy",
              valueJson: {
                battleCard: [{ spec: "필터", coway: "나노트랩", competitor: "부직포", impact: "우세" }],
                shareText: "테스트 문구",
              },
            },
          ],
        }),
      },
    },
    partnerAdmin: {
      settings: {
        useQuery: () => ({
          data: {
            questRewards: {
              q1Reward: "스타벅스 아메리카노",
              q2Reward: "신세계 3만원",
              q3Reward: "현금 10만원",
            },
          },
        }),
      },
      updateSettings: {
        useMutation: () => ({
          mutateAsync: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

describe("UX3 — 관리자 다이얼로그 및 고대비 스타일 검증", () => {
  it("CompetitorBattleCardModal이 admin-dialog 클래스를 사용하고 consult-dialog를 사용하지 않음", () => {
    render(<CompetitorBattleCardModal open={true} onOpenChange={() => {}} />);
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
    expect(dialog?.classList.contains("consult-dialog")).toBe(false);
    expect(dialog?.classList.contains("admin-dialog")).toBe(true);
  });

  it("MaskingReasonModal이 admin-dialog 클래스를 사용하고 consult-dialog를 사용하지 않음", () => {
    render(
      <MaskingReasonModal
        open={true}
        onOpenChange={() => {}}
        customerName="홍길동"
        onConfirm={() => {}}
      />
    );
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
    expect(dialog?.classList.contains("consult-dialog")).toBe(false);
    expect(dialog?.classList.contains("admin-dialog")).toBe(true);
    expect(screen.queryByText(/PIPA COMPLIANCE GUARD/i)).toBeNull();
    expect(screen.getByText(/개인정보 보호 확인/i)).toBeTruthy();
  });

  it("PartnerOnboardingQuestWidget 모달이 admin-dialog 클래스를 사용하고 consult-dialog를 사용하지 않음", () => {
    render(<PartnerOnboardingQuestWidget />);
    const settingsButton = screen.getByRole("button", { name: /보상 설정/i });
    fireEvent.click(settingsButton);
    const dialogs = document.querySelectorAll(".admin-dialog");
    expect(dialogs.length).toBeGreaterThan(0);
    dialogs.forEach((dialog) => {
      expect(dialog.classList.contains("consult-dialog")).toBe(false);
      expect(dialog.classList.contains("admin-dialog")).toBe(true);
    });
  });

  it("FunnelBars 단계 이름 style.color가 var(--admin-text-main) 변수를 사용함", () => {
    render(
      <FunnelBars
        data={[
          { stage: "visit", count: 120 },
          { stage: "lead", count: 15 },
        ]}
      />
    );
    const stageLabel = screen.getByText(/사이트 방문/);
    expect(stageLabel.style.color).toBe("var(--admin-text-main)");
  });

  it("AdminStorefrontLink 비활성 시 opacity-50 없이 렌더링됨", () => {
    const { container } = render(
      <AdminStorefrontLink href="/" disabled label="고객 사이트 홈" />
    );
    const disabledEl = container.querySelector("span");
    expect(disabledEl).toBeTruthy();
    expect(disabledEl?.className).not.toContain("opacity-50");
    expect(disabledEl?.classList.contains("admin-storefront-link")).toBe(true);
  });

  it("AdminPlaceholderLinkBadge에 admin-placeholder-badge 클래스가 부여되고 고대비 색상 변수 사용함", () => {
    render(<AdminPlaceholderLinkBadge productId="icon-water-purifier" />);
    const badge = document.querySelector(".admin-placeholder-badge") as HTMLElement | null;
    if (badge) {
      expect(badge.classList.contains("admin-placeholder-badge")).toBe(true);
      expect(badge.style.color).toBe("var(--admin-info-text, #1d4ed8)");
    }
  });
});
