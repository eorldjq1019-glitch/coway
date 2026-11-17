/**
 * scripts/auth-unlock.mjs
 * 비상 로그인 잠금 해제 스크립트 (LOCK-C1)
 * Usage: node scripts/auth-unlock.mjs <이메일>
 */
import dotenv from "dotenv";
import { createHash } from "node:crypto";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

dotenv.config();
dotenv.config({ path: ".env.local" });

function loadCredentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return null;
  try {
    let sa;
    try {
      sa = JSON.parse(raw);
    } catch {
      sa = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    }
    if (typeof sa.private_key === "string" && sa.private_key.includes("\\n")) {
      sa.private_key = sa.private_key.replace(/\\n/g, "\n");
    }
    return sa;
  } catch {
    return null;
  }
}

function maskEmail(email) {
  const at = email.indexOf("@");
  return at > 0 ? `${email[0]}***@${email.slice(at + 1)}` : `${email.slice(0, 1)}***`;
}

async function main() {
  const rawEmail = process.argv[2];
  if (!rawEmail || !rawEmail.trim()) {
    console.error("Usage: node scripts/auth-unlock.mjs <email>");
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();
  const sa = loadCredentials();
  if (!sa || !sa.client_email || !sa.private_key) {
    console.error("[auth-unlock] Service account credentials unavailable.");
    process.exit(1);
  }

  const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(sa) });
  const db = getFirestore(app);
  const auth = getAuth(app);

  const usersSnap = await db.collection("users").where("email", "==", email).limit(1).get();
  let openId = null;
  if (!usersSnap.empty) {
    const docData = usersSnap.docs[0].data();
    openId = docData?.openId || usersSnap.docs[0].id;
  }

  const emailHash = createHash("sha256").update(email).digest("hex");
  const candidates = [`pw_${emailHash}`];
  if (openId) {
    const openIdHash = createHash("sha256").update(openId).digest("hex");
    candidates.push(`otp_${openIdHash}`);
  }

  const deletedIds = [];
  for (const id of candidates) {
    const ref = db.collection("authLocks").doc(id);
    const snap = await ref.get();
    if (snap.exists) {
      await ref.delete();
      deletedIds.push(id);
    }
  }

  try {
    const authUser = await auth.getUserByEmail(email);
    if (authUser.disabled) {
      const role = !usersSnap.empty ? usersSnap.docs[0].data()?.role : null;
      if (!usersSnap.empty && (role === "resigned" || role === "revoked")) {
        console.log("[auth-unlock] 퇴사·권한회수 계정이라 재활성화하지 않습니다.");
      } else {
        await auth.updateUser(authUser.uid, { disabled: false });
      }
    }
  } catch {
    // User might not exist in Firebase Auth or already active
  }

  await db.collection("auditLogs").add({
    actorId: "break-glass-script",
    action: "auth_unlock",
    entityType: "authLock",
    entityId: deletedIds.join(", "),
    createdAt: new Date(),
  });

  console.log(`[auth-unlock] ${maskEmail(email)}: ${deletedIds.length}개 잠금 문서 삭제 완료`);
}

main().catch((err) => {
  console.error("[auth-unlock] Error:", err?.message || err);
  process.exit(1);
});
