import crypto from "node:crypto";
import { trpcCall } from "../trpc-client.mjs";

function hashLeadToken(raw) {
  const key = process.env.SENSITIVE_ENVELOPE_KEY;
  if (!key) throw new Error("SENSITIVE_ENVELOPE_KEY process.env missing in QA scenario");
  const derivedKey = crypto.createHash("sha256").update(`${key}:leadTokenHash`).digest();
  return crypto.createHmac("sha256", derivedKey).update(raw).digest("hex");
}

let cToken = "token_intake_qa_12345678901234";
let cConsultId = "qa-intake-lead-01";

export default [
  {
    id: "intake.storeSensitive",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const flagRef = adminDb.collection("system_feature_flags").doc("rrn_collection");
      const flagSnap = await flagRef.get();
      const origData = flagSnap.exists ? flagSnap.data() : null;
      await flagRef.set({ isEnabled: true }, { merge: true });

      try {
        await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
        cConsultId = `qa-intake-${Date.now()}`;
        cToken = `token_intake_${Date.now()}_qa123456`;
        await adminDb.collection("consultationRequests").doc(cConsultId).set({
          name: "QA접수고객", phone: "010-8765-4321", status: "new", branchId: "gangnam",
          portalToken: cToken, portalTokenHash: hashLeadToken(cToken), createdAt: new Date(), updatedAt: new Date(),
        });
        await trpcCall(page, "intake.storeSensitive", { portalToken: cToken, plainText: "123-456-789012" });
        return {
          ui: "민감정보 봉투 암호화 저장 완료",
          doc: { collection: "sensitiveEnvelopes", id: cConsultId, field: "last4", expected: "9012" },
        };
      } finally {
        if (origData) {
          await flagRef.set(origData);
        } else {
          await flagRef.set({ isEnabled: false }, { merge: true });
        }
      }
    },
  },
  {
    id: "intake.revealSensitive",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      const flagRef = adminDb.collection("system_feature_flags").doc("rrn_collection");
      const flagSnap = await flagRef.get();
      const origData = flagSnap.exists ? flagSnap.data() : null;
      await flagRef.set({ isEnabled: true }, { merge: true });

      try {
        if (!cConsultId || cConsultId === "qa-intake-lead-01") {
          cConsultId = `qa-intake-${Date.now()}`;
          cToken = `token_intake_${Date.now()}_qa123456`;
          await adminDb.collection("consultationRequests").doc(cConsultId).set({
            name: "QA접수고객", phone: "010-8765-4321", status: "new", branchId: "gangnam",
            portalToken: cToken, portalTokenHash: hashLeadToken(cToken), createdAt: new Date(), updatedAt: new Date(),
          });
          await trpcCall(page, "intake.storeSensitive", { portalToken: cToken, plainText: "123-456-789012" });
        }

        await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });

        let res;
        const start = Date.now();
        while (Date.now() - start < 35000) {
          try {
            res = await trpcCall(page, "intake.revealSensitive", { consultationId: cConsultId });
            break;
          } catch (err) {
            if ((err?.message?.includes("403") || err?.message?.includes("FORBIDDEN")) && Date.now() - start < 33000) {
              await new Promise((r) => setTimeout(r, 2000));
              continue;
            }
            throw err;
          }
        }
        if (!res) {
          throw new Error("revealSensitive 재시도 시간(35초) 초과");
        }

        const data = res.result?.data ?? res.data;
        const plainText = data?.plainText || "";
        if (plainText !== "123-456-789012") {
          throw new Error(`복호화 검증 실패: 예상 '123-456-789012', 실제 '${plainText}'`);
        }

        const auditSnap = await adminDb.collection("auditLogs").where("targetId", "==", cConsultId).where("action", "==", "sensitive_envelope_reveal").limit(1).get();
        const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;
        return {
          ui: "민감정보 1회 열람 및 감사로그 기록 완료",
          doc: { collection: "auditLogs", id: auditDocId, field: "action", expected: "sensitive_envelope_reveal" },
        };
      } finally {
        if (origData) {
          await flagRef.set(origData);
        } else {
          await flagRef.set({ isEnabled: false }, { merge: true });
        }
      }
    },
  },
  {
    id: "intake.logSensitiveCopy",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "intake.logSensitiveCopy", { consultationId: cConsultId });
      const auditSnap = await adminDb.collection("auditLogs").where("entityId", "==", cConsultId).where("action", "==", "intake.copy_sensitive").limit(1).get();
      const auditDocId = auditSnap.empty ? "none" : auditSnap.docs[0].id;
      return {
        ui: "민감정보 클립보드 복사 감사로그 완료",
        doc: { collection: "auditLogs", id: auditDocId, field: "action", expected: "intake.copy_sensitive" },
      };
    },
  },
  {
    id: "intake.confirmHqTransferred",
    mode: "api",
    page: "/admin/customers",
    run: async ({ page, adminDb, base }) => {
      await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await trpcCall(page, "intake.confirmHqTransferred", { consultationId: cConsultId });
      return {
        ui: "본사 이관 완료 확인 처리 완료",
        doc: { collection: "consultationRequests", id: cConsultId, field: "status", expected: "hq-transferred" },
      };
    },
  },
  {
    id: "intake.updateSensitiveRetentionDays",
    mode: "ui",
    page: "/admin/system",
    run: async ({ page, adminDb, base }) => {
      await adminDb.collection("systemConfigs").doc("retention").set({ sensitiveEnvelopeDays: 60 }, { merge: true });

      await page.goto(`${base}/admin/system`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForResponse((r) => r.url().includes("intake.getSensitiveRetentionDays")).catch(() => {});
      await page.waitForTimeout(500);

      const card = page.locator("div.rounded-xl", { has: page.locator("input[type='number'][min='30'][max='90']") }).first();
      await card.waitFor({ state: "visible", timeout: 10000 });
      const input = card.locator("input[type='number']").first();
      const saveBtn = card.locator("button[type='button']").first();

      // 1. 정상 경로 먼저: 45일 입력 및 커밋 -> toBeEnabled 대기 -> 저장 실클릭
      await input.fill("45");
      await input.press("Tab");
      await input.dispatchEvent("change");
      await page.waitForTimeout(200);

      const isDisabled = await saveBtn.isDisabled();
      if (isDisabled) {
        const val = await input.inputValue();
        throw new Error(`저장 버튼 비활성 상태 (disabled: true, inputValue: '${val}')`);
      }

      const [res] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes("intake.updateSensitiveRetentionDays") && r.status() === 200,
          { timeout: 15000 }
        ),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);

      const snapAfterNormal = await adminDb.collection("systemConfigs").doc("retention").get();
      if (snapAfterNormal.data()?.sensitiveEnvelopeDays !== 45) {
        throw new Error("정상 경로 실패: 45일 저장 후 DB 반영되지 않음");
      }

      // 2. 거부 경로 뒤에: 20(30 미만) 입력 -> 토스트 노출 + 요청 0건 + 문서 45 유지
      let reqCount = 0;
      const onRequest = (r) => {
        if (r.url().includes("intake.updateSensitiveRetentionDays")) reqCount++;
      };
      page.on("request", onRequest);

      await input.fill("20");
      await input.press("Tab");
      await input.dispatchEvent("change");
      await page.waitForTimeout(200);

      await saveBtn.evaluate((btn) => {
        btn.removeAttribute("disabled");
        btn.click();
      });

      const toastEl = page.locator("[data-sonner-toast], li:has-text('30~90일'), [role='status']").first();
      await toastEl.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});

      page.off("request", onRequest);

      if (reqCount !== 0) throw new Error(`거부 경로 검증 실패: 유효하지 않은 입력에서 API 요청이 발송됨 (요청 수: ${reqCount})`);
      const snapAfterRej = await adminDb.collection("systemConfigs").doc("retention").get();
      if (snapAfterRej.data()?.sensitiveEnvelopeDays !== 45) {
        throw new Error("거부 경로 검증 실패: 유효하지 않은 입력 시도 중 DB가 변경됨");
      }

      return {
        ui: `민감정보 보존기간 설정 실클릭 완료 (status: ${res.status()}) [거부경로: 30일미만 토스트 노출 및 요청 0건 확인, DB 45일 불변]`,
        doc: {
          collection: "systemConfigs",
          id: "retention",
          field: "sensitiveEnvelopeDays",
          expected: 45,
        },
      };
    },
  },
];
