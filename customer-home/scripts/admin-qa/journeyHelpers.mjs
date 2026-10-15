import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const DEFAULT_COMMISSION_TABLE = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "contract", minCount: 16, perUnitKrw: 250000, label: "16건이상" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "기본 소개" },
];

export function uniquePhone(seed) {
  let num;
  if (seed !== undefined && seed !== null) {
    const hash = crypto.createHash("sha256").update(String(seed)).digest("hex");
    const intVal = parseInt(hash.slice(0, 8), 16) % 10000000;
    num = String(intVal).padStart(7, "0");
  } else {
    num = String(crypto.randomInt(0, 10000000)).padStart(7, "0");
  }
  return `010-9${num.slice(0, 3)}-${num.slice(3, 7)}`;
}

export function uniqueContractNo() {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(12);
  let res = "";
  for (let i = 0; i < 12; i++) res += chars[bytes[i] % chars.length];
  return res;
}

export function kstToday(now = new Date()) {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function kstYearMonth(now = new Date()) {
  return kstToday(now).slice(0, 7);
}

export function readEnvValue(name, envText) {
  if (!name || !envText) return null;
  const match = envText.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)$`, "m"));
  if (!match) return null;
  let val = match[1].trim();
  if (val.startsWith('"')) {
    const end = val.indexOf('"', 1);
    if (end !== -1) return val.slice(1, end);
  } else if (val.startsWith("'")) {
    const end = val.indexOf("'", 1);
    if (end !== -1) return val.slice(1, end);
  } else {
    const hash = val.indexOf("#");
    if (hash !== -1) val = val.slice(0, hash).trim();
  }
  return val;
}

export async function findConsultationByPhone(adminDb, phone, maxTries = 15, minCreatedAt = null) {
  const envText = fs.existsSync(path.join(APP_DIR, ".env")) ? fs.readFileSync(path.join(APP_DIR, ".env"), "utf8") : "";
  const key = process.env.SENSITIVE_ENVELOPE_KEY || readEnvValue("SENSITIVE_ENVELOPE_KEY", envText);
  let pHash = null;
  if (key) {
    const derivedKey = crypto.createHash("sha256").update(`${key}:phoneHash`).digest();
    const norm = phone.replace(/[^0-9]/g, "");
    pHash = crypto.createHmac("sha256", derivedKey).update(norm).digest("hex");
  }

  for (let i = 0; i < maxTries; i++) {
    if (pHash) {
      const snap = await adminDb.collection("consultationRequests").where("phoneHash", "==", pHash).limit(1).get();
      if (!snap.empty) {
        const doc = snap.docs[0];
        return { id: doc.id, ...doc.data() };
      }
    }
    const snapPlain = await adminDb.collection("consultationRequests").where("phone", "==", phone).limit(1).get();
    if (!snapPlain.empty) {
      const doc = snapPlain.docs[0];
      return { id: doc.id, ...doc.data() };
    }
    if (minCreatedAt) {
      const snapRecent = await adminDb.collection("consultationRequests")
        .where("source", "==", "partner_application")
        .limit(10)
        .get();
      if (!snapRecent.empty) {
        const docs = snapRecent.docs.map((d) => ({ id: d.id, ...d.data() }));
        docs.sort((a, b) => {
          const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt ?? 0).getTime();
          const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt ?? 0).getTime();
          return tB - tA;
        });
        const latest = docs[0];
        const latestT = latest.createdAt?.toDate ? latest.createdAt.toDate().getTime() : new Date(latest.createdAt ?? 0).getTime();
        if (latestT >= minCreatedAt.getTime() - 5000) {
          return latest;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

export async function ensureAdminOrigin(page, base) {
  if (!page || !base) return;
  const currentUrl = page.url ? page.url() : "";
  let currentOrigin = "";
  try {
    currentOrigin = new URL(currentUrl).origin;
  } catch {}
  let baseOrigin = "";
  try {
    baseOrigin = new URL(base).origin;
  } catch {}

  if (currentOrigin !== baseOrigin) {
    await page.goto(base + "/admin", { waitUntil: "domcontentloaded", timeout: 20000 });
  }
}

export async function fillAndSubmitApply(page, name, phone) {
  const p = await page.context().newPage();
  try {
    await p.goto("http://localhost:3021/apply", { waitUntil: "domcontentloaded", timeout: 20000 });
    const nameInput = p.locator("#apply-name-input");
    await nameInput.waitFor({ state: "visible", timeout: 10000 });
    await nameInput.fill(name);
    await p.locator("#apply-phone-input").fill(phone);

    // 희망 시간 선택 후 세부 시간대 활성화 대기 후 선택
    await p.locator("#apply-time-select").selectOption({ index: 1 });
    await p.waitForFunction(() => {
      const el = document.getElementById("apply-timeslot-select");
      return el && !el.disabled;
    }, null, { timeout: 5000 });
    await p.locator("#apply-timeslot-select").selectOption({ index: 1 });

    // 선호 연락 방법 첫 번째 radio .check({ force: true })
    const firstRadio = p.locator("input[type=radio][name=preferredContactMethod]").first();
    await firstRadio.check({ force: true });
    const isRadioChecked = await firstRadio.isChecked();
    if (!isRadioChecked) {
      throw new Error("선호 연락 방법 라디오 버튼 체크 실패");
    }

    // 필수 약관 전체 동의 체크
    const consentCheckbox = p.locator('input[aria-label="약관 전체 동의"]').first();
    await consentCheckbox.check({ force: true });

    // 제출 버튼 활성화 확인
    await p.waitForFunction(() => {
      const btn = document.querySelector("button.apply-submit");
      return btn && !btn.disabled;
    }, null, { timeout: 5000 }).catch(async () => {
      const errText = await p.locator(".field-error").allInnerTexts().catch(() => []);
      throw new Error(`제출 버튼 활성화 실패 (field-errors: ${errText.join(", ")})`);
    });

    // 제출 클릭 및 submitConsultation 응답 대기
    let responseObj = null;
    const waitResponsePromise = p.waitForResponse(
      (r) => r.url().includes("submitConsultation"),
      { timeout: 15000 }
    ).then((r) => { responseObj = r; return r; }).catch(() => null);

    await p.locator("button.apply-submit").click({ force: true });
    const res = await waitResponsePromise;

    if (!res) {
      const errTexts = await p.locator(".field-error").allInnerTexts().catch(() => []);
      const isBtnDisabled = await p.locator("button.apply-submit").isDisabled().catch(() => false);
      throw new Error(`submitConsultation 응답 없음. (disabled: ${isBtnDisabled}, field-errors: ${errTexts.join(" | ") || "none"})`);
    }

    const status = res.status();
    let bodyText = "";
    try {
      bodyText = (await res.text()).slice(0, 300);
    } catch {}

    await p.waitForTimeout(1000);
    return { status, bodyPreview: bodyText };
  } finally {
    await p.close();
  }
}

export async function submitQuickConsult(p, name, phone) {
  const form = p.locator("form:has(#quick-consent)");
  await form.scrollIntoViewIfNeeded();

  const nameInput = form.locator('input[type="text"]').first();
  await nameInput.waitFor({ state: "visible", timeout: 10000 });
  await nameInput.fill(name);

  const phoneInput = form.locator('input[type="tel"]');
  await phoneInput.fill(phone);

  const consentCheckbox = form.locator("#quick-consent");
  await consentCheckbox.check({ force: true });

  let responseObj = null;
  const waitResponsePromise = p.waitForResponse(
    (r) => r.url().includes("consultations.create"),
    { timeout: 15000 }
  ).then((r) => { responseObj = r; return r; }).catch(() => null);

  const submitBtn = form.locator('button[type="submit"]');
  await submitBtn.click({ force: true });

  const res = await waitResponsePromise;
  if (!res) {
    let formText = "";
    try {
      formText = (await form.innerText()).slice(0, 300);
    } catch {}
    throw new Error(`consultations.create 응답 없음. 폼 내용: ${formText}`);
  }

  const status = res.status();
  let bodyText = "";
  try {
    bodyText = (await res.text()).slice(0, 300);
  } catch {}

  if (status !== 200) {
    throw new Error(`consultations.create 실패 status ${status}: ${bodyText}`);
  }

  // 성공 화면 확인 (폼이 사라지고 완료 제목)
  await p.locator("h3:has-text('상담 신청이 완료되었습니다')").waitFor({ state: "visible", timeout: 10000 });

  return { status, bodyPreview: bodyText };
}
