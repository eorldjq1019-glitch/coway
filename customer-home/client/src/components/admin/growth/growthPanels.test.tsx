/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { GROWTH_TEXTS } from "./growthTexts";
import { PromotionRulePanel } from "./PromotionRulePanel";
import { CompatibilityRulePanel } from "./CompatibilityRulePanel";
import AdminGrowthStudio from "@/pages/AdminGrowthStudio";

// Mock trpc
const mockUpdatePromo = vi.fn();
const mockDeletePromo = vi.fn();
const mockUpdateCompat = vi.fn();
const mockDeleteCompat = vi.fn();
let mockMeRole = "manager";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({
          data: { role: mockMeRole, openId: "test-user" },
          isLoading: false,
        }),
      },
    },
    adminOps: {
      promotionRules: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      adminCompatibilityRules: {
        useQuery: () => ({
          data: [],
          isLoading: false,
          refetch: vi.fn(),
        }),
      },
      createPromotionRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      createCompatibilityRule: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
    products: {
      adminList: {
        useQuery: () => ({
          data: [
            { id: "prod-1", name: "아이콘 정수기 2" },
            { id: "prod-2", name: "노블 공기청정기" },
            { id: "prod-3", name: "룰루 비데" },
          ],
          isLoading: false,
        }),
      },
    },
    growthRules: {
      setPromotionProducts: {
        useMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
      },
      setPromotionStatus: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      setCompatibilityActive: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      updatePromotionRule: {
        useMutation: (opts: any) => ({
          mutate: (input: any) => {
            mockUpdatePromo(input);
            opts?.onSuccess?.();
          },
          isPending: false,
        }),
      },
      deletePromotionRule: {
        useMutation: (opts: any) => ({
          mutate: (input: any) => {
            mockDeletePromo(input);
            opts?.onSuccess?.();
          },
          isPending: false,
        }),
      },
      updateCompatibilityRule: {
        useMutation: (opts: any) => ({
          mutate: (input: any) => {
            mockUpdateCompat(input);
            opts?.onSuccess?.();
          },
          isPending: false,
        }),
      },
      deleteCompatibilityRule: {
        useMutation: (opts: any) => ({
          mutate: (input: any) => {
            mockDeleteCompat(input);
            opts?.onSuccess?.();
          },
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/pages/AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

describe("growthPanels.test.tsx — 빈 목록, 수정 대화상자, 삭제 권한, 퍼널 제거", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMeRole = "manager";
  });

  afterEach(() => {
    cleanup();
  });

  describe("1. AdminGrowthStudio: 퍼널 카드 없음 & 상담 성과 분석 링크", () => {
    it("퍼널 4칸과 '실시간 전환 퍼널'이 제거되고 대시보드 링크가 존재한다", () => {
      const { container } = render(<AdminGrowthStudio />);
      expect(screen.queryByText("실시간 전환 퍼널")).toBeNull();
      expect(screen.queryByText("제품 상세 조회")).toBeNull();
      expect(screen.queryByText("플랜 저장")).toBeNull();
      expect(screen.queryByText("상담 접수")).toBeNull();
      expect(screen.queryByText("계약 체결")).toBeNull();
      expect(container.querySelector(".growth-funnel")).toBeNull();

      expect(screen.getByText(GROWTH_TEXTS.topNoticeLink)).toBeTruthy();
      expect(container.querySelector(".growth-insights-banner")).toBeTruthy();
    });
  });

  describe("2. PromotionRulePanel: 빈 목록 안내 & 삭제 권한 & 수정 대화상자", () => {
    it("데이터가 비었을 때 빈 목록 안내 문구를 표시한다", () => {
      render(<PromotionRulePanel data={[]} onRefetch={vi.fn()} canDelete={false} />);
      expect(screen.getByText(GROWTH_TEXTS.promoEmptyNotice)).toBeTruthy();
    });

    it("manager(canDelete=false)에게는 삭제 버튼이 노출되지 않는다", () => {
      const dummy = [
        {
          id: "p1",
          name: "패키지 10%",
          status: "active",
          conditionsJson: { minProductCount: 2, productIds: ["prod-1"] },
          benefitJson: { message: "할인" },
        },
      ];
      render(<PromotionRulePanel data={dummy} onRefetch={vi.fn()} canDelete={false} />);
      expect(screen.queryByTestId("delete-promo-btn")).toBeNull();
      expect(screen.getByTestId("edit-promo-btn")).toBeTruthy();
    });

    it("president(canDelete=true)에게는 삭제 버튼이 노출되고 클릭 시 deleteMutation을 호출한다", () => {
      const dummy = [
        {
          id: "p1",
          name: "패키지 10%",
          status: "active",
          conditionsJson: { minProductCount: 2, productIds: ["prod-1"] },
          benefitJson: { message: "할인" },
        },
      ];
      vi.spyOn(window, "confirm").mockReturnValue(true);
      render(<PromotionRulePanel data={dummy} onRefetch={vi.fn()} canDelete={true} />);
      const delBtn = screen.getByTestId("delete-promo-btn");
      expect(delBtn).toBeTruthy();
      fireEvent.click(delBtn);
      expect(mockDeletePromo).toHaveBeenCalledWith({ id: "p1" });
    });

    it("수정 버튼 클릭 시 대화상자가 열리고 저장 시 updatePromotionRule mutation을 호출한다", () => {
      const dummy = [
        {
          id: "p1",
          name: "원래 이름",
          status: "active",
          conditionsJson: { minProductCount: 2, productIds: ["prod-1"] },
          benefitJson: { message: "원래 혜택" },
        },
      ];
      const onRefetch = vi.fn();
      render(<PromotionRulePanel data={dummy} onRefetch={onRefetch} canDelete={false} />);

      const editBtn = screen.getByTestId("edit-promo-btn");
      fireEvent.click(editBtn);

      expect(screen.getByText(GROWTH_TEXTS.dialogPromoTitle)).toBeTruthy();

      const nameInput = screen.getByDisplayValue("원래 이름");
      fireEvent.change(nameInput, { target: { value: "새 이름" } });

      const benefitInput = screen.getByDisplayValue("원래 혜택");
      fireEvent.change(benefitInput, { target: { value: "새 혜택 문구" } });

      const saveBtn = screen.getByText(GROWTH_TEXTS.saveBtn);
      fireEvent.click(saveBtn);

      expect(mockUpdatePromo).toHaveBeenCalledWith({
        id: "p1",
        name: "새 이름",
        benefitMessage: "새 혜택 문구",
        minProductCount: 2,
        productIds: ["prod-1"],
      });
      expect(onRefetch).toHaveBeenCalled();
    });
  });

  describe("3. CompatibilityRulePanel: 빈 목록 안내 & 삭제 권한 & 수정 대화상자", () => {
    it("데이터가 비었을 때 빈 목록 안내 문구를 표시한다", () => {
      render(<CompatibilityRulePanel data={[]} onRefetch={vi.fn()} canDelete={false} />);
      expect(screen.getByText(GROWTH_TEXTS.compatEmptyNotice)).toBeTruthy();
    });

    it("manager(canDelete=false)에게는 삭제 버튼이 노출되지 않고 president에게만 노출된다", () => {
      const dummy = [
        {
          id: "c1",
          name: "정수기+청정기",
          productIds: ["prod-1", "prod-2"],
          message: "함께 쓰면 좋습니다",
          active: 1,
        },
      ];
      const { rerender } = render(<CompatibilityRulePanel data={dummy} onRefetch={vi.fn()} canDelete={false} />);
      expect(screen.queryByTestId("delete-compat-btn")).toBeNull();

      rerender(<CompatibilityRulePanel data={dummy} onRefetch={vi.fn()} canDelete={true} />);
      expect(screen.getByTestId("delete-compat-btn")).toBeTruthy();
    });

    it("수정 버튼 클릭 시 대화상자가 열리고 저장 시 updateCompatibilityRule mutation을 호출한다", () => {
      const dummy = [
        {
          id: "c1",
          name: "원래 결합",
          productIds: ["prod-1", "prod-2"],
          message: "원래 안내",
          active: 1,
        },
      ];
      render(<CompatibilityRulePanel data={dummy} onRefetch={vi.fn()} canDelete={false} />);

      const editBtn = screen.getByTestId("edit-compat-btn");
      fireEvent.click(editBtn);

      expect(screen.getByText(GROWTH_TEXTS.dialogCompatTitle)).toBeTruthy();

      const nameInput = screen.getByDisplayValue("원래 결합");
      fireEvent.change(nameInput, { target: { value: "새 결합명" } });

      const saveBtn = screen.getByText(GROWTH_TEXTS.saveBtn);
      fireEvent.click(saveBtn);

      expect(mockUpdateCompat).toHaveBeenCalledWith({
        id: "c1",
        name: "새 결합명",
        message: "원래 안내",
        productIds: ["prod-1", "prod-2"],
      });
    });
  });
});
