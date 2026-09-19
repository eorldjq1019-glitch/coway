import { trpcCall } from "../trpc-client.mjs";

export default [
  {
    id: "admin.registerProfile",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const uid = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      const res = await trpcCall(page, "admin.registerProfile", {
        name: "QA_프로필",
        phone: "010-9999-8888",
        requestedRole: "agent",
      });
      const uSnap = await adminDb.collection("users").where("openId", "==", uid).limit(1).get();
      const targetDocId = uSnap.empty ? uid : uSnap.docs[0].id;
      return {
        ui: res?.result?.data ? "프로필 등록 성공" : "응답 수신",
        doc: { collection: "users", id: targetDocId, field: "name", expected: "QA_프로필" },
      };
    },
  },
  {
    id: "admin.setOnboardingDone",
    mode: "api",
    page: "/admin",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded", timeout: 20000 });
      const uid = process.env.GO_LIVE_CHECK_UID || "fAC9aM6kIbaqdgUIDtFOPI8rdDh1";
      await adminDb.collection("users").doc(uid).set({ openId: uid, role: "president" }, { merge: true });
      const res = await trpcCall(page, "admin.setOnboardingDone", {});
      return {
        ui: res?.result ? "온보딩 완료 처리" : "호출 완료",
        doc: { collection: "users", id: uid, field: "onboardingDone", expected: true },
      };
    },
  },
];
