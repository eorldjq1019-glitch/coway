import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXTRA, summarizeUxSweep, seedNotifications, toMeasureRecord } from "./ux-sweep.mjs";
import { ROLE_RANK } from "./scenarios/routes-all.mjs";
import { getAuthToken } from "./trpc-client.mjs";
import { ensureAdminSession } from "./ux-session-guard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT_PATH = path.resolve(__dirname, "contrast-audit.browser.js");

export const TARGET_ROLES = ["manager", "agent"];
export const VIEWPORTS = [
  ["pc", { width: 1280, height: 900 }],
  ["m375", { width: 375, height: 812 }],
];
export const THEMES = ["light"];
export const NOTRANS = "*,*::before,*::after{transition:none!important;animation:none!important}";

export function canSee(role, minRole) {
  const userRank = ROLE_RANK[role] ?? 0;
  const reqRank = ROLE_RANK[minRole] ?? 0;
  return userRank >= reqRank;
}

export async function setEmulatorUserRole(db, qaUid, role) {
  if (!qaUid) throw new Error("점검 계정 ID 없음");
  if (!db) return;
  const usersRef = db.collection("users");
  const docRef = usersRef.doc(qaUid);
  const snap = await docRef.get();
  let updatedCount = 0;
  if (snap.exists) {
    await docRef.update({ role });
    updatedCount++;
  }
  const qSnap = await usersRef.where("openId", "==", qaUid).get();
  for (const doc of qSnap.docs) {
    if (doc.id !== qaUid) {
      await doc.ref.update({ role });
      updatedCount++;
    }
  }
  if (updatedCount === 0) {
    throw new Error(`점검 계정 users 문서 없음: ${qaUid}`);
  }
  const verifiedRole = await getEmulatorUserRole(db, qaUid);
  if (verifiedRole !== role) {
    throw new Error(`[ux-sweep-roles] 역할 설정 검증 실패: expected=${role}, actual=${verifiedRole}`);
  }
}

export async function getEmulatorUserRole(db, qaUid) {
  if (!qaUid) throw new Error("점검 계정 ID 없음");
  if (!db) return null;
  const usersRef = db.collection("users");
  const docRef = usersRef.doc(qaUid);
  const snap = await docRef.get();
  if (snap.exists) {
    return snap.data()?.role ?? null;
  }
  const qSnap = await usersRef.where("openId", "==", qaUid).limit(1).get();
  if (!qSnap.empty) {
    return qSnap.docs[0].data()?.role ?? null;
  }
  return null;
}

export function roleMismatch(set, authMe, adminMe) {
  return authMe !== set || adminMe !== set;
}

export function judgeDenyPage(cardInfo, errors = []) {
  const errList = Array.isArray(errors) ? errors : [];
  const hasPageErrors = errList.length > 0;

  let hasCard = false;
  let cardText = "";
  let fallbackText = "";

  if (typeof cardInfo === "string") {
    // 하위 호환: 문자열만 전달된 경우
    hasCard = cardInfo.includes("접근 권한이 없습니다");
    cardText = cardInfo;
    fallbackText = cardInfo;
  } else if (cardInfo && typeof cardInfo === "object") {
    hasCard = Boolean(cardInfo.hasCard);
    cardText = typeof cardInfo.cardText === "string" ? cardInfo.cardText : "";
    fallbackText = typeof cardInfo.fallbackText === "string" ? cardInfo.fallbackText : "";
  }

  const hasDenyPhrase = cardText.includes("접근 권한이 없습니다");

  if (hasCard && hasDenyPhrase && !hasPageErrors) {
    return { ok: true };
  }

  const cleanBody = (fallbackText || cardText).replace(/\s+/g, " ").trim().slice(0, 80);
  const errSummary = errList.slice(0, 2).map((e) => String(e).slice(0, 60)).join(", ");
  const reason = `거부 화면 없음 | 글자: ${cleanBody} | 오류: ${errSummary}`;
  return { ok: false, reason };
}

export async function runRoleUxSweep({ browser, base, login, wrapPageGoto, routes, db, qaUid, outDir }) {
  let auditCode = "";
  try {
    auditCode = fs.readFileSync(AUDIT_PATH, "utf8").replace(/^\s*\/\/.*$/gm, "").trim().replace(/;\s*$/, "");
  } catch (err) {
    console.error(`[ux-sweep-roles] Failed to read ${AUDIT_PATH}: ${err.message}`);
  }

  const pageRoutes = (routes || []).filter((r) => r.kind === "page");
  const rawResults = {};
  const diag = {};

  const originalRole = await getEmulatorUserRole(db, qaUid);
  if (!originalRole) {
    throw new Error(`[ux-sweep-roles] 원래 역할을 읽을 수 없음: qaUid=${qaUid}`);
  }

  try {
    for (const role of TARGET_ROLES) {
      await setEmulatorUserRole(db, qaUid, role);

      let roleDiagRecorded = false;

      for (const [vp, size] of VIEWPORTS) {
        const ctx = await browser.newContext({ viewport: size, isMobile: vp === "m375" });
        const rawPage = await ctx.newPage();
        const pg = wrapPageGoto ? wrapPageGoto(rawPage) : rawPage;
        let errs = [];

        pg.on("console", (m) => {
          if (m.type() === "error") errs.push(m.text().slice(0, 140));
        });
        pg.on("pageerror", (err) => {
          errs.push(String(err?.message || err).slice(0, 140));
        });
        pg.on("response", (r) => {
          if (r.status() >= 500) {
            try {
              const pathOnly = new URL(r.url()).pathname;
              errs.push(`HTTP ${r.status()} ${pathOnly}`.slice(0, 80));
            } catch {
              errs.push(`HTTP ${r.status()} ${r.url().split("?")[0]}`.slice(0, 80));
            }
          }
        });
        pg.on("dialog", (d) => d.dismiss().catch(() => {}));

        if (login) {
          await login(pg, base);
        }

        if (!roleDiagRecorded) {
          roleDiagRecorded = true;
          let authMeRole = null;
          let adminMeRole = null;
          const token = await getAuthToken(pg).catch(() => null);
          try {
            authMeRole = await pg.evaluate(async (t) => {
              const r = await fetch("/api/trpc/auth.me", {
                headers: t ? { Authorization: "Bearer " + t } : {},
              });
              const j = await r.json();
              return j?.result?.data?.json?.role ?? j?.result?.data?.role ?? null;
            }, token);
          } catch (e) {
            authMeRole = `error:${e.message}`;
          }
          try {
            adminMeRole = await pg.evaluate(async (t) => {
              const r = await fetch("/api/trpc/admin.me", {
                headers: t ? { Authorization: "Bearer " + t } : {},
              });
              const j = await r.json();
              return j?.result?.data?.json?.role ?? j?.result?.data?.role ?? null;
            }, token);
          } catch (e) {
            adminMeRole = `error:${e.message}`;
          }

          diag[role] = { set: role, authMe: authMeRole, adminMe: adminMeRole };

          if (roleMismatch(role, authMeRole, adminMeRole)) {
            const mismatchKey = `role:${role}:server_role_mismatch`;
            rawResults[mismatchKey] = {
              error: `role:${role} 서버 역할 불일치 authMe=${authMeRole} adminMe=${adminMeRole}`,
            };
          }
        }

        const measure = async (key) => {
          await pg.addStyleTag({ content: NOTRANS }).catch(() => {});
          await pg.waitForTimeout(500);
          const c = auditCode
            ? await pg.evaluate(`(${auditCode})(${JSON.stringify(key)})`).catch((e) => ({ n: -1, out: [String(e).slice(0, 80)] }))
            : { n: 0, out: [] };
          const x = await pg.evaluate(EXTRA).catch(() => ({ clip: [], timeOnly: [], eng: [], overlap: [] }));
          rawResults[key] = toMeasureRecord(c, x, errs);
          errs = [];
        };

        await pg.goto(`${base}/admin`, { waitUntil: "domcontentloaded" }).catch(() => {});
        await pg.evaluate((t) => localStorage.setItem("admin-theme", t), "light").catch(() => {});

        for (const r of pageRoutes) {
          const key = `role:${role}:${vp}:${r.path}`;
          const allowed = canSee(role, r.minRole);
          errs.length = 0;

          try {
            await pg.goto(`${base}${r.path}`, { waitUntil: "domcontentloaded", timeout: 20000 });
            await pg.waitForTimeout(1500);
          } catch {
            rawResults[key] = { error: "이동 실패" };
            continue;
          }

          if (allowed) {
            const sessionCheck = await ensureAdminSession({
              page: pg,
              base,
              login,
              targetUrl: `${base}${r.path}`,
              routePath: r.path,
              theme: "light",
              viewport: vp,
            });
            if (!sessionCheck.ok) {
              rawResults[key] = { sessionLost: true, violation: sessionCheck.violation };
              continue;
            }
            await measure(key);
          } else {
            let cardInfo = { hasCard: false, cardText: "", fallbackText: "" };
            for (let elapsed = 0; elapsed < 5000; elapsed += 250) {
              cardInfo = await pg.evaluate(() => {
                const card = document.querySelector("main.admin-auth-page .admin-auth-card");
                const hasCard = Boolean(card && (card.offsetWidth > 0 || card.offsetHeight > 0 || card.getClientRects().length > 0));
                const cardText = card ? (card.innerText || card.textContent || "") : "";
                let fallback = "";
                const mainEl = document.querySelector("main");
                if (mainEl) {
                  fallback = mainEl.innerText || mainEl.textContent || "";
                } else {
                  const heading = document.querySelector("h1, h2");
                  if (heading) {
                    fallback = heading.innerText || heading.textContent || "";
                  } else {
                    fallback = document.body.innerText || document.body.textContent || "";
                  }
                }
                return { hasCard, cardText, fallbackText: fallback };
              }).catch(() => ({ hasCard: false, cardText: "", fallbackText: "" }));

              if (cardInfo.hasCard && cardInfo.cardText.includes("접근 권한이 없습니다")) {
                break;
              }
              await pg.waitForTimeout(250);
            }

            const verdict = judgeDenyPage(cardInfo, errs);
            if (!verdict.ok) {
              rawResults[key] = {
                error: `role:${role}:${vp}:${r.path} ${verdict.reason}`,
                consoleErrors: errs.slice(0, 4),
              };
              errs = [];
              continue;
            }

            await measure(key);
          }

          if (outDir) {
            const safeName = r.path.replace(/^\/admin/, "").replace(/^\//, "").replace(/\//g, "_") || "dashboard";
            await pg.screenshot({ path: path.join(outDir, `role_${role}_${vp}_${safeName}.png`) }).catch(() => {});
          }
        }

        await ctx.close().catch(() => {});
      }
    }
  } finally {
    if (db && qaUid) {
      await setEmulatorUserRole(db, qaUid, originalRole);
      const restored = await getEmulatorUserRole(db, qaUid);
      if (restored !== originalRole) {
        throw new Error(`[ux-sweep-roles] 역할 복구 실패: expected=${originalRole}, actual=${restored}`);
      }
    }
  }

  const summary = summarizeUxSweep(rawResults);
  summary.diag = diag;
  return summary;
}
