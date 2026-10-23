/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
import { BannerEditDialog } from "./store-site/BannerEditDialog";
import { RuleEditDialog } from "./growth/RuleEditDialog";
import { CatalogSeedButton } from "./CatalogSeedButton";
import { AdminProductImagePicker } from "./AdminProductImagePicker";
import type { BannerFormData } from "@/lib/storeSiteAdminLogic";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/trpc", () => {
  const dummyMutation = () => ({ mutateAsync: vi.fn(), isPending: false });
  return {
    trpc: {
      useUtils: () => ({
        products: {
          adminList: { invalidate: vi.fn() },
          published: { invalidate: vi.fn() },
        },
      }),
      adminAssets: {
        upload: { useMutation: dummyMutation },
      },
      growthRules: {
        updatePromotionRule: { useMutation: dummyMutation },
        updateCompatibilityRule: { useMutation: dummyMutation },
      },
      products: {
        seedManifest: { useMutation: dummyMutation },
      },
    },
  };
});

const sampleBannerForm: BannerFormData = {
  id: "b1",
  kind: "hero",
  title: "배너",
  subtitle: "부제목",
  imageUrl: "https://example.com/banner.png",
  mobileImageUrl: "https://example.com/mobile.png",
  linkUrl: "https://example.com",
  videoUrl: "",
  visible: true,
  startAt: "",
  endAt: "",
};

describe("PL-UI1-2 admin-dialog class presence", () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = "";
  });

  it("BannerEditDialog has admin-dialog class on DialogContent", () => {
    render(
      <BannerEditDialog
        open={true}
        onOpenChange={() => {}}
        form={sampleBannerForm}
        onChange={() => {}}
        onSave={() => {}}
        isSubmitting={false}
      />
    );
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
  });

  it("RuleEditDialog has admin-dialog class on DialogContent", () => {
    render(
      <RuleEditDialog
        open={true}
        onClose={() => {}}
        onSaved={() => {}}
        allProducts={[]}
        target={{
          type: "promotion",
          data: { id: "promo-1", name: "프로모션" },
        }}
      />
    );
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
  });

  it("CatalogSeedButton has admin-dialog class when opened", () => {
    const { container } = render(<CatalogSeedButton />);
    const btn = container.querySelector("button");
    expect(btn).toBeTruthy();
    if (btn) fireEvent.click(btn);
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
  });

  it("AdminProductImagePicker has admin-dialog class when opened", () => {
    const { container } = render(<AdminProductImagePicker onSelect={() => {}} />);
    const btn = container.querySelector("button");
    expect(btn).toBeTruthy();
    if (btn) fireEvent.click(btn);
    const dialog = document.querySelector(".admin-dialog");
    expect(dialog).toBeTruthy();
  });
});
