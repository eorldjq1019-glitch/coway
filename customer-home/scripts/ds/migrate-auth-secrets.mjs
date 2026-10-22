#!/usr/bin/env node
import { validateMfaSlot } from "../../server/db/authSecrets.ts";
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { DS_PROD_PROJECT_ID } from "./lib/project.mjs";

export function parseArgs(argv = process.argv.slice(2)) {
  let apply = false, silent = false;
  for (const arg of argv) {
    if (arg === "--apply") apply = true;
    else if (arg === "--silent") silent = true;
  }
  return { apply, silent };
}

export function validateEnvironment(apply) {
  if (apply && !process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error("[migrate-auth-secrets] --apply 는 FIRESTORE_EMULATOR_HOST 가 설정된 에뮬레이터 환경에서만 실행할 수 있습니다.");
  }
}

export async function runMigration(options = {}) {
  const { apply = false, silent = false, db: customDb } = options;
  validateEnvironment(apply);

  const db = customDb || (() => {
    const app = getApps().length ? getApp() : initializeApp({ projectId: DS_PROD_PROJECT_ID });
    return getFirestore(app);
  })();

  const stats = { scanned: 0, toMigrate: 0, migrated: 0, alreadyMigrated: 0, conflicts: 0, skippedNull: 0, formatErrors: 0 };
  const usersSnap = await db.collection("users").get();
  stats.scanned = usersSnap.size;

  for (const userDoc of usersSnap.docs) {
    const userData = userDoc.data() || {};
    const openId = userData.openId || userDoc.id;
    const mfa = userData.mfa;

    if (!mfa || typeof mfa !== "object") {
      if (mfa === null) {
        if (apply) await db.runTransaction(async (tx) => { tx.update(userDoc.ref, { mfa: FieldValue.delete() }); });
        stats.skippedNull++;
      }
      continue;
    }

    if (mfa.enabled !== true && mfa.enabled !== false) {
      stats.formatErrors++;
      continue;
    }
    const slotName = mfa.enabled === true ? "active" : "pending";
    if (!validateMfaSlot(mfa, slotName, openId)) {
      stats.formatErrors++;
      continue;
    }

    const secRef = db.collection("authSecrets").doc(openId);
    const secSnap = await secRef.get();
    if (secSnap.exists) {
      const secData = secSnap.data() || {};
      if (secData.active || secData.pending) {
        stats.conflicts++;
        continue;
      }
    }

    stats.toMigrate++;

    if (apply) {
      await db.runTransaction(async (tx) => {
        const currentSec = await tx.get(secRef);
        const currentU = await tx.get(userDoc.ref);
        const curSecData = currentSec.data() || {};
        if (currentSec.exists && (curSecData.active || curSecData.pending)) {
          stats.conflicts++;
          return;
        }
        const curMfa = currentU.data()?.mfa;
        if (!curMfa || typeof curMfa !== "object") return;
        if (curMfa.enabled !== true && curMfa.enabled !== false) {
          stats.formatErrors++;
          return;
        }
        const slotName = curMfa.enabled === true ? "active" : "pending";
        if (!validateMfaSlot(curMfa, slotName, openId)) {
          stats.formatErrors++;
          return;
        }

        const now = Timestamp.now();
        const slot = {
          secretEnc: curMfa.secretEnc,
          backupCodeHashes: curMfa.backupCodeHashes || [],
          ...(curMfa.lastTotpCounter !== undefined ? { lastTotpCounter: curMfa.lastTotpCounter } : {}),
          createdAt: curMfa.createdAt || now,
        };

        const active = curMfa.enabled === true ? { ...slot, verifiedAt: curMfa.verifiedAt || now } : null;
        const pending = curMfa.enabled === false ? slot : null;

        tx.set(secRef, { active, pending, updatedAt: now });
        tx.update(userDoc.ref, { mfa: FieldValue.delete(), mfaEnabled: Boolean(curMfa.enabled), updatedAt: now });
        stats.migrated++;
      });
    }
  }

  const secretsSnap = await db.collection("authSecrets").get();
  for (const sDoc of secretsSnap.docs) {
    const uSnap = await db.collection("users").doc(sDoc.id).get();
    if (uSnap.exists && !uSnap.data()?.mfa) {
      stats.alreadyMigrated++;
    }
  }

  if (!silent) {
    console.log(`[migrate-auth-secrets] 모드: ${apply ? "APPLY" : "DRY-RUN"}`);
    console.log(`[migrate-auth-secrets] 대상=${stats.toMigrate}, 실행=${stats.migrated}, 기이관=${stats.alreadyMigrated}, 충돌=${stats.conflicts}, 형식오류=${stats.formatErrors}, 스캔=${stats.scanned}`);
  }

  return stats;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const args = parseArgs();
  runMigration(args).catch((err) => {
    console.error("[migrate-auth-secrets] 실패:", err.message);
    process.exit(1);
  });
}
