import { SEL } from "../selectors.mjs";

async function seedLaneAgent(adminDb) {
  if (!adminDb) return;
  await adminDb.collection("users").doc("qa-lane-agent").set(
    {
      openId: "qa-lane-agent",
      name: "QA상담원",
      email: "qa-lane-agent@coway-2026.local",
      role: "agent",
      branchId: null,
      workStatus: "active",
      createdAt: new Date(),
    },
    { merge: true }
  );
}

export default [
  {
    id: "admin.updateUserName",
    mode: "ui",
    page: "/admin/approvals",
    run: async ({ page, adminDb, base }) => {
      await seedLaneAgent(adminDb);
      await page.goto(`${base}/admin/approvals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      const targetCards = page.locator(".admin-user-card-wrapper").filter({
        has: page.locator(".admin-role-badge.role-agent, .role-manager"),
      });
      await targetCards.first().waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      if ((await targetCards.count()) === 0) {
        throw new Error("No agent or manager user card found on /admin/approvals");
      }
      const qaCard = targetCards.filter({ hasText: "QA상담원" });
      await qaCard.first().waitFor({ state: "visible", timeout: 3000 }).catch(() => {});
      const card = (await qaCard.count()) > 0 ? qaCard.first() : targetCards.first();
      const editBtn = card.locator(SEL["/admin/approvals"].nameEditBtn).first();
      await editBtn.waitFor({ state: "visible", timeout: 10000 });
      await editBtn.click();
      const input = card.locator(SEL["/admin/approvals"].nameInput).first();
      await input.waitFor({ state: "visible", timeout: 5000 });
      await input.fill("QA_관리자명");
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/admin.updateUserName") && r.status() === 200,
          { timeout: 15000 }
        ),
        card.locator(SEL["/admin/approvals"].nameSaveBtn).first().click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("users").where("name", "==", "QA_관리자명").limit(1).get();
      const docId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `이름 수정 완료 (status: ${res.status()})`,
        doc: { collection: "users", id: docId, field: "name", expected: "QA_관리자명" },
      };
    },
  },
  {
    id: "admin.setUserBranch",
    mode: "ui",
    page: "/admin/approvals",
    run: async ({ page, adminDb, base }) => {
      await seedLaneAgent(adminDb);
      await page.goto(`${base}/admin/approvals`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      const targetCards = page.locator(".admin-user-card-wrapper").filter({
        has: page.locator(".admin-role-badge.role-agent, .role-manager"),
      });
      await targetCards.first().waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      if ((await targetCards.count()) === 0) {
        throw new Error("No agent or manager user card found on /admin/approvals");
      }
      const qaCard = targetCards.filter({ hasText: "QA상담원" });
      await qaCard.first().waitFor({ state: "visible", timeout: 3000 }).catch(() => {});
      const card = (await qaCard.count()) > 0 ? qaCard.first() : targetCards.first();
      const sel = card.locator(SEL["/admin/approvals"].branchSelect).first();
      await sel.waitFor({ state: "visible", timeout: 10000 });
      const options = await sel.locator("option").all();
      let targetVal = "gangnam";
      if (options.length > 1) {
        targetVal = (await options[1].getAttribute("value")) || "gangnam";
      }
      await sel.selectOption(targetVal);
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/admin.setUserBranch") && r.status() === 200,
          { timeout: 15000 }
        ),
        card.locator(SEL["/admin/approvals"].branchApplyBtn).first().click(),
      ]);
      await page.waitForTimeout(500);
      const snap = await adminDb.collection("users").where("branchId", "==", targetVal).limit(1).get();
      const docId = snap.empty ? "none" : snap.docs[0].id;
      return {
        ui: `지점 배정 완료 (status: ${res.status()})`,
        doc: { collection: "users", id: docId, field: "branchId", expected: targetVal },
      };
    },
  },
  {
    id: "admin.revokeSession",
    mode: "ui",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      const uid = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      const sid = "QA_SESSION_01";
      await adminDb.collection("users").doc(uid).collection("sessions").doc(sid).set({
        id: sid,
        ua: "Mozilla/5.0 QA Web Browser",
        revoked: false,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
      const uSnap = await adminDb.collection("users").where("openId", "==", uid).limit(1).get();
      if (!uSnap.empty && uSnap.docs[0].id !== uid) {
        await adminDb.collection("users").doc(uSnap.docs[0].id).collection("sessions").doc(sid).set({
          id: sid,
          ua: "Mozilla/5.0 QA Web Browser",
          revoked: false,
          createdAt: new Date(),
          lastActiveAt: new Date(),
        });
      }
      await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const btn = page.locator("button[title='내 세션 관리'], button:has-text('내 세션')").first();
      await btn.waitFor({ state: "visible", timeout: 10000 });
      await btn.click();
      const revokeBtn = page.locator("button:has-text('종료')").first();
      await revokeBtn.waitFor({ state: "visible", timeout: 10000 });
      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("/api/trpc/admin.revokeSession") && r.status() === 200,
          { timeout: 15000 }
        ),
        revokeBtn.click(),
      ]);
      await page.waitForTimeout(500);
      return {
        ui: `기기 세션 종료 완료 (status: ${res.status()})`,
        doc: { collection: `users/${uid}/sessions`, id: sid, field: "revoked", expected: true },
      };
    },
  },
];
