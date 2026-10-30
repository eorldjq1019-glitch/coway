import { SEL } from "../selectors.mjs";

let cHeroId = "none";
let cCardId = "none";

export default [
  {
    id: "partnerAdmin.updateSettings",
    mode: "ui",
    page: "/admin/partner-settings",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/partner-settings`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const saveBtn = page.locator(SEL["/admin/partner-settings"].saveBtn).first();
      await saveBtn.waitFor({ state: "visible", timeout: 10000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/partnerAdmin.updateSettings") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `파트너 설정 갱신 (status: ${res.status()})`,
        doc: { collection: "siteSettings", id: "recruitingClaims", field: "settingKey", expected: "recruitingClaims" },
      };
    },
  },
  {
    id: "partnerAdmin.upsertHeroSlide",
    mode: "ui",
    page: "/admin/partner-frontend",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-frontend`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const legacySummary = page.locator("summary:has-text('예전 홈 자료')").first();
      await legacySummary.waitFor({ state: "visible", timeout: 10000 });
      await legacySummary.click();
      const imgInp = page.locator("input[placeholder*='https:// 또는 파일 업로드']").first();
      await imgInp.waitFor({ state: "visible", timeout: 10000 });
      await imgInp.fill("https://example.com/slide.jpg");
      await page.locator(SEL["/admin/partner-frontend"].slideHeadlineInput).first().fill("QA 슬라이드");

      const checkbox = page.locator("input[type='checkbox']").first();
      if (await checkbox.isChecked()) {
        await checkbox.uncheck();
      }

      const saveBtn = page.locator(SEL["/admin/partner-frontend"].slideSaveBtn).first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/partnerAdmin.upsertHeroSlide") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("partnerHeroSlides").where("headline", "==", "QA 슬라이드").limit(1).get();
      cHeroId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `히어로 슬라이드 등록 (status: ${res.status()})`,
        doc: { collection: "partnerHeroSlides", id: cHeroId, field: "enabled", expected: false },
      };
    },
  },
  {
    id: "partnerAdmin.deleteHeroSlide",
    mode: "ui",
    page: "/admin/partner-frontend",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/partner-frontend`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const legacySummary = page.locator("summary:has-text('예전 홈 자료')").first();
      await legacySummary.waitFor({ state: "visible", timeout: 10000 });
      await legacySummary.click();
      const article = page.locator("article", { hasText: "QA 슬라이드" }).first();
      await article.waitFor({ state: "visible", timeout: 15000 });
      const delBtn = article.locator("button").last();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/partnerAdmin.deleteHeroSlide") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `히어로 슬라이드 삭제 (status: ${res.status()})`,
        doc: { collection: "partnerHeroSlides", id: cHeroId, field: "headline", expected: "__absent__" },
      };
    },
  },
  {
    id: "partnerAdmin.upsertCareerCard",
    mode: "ui",
    page: "/admin/partner-frontend",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/partner-frontend`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const legacySummary = page.locator("summary:has-text('예전 홈 자료')").first();
      await legacySummary.waitFor({ state: "visible", timeout: 10000 });
      await legacySummary.click();
      const tabBtn = page.locator("button:has-text('커리어 카드')").first();
      await tabBtn.waitFor({ state: "visible", timeout: 10000 });
      await tabBtn.click();
      const imgInp = page.locator(".partner-card-form input[placeholder*='https://']").first();
      await imgInp.waitFor({ state: "visible", timeout: 10000 });
      await imgInp.fill("https://example.com/card.jpg");
      await page.locator(".partner-card-form input[placeholder*='김미영'], .partner-card-form input[placeholder*='타이틀']").first().fill("QA 커리어");

      const saveBtn = page.locator(".partner-card-form button[type='submit']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/partnerAdmin.upsertCareerCard") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("partnerCareerCards").where("title", "==", "QA 커리어").limit(1).get();
      cCardId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `커리어 카드 등록 (status: ${res.status()})`,
        doc: { collection: "partnerCareerCards", id: cCardId, field: "title", expected: "QA 커리어" },
      };
    },
  },
  {
    id: "partnerAdmin.deleteCareerCard",
    mode: "ui",
    page: "/admin/partner-frontend",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/partner-frontend`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const legacySummary = page.locator("summary:has-text('예전 홈 자료')").first();
      await legacySummary.waitFor({ state: "visible", timeout: 10000 });
      await legacySummary.click();
      const tabBtn = page.locator("button:has-text('커리어 카드')").first();
      await tabBtn.waitFor({ state: "visible", timeout: 10000 });
      await tabBtn.click();
      const item = page.locator(".partner-preview-item", { hasText: "QA 커리어" }).first();
      await item.waitFor({ state: "visible", timeout: 15000 });
      const delBtn = item.locator("button").last();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/partnerAdmin.deleteCareerCard") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `커리어 카드 삭제 (status: ${res.status()})`,
        doc: { collection: "partnerCareerCards", id: cCardId, field: "title", expected: "__absent__" },
      };
    },
  },
];
