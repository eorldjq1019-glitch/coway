import { TRPCError } from "@trpc/server";
import { getBearerToken, verifyFirebaseIdToken } from "../firebaseToken.js";
import { UNAUTHED_ERR_MSG } from "../../shared/const.js";
import { getUserByOpenId, upsertUser, createAuditLog, type User } from "../db.js";
import { isOwnerClaims } from "./roles.js";
import { captureServerError } from "./monitoring.js";

export async function resolveFirebaseUser(req: any): Promise<User | null> {
  const token = getBearerToken(req);
  if (!token) return null;
  try {
    return await resolveFirebaseUserFromToken(token);
  } catch (err) {
    if (err instanceof TRPCError) throw err;
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
}

export async function resolveFirebaseUserFromToken(token: string): Promise<User> {
  let claims: any;
  try {
    claims = await verifyFirebaseIdToken(token);
  } catch {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  const openId = (claims?.user_id || claims?.sub) as string | undefined;
  if (!openId) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

  let user = await getUserByOpenId(openId);
  const userName = (claims.name as string | undefined) ?? null;
  const isOwner = isOwnerClaims(claims, openId);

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

  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });

  if (user.role === "resigned" || user.role === "revoked") {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  const authTimeSec = typeof claims?.auth_time === "number" ? claims.auth_time : null;
  if (authTimeSec == null) {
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
