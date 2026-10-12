import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXTRA, summarizeUxSweep, seedNotifications } from "./ux-sweep.mjs";
import { ROLE_RANK } from "./scenarios/routes-all.mjs";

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
  if (!db || !qaUid) return;
  const usersRef = db.collection("users");
  const docRef = usersRef.doc(qaUid);
  const snap = await docRef.get();
  if (snap.exists) {
    await docRef.update({ role });
  }
  const qSnap = await usersRef.where("openId", "==", qaUid).get();
  for (const doc of qSnap.docs) {
    if (doc.id !== qaUid) {
      await doc.ref.update({ role });
    }
  }
}

export async function getEmulatorUserRole(db, qaUid) {
  if (!db || !qaUid) return null;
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

export function judgeDenyPage(text, errors = []) {
  const pageText = typeof text === "string" ? text : "";
  const errList = Array.isArray(errors) ? errors : [];
  const hasPermissionWord = pageText.includes("권한");
  const hasPageErrors = errList.length > 0;

  if (hasPermissionWord && !hasPageErrors) {
    return { ok: true };
  }

  const cleanBody = pageText.replace(/\s+/g, " ").trim().slice(0, 80);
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

  const originalRole = (await getEmulatorUserRole(db, qaUid)) || "president";

  try {
    for (const role of TARGET_ROLES) {
      await setEmulatorUserRole(db, qaUid, role);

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
        pg.on("dialog", (d) => d.dismiss().catch(() => {}));

        if (login) {
          await login(pg, base);
        }

        const measure = async (key) => {
          await pg.addStyleTag({ content: NOTRANS }).catch(() => {});
          await pg.waitForTimeout(500);
          const c = auditCode
            ? await pg.evaluate(`(${auditCode})(${JSON.stringify(key)})`).catch((e) => ({ n: -1, out: [String(e).slice(0, 80)] }))
            : { n: 0, out: [] };
          const x = await pg.evaluate(EXTRA).catch(() => ({ clip: [], timeOnly: [], eng: [] }));
          rawResults[key] = {
            contrast: c.n,
            low: (c.out || []).slice(0, 5),
            clip: x.clip || [],
            timeOnly: x.timeOnly || [],
            english: x.eng || [],
            consoleErrors: errs.slice(0, 4),
          };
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
            await measure(key);
          } else {
            let lastText = "";
            let hasPermissionWord = false;
            for (let elapsed = 0; elapsed < 5000; elapsed += 250) {
              lastText = await pg.evaluate(() => document.body.innerText || "").catch(() => "");
              if (lastText.includes("권한")) {
                hasPermissionWord = true;
                break;
              }
              await pg.waitForTimeout(250);
            }

            const verdict = judgeDenyPage(lastText, errs);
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

  return summarizeUxSweep(rawResults);
}
