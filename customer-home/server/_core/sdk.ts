import { AXIOS_TIMEOUT_MS, COOKIE_NAME, THIRTY_DAYS_MS, decodeOAuthState, MFA_VERIFIED_MAX_AGE_MS } from "../../shared/const.js";
import { ForbiddenError, UnauthorizedError } from "../../shared/_core/errors.js";
import axios, { type AxiosInstance } from "axios";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "../db.js";
import * as db from "../db.js";
import { createSessionDoc, isSessionValid, touchSessionDoc } from "../db/sessions.js";
import { ENV, isTest } from "./env.js";
import { captureServerError } from "./monitoring.js";
import type {
  ExchangeTokenRequest, ExchangeTokenResponse, GetUserInfoResponse, GetUserInfoWithJwtRequest, GetUserInfoWithJwtResponse,
} from "./types/manusTypes.js";
import { touchLastSignedIn } from "./sdkLastSeen.js";

const isNonEmptyString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
export type SessionPayload = { openId: string; appId: string; name: string; sv?: number; sid?: string; mfa?: boolean; mfaVerifiedAt?: number; sub?: string };

const EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
const GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
const GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;

class OAuthService {
  constructor(private client: ReturnType<typeof axios.create>) {}
  async getTokenByCode(code: string, state: string): Promise<ExchangeTokenResponse> {
    const payload: ExchangeTokenRequest = { clientId: ENV.appId, grantType: "authorization_code", code, redirectUri: decodeOAuthState(state).redirectUri };
    return (await this.client.post<ExchangeTokenResponse>(EXCHANGE_TOKEN_PATH, payload)).data;
  }
  async getUserInfoByToken(token: ExchangeTokenResponse): Promise<GetUserInfoResponse> {
    return (await this.client.post<GetUserInfoResponse>(GET_USER_INFO_PATH, { accessToken: token.accessToken })).data;
  }
}

class SDKServer {
  private readonly client: AxiosInstance = axios.create({ baseURL: ENV.oAuthServerUrl, timeout: AXIOS_TIMEOUT_MS });
  private readonly oauthService: OAuthService = new OAuthService(this.client);

  private deriveLoginMethod(platforms: unknown, fallback: string | null | undefined): string | null {
    if (fallback) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const map: Record<string, string> = {
      REGISTERED_PLATFORM_EMAIL: "email", REGISTERED_PLATFORM_GOOGLE: "google",
      REGISTERED_PLATFORM_APPLE: "apple", REGISTERED_PLATFORM_MICROSOFT: "microsoft",
      REGISTERED_PLATFORM_AZURE: "microsoft", REGISTERED_PLATFORM_GITHUB: "github",
    };
    for (const p of platforms) { if (typeof p === "string" && map[p]) return map[p]; }
    return typeof platforms[0] === "string" ? platforms[0].toLowerCase() : null;
  }

  private parseCookies(cookieHeader: string | undefined) {
    return !cookieHeader ? new Map<string, string>() : new Map(Object.entries(parseCookieHeader(cookieHeader)));
  }

  private getSessionSecret(): Uint8Array {
    const secret = ENV.cookieSecret;
    if (!secret) throw new Error("JWT_SECRET is required");
    return new TextEncoder().encode(secret);
  }

  async createSessionToken(
    openId: string,
    options: { expiresInMs?: number; name?: string; sessionVersion?: number; sv?: number; sid?: string; ua?: string; ip?: string; mfaVerifiedAt?: number } = {}
  ): Promise<string> {
    let sv = options.sessionVersion ?? options.sv;
    if (sv === undefined) {
      sv = isTest() ? 1 : ((await db.getUserByOpenId(openId))?.sessionVersion ?? 1);
    }
    const sid = options.sid || crypto.randomUUID();
    if (!isTest()) {
      await createSessionDoc(openId, sid, options.ua, options.ip).catch((e) => { captureServerError(e, { stage: "sdk.createSessionDoc" }); });
    }
    return this.signSession({ openId, appId: ENV.appId, name: options.name || "", sv, sid, mfaVerifiedAt: options.mfaVerifiedAt }, options);
  }

  async signSession(payload: SessionPayload, options: { expiresInMs?: number } = {}): Promise<string> {
    const expirationSeconds = Math.floor((Date.now() + (options.expiresInMs ?? THIRTY_DAYS_MS)) / 1000);
    const jwtPayload: Record<string, unknown> = {
      openId: payload.openId, sub: payload.sub || payload.openId, appId: payload.appId || ENV.appId || "coway", name: payload.name || "User",
      ...(payload.sv !== undefined ? { sv: payload.sv } : {}),
      ...(payload.sid !== undefined ? { sid: payload.sid } : {}),
      ...(payload.mfaVerifiedAt !== undefined ? { mfaVerifiedAt: payload.mfaVerifiedAt } : {}),
    };
    return new SignJWT(jwtPayload).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setExpirationTime(expirationSeconds).sign(this.getSessionSecret());
  }

  async verifySession(cookieValue: string | undefined | null): Promise<SessionPayload | null> {
    if (!cookieValue) return null;
    try {
      const { payload } = await jwtVerify(cookieValue, this.getSessionSecret(), { algorithms: ["HS256"] });
      const { openId, appId, name, sv, sid, mfaVerifiedAt, sub } = payload as Record<string, unknown>;
      if (!isNonEmptyString(openId) || (typeof sub === "string" && sub !== openId)) return null;
      return {
        openId, sub: typeof sub === "string" ? sub : openId, appId: typeof appId === "string" ? appId : "coway",
        name: typeof name === "string" ? name : "", sv: typeof sv === "number" ? sv : undefined,
        sid: typeof sid === "string" ? sid : undefined, mfaVerifiedAt: typeof mfaVerifiedAt === "number" ? mfaVerifiedAt : undefined,
      };
    } catch {
      return null;
    }
  }

  async exchangeCodeForToken(code: string, state: string): Promise<ExchangeTokenResponse> {
    return this.oauthService.getTokenByCode(code, state);
  }
  async getUserInfo(accessToken: string): Promise<GetUserInfoResponse> {
    const data = await this.oauthService.getUserInfoByToken({ accessToken } as ExchangeTokenResponse);
    const loginMethod = this.deriveLoginMethod((data as any)?.platforms, (data as any)?.platform ?? data.platform ?? null);
    return { ...(data as any), platform: loginMethod, loginMethod } as GetUserInfoResponse;
  }
  async getUserInfoWithJwt(jwtToken: string): Promise<GetUserInfoWithJwtResponse> {
    const data = (await this.client.post<GetUserInfoWithJwtResponse>(GET_USER_INFO_WITH_JWT_PATH, { jwtToken, projectId: ENV.appId })).data;
    const loginMethod = this.deriveLoginMethod((data as any)?.platforms, (data as any)?.platform ?? data.platform ?? null);
    return { ...(data as any), platform: loginMethod, loginMethod } as GetUserInfoWithJwtResponse;
  }

  async authenticateRequest(req: Request): Promise<AuthenticatedUser> {
    const cookies = this.parseCookies(req.headers.cookie);
    let sessionToken = cookies.get(COOKIE_NAME);
    let session = sessionToken ? await this.verifySession(sessionToken) : null;
    if (!session && typeof req.headers.authorization === "string" && req.headers.authorization.startsWith("Bearer ")) {
      const candidate = req.headers.authorization.slice(7).trim();
      const candidateSession = await this.verifySession(candidate);
      if (candidateSession) { sessionToken = candidate; session = candidateSession; }
    }
    if (!session) throw ForbiddenError("Invalid session cookie");

    if (session.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
      const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
      if (!userInfo.taskUid) throw ForbiddenError("Cron session missing task_uid");
      return buildCronUser(userInfo);
    }

    const sessionUserId = session.openId;
    const signedInAt = new Date();
    let user = await db.getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
        await db.upsertUser({ openId: userInfo.openId, name: userInfo.name || null, email: userInfo.email ?? null, loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null, lastSignedIn: signedInAt });
        user = await db.getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) throw ForbiddenError("User not found");

    const isLive = await validateSessionLiveness(session, user);
    if (!isLive) {
      const tokenSv = session.sv ?? 1;
      const dbSv = user.sessionVersion ?? 1;
      if (tokenSv !== dbSv) throw UnauthorizedError("Session version mismatch");
      throw UnauthorizedError("Session has been revoked");
    }

    if (session.sid) {
      touchSessionDoc(user.openId, session.sid).catch((e) => captureServerError(e, { stage: "sdk.touchSessionDoc" }));
    }

    await touchLastSignedIn(user, signedInAt);
    const authenticatedUser: AuthenticatedUser = {
      ...user,
      mfaVerifiedAt: session.mfaVerifiedAt ?? null,
      mfaVerified: Boolean(session.mfaVerifiedAt && (!session.sub || session.sub === user.openId) && isMfaFresh(session)),
    };
    return authenticatedUser;
  }
}

export function isMfaFresh(session: { mfaVerifiedAt?: number | null }): boolean {
  if (!session?.mfaVerifiedAt) return false;
  return Date.now() - session.mfaVerifiedAt <= MFA_VERIFIED_MAX_AGE_MS;
}

export async function validateSessionLiveness(
  session: { sv?: number; sid?: string; openId?: string },
  user: { openId: string; sessionVersion?: number }
): Promise<boolean> {
  const tokenSv = session.sv ?? 1;
  const dbSv = user.sessionVersion ?? 1;
  if (tokenSv !== dbSv) return false;
  if (session.sid) {
    const valid = await isSessionValid(user.openId, session.sid);
    if (!valid) return false;
  }
  return true;
}

const CRON_OPEN_ID_PREFIX = "cron_";
export type AuthenticatedUser = User & { taskUid?: string; isCron?: boolean; mfaVerifiedAt?: number | null; mfaVerified?: boolean };

function buildCronUser(userInfo: GetUserInfoWithJwtResponse): AuthenticatedUser {
  const now = new Date();
  return { id: "-1", openId: userInfo.openId, name: userInfo.name || "Manus Scheduled Task", email: null, loginMethod: null, role: "agent", createdAt: now, updatedAt: now, lastSignedIn: now, taskUid: userInfo.taskUid ?? undefined, isCron: true } as AuthenticatedUser;
}

export const sdk = new SDKServer();
