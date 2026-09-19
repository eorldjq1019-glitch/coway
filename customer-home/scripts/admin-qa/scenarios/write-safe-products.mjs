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

      const saveBtn = form.locator("button[type='submit']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/products.upsert") && r.status() === 200,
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
      const row = page.locator("tr", { hasText: cProdId }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      const delBtn = row.locator("button:has(svg.lucide-trash-2)").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/products.delete") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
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
      const item = page.locator("div.border", { hasText: cCode }).first();
      await item.waitFor({ state: "visible", timeout: 10000 });
      const delBtn = item.locator("button:has(svg.lucide-trash-2)").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/pricingRules.specialCodes.delete") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
      ]);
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
      const card = page.locator("div:has-text('부하 임계치 관리')").first();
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
