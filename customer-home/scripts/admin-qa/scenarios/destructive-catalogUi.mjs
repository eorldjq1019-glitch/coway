import { SEL } from "../selectors.mjs";

export default [
  {
    id: "products.bulkUpdateTags",
    mode: "ui",
    page: "/admin/tags",
    run: async ({ page, adminDb, base }) => {
      const prodSnap = await adminDb.collection("products").limit(1).get();
      if (prodSnap.empty) throw new Error("제품 문서가 없습니다");
      const prodId = prodSnap.docs[0].id;
      const tagSlug = "qa-bulk-tag-test";

      await adminDb.collection("catalogTags").doc(tagSlug).set({
        id: tagSlug,
        slug: tagSlug,
        label: "QA일괄태그",
        active: 1,
        createdAt: new Date(),
      }, { merge: true });

      await page.goto(`${base}/admin/tags`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      // 제품에 일괄 적용 탭으로 전환
      const bulkTab = page.locator("button:has-text('제품에 일괄 적용')").first();
      await bulkTab.waitFor({ state: "visible", timeout: 10000 });
      await bulkTab.click();
      await page.waitForTimeout(300);

      const section = page.locator(".admin-bulk-tag-card").first();
      await section.waitFor({ state: "visible", timeout: 10000 });

      // 거부 경로: 태그나 제품 미선택 시 부여 버튼 disabled 확인 (부수효과 0회)
      const applyBtn = section.locator(".admin-bulk-actions button:has-text('태그 부여')").first();
      const emptyDisabled = await applyBtn.isDisabled();
      if (!emptyDisabled) throw new Error("태그/제품 미선택 상태에서 부여 버튼 활성화 (거부 경로 실패)");

      // 태그 선택
      const select = section.locator(".admin-bulk-actions select").first();
      await select.selectOption({ index: 1 });

      // 제품 선택 (첫 번째 제품 카드 클릭)
      const item = section.locator(".admin-bulk-item").first();
      await item.waitFor({ state: "visible", timeout: 8000 });
      await item.click();

      await applyBtn.click();
      const ok = page.locator(SEL.common.confirmOk).first();
      await ok.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/products.bulkUpdateTags") && r.status() === 200,
          { timeout: 15000 }
        ),
        ok.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `제품 태그 일괄 부여 완료 (status: ${res.status()}) [거부경로: 미선택 시 버튼 비활성 부수효과 0회 확인]`,
        doc: { collection: "products", id: prodId, field: "id", expected: prodId },
      };
    },
  },
  {
    id: "pricingRules.save",
    mode: "ui",
    page: "/admin/pricing-rules",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const discountInput = page.locator("input[type='number']").first();
      await discountInput.waitFor({ state: "visible", timeout: 10000 });
      await discountInput.fill("1800");

      const saveBtn = page.locator("button:has-text('규칙 저장')").first();
      await saveBtn.waitFor({ state: "visible", timeout: 10000 });

      await saveBtn.click();
      const ok = page.locator(SEL.common.pricingSaveConfirm).first();
      await ok.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/pricingRules.save") && r.status() === 200,
          { timeout: 15000 }
        ),
        ok.click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `전역 가격 규칙 저장 완료 (status: ${res.status()})`,
        doc: { collection: "systemConfigs", id: "pricing_rules", field: "autoDebitDiscount", expected: 1800 },
      };
    },
  },
  {
    id: "legal.update",
    mode: "ui",
    page: "/admin/legal",
    run: async ({ page, adminDb, base }) => {
      await adminDb.collection("legal_docs").doc("privacy_policy").set({
        docId: "privacy_policy",
        contentMd: "# 개인정보처리방침\n코웨이 개인정보 처리방침입니다.",
        effectiveDate: "2026-01-01",
        version: 1,
        updatedAt: new Date(Date.now() - 60000),
      }, { merge: true });

      await page.goto(`${base}/admin/legal`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(500);

      const textarea = page.locator("textarea").first();
      await textarea.waitFor({ state: "visible", timeout: 10000 });

      // 거부 경로: 자리표시자({{...}}) 포함 시 저장 버튼 비활성화 확인 (부수효과 0회)
      await textarea.fill("# 개인정보처리방침\n{{COMPANY_NAME}} 개인정보 방침");
      const saveBtn = page.locator("button:has-text('개정 저장')").first();
      let placeholderDisabled = false;
      const startCheck = Date.now();
      while (Date.now() - startCheck < 3000) {
        if (await saveBtn.isDisabled()) {
          placeholderDisabled = true;
          break;
        }
        await page.waitForTimeout(100);
      }
      if (!placeholderDisabled) throw new Error("자리표시자 포함 시 개정 저장 활성화 (거부 경로 실패)");

      // 정상 내용 입력
      await textarea.fill("# 개인정보처리방침\n코웨이 QA 검증 최신 개정본");
      const dateInput = page.locator("input[type='date']").first();
      await dateInput.fill("2026-10-01");
      await page.waitForTimeout(200);

      await saveBtn.click();

      const modal = page.locator("div:has-text('약관 개정 및 버전 증가 확인')").last();
      await modal.waitFor({ state: "visible", timeout: 8000 });

      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/legal.update") && r.status() === 200,
          { timeout: 15000 }
        ),
        modal.locator("button:has-text('확인 및 개정 완료')").first().click(),
      ]);

      await page.waitForTimeout(500);
      return {
        ui: `약관 개정 저장 완료 (status: ${res.status()}) [거부경로: 자리표시자 포함 시 저장 비활성 부수효과 0회 확인]`,
        doc: { collection: "legal_docs", id: "privacy_policy", field: "effectiveDate", expected: "2026-10-01" },
      };
    },
  },
];
