import { createRemoteJWKSet, jwtVerify, errors as joseErrors, type JWTPayload } from "jose";
import { ENV } from "./_core/env.js";
import { captureServerError } from "./_core/monitoring.js";

export class FirebaseTokenInvalidError extends Error {
  readonly causeError?: unknown;
  constructor(message = "Invalid Firebase ID token", cause?: unknown) {
    super(message);
    this.name = "FirebaseTokenInvalidError";
    this.causeError = cause;
  }
}

export class FirebaseAuthConfigError extends Error {
  constructor(message = "Firebase configuration is missing or invalid") {
    super(message);
    this.name = "FirebaseAuthConfigError";
  }
}

const TOKEN_ERROR_CODES = new Set([
  "ERR_JWT_EXPIRED",
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
  "ERR_JWT_CLAIM_VALIDATION_FAILED",
  "ERR_JWS_INVALID",
  "ERR_JWT_INVALID",
  "ERR_JWKS_NO_MATCHING_KEY",
  "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JOSE_NOT_SUPPORTED",
]);

export function isFirebaseTokenInvalid(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  if (err instanceof FirebaseTokenInvalidError) return true;
  if (
    err instanceof joseErrors.JWTExpired ||
    err instanceof joseErrors.JWSSignatureVerificationFailed ||
    err instanceof joseErrors.JWTClaimValidationFailed ||
    err instanceof joseErrors.JWSInvalid ||
    err instanceof joseErrors.JWTInvalid ||
    err instanceof joseErrors.JWKSNoMatchingKey ||
    err instanceof joseErrors.JOSEAlgNotAllowed ||
    err instanceof joseErrors.JOSENotSupported
  ) {
    return true;
  }
  const code = (err as { code?: string }).code;
  if (typeof code === "string" && TOKEN_ERROR_CODES.has(code)) {
    return true;
  }
  const msg = (err as Error).message;
  if (typeof msg === "string" && /invalid.*token|token.*invalid/i.test(msg)) {
    return true;
  }
  return false;
}

let configErrorLogged = false;
function logConfigErrorOnce(err: unknown) {
  if (!configErrorLogged) {
    configErrorLogged = true;
    void captureServerError(err, { stage: "auth.config.missing" });
  }
}

function getProjectId(): string {
  const id = ENV.firebaseProjectId;
  if (!id) {
    const err = new FirebaseAuthConfigError("FIREBASE_PROJECT_ID is not configured");
    logConfigErrorOnce(err);
    throw err;
  }
  return id;
}

const firebaseKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

type FirebaseClaims = JWTPayload & { user_id?: string; email?: string; admin?: boolean; role?: string };

export async function verifyFirebaseIdToken(token: string) {
  const projectId = getProjectId();
  try {
    const { payload } = await jwtVerify<FirebaseClaims>(token, firebaseKeys, {
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });
    return payload;
  } catch (err) {
    if (isFirebaseTokenInvalid(err)) {
      throw new FirebaseTokenInvalidError("Invalid Firebase ID token", err);
    }
    console.error("[Auth] Firebase ID Token verification failed:", err);
    throw err;
  }
}

export function getBearerToken(req: { headers: { authorization?: string } }) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}
