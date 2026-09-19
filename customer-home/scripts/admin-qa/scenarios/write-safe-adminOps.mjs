import { SEL } from "../selectors.mjs";

let cOrgId = "none";
let cTagId = "none";

export default [
  {
    id: "adminOps.createOrganizationUnit",
    mode: "ui",
    page: "/admin/branches",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/branches`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const nameInp = page.locator(".branch-form input[placeholder*='강남지점'], .branch-form input").first();
      await nameInp.waitFor({ state: "visible", timeout: 10000 });
      await nameInp.fill("QA_지점_01");
      const codeInp = page.locator(".branch-form input[placeholder*='BR_GN']").first();
      await codeInp.waitFor({ state: "visible", timeout: 5000 });
      await codeInp.fill("QA_B01");
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/adminOps.createOrganizationUnit") && r.status() === 200,
          { timeout: 15000 }
        ),
        page.locator(".branch-form button[type='submit']").first().click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("organizationUnits").where("code", "==", "QA_B01").limit(1).get();
      cOrgId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `조직 등록 완료 (status: ${res.status()})`,
        doc: { collection: "organizationUnits", id: cOrgId, field: "name", expected: "QA_지점_01" },
      };
    },
  },
  {
    id: "adminOps.updateOrganizationUnit",
    mode: "ui",
    page: "/admin/branches",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/branches`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const node = page.locator(".branch-tree-node", { hasText: "QA_B01" }).first();
      await node.waitFor({ state: "visible", timeout: 10000 });
      const editBtn = node.locator("button[title='수정']").first();
      await editBtn.click();
      const editInput = page.locator(".branch-edit-row input[placeholder='조직명']").first();
      await editInput.waitFor({ state: "visible", timeout: 5000 });
      await editInput.fill("QA_지점_수정");
      const saveBtn = page.locator(".branch-edit-row button.branch-btn-primary").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/adminOps.updateOrganizationUnit") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `조직 수정 완료 (status: ${res.status()})`,
        doc: { collection: "organizationUnits", id: cOrgId, field: "name", expected: "QA_지점_수정" },
      };
    },
  },
  {
    id: "adminOps.deleteOrganizationUnit",
    mode: "ui",
    page: "/admin/branches",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/branches`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const node = page.locator(".branch-tree-node", { hasText: "QA_B01" }).first();
      await node.waitFor({ state: "visible", timeout: 10000 });
      const delBtn = node.locator("button[title='삭제']").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/adminOps.deleteOrganizationUnit") && r.status() === 200,
          { timeout: 15000 }
        ),
        delBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `조직 삭제 완료 (status: ${res.status()})`,
        doc: { collection: "organizationUnits", id: cOrgId, field: "name", expected: "__absent__" },
      };
    },
  },
  {
    id: "adminOps.createTag",
    mode: "ui",
    page: "/admin/tags",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/tags`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const lbl = page.locator(SEL["/admin/tags"].labelInput).first();
      await lbl.waitFor({ state: "visible", timeout: 10000 });
      await lbl.fill("QA_태그_01");
      await page.locator(SEL["/admin/tags"].slugInput).first().fill("qa-tag-01");
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/adminOps.createTag") && r.status() === 200,
          { timeout: 15000 }
        ),
        page.locator(SEL["/admin/tags"].createBtn).first().click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("catalogTags").where("slug", "==", "qa-tag-01").limit(1).get();
      cTagId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `태그 등록 완료 (status: ${res.status()})`,
        doc: { collection: "catalogTags", id: cTagId, field: "label", expected: "QA_태그_01" },
      };
    },
  },
  {
    id: "adminOps.updateTag",
    mode: "ui",
    page: "/admin/tags",
    run: async ({ page, base }) => {
      await page.goto(`${base}/admin/tags`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const tagRow = page.locator(".admin-tag-row", { hasText: "qa-tag-01" }).first();
      await tagRow.waitFor({ state: "visible", timeout: 10000 });
      const toggleBtn = tagRow.locator("button").first();
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/adminOps.updateTag") && r.status() === 200,
          { timeout: 15000 }
        ),
        toggleBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `태그 비활성화 완료 (status: ${res.status()})`,
        doc: { collection: "catalogTags", id: cTagId, field: "active", expected: 0 },
      };
    },
  },
];
