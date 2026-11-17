import { TRPCError } from "@trpc/server";
import {
  getBearerToken,
  verifyFirebaseIdToken,
  isFirebaseTokenInvalid,
  FirebaseAuthConfigError,
} from "../firebaseToken.js";
import { UNAUTHED_ERR_MSG } from "../../shared/const.js";
import { getUserByOpenId, upsertUser, createAuditLog, type User } from "../db.js";
import { isOwnerClaims } from "./roles.js";
import { captureServerError } from "./monitoring.js";
import { getActivePwLockStart } from "../authLock.js";

export async function resolveFirebaseUser(req: any): Promise<User | null> {
  const token = getBearerToken(req);
  if (!token) return null;
  try {
    return await resolveFirebaseUserFromToken(token);
  } catch (err) {
    if (err instanceof TRPCError) throw err;
    captureServerError(err, { stage: "auth.resolveFirebaseUser" });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  }
}

export async function resolveFirebaseUserFromToken(token: string): Promise<User> {
  let claims: any;
  try {
    claims = await verifyFirebaseIdToken(token);
  } catch (err) {
    if (isFirebaseTokenInvalid(err)) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    const stage = err instanceof FirebaseAuthConfigError ? "auth.config" : "auth.jwks";
    captureServerError(err, { stage });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  }

  const openId = (claims?.user_id || claims?.sub) as string | undefined;
  if (!openId) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

  let user: User | undefined;
  const userName = (claims.name as string | undefined) ?? null;
  const isOwner = isOwnerClaims(claims, openId);

  try {
    user = await getUserByOpenId(openId);

    if (user && (user.role === "resigned" || user.role === "revoked")) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }

    if (!user) {
      await upsertUser({
        openId,
        email: claims.email ?? null,
        name: userName,
        ...(isOwner ? { role: "super_admin" } : {}),
        lastSignedIn: new Date(),
      });
      user = await getUserByOpenId(openId);
      if (isOwner) {
        await createAuditLog({
          actorId: openId,
          actorEmail: claims.email ?? undefined,
          action: "owner.auto_promoted",
          entityType: "user",
          entityId: openId,
          afterJson: { role: "super_admin", autoPromoted: true },
        }).catch((e) => {
          captureServerError(e, { stage: "owner.auto_promoted.audit" });
        });
      }
    } else if (isOwner && user.role !== "super_admin") {
      await upsertUser({
        openId,
        email: claims.email ?? (user ? user.email : null),
        name: userName ?? (user ? user.name : null),
        role: "super_admin",
        lastSignedIn: new Date(),
      });
      user = await getUserByOpenId(openId);
      await createAuditLog({
        actorId: openId,
        actorEmail: claims.email ?? user?.email ?? undefined,
        action: "owner.auto_promoted",
        entityType: "user",
        entityId: openId,
        afterJson: { role: "super_admin", autoPromoted: true },
      }).catch((e) => {
        captureServerError(e, { stage: "owner.auto_promoted.audit" });
      });
    } else if (userName && !user.name) {
      await upsertUser({ openId, name: userName });
      user = await getUserByOpenId(openId);
    }
  } catch (err) {
    if (err instanceof TRPCError) throw err;
    captureServerError(err, { stage: "auth.firestoreUser" });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "로그인 확인 중 서버에 잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
    });
  }

  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

  if (user.role === "resigned" || user.role === "revoked") {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  const authTimeSec = typeof claims?.auth_time === "number" ? claims.auth_time : null;
  if (authTimeSec == null) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  const pwLockStart = await getActivePwLockStart((claims?.email as string | undefined) ?? (user as any).email ?? null);
  if (pwLockStart != null && authTimeSec * 1000 >= pwLockStart) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  const invalidatedAt = (user as any).sessionInvalidatedAt;
  if (invalidatedAt != null) {
    const invalidatedAtMs =
      typeof invalidatedAt === "number"
        ? invalidatedAt
        : invalidatedAt?.toMillis
        ? invalidatedAt.toMillis()
        : invalidatedAt instanceof Date
        ? invalidatedAt.getTime()
        : Number(invalidatedAt);
    if (authTimeSec * 1000 < invalidatedAtMs) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
  }

  return user;
}
