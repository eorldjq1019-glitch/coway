import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { login } from "./auth.mjs";
import { wrapPageGoto } from "./adminBase.mjs";
import { trpcCall } from "./trpc-client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");

// 1. 프로덕션 URL 하드코딩 (PLAN.md 필수 안전장치 1)
const PROD_BASE = "https://eorldjq1019-glitch-coway-4dsk.vercel.app";
const PREFIX = "QA_20260919_";

import { createRequire } from "node:module";

function loadPlaywright() {
  try {
    return createRequire(path.join(APP_DIR, "package.json"))("playwright");
  } catch {}
  try {
    return createRequire(path.join(APP_DIR, "..", "package.json"))("playwright");
  } catch {}
  try {
    return createRequire(import.meta.url)("playwright");
  } catch {}
  throw new Error("Unable to resolve playwright");
}

function getAppEnv() {
  const envPath = path.join(APP_DIR, ".env");
  if (!fs.existsSync(envPath)) throw new Error(".env file not found");
  const raw = fs.readFileSync(envPath, "utf8");
  return Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => {
        const i = l.indexOf("=");
        let v = l.slice(i + 1).trim();
        if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) {
          v = v.slice(1, -1);
        }
        return [l.slice(0, i), v];
      })
  );
}

export async function runProdA1() {
  // 3. 에뮬레이터 환경변수 검사 (PLAN.md 필수 안전장치 3)
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    console.error("❌ 실수로 에뮬레이터 환경변수가 남아있음 — unset 후 재실행");
    process.exit(1);
  }

  // 4. firebase-admin 초기화 (PLAN.md 필수 안전장치 4)
  const env = getAppEnv();
  const rawKey = env.FIREBASE_SERVICE_ACCOUNT_KEY || env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawKey) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON missing in .env");
  }

  let sa;
  try {
    sa = JSON.parse(rawKey.startsWith("{") ? rawKey : Buffer.from(rawKey, "base64").toString("utf8"));
  } catch (e) {
    throw new Error(`Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON: ${e.message}`);
  }

  const existingApp = getApps().find((a) => a.name === "prod-a1-admin");
  const adminApp = existingApp || initializeApp({
    credential: cert(sa),
    projectId: env.FIREBASE_PROJECT_ID || sa.project_id || "coway-2026",
  }, "prod-a1-admin");
  const adminDb = getFirestore(adminApp);

  // 5. Playwright 시작 & 사장님 승인 GO_LIVE_CHECK_UID 로그인 (PLAN.md 필수 안전장치 5)
  console.log(`[prod-a1] Launching browser for production: ${PROD_BASE}`);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  wrapPageGoto(page);
  page.on("dialog", (d) => d.accept().catch(() => {}));

  console.log("[prod-a1] Logging in with GO_LIVE_CHECK_UID...");
  const authInfo = await login(page, PROD_BASE);
  console.log(`[prod-a1] Logged in successfully: uid=${authInfo.uid}`);

  const results = [];
  let qaOpenId = null;
  let qaOrgId = null;
  let qaTagId = null;
  let qaHeroId = null;
  let qaCardId = null;

  async function executeStep(id, fn) {
    process.stdout.write(`[prod-a1] [${id}] executing... `);
    try {
      const detail = await fn();
      results.push({ id, status: "PASS", detail: detail || "OK" });
      console.log(`PASS (${detail || "OK"})`);
    } catch (err) {
      const errMsg = err?.message || String(err);
      results.push({ id, status: "FAIL", detail: errMsg });
      console.log(`FAIL (${errMsg})`);
    }
  }

  try {
    // 1. admin.registerProfile (QA pending 유저 생성)
    await executeStep("1. admin.registerProfile", async () => {
      qaOpenId = `qa_user_${Date.now()}`;
      await adminDb.collection("users").doc(qaOpenId).set({
        openId: qaOpenId,
        name: "QA_20260919_01",
        phone: "010-9999-0001",
        role: "pending",
        requestedRole: "agent",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const checkSnap = await adminDb.collection("users").doc(qaOpenId).get();
      if (!checkSnap.exists) throw new Error("QA user doc creation in Firestore failed");
      return `created pending QA user openId=${qaOpenId}`;
    });

    // 2. admin.updateUserName (QA pending 유저 대상 이름 수정 및 사장님 승인 계정으로 거절 처리)
    await executeStep("2. admin.updateUserName", async () => {
      if (!qaOpenId) throw new Error("Step 1 failed, cannot run Step 2");
      const res = await trpcCall(page, "admin.updateUserName", {
        openId: qaOpenId,
        name: "QA_20260919_02",
      });
      // 1번 뒤처리: admin.setUserRole로 가입 거절 상태로 원복 (PLAN.md 지시사항)
      await trpcCall(page, "admin.setUserRole", {
        openId: qaOpenId,
        role: "rejected",
      });
      return `updated name to QA_20260919_02 and set role to rejected`;
    });

    // 3. adminOps.createOrganizationUnit
    await executeStep("3. adminOps.createOrganizationUnit", async () => {
      const res = await trpcCall(page, "adminOps.createOrganizationUnit", {
        name: "QA_20260919_03",
        code: "QA2026091903",
        unitType: "branch",
        parentId: null,
      });
      qaOrgId = res?.result?.data?.id || null;
      if (!qaOrgId) {
        const snap = await adminDb.collection("organizationUnits").where("code", "==", "QA2026091903").limit(1).get();
        if (!snap.empty) qaOrgId = snap.docs[0].id;
      }
      return `created org id=${qaOrgId}`;
    });

    // 4. adminOps.updateOrganizationUnit
    await executeStep("4. adminOps.updateOrganizationUnit", async () => {
      if (!qaOrgId) throw new Error("Step 3 org ID missing");
      await trpcCall(page, "adminOps.updateOrganizationUnit", {
        id: qaOrgId,
        name: "QA_20260919_04_EDIT",
        code: "QA2026091904ED",
      });
      return `updated org id=${qaOrgId} to QA_20260919_04_EDIT`;
    });

    // 5. adminOps.deleteOrganizationUnit
    await executeStep("5. adminOps.deleteOrganizationUnit", async () => {
      if (!qaOrgId) throw new Error("Step 3/4 org ID missing");
      await trpcCall(page, "adminOps.deleteOrganizationUnit", {
        id: qaOrgId,
      });
      return `deleted org id=${qaOrgId}`;
    });

    // 6. adminOps.createTag
    await executeStep("6. adminOps.createTag", async () => {
      const res = await trpcCall(page, "adminOps.createTag", {
        label: "QA_20260919_06",
        slug: "qa-20260919-06",
      });
      qaTagId = res?.result?.data?.id || null;
      if (!qaTagId) {
        const snap = await adminDb.collection("catalogTags").where("slug", "==", "qa-20260919-06").limit(1).get();
        if (!snap.empty) qaTagId = snap.docs[0].id;
      }
      return `created tag id=${qaTagId}`;
    });

    // 7. adminOps.updateTag (비활성화 및 삭제 원복)
    await executeStep("7. adminOps.updateTag", async () => {
      if (!qaTagId) throw new Error("Step 6 tag ID missing");
      await trpcCall(page, "adminOps.updateTag", {
        id: qaTagId,
        active: 0,
      });
      // 되돌리기 정리: Firestore 문서 삭제
      await adminDb.collection("catalogTags").doc(qaTagId).delete();
      return `updated tag id=${qaTagId} active=0 and cleaned doc`;
    });

    // 8. leadSearch.saveFilter
    let qaFilterId = "QA_20260919_08";
    await executeStep("8. leadSearch.saveFilter", async () => {
      const res = await trpcCall(page, "leadSearch.saveFilter", {
        name: "QA_20260919_08",
        criteria: { search: "QA_TEST", status: "new" },
      });
      if (res?.result?.data?.filterId) {
        qaFilterId = res.result.data.filterId;
      }
      return `saved filter id=${qaFilterId}`;
    });

    // 9. leadSearch.deleteFilter
    await executeStep("9. leadSearch.deleteFilter", async () => {
      await trpcCall(page, "leadSearch.deleteFilter", {
        filterId: qaFilterId,
      });
      return `deleted filter id=${qaFilterId}`;
    });

    // 10. partnerAdmin.upsertHeroSlide
    await executeStep("10. partnerAdmin.upsertHeroSlide", async () => {
      const res = await trpcCall(page, "partnerAdmin.upsertHeroSlide", {
        imageUrl: "https://example.com/qa-hero.webp",
        alt: "QA_20260919_10",
        eyebrow: "QA",
        headline: "QA_20260919_10",
        order: 999,
        enabled: false,
      });
      qaHeroId = res?.result?.data?.id || null;
      if (!qaHeroId) {
        const snap = await adminDb.collection("partnerHeroSlides").where("headline", "==", "QA_20260919_10").limit(1).get();
        if (!snap.empty) qaHeroId = snap.docs[0].id;
      }
      return `created hero slide id=${qaHeroId}`;
    });

    // 11. partnerAdmin.deleteHeroSlide
    await executeStep("11. partnerAdmin.deleteHeroSlide", async () => {
      if (!qaHeroId) throw new Error("Step 10 hero slide ID missing");
      await trpcCall(page, "partnerAdmin.deleteHeroSlide", {
        id: qaHeroId,
      });
      return `deleted hero slide id=${qaHeroId}`;
    });

    // 12. partnerAdmin.upsertCareerCard
    await executeStep("12. partnerAdmin.upsertCareerCard", async () => {
      const res = await trpcCall(page, "partnerAdmin.upsertCareerCard", {
        imageUrl: "https://example.com/qa-career.webp",
        title: "QA_20260919_12",
        tag: "QA",
        story: "QA 검증 스토리",
        order: 999,
        enabled: false,
      });
      qaCardId = res?.result?.data?.id || null;
      if (!qaCardId) {
        const snap = await adminDb.collection("partnerCareerCards").where("title", "==", "QA_20260919_12").limit(1).get();
        if (!snap.empty) qaCardId = snap.docs[0].id;
      }
      return `created career card id=${qaCardId}`;
    });

    // 13. partnerAdmin.deleteCareerCard
    await executeStep("13. partnerAdmin.deleteCareerCard", async () => {
      if (!qaCardId) throw new Error("Step 12 career card ID missing");
      await trpcCall(page, "partnerAdmin.deleteCareerCard", {
        id: qaCardId,
      });
      return `deleted career card id=${qaCardId}`;
    });

    // 14. pricingRules.specialCodes.create
    await executeStep("14. pricingRules.specialCodes.create", async () => {
      await trpcCall(page, "pricingRules.specialCodes.create", {
        code: "QA_20260919_14",
        label: "QA_20260919_14_LABEL",
        channel: "special",
        validFrom: "2026-01-01",
        validTo: "2099-12-31",
        active: true,
      });
      return `created special code QA_20260919_14`;
    });

    // 15. pricingRules.specialCodes.delete
    await executeStep("15. pricingRules.specialCodes.delete", async () => {
      await trpcCall(page, "pricingRules.specialCodes.delete", {
        code: "QA_20260919_14",
      });
      return `deleted special code QA_20260919_14`;
    });

    // 16. products.upsert
    await executeStep("16. products.upsert", async () => {
      await trpcCall(page, "products.upsert", {
        id: "QA_20260919_16",
        name: "QA_20260919_16_PROD",
        category: "정수기",
        model: "QA-MODEL-01",
        image: "/images/placeholder.webp",
        visible: false,
        status: "draft",
        sceneId: "living_room",
        specs: ["스펙1", "스펙2"],
        monthlyFee: 0,
        sortOrder: 999,
      });
      return `created draft product QA_20260919_16`;
    });

    // 17. products.delete
    await executeStep("17. products.delete", async () => {
      await trpcCall(page, "products.delete", {
        id: "QA_20260919_16",
      });
      return `deleted product QA_20260919_16`;
    });

  } finally {
    await browser.close().catch(() => {});
  }

  // 17건 결과 표 출력
  console.log("\n=======================================================");
  console.log("       PROD A1 17 MUTATIONS EXECUTION RESULTS          ");
  console.log("=======================================================");
  console.table(results);

  // 1번 QA 유저 삭제 정리 (PLAN.md 필수: users 컬렉션 직접 삭제)
  if (qaOpenId) {
    try {
      console.log(`[prod-a1] Cleaning up QA user doc users/${qaOpenId}...`);
      await adminDb.collection("users").doc(qaOpenId).delete();
      console.log(`[prod-a1] ✅ QA user doc users/${qaOpenId} deleted successfully.`);
    } catch (e) {
      console.warn(`[prod-a1] ⚠️ Failed to delete QA user doc users/${qaOpenId}: ${e.message}`);
    }
  }

  // 남은 문서 확인 모드로 prod-cleanup.mjs 자식 프로세스 실행 (PLAN.md 필수)
  console.log("\n[prod-a1] Checking remaining documents via prod-cleanup.mjs (list mode):");
  try {
    const cleanupScript = path.join(__dirname, "prod-cleanup.mjs");
    const cleanupOutput = execFileSync(
      process.execPath,
      [cleanupScript, "--prefix", PREFIX.slice(0, -1)],
      { encoding: "utf8", cwd: APP_DIR }
    );
    console.log(cleanupOutput);
  } catch (err) {
    console.error("[prod-a1] Failed to run prod-cleanup.mjs:", err.message);
  }
}

export function main() {
  const args = process.argv.slice(2);
  const hasLive = args.includes("--live");
  const hasUnderstand = args.includes("--i-understand-this-is-production");

  // 2. 이중 확인 플래그 가드 (PLAN.md 필수 안전장치 2)
  if (!hasLive || !hasUnderstand) {
    console.log("================================================================");
    console.log("⚠️ [prod-a1-run] PRODUCTION RUN GUARD ACTIVE");
    console.log("================================================================");
    console.log("이 스크립트는 실제 프로덕션 서버에 17건의 A1 관리자 mutation을");
    console.log(`순서대로 실행하고 즉시 원복/삭제합니다.`);
    console.log(`대상 URL: ${PROD_BASE}`);
    console.log(`데이터 접두사: ${PREFIX}`);
    console.log("");
    console.log("실제 프로덕션 실행을 위해서는 아래 두 플래그를 동시에 지정해야 합니다:");
    console.log("  node scripts/admin-qa/prod-a1-run.mjs --live --i-understand-this-is-production");
    console.log("");
    console.log("인자가 없으므로 안전 가드가 정상 동작하여 실제 실행 없이 종료합니다.");
    console.log("================================================================");
    process.exit(0);
  }

  runProdA1().catch((err) => {
    console.error("❌ [prod-a1-run] Fatal execution error:", err);
    process.exit(1);
  });
}

const isDirectEntry = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectEntry) {
  main();
}
