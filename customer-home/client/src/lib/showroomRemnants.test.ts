// @vitest-environment jsdom
import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SMS_TEMPLATES } from "../../../server/db/crmDispatcher";
import { LegacyShowroomFold } from "../components/admin/LegacyShowroomFold";

afterEach(cleanup);

const FORBIDDEN = ["3D 쇼룸", "3D쇼룸", "마커 탐색", "SCENE COMPOSER"] as const;
const ALLOWED_LEGACY_SHOWROOM_FILES = new Set([
  "LegacyShowroomFold.tsx",
  "legacyShowroomTexts.ts",
]);

const OWNS_ADMIN_FILES = [
  "client/src/pages/AdminGrowthStudio.tsx",
  "client/src/pages/AdminOperationsMonitor.tsx",
  "client/src/pages/AdminTagManager.tsx",
  "client/src/pages/AdminAssetsGallery.tsx",
  "client/src/components/admin/AdminLeadCtiSection.tsx",
  "client/src/lib/leadDrawerText.ts",
  "client/src/components/admin/AdminProductForm.tsx",
  "client/src/components/admin/AdminProductFormPlacement.tsx",
  "client/src/components/admin/AdminProductSceneImagesTab.tsx",
  "client/src/components/admin/AdminProductVariantsTab.tsx",
  "client/src/components/admin/AdminProductList.tsx",
  "client/src/components/admin/SchedulePublicationForm.tsx",
  "client/src/components/admin/studio/AdminImageStudioModal.tsx",
  "client/src/components/admin/LegacyShowroomFold.tsx",
  "client/src/lib/legacyShowroomTexts.ts",
  "client/src/lib/adminHelp/screens/dev.ts",
  "client/src/lib/adminHelp/screens/operations.ts",
  "client/src/lib/adminHelp/screens/showroom.ts",
  "client/src/lib/productFormText.ts",
  "client/src/lib/productPricingWarnings.ts",
  "client/src/lib/confirmTexts.ts",
  "client/src/lib/assetUploadText.ts",
  "client/src/locales/ko.json",
];

describe("SHR1: 3D 쇼룸 잔재 문구 검증", () => {
  it("owns 관리자 문구 파일들에 금지 문구가 없다 (허용: LegacyShowroomFold / legacyShowroomTexts의 '옛 3D 쇼룸')", () => {
    const baseDir = path.resolve(__dirname, "../../..");
    for (const relPath of OWNS_ADMIN_FILES) {
      const fullPath = path.join(baseDir, relPath);
      expect(fs.existsSync(fullPath), `파일이 존재해야 함: ${relPath}`).toBe(true);
      const raw = fs.readFileSync(fullPath, "utf-8");
      const fileName = path.basename(relPath);
      const content = ALLOWED_LEGACY_SHOWROOM_FILES.has(fileName)
        ? raw.replaceAll("옛 3D 쇼룸", "")
        : raw;

      for (const phrase of FORBIDDEN) {
        expect(content, `${relPath} 안에 "${phrase}" 문구가 남아있지 않아야 함`).not.toContain(phrase);
      }
    }
  });

  it("crmDispatcher showroom_link 문자 본문 검증", () => {
    const withUrl = SMS_TEMPLATES.showroom_link.body("홍길동", "https://x");
    for (const phrase of FORBIDDEN) {
      expect(withUrl).not.toContain(phrase);
    }
    expect(withUrl).toContain("https://x");
    expect(withUrl).toContain("홍길동");

    const withoutUrl = SMS_TEMPLATES.showroom_link.body("홍길동");
    for (const phrase of FORBIDDEN) {
      expect(withoutUrl).not.toContain(phrase);
    }
    expect(withoutUrl).not.toContain(":");
  });

  it("LegacyShowroomFold 기본 접힘(children 미노출) 및 클릭 시 토글", () => {
    render(
      React.createElement(
        LegacyShowroomFold,
        { title: "옛 3D 쇼룸 접기" },
        React.createElement("div", { "data-testid": "fold-child" }, "접힌 콘텐츠 내용")
      )
    );

    expect(screen.queryByTestId("fold-child")).toBeNull();

    const trigger = screen.getByRole("button", { name: /옛 3D 쇼룸 접기/ });
    fireEvent.click(trigger);

    expect(screen.getByTestId("fold-child")).toBeDefined();
    expect(screen.getByText("접힌 콘텐츠 내용")).toBeDefined();

    fireEvent.click(trigger);
    expect(screen.queryByTestId("fold-child")).toBeNull();
  });
});
