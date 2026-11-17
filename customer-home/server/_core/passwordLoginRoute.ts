import express, { type Express, type Request, type Response } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { assertRateLimit } from "../rateLimit.js";
import { captureServerError } from "./monitoring.js";
import { getProcessEnv } from "./env.js";
import { createAuditLog } from "../db.js";
import { bumpSessionVersion } from "../db/admin.users.js";
import {
  reserveAttempt, refundAttempt, recordSuccess, lockDocId, pwSubject,
  setLockOpenId, forgetPwLockCache, LOCK_DURATIONS_MS, type Reservation,
} from "../authLock.js";
import { TRPCError } from "@trpc/server";

const bodySchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

async function handleLockEntry(id: string, subject: string, r: Reservation): Promise<void> {
  createAuditLog({
    actorId: "system",
    action: "auth_lock",
    entityType: "authLock",
    entityId: id,
    afterJson: { kind: "pw", stage: r.stage },
  }).catch((e) => captureServerError(e, { stage: "auth.pwLock.audit" }));

  if (r.stage === 4) {
    try {
      const { getAuth } = await import("firebase-admin/auth");
      const auth = getAuth();
      const userRecord = await auth.getUserByEmail(subject);
      const uid = userRecord.uid;
      try { await auth.updateUser(uid, { disabled: true }); } catch (e) { captureServerError(e, { stage: "auth.pwLock.disable" }); }
      try { await auth.revokeRefreshTokens(uid); } catch (e) { captureServerError(e, { stage: "auth.pwLock.revoke" }); }
      try { await bumpSessionVersion(uid); } catch (e) { captureServerError(e, { stage: "auth.pwLock.bump" }); }
      try { await setLockOpenId(id, uid); } catch (e) { captureServerError(e, { stage: "auth.pwLock.setLockOpenId" }); }
    } catch {
      // 없는 계정이면 묶음 건너뜀
    }
  }
}

async function adminAppCheckHeader(): Promise<Record<string, string>> {
  const appId = getProcessEnv().VITE_FIREBASE_APP_ID;
  if (!appId) return {};
  try {
    const { getAppCheck } = await import("firebase-admin/app-check");
    const { token } = await getAppCheck().createToken(appId);
    return { "X-Firebase-AppCheck": token };
  } catch (err) {
    captureServerError(err, { stage: "auth.passwordLogin.appCheck" });
    return {};
  }
}

export function registerPasswordLoginRoute(app: Express): void {
  app.post("/api/auth/password-login", express.json({ limit: "4kb" }), async (req: Request, res: Response) => {
    try {
      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "BAD_REQUEST", message: "이메일과 비밀번호를 확인하세요." });
      }

      const apiKey = getProcessEnv().VITE_FIREBASE_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ error: "CONFIG", message: "로그인 설정이 없습니다. 관리자에게 문의하세요." });
      }

      const ip = (req.ip || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      try {
        await assertRateLimit(`pwlogin:ip:${ipHash}`, { maxRequests: 20, windowMs: 300_000 });
      } catch (rateErr: any) {
        if (rateErr?.message?.includes("요청이 너무 많습니다")) {
          return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도하세요." });
        }
        throw rateErr;
      }

      const { email, password } = parsed.data;
      const subject = pwSubject(email);
      const id = lockDocId("pw", subject);

      let r: Reservation;
      try {
        r = await reserveAttempt("pw", subject, { email: subject });
      } catch (err: any) {
        if (err instanceof TRPCError || err?.code === "TOO_MANY_REQUESTS") {
          return res.status(429).json({ error: "LOCKED", message: err.message });
        }
        captureServerError(err, { stage: "auth.passwordLogin.reserve" });
        return res.status(502).json({ error: "AUTH_UPSTREAM", message: "로그인 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." });
      }

      const appCheckHeaders = await adminAppCheckHeader();

      let resp: globalThis.Response;
      let json: any;
      try {
        resp = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", ...appCheckHeaders },
            body: JSON.stringify({ email: subject, password, returnSecureToken: false }),
            signal: AbortSignal.timeout(10_000),
          }
        );
        json = await resp.json();
      } catch (fetchErr) {
        await refundAttempt(r);
        captureServerError(fetchErr, { stage: "auth.passwordLogin" });
        return res.status(502).json({ error: "AUTH_UPSTREAM", message: "로그인 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." });
      }

      if (resp.ok && json?.localId) {
        try {
          await recordSuccess("pw", subject);
          forgetPwLockCache(id);
          const { getAuth } = await import("firebase-admin/auth");
          const customToken = await getAuth().createCustomToken(json.localId);
          return res.status(200).json({ customToken });
        } catch (tokenErr) {
          await refundAttempt(r);
          captureServerError(tokenErr, { stage: "auth.passwordLogin" });
          return res.status(502).json({ error: "AUTH_UPSTREAM", message: "로그인 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." });
        }
      }

      const rawMsg = (json?.error?.message as string) || "";
      const errCode = rawMsg.split(" : ")[0].trim();

      if (["INVALID_LOGIN_CREDENTIALS", "EMAIL_NOT_FOUND", "INVALID_PASSWORD", "INVALID_EMAIL"].includes(errCode)) {
        if (!r.lockedNow) {
          return res.status(401).json({ error: "INVALID_CREDENTIALS", message: "이메일 또는 비밀번호가 올바르지 않습니다." });
        }
        await handleLockEntry(id, subject, r);
        if (r.stage <= 3) {
          const mins = LOCK_DURATIONS_MS[r.stage - 1] / 60_000;
          return res.status(429).json({ error: "LOCKED", message: `로그인 시도가 너무 많아 잠겼습니다. ${mins}분 뒤 다시 시도하세요.` });
        }
        return res.status(429).json({ error: "LOCKED", message: "보안을 위해 잠겼습니다. 관리자에게 문의하세요." });
      }

      if (errCode === "USER_DISABLED") {
        await refundAttempt(r);
        return res.status(403).json({ error: "USER_DISABLED", message: "사용이 중지된 계정입니다. 관리자에게 문의하세요." });
      }

      if (errCode === "TOO_MANY_ATTEMPTS_TRY_LATER") {
        await refundAttempt(r);
        return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도하세요." });
      }

      await refundAttempt(r);
      captureServerError(new Error(`identitytoolkit error: ${errCode}`), { stage: "auth.passwordLogin" });
      return res.status(502).json({ error: "AUTH_UPSTREAM", message: "로그인 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." });
    } catch (err) {
      captureServerError(err, { stage: "auth.passwordLogin.unexpected" });
      if (!res.headersSent) return res.status(502).json({ error: "AUTH_UPSTREAM", message: "로그인 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." });
    }
  });
}
