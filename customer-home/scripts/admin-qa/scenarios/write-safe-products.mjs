import { SEL } from "../selectors.mjs";

const cProdId = "qa_prod_99";
const cCode = "QA_SP_CODE_01";

export default [
  {
    id: "products.upsert",
    mode: "ui",
    page: "/admin/products",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const addBtn = page.locator(SEL["/admin/products"].addProductBtn).first();
      await addBtn.waitFor({ state: "visible", timeout: 10000 });
      await addBtn.click();

      const form = page.locator("form.admin-product-form").first();
      await form.waitFor({ state: "visible", timeout: 10000 });

      const idInp = form.locator("input[placeholder*='icon-water-purifier']").first();
      await idInp.waitFor({ state: "visible", timeout: 5000 });
      await idInp.fill(cProdId);

      const nameInp = form.locator("input[placeholder*='아이콘 정수기 2']").first();
      await nameInp.fill("QA 테스트 제품");

      const modelInp = form.locator("input[placeholder*='Coway Water Care']").first();
      await modelInp.fill("CHP-QA99");

      const imgInp = form.locator(".url-manual-input input, input[placeholder*='assets']").first();
      await imgInp.fill("/assets/test-product.png");

      const priceTabBtn = form.locator("button[type='button']", { hasText: "가격표" }).first();
      await priceTabBtn.waitFor({ state: "visible", timeout: 5000 });
      await priceTabBtn.click();

      const feeInp = form.locator("input[type='number'][placeholder*='요금 입력']").first();
      await feeInp.waitFor({ state: "visible", timeout: 5000 });
      await feeInp.fill("29900");

      const saveBtn = form.locator("button[type='submit']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("products.upsert") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `제품 등록 완료 (status: ${res.status()})`,
        doc: { collection: "products", id: cProdId, field: "name", expected: "QA 테스트 제품" },
      };
    },
  },
  {
    id: "products.delete",
    mode: "ui",
    page: "/admin/products",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const visSelect = page.locator("select.admin-filter-select:has(option[value='all'])").first();
      if (await visSelect.isVisible()) {
        await visSelect.selectOption("all");
      }
      const searchInp = page.locator(".search-box input, input[placeholder*='검색']").first();
      await searchInp.waitFor({ state: "visible", timeout: 10000 });
      await searchInp.fill("QA 테스트 제품");
      await page.waitForTimeout(500);

      const rows = page.locator("table.admin-product-table tbody tr", { hasText: "QA 테스트 제품" });
      try {
        await rows.first().waitFor({ state: "visible", timeout: 10000 });
      } catch (err) {
        const count = await rows.count();
        throw new Error(`[products.delete] row not visible (count=${count}): ${err.message}`);
      }

      let count = await rows.count();
      let targetRow = rows.first();
      if (count > 1) {
        const exactRows = page.locator("table.admin-product-table tbody tr", { hasText: cProdId });
        const exactCount = await exactRows.count();
        if (exactCount === 1) {
          targetRow = exactRows.first();
          count = 1;
        }
      }

      if (count !== 1) {
        const texts = [];
        for (let i = 0; i < count; i++) {
          texts.push(await rows.nth(i).innerText().catch(() => ""));
        }
        throw new Error(`[products.delete] expected 1 row, got ${count}: ${texts.join(" | ")}`);
      }

      const delBtn = targetRow.locator(".table-actions button").nth(1);
      await delBtn.waitFor({ state: "visible", timeout: 5000 });

      await delBtn.click();
      const ok = page.locator(SEL.common.confirmOk).first();
      await ok.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("products.delete") && r.status() === 200,
          { timeout: 15000 }
        ),
        ok.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `제품 삭제 완료 (status: ${res.status()})`,
        doc: { collection: "products", id: cProdId, field: "name", expected: "__absent__" },
      };
    },
  },
  {
    id: "pricingRules.specialCodes.create",
    mode: "ui",
    page: "/admin/pricing-rules",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const codeInp = page.locator(SEL["/admin/pricing-rules"].codeCodeInput).first();
      await codeInp.waitFor({ state: "visible", timeout: 10000 });
      await codeInp.fill(cCode);
      await page.locator(SEL["/admin/pricing-rules"].codeLabelInput).first().fill("QA 특판 코드");
      const addBtn = page.locator(SEL["/admin/pricing-rules"].codeCreateBtn).first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/pricingRules.specialCodes.create") && r.status() === 200,
          { timeout: 15000 }
        ),
        addBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `특판 코드 생성 완료 (status: ${res.status()})`,
        doc: { collection: "special_codes", id: cCode, field: "label", expected: "QA 특판 코드" },
      };
    },
  },
  {
    id: "pricingRules.specialCodes.delete",
    mode: "ui",
    page: "/admin/pricing-rules",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/pricing-rules`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const item = page.locator("div.flex.items-center.justify-between", { hasText: cCode }).first();
      await item.waitFor({ state: "visible", timeout: 10000 });
      const delBtn = item.locator("button.text-destructive").first();
      await delBtn.waitFor({ state: "visible", timeout: 5000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("specialCodes.delete") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
      ]);
      await item.waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(500);
      return {
        ui: `특판 코드 삭제 완료 (status: ${res.status()})`,
        doc: { collection: "special_codes", id: cCode, field: "label", expected: "__absent__" },
      };
    },
  },
  {
    id: "systemConfigs.updateScaleThresholds",
    mode: "ui",
    page: "/admin/system",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/system`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const card = page.locator("div:has(input#errorsWarn)").first();
      await card.waitFor({ state: "visible", timeout: 10000 });
      const saveBtn = card.locator("form button[type='submit']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/systemConfigs.updateScaleThresholds") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `임계치 설정 갱신 완료 (status: ${res.status()})`,
        doc: { collection: "systemConfigs", id: "scaleThresholds", field: "errorsWarn", expected: 3000 },
      };
    },
  },
];
