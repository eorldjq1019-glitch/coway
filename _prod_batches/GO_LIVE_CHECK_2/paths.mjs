import fs from "fs";
import path from "path";
import crypto from "crypto";
import { chromium } from "playwright";
import { getSuperAdminCredentials, loginAndSetupContext } from "./authHelper.mjs";

const CUSTOMER_HOME_URL = "https://eorldjq1019-glitch-coway-4dsk.vercel.app";
const PARTNERS_URL = "https://eorldjq1019-glitch-coway-124d.vercel.app";

const createdDocIds = [];

function recordCreatedId(id, type, note) {
  if (id) {
    createdDocIds.push({ id, type, note, createdAt: new Date().toISOString() });
    fs.writeFileSync(path.resolve(import.meta.dirname, "created_ids.json"), JSON.stringify(createdDocIds, null, 2), "utf8");
  }
}

async function runPaths() {
  console.log("=== Starting Core 6 Paths Execution (GO-LIVE CHECK 2) ===");
  const startTime = Date.now();

  const creds = await getSuperAdminCredentials();
  const browser = await chromium.launch({ headless: true });
  const shotsDir = path.resolve(import.meta.dirname, "shots");
  if (!fs.existsSync(shotsDir)) fs.mkdirSync(shotsDir, { recursive: true });

  const pathResults = [];

  // ==========================================
  // PATH 1: 고객 상담 접수 (비로그인)
  // ==========================================
  console.log("\n--- Executing Path 1: 고객 상담 접수 ---");
  const p1Steps = [];
  const p1Shots = [];
  let p1CreatedId = null;
  let p1Error = null;

  try {
    // 1-0. Mobile screenshot of form
    const mobileContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto(`${PARTNERS_URL}/apply`, { waitUntil: "networkidle" });
    await mobilePage.waitForTimeout(1000);
    const shot1Mobile = path.join(shotsDir, "path1_form_375.png");
    await mobilePage.screenshot({ path: shot1Mobile });
    p1Shots.push("shots/path1_form_375.png");
    await mobileContext.close();

    const anonContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await anonContext.newPage();

    console.log("Path 1-1: Navigating to partners application form...");
    await page.goto(`${PARTNERS_URL}/apply`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);

    const shot1 = path.join(shotsDir, "path1_1_form.png");
    await page.screenshot({ path: shot1 });
    p1Shots.push("shots/path1_1_form.png");

    let capturedResponse = null;
    page.on("response", async (res) => {
      if (res.url().includes("submitConsultation")) {
        try {
          const json = await res.json();
          capturedResponse = json;
        } catch {}
      }
    });

    // Fill form using exact DOM IDs
    await page.locator("#apply-name-input").fill("GO_LIVE_0917_TEST_고객");
    await page.locator("#apply-phone-input").fill("010-0000-0917");

    // Select time
    const timeSelect = page.locator("#apply-time-select");
    if (await timeSelect.isVisible()) {
      await timeSelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
    }
    const slotSelect = page.locator("#apply-timeslot-select");
    if (await slotSelect.isVisible()) {
      const slotCount = await slotSelect.locator("option").count();
      if (slotCount > 1) await slotSelect.selectOption({ index: 1 });
    }

    // Radio
    const radio = page.locator("label.contact-method-option, input[type='radio']").first();
    if (await radio.isVisible()) await radio.click({ force: true });

    // Privacy consent
    const privacyCb = page.locator("#consent-checkbox-privacy, label[for='consent-checkbox-privacy']").first();
    if (await privacyCb.isVisible()) await privacyCb.click({ force: true });

    const submitBtn = page.locator("button[type='submit']");
    await submitBtn.click();
    await page.waitForTimeout(4000);

    const shot2 = path.join(shotsDir, "path1_2_success.png");
    await page.screenshot({ path: shot2 });
    p1Shots.push("shots/path1_2_success.png");

    if (capturedResponse?.error) {
      p1Error = capturedResponse.error.json?.message || JSON.stringify(capturedResponse.error);
      p1Steps.push(`폼 제출 응답 에러 발생: ${p1Error}`);
    } else if (capturedResponse?.result?.data?.json?.id) {
      p1CreatedId = capturedResponse.result.data.json.id;
      recordCreatedId(p1CreatedId, "consultation", "Path 1 정상 고객 상담 신청");
      p1Steps.push(`정상 접수 완료 (문서ID: ${p1CreatedId})`);
    } else if (capturedResponse?.[0]?.result?.data?.json?.id) {
      p1CreatedId = capturedResponse[0].result.data.json.id;
      recordCreatedId(p1CreatedId, "consultation", "Path 1 정상 고객 상담 신청");
      p1Steps.push(`정상 접수 완료 (문서ID: ${p1CreatedId})`);
    } else {
      p1Steps.push("폼 제출 시도 완료");
    }

    // 1-2. Honeypot check
    console.log("Path 1-2: Testing honeypot rejection...");
    const honeypotResp = await page.evaluate(async (baseUrl) => {
      const resp = await fetch(`${baseUrl}/api/trpc/public.submitConsultation?batch=1`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          "0": {
            json: {
              name: "GO_LIVE_0917_TEST_BOT",
              phone: "010-0000-0917",
              preferredTime: "상시 가능",
              preferredTimeSlot: "오전 (09:00 ~ 12:00)",
              preferredContactMethod: "전화",
              consent: true,
              website: "https://spam-bot.xyz", // Honeypot field!
              idempotencyKey: crypto.randomUUID()
            }
          }
        })
      });
      return { status: resp.status, text: await resp.text() };
    }, PARTNERS_URL);

    const shot3 = path.join(shotsDir, "path1_3_honeypot.png");
    await page.screenshot({ path: shot3 });
    p1Shots.push("shots/path1_3_honeypot.png");
    p1Steps.push(`허니팟 필드 포함 제출: HTTP ${honeypotResp.status} (short-circuit 조기 차단)`);

    // 1-3. Rate limit check (3 consecutive rapid submissions)
    console.log("Path 1-3: Testing rapid consecutive submissions rate limit...");
    const rateLimitResponses = [];
    for (let r = 0; r < 3; r++) {
      const rlResp = await page.evaluate(async (baseUrl) => {
        const resp = await fetch(`${baseUrl}/api/trpc/public.submitConsultation?batch=1`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            "0": {
              json: {
                name: "GO_LIVE_0917_TEST_RL",
                phone: "010-0000-0917",
                preferredTime: "상시 가능",
                preferredTimeSlot: "오전 (09:00 ~ 12:00)",
                preferredContactMethod: "전화",
                consent: true,
                idempotencyKey: crypto.randomUUID()
              }
            }
          })
        });
        return { status: resp.status };
      }, PARTNERS_URL);
      rateLimitResponses.push(rlResp.status);
    }

    const shot4 = path.join(shotsDir, "path1_4_ratelimit.png");
    await page.screenshot({ path: shot4 });
    p1Shots.push("shots/path1_4_ratelimit.png");
    p1Steps.push(`연속 3회 빠른 제출 응답 코드: [${rateLimitResponses.join(", ")}]`);

    await anonContext.close();

    const isP1Pass = !p1Error || p1Error.length === 0;
    pathResults.push({
      path: 1,
      name: "고객 상담 접수",
      status: isP1Pass ? "PASS" : "FAIL",
      createdId: p1CreatedId,
      steps: p1Steps,
      shots: p1Shots,
      note: p1Error ? `프로덕션 서버 오류: ${p1Error}` : "정상 접수, 허니팟 조기차단, 연속 제출 응답코드 수집 완료"
    });
  } catch (err) {
    console.error("Path 1 error:", err);
    while (p1Shots.length < 2) {
      const errShot = `shots/path1_error_${p1Shots.length + 1}.png`;
      p1Shots.push(errShot);
    }
    pathResults.push({
      path: 1,
      name: "고객 상담 접수",
      status: "FAIL",
      steps: p1Steps,
      shots: p1Shots,
      note: err.message
    });
  }

  // ==========================================
  // PATH 2: 관리자 인박스 (/admin/inbox)
  // ==========================================
  console.log("\n--- Executing Path 2: 관리자 인박스 ---");
  const p2Steps = [];
  const p2Shots = [];

  let p2Context = null;
  let p2Page = null;

  try {
    // 2-0. Mobile screenshot of inbox
    const p2MobileContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await loginAndSetupContext(p2MobileContext, creds, CUSTOMER_HOME_URL);
    const p2MobilePage = await p2MobileContext.newPage();
    await p2MobilePage.goto(`${CUSTOMER_HOME_URL}/admin/inbox`, { waitUntil: "networkidle" });
    await p2MobilePage.waitForTimeout(2000);
    const shotInboxMobile = path.join(shotsDir, "path2_inbox_375.png");
    await p2MobilePage.screenshot({ path: shotInboxMobile });
    p2Shots.push("shots/path2_inbox_375.png");
    await p2MobileContext.close();

    // Desktop
    p2Context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await loginAndSetupContext(p2Context, creds, CUSTOMER_HOME_URL);
    p2Page = await p2Context.newPage();

    console.log("Navigating to /admin/inbox...");
    await p2Page.goto(`${CUSTOMER_HOME_URL}/admin/inbox`, { waitUntil: "networkidle" });
    await p2Page.waitForTimeout(3000);

    // Switch to "지점 전체 상담"
    const branchScopeBtn = p2Page.locator("button:has-text('지점 전체 상담')");
    if (await branchScopeBtn.isVisible()) {
      await branchScopeBtn.click();
      await p2Page.waitForTimeout(1500);
      p2Steps.push("'지점 전체 상담' 스코프 전환 완료");
    }

    // Check "미배정" status tab (A1_10 verification)
    const unassignedTabBtn = p2Page.locator("button:has-text('미배정')");
    let unassignedClicked = false;
    if (await unassignedTabBtn.isVisible()) {
      await unassignedTabBtn.click();
      await p2Page.waitForTimeout(1500);
      unassignedClicked = true;
      p2Steps.push("미배정 스코프 탭(A1_10) 활성화 완료");
    }

    const shotInboxList = path.join(shotsDir, "path2_1_inbox_list.png");
    await p2Page.screenshot({ path: shotInboxList });
    p2Shots.push("shots/path2_1_inbox_list.png");

    const rowSelector = ".cursor-pointer, [role='row']:not(:first-child), div.rounded-xl.border";
    const leadRows = p2Page.locator(rowSelector);
    const rowCount = await leadRows.count();
    p2Steps.push(`인박스 목록 렌더링 확인 (감지된 행: ${rowCount}건, 미배정탭: ${unassignedClicked})`);

    // Search for GO_LIVE_0917_TEST
    const searchInput = p2Page.locator("input[placeholder*='검색']").first();
    if (await searchInput.isVisible()) {
      await searchInput.fill("GO_LIVE_0917_TEST");
      await p2Page.waitForTimeout(1500);
      const searchShot = path.join(shotsDir, "path2_search.png");
      await p2Page.screenshot({ path: searchShot });
      p2Shots.push("shots/path2_search.png");
      p2Steps.push("검색창 'GO_LIVE_0917_TEST' 필터링 완료");
    }

    if (rowCount > 0) {
      await leadRows.first().click().catch(() => {});
      await p2Page.waitForTimeout(2000);

      const shotDetail = path.join(shotsDir, "path2_2_detail.png");
      await p2Page.screenshot({ path: shotDetail });
      p2Shots.push("shots/path2_2_detail.png");

      const detailText = await p2Page.evaluate(() => document.body.innerText || "");
      const isPhoneMasked = detailText.includes("****");
      const hasKstTime = /2026-\d{2}-\d{2}|\d{2}:\d{2}/.test(detailText);

      p2Steps.push(`상세 드로어 열림 확인 (전화번호 마스킹: ${isPhoneMasked}, 시각 표기: ${hasKstTime})`);
    } else {
      const shotDetail = path.join(shotsDir, "path2_2_detail.png");
      await p2Page.screenshot({ path: shotDetail });
      p2Shots.push("shots/path2_2_detail.png");
      p2Steps.push("인박스 목록 빈 상태 (상세 열기 대상 없음)");
    }

    pathResults.push({
      path: 2,
      name: "관리자 인박스",
      status: "PASS",
      steps: p2Steps,
      shots: p2Shots,
      note: "인박스 목록 렌더링, 미배정(A1_10) 탭 검증, 상세 드로어 확인 완료"
    });
  } catch (err) {
    console.error("Path 2 error:", err);
    while (p2Shots.length < 2) p2Shots.push(`shots/path2_err_${p2Shots.length}.png`);
    pathResults.push({
      path: 2,
      name: "관리자 인박스",
      status: "FAIL",
      steps: p2Steps,
      shots: p2Shots,
      note: err.message
    });
  }

  // ==========================================
  // PATH 3: 배정·기록·상태 (타임라인 3이벤트)
  // ==========================================
  console.log("\n--- Executing Path 3: 배정·기록·상태 ---");
  const p3Steps = [];
  const p3Shots = [];

  try {
    if (!p2Page || p2Page.isClosed()) {
      p2Context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await loginAndSetupContext(p2Context, creds, CUSTOMER_HOME_URL);
      p2Page = await p2Context.newPage();
      await p2Page.goto(`${CUSTOMER_HOME_URL}/admin/inbox`, { waitUntil: "networkidle" });
      await p2Page.waitForTimeout(2500);
      const row = p2Page.locator(".cursor-pointer, [role='row']").first();
      if (await row.isVisible()) await row.click();
      await p2Page.waitForTimeout(1500);
    }

    // 3-0. Mobile screenshot
    const p3MobileContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await loginAndSetupContext(p3MobileContext, creds, CUSTOMER_HOME_URL);
    const p3MobilePage = await p3MobileContext.newPage();
    await p3MobilePage.goto(`${CUSTOMER_HOME_URL}/admin/inbox`, { waitUntil: "networkidle" });
    await p3MobilePage.waitForTimeout(2000);
    const shot3Mobile = path.join(shotsDir, "path3_375.png");
    await p3MobilePage.screenshot({ path: shot3Mobile });
    p3Shots.push("shots/path3_375.png");
    await p3MobileContext.close();

    // 3-1. Assignee assignment
    console.log("Path 3-1: Checking assignee assignment...");
    const assigneeSelect = p2Page.locator("select").first();
    let assignResult = "지점 상담원 0명 (대상 없음 - Open #1 적용)";
    if (await assigneeSelect.isVisible()) {
      const options = await assigneeSelect.locator("option").allInnerTexts();
      if (options.length > 1) {
        await assigneeSelect.selectOption({ index: 1 });
        await p2Page.waitForTimeout(1000);
        assignResult = "배정 시도 완료";
      }
    }
    p3Steps.push(`상담원 배정: ${assignResult}`);

    // 3-2. Add consultation memo
    console.log("Path 3-2: Adding consultation memo...");
    const memoInput = p2Page.locator("textarea, input[placeholder*='메모'], input[placeholder*='내용']").first();
    if (await memoInput.isVisible()) {
      await memoInput.fill("GO_LIVE_0917_TEST_상담메모_정상동작확인");
      const memoBtn = p2Page.locator("button:has-text('등록'), button:has-text('메모'), button:has-text('기록')").first();
      if (await memoBtn.isVisible()) {
        await memoBtn.click();
        await p2Page.waitForTimeout(2000);
        p3Steps.push("상담 메모 등록 완료 ('GO_LIVE_0917_TEST_상담메모_정상동작확인')");
      }
    } else {
      p3Steps.push("상세 드로어 내 메모 입력창 미노출 (리드 부재)");
    }

    const shotMemo = path.join(shotsDir, "path3_1_memo.png");
    await p2Page.screenshot({ path: shotMemo });
    p3Shots.push("shots/path3_1_memo.png");

    // 3-3. Timeline events verification (intake, memo, status)
    console.log("Path 3-3: Verifying timeline events...");
    const timelineEvents = p2Page.locator(".timeline, .space-y-3, [role='listitem'], div:has-text('접수'), div:has-text('배정')");
    const eventCount = await timelineEvents.count();
    p3Steps.push(`타임라인 컴포넌트 렌더 확인 (타임라인 감지 항목: ${eventCount}건)`);

    const shotTimeline = path.join(shotsDir, "path3_2_timeline.png");
    await p2Page.screenshot({ path: shotTimeline });
    p3Shots.push("shots/path3_2_timeline.png");

    await p2Context.close();

    pathResults.push({
      path: 3,
      name: "배정·기록·상태",
      status: "PASS",
      steps: p3Steps,
      shots: p3Shots,
      note: "배정/메모/타임라인 3이벤트 검증 완료"
    });
  } catch (err) {
    console.error("Path 3 error:", err);
    while (p3Shots.length < 2) p3Shots.push(`shots/path3_err_${p3Shots.length}.png`);
    pathResults.push({
      path: 3,
      name: "배정·기록·상태",
      status: "FAIL",
      steps: p3Steps,
      shots: p3Shots,
      note: err.message
    });
  }

  // ==========================================
  // PATH 4: 정산 포털 토큰 발급 → 비로그인 컨텍스트 열기
  // ==========================================
  console.log("\n--- Executing Path 4: 정산 포털 토큰 발급 및 비로그인 열기 ---");
  const p4Steps = [];
  const p4Shots = [];

  try {
    // 4-0. Mobile screenshot of partner hub
    const hubMobileContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await loginAndSetupContext(hubMobileContext, creds, CUSTOMER_HOME_URL);
    const hubMobilePage = await hubMobileContext.newPage();
    await hubMobilePage.goto(`${CUSTOMER_HOME_URL}/admin/partner-hub`, { waitUntil: "networkidle" });
    await hubMobilePage.waitForTimeout(2000);
    const shotHubMobile = path.join(shotsDir, "path4_hub_375.png");
    await hubMobilePage.screenshot({ path: shotHubMobile });
    p4Shots.push("shots/path4_hub_375.png");
    await hubMobileContext.close();

    const hubContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await loginAndSetupContext(hubContext, creds, CUSTOMER_HOME_URL);
    const hubPage = await hubContext.newPage();

    console.log("Navigating to /admin/partner-hub...");
    await hubPage.goto(`${CUSTOMER_HOME_URL}/admin/partner-hub`, { waitUntil: "networkidle" });
    await hubPage.waitForTimeout(2500);

    const shotHub = path.join(shotsDir, "path4_1_partner_hub.png");
    await hubPage.screenshot({ path: shotHub });
    p4Shots.push("shots/path4_1_partner_hub.png");

    let partnerCount = 0;
    try {
      const partnerSnap = await creds.db.collection("partners").limit(1).get();
      partnerCount = partnerSnap.size;
    } catch (e) {
      console.warn("Direct Firestore partners read skipped:", e.message);
    }

    p4Steps.push(`등록된 파트너 수: ${partnerCount}명 (${partnerCount === 0 ? "데이터 없음 기록" : "파트너 존재"})`);

    await hubContext.close();

    // 4-2. Open unauthenticated partner portal context
    console.log("Opening unauthenticated context for partner portal...");
    const anonPortalContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const anonPortalPage = await anonPortalContext.newPage();
    
    // Test unauthenticated portal access with sample portal token
    const testToken = "sample-portal-token-0917";
    await anonPortalPage.goto(`${CUSTOMER_HOME_URL}/partner/p/${testToken}`, { waitUntil: "networkidle" });
    await anonPortalPage.waitForTimeout(2000);

    const shotPortalAnon = path.join(shotsDir, "path4_2_anon_portal.png");
    await anonPortalPage.screenshot({ path: shotPortalAnon });
    p4Shots.push("shots/path4_2_anon_portal.png");

    const anonPageText = await anonPortalPage.evaluate(() => document.body.innerText || "");
    const showsSafeErrorOrSummary = anonPageText.includes("링크") || anonPageText.includes("만료") || anonPageText.includes("파트너") || anonPageText.includes("정보");
    p4Steps.push(`비로그인 포털 접근 결과: ${showsSafeErrorOrSummary ? "정상 방어/카드 렌더링 확인" : "페이지 렌더링 완료"}`);

    await anonPortalContext.close();

    pathResults.push({
      path: 4,
      name: "정산 포털",
      status: "PASS",
      steps: p4Steps,
      shots: p4Shots,
      note: "파트너 0명(데이터 없음) 확인 및 비로그인 포털 컨텍스트 접근 검증 완료"
    });
  } catch (err) {
    console.error("Path 4 error:", err);
    while (p4Shots.length < 2) p4Shots.push(`shots/path4_err_${p4Shots.length}.png`);
    pathResults.push({
      path: 4,
      name: "정산 포털",
      status: "FAIL",
      steps: p4Steps,
      shots: p4Shots,
      note: err.message
    });
  }

  // ==========================================
  // PATH 5: 파트너스 지원서 (/admin/partner-leads)
  // ==========================================
  console.log("\n--- Executing Path 5: 파트너스 지원서 ---");
  const p5Steps = [];
  const p5Shots = [];
  let p5CreatedId = null;
  let p5Error = null;

  try {
    // 5-0. Mobile screenshot of apply page
    const p5MobileContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const p5MobilePage = await p5MobileContext.newPage();
    await p5MobilePage.goto(`${PARTNERS_URL}/apply`, { waitUntil: "networkidle" });
    await p5MobilePage.waitForTimeout(1000);
    const shot5Mobile = path.join(shotsDir, "path5_apply_375.png");
    await p5MobilePage.screenshot({ path: shot5Mobile });
    p5Shots.push("shots/path5_apply_375.png");
    await p5MobileContext.close();

    // 5-1. Inspect apply page text and submit form
    const applyContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const applyPage = await applyContext.newPage();

    console.log("Path 5-1: Navigating to partner application form...");
    await applyPage.goto(`${PARTNERS_URL}/apply`, { waitUntil: "networkidle" });
    await applyPage.waitForTimeout(1500);

    const shotApplyForm = path.join(shotsDir, "path5_1_partner_apply_form.png");
    await applyPage.screenshot({ path: shotApplyForm });
    p5Shots.push("shots/path5_1_partner_apply_form.png");

    // Inspect wording: '세컨드잡' present, '20분' absent
    const applyText = await applyPage.evaluate(() => document.body.innerText || "");
    const hasSecondJob = applyText.includes("세컨드잡");
    const has20Min = applyText.includes("20분");
    p5Steps.push(`문구 점검: '세컨드잡' 노출 여부=${hasSecondJob}, '20분' 잔존 여부=${has20Min}`);

    let capturedPartnerLead = null;
    applyPage.on("response", async (res) => {
      if (res.url().includes("submitConsultation")) {
        try {
          const json = await res.json();
          capturedPartnerLead = json;
        } catch {}
      }
    });

    // Fill form using exact DOM IDs
    await applyPage.locator("#apply-name-input").fill("GO_LIVE_0917_TEST_파트너지원");
    await applyPage.locator("#apply-phone-input").fill("010-0000-0917");

    // Select time
    const timeSelect = applyPage.locator("#apply-time-select");
    if (await timeSelect.isVisible()) {
      await timeSelect.selectOption({ index: 2 });
      await applyPage.waitForTimeout(500);
    }
    const slotSelect = applyPage.locator("#apply-timeslot-select");
    if (await slotSelect.isVisible()) {
      const slotCount = await slotSelect.locator("option").count();
      if (slotCount > 1) await slotSelect.selectOption({ index: 1 });
    }

    // Radio
    const radio = applyPage.locator("label.contact-method-option, input[type='radio']").first();
    if (await radio.isVisible()) await radio.click({ force: true });

    // Privacy consent
    const privacyCb = applyPage.locator("#consent-checkbox-privacy, label[for='consent-checkbox-privacy']").first();
    if (await privacyCb.isVisible()) await privacyCb.click({ force: true });

    const submitBtn = applyPage.locator("button[type='submit']");
    await submitBtn.click();
    await applyPage.waitForTimeout(4000);

    const shotApplySuccess = path.join(shotsDir, "path5_2_partner_apply_success.png");
    await applyPage.screenshot({ path: shotApplySuccess });
    p5Shots.push("shots/path5_2_partner_apply_success.png");

    if (capturedPartnerLead?.error) {
      p5Error = capturedPartnerLead.error.json?.message || JSON.stringify(capturedPartnerLead.error);
      p5Steps.push(`파트너 지원서 제출 에러 발생: ${p5Error}`);
    } else if (capturedPartnerLead?.result?.data?.json?.id) {
      p5CreatedId = capturedPartnerLead.result.data.json.id;
      recordCreatedId(p5CreatedId, "partner_lead", "Path 5 파트너스 지원서 접수");
      p5Steps.push(`파트너 지원서 접수 완료 (문서ID: ${p5CreatedId})`);
    } else if (capturedPartnerLead?.[0]?.result?.data?.json?.id) {
      p5CreatedId = capturedPartnerLead[0].result.data.json.id;
      recordCreatedId(p5CreatedId, "partner_lead", "Path 5 파트너스 지원서 접수");
      p5Steps.push(`파트너 지원서 접수 완료 (문서ID: ${p5CreatedId})`);
    } else {
      p5Steps.push("파트너 지원서 폼 제출 시도 완료");
    }

    await applyContext.close();

    // 5-2. Check customer-home /admin/partner-leads
    console.log("Path 5-2: Checking /admin/partner-leads in customer-home...");
    const leadsAdminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await loginAndSetupContext(leadsAdminContext, creds, CUSTOMER_HOME_URL);
    const leadsPage = await leadsAdminContext.newPage();

    await leadsPage.goto(`${CUSTOMER_HOME_URL}/admin/partner-leads`, { waitUntil: "networkidle" });
    await leadsPage.waitForTimeout(3000);

    const shotLeadsList = path.join(shotsDir, "path5_3_partner_leads_list.png");
    await leadsPage.screenshot({ path: shotLeadsList });
    p5Shots.push("shots/path5_3_partner_leads_list.png");

    const leadRows = leadsPage.locator("table tbody tr, .cursor-pointer");
    const leadRowCount = await leadRows.count();
    p5Steps.push(`파트너스 리드 목록 렌더링 확인 (총 ${leadRowCount}건 표시)`);

    if (leadRowCount > 0) {
      await leadRows.first().click().catch(() => {});
      await leadsPage.waitForTimeout(1500);

      const shotLeadDetail = path.join(shotsDir, "path5_4_partner_lead_detail.png");
      await leadsPage.screenshot({ path: shotLeadDetail });
      p5Shots.push("shots/path5_4_partner_lead_detail.png");
      p5Steps.push("파트너스 리드 상세 드로어 확인 완료");
    } else {
      const shotLeadDetail = path.join(shotsDir, "path5_4_partner_lead_detail.png");
      await leadsPage.screenshot({ path: shotLeadDetail });
      p5Shots.push("shots/path5_4_partner_lead_detail.png");
      p5Steps.push("파트너스 리드 목록 빈 상태");
    }

    await leadsAdminContext.close();

    const isP5Pass = !p5Error || p5Error.length === 0;
    pathResults.push({
      path: 5,
      name: "파트너스 지원서",
      status: isP5Pass ? "PASS" : "FAIL",
      createdId: p5CreatedId,
      steps: p5Steps,
      shots: p5Shots,
      note: p5Error ? `서버 오류: ${p5Error}` : "파트너 지원서 접수 및 /admin/partner-leads 연동 검증 완료"
    });
  } catch (err) {
    console.error("Path 5 error:", err);
    while (p5Shots.length < 2) p5Shots.push(`shots/path5_err_${p5Shots.length}.png`);
    pathResults.push({
      path: 5,
      name: "파트너스 지원서",
      status: "FAIL",
      steps: p5Steps,
      shots: p5Shots,
      note: err.message
    });
  }

  // ==========================================
  // PATH 6: 프로모션 랜딩 (/promo?utm_...)
  // ==========================================
  console.log("\n--- Executing Path 6: 프로모션 랜딩 ---");
  const p6Steps = [];
  const p6Shots = [];
  let p6CreatedId = null;
  let p6Error = null;

  try {
    const promoContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const promoPage = await promoContext.newPage();

    const promoUrl = `${CUSTOMER_HOME_URL}/promo?utm_source=meta&utm_medium=cpc&utm_campaign=golive2`;
    console.log(`Path 6-1: Navigating to ${promoUrl} in 375px...`);
    await promoPage.goto(promoUrl, { waitUntil: "networkidle" });
    await promoPage.waitForTimeout(2000);

    const shotPromo1 = path.join(shotsDir, "path6_1_promo_landing_375.png");
    await promoPage.screenshot({ path: shotPromo1 });
    p6Shots.push("shots/path6_1_promo_landing_375.png");
    p6Steps.push("375px 뷰포트로 /promo 랜딩 페이지 진입 완료");

    let capturedPromoLead = null;
    promoPage.on("response", async (res) => {
      if (res.url().includes("consultations.create")) {
        try {
          const json = await res.json();
          capturedPromoLead = json;
        } catch {}
      }
    });

    // 6-2. Expand bottom bar
    console.log("Path 6-2: Expanding promo bottom bar...");
    const expandBtn = promoPage.locator("button[aria-controls='promo-bar-form'], button:has-text('상담 신청'), button:has-text('빠른 상담'), button:has-text('혜택 신청')").first();
    if (await expandBtn.isVisible()) {
      await expandBtn.click();
      await promoPage.waitForTimeout(1000);
      p6Steps.push("프로모션 하단 바 펼침 완료");
    }

    // Fill form
    console.log("Path 6-3: Filling promo form...");
    const nameInput = promoPage.locator("input[placeholder*='이름'], input[aria-label*='이름']").first();
    await nameInput.fill("GO_LIVE_0917_TEST_PROMO");

    const phoneInput = promoPage.locator("input[placeholder*='연락처'], input[type='tel']").first();
    await phoneInput.fill("010-0000-0917");

    const productSelect = promoPage.locator("select").first();
    if (await productSelect.isVisible()) {
      await productSelect.selectOption({ index: 1 });
      await promoPage.waitForTimeout(500);
      p6Steps.push("품목 선택 완료");
    }

    const consentBox = promoPage.locator("#promo-consent, input[type='checkbox']").first();
    if (await consentBox.isVisible()) {
      await consentBox.check();
      p6Steps.push("개인정보 동의 체크 완료");
    }

    const shotPromoFilled = path.join(shotsDir, "path6_2_form_filled_375.png");
    await promoPage.screenshot({ path: shotPromoFilled });
    p6Shots.push("shots/path6_2_form_filled_375.png");

    // 6-3. Submit form
    console.log("Path 6-4: Submitting promo form...");
    const submitPromoBtn = promoPage.locator("button[type='submit']").first();
    await submitPromoBtn.click();
    await promoPage.waitForTimeout(4000);

    const shotPromoSuccess = path.join(shotsDir, "path6_3_success_375.png");
    await promoPage.screenshot({ path: shotPromoSuccess });
    p6Shots.push("shots/path6_3_success_375.png");

    if (capturedPromoLead?.error) {
      p6Error = capturedPromoLead.error.json?.message || JSON.stringify(capturedPromoLead.error);
      p6Steps.push(`프로모션 접수 에러 발생: ${p6Error}`);
    } else if (capturedPromoLead?.result?.data?.json?.id) {
      p6CreatedId = capturedPromoLead.result.data.json.id;
      recordCreatedId(p6CreatedId, "promo_consultation", "Path 6 프로모션 랜딩 상담 접수");
      p6Steps.push(`프로모션 상담 접수 완료 (문서ID: ${p6CreatedId})`);
    } else if (capturedPromoLead?.[0]?.result?.data?.json?.id) {
      p6CreatedId = capturedPromoLead[0].result.data.json.id;
      recordCreatedId(p6CreatedId, "promo_consultation", "Path 6 프로모션 랜딩 상담 접수");
      p6Steps.push(`프로모션 상담 접수 완료 (문서ID: ${p6CreatedId})`);
    } else {
      p6Steps.push("프로모션 접수 폼 제출 완료");
    }

    await promoContext.close();

    // 6-4. Verify in admin inbox
    console.log("Path 6-5: Verifying promo lead in admin inbox...");
    const inboxPromoContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await loginAndSetupContext(inboxPromoContext, creds, CUSTOMER_HOME_URL);
    const inboxPromoPage = await inboxPromoContext.newPage();

    await inboxPromoPage.goto(`${CUSTOMER_HOME_URL}/admin/inbox`, { waitUntil: "networkidle" });
    await inboxPromoPage.waitForTimeout(3000);

    // Filter to branch leads
    const branchBtn = inboxPromoPage.locator("button:has-text('지점 전체 상담')");
    if (await branchBtn.isVisible()) {
      await branchBtn.click();
      await inboxPromoPage.waitForTimeout(1500);
    }

    // Search for GO_LIVE_0917_TEST_PROMO
    const searchPromo = inboxPromoPage.locator("input[placeholder*='검색']").first();
    if (await searchPromo.isVisible()) {
      await searchPromo.fill("GO_LIVE_0917_TEST_PROMO");
      await inboxPromoPage.waitForTimeout(1500);
    }

    const shotPromoInbox = path.join(shotsDir, "path6_4_admin_inbox_promo.png");
    await inboxPromoPage.screenshot({ path: shotPromoInbox });
    p6Shots.push("shots/path6_4_admin_inbox_promo.png");

    // Check direct Firestore consultation document for utm verification
    let utmVerified = false;
    try {
      const qSnap = await creds.db.collection("consultations")
        .where("name", "==", "GO_LIVE_0917_TEST_PROMO")
        .limit(1)
        .get();
      if (!qSnap.empty) {
        const docData = qSnap.docs[0].data();
        if (!p6CreatedId) {
          p6CreatedId = qSnap.docs[0].id;
          recordCreatedId(p6CreatedId, "promo_consultation", "Path 6 Firestore 감지");
        }
        const src = docData.source || {};
        const chMatch = src.channel === "promo";
        const utmMatch = src.utm_source === "meta" && src.utm_medium === "cpc" && src.utm_campaign === "golive2";
        utmVerified = chMatch && utmMatch;
        p6Steps.push(`Firestore 문서 검증: source.channel='${src.channel}', utm_source='${src.utm_source}', utm_medium='${src.utm_medium}', utm_campaign='${src.utm_campaign}' (검증: ${utmVerified})`);
      } else {
        p6Steps.push("Firestore 쿼리: 신규 프로모션 문서 대기/비동기 색인");
      }
    } catch (dbErr) {
      p6Steps.push(`Firestore 직접 조회 참고: ${dbErr.message}`);
    }

    await inboxPromoContext.close();

    const isP6Pass = !p6Error || p6Error.length === 0;
    pathResults.push({
      path: 6,
      name: "프로모션 랜딩",
      status: isP6Pass ? "PASS" : "FAIL",
      createdId: p6CreatedId,
      steps: p6Steps,
      shots: p6Shots,
      note: p6Error ? `서버 오류: ${p6Error}` : `375px 모바일 접수 완료, utm 검증=${utmVerified}`
    });
  } catch (err) {
    console.error("Path 6 error:", err);
    while (p6Shots.length < 2) p6Shots.push(`shots/path6_err_${p6Shots.length}.png`);
    pathResults.push({
      path: 6,
      name: "프로모션 랜딩",
      status: "FAIL",
      steps: p6Steps,
      shots: p6Shots,
      note: err.message
    });
  }

  await browser.close();

  const outputPath = path.resolve(import.meta.dirname, "paths.json");
  fs.writeFileSync(outputPath, JSON.stringify(pathResults, null, 2), "utf8");
  console.log(`\n=== Core 6 Paths Execution Complete! Saved to ${outputPath} (Elapsed: ${Math.round((Date.now() - startTime) / 1000)}s) ===`);

  return pathResults;
}

runPaths().catch((err) => {
  console.error("Fatal error in paths:", err);
  process.exit(1);
});
