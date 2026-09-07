import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { ENV } from "./_core/env.js";

function getProjectId(): string {
  if (!ENV.firebaseProjectId) {
    throw new Error("FIREBASE_PROJECT_ID is not configured");
  }
  return ENV.firebaseProjectId;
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
    console.error("[Auth] Firebase ID Token verification failed:", err);
    throw err;
  }
}

export function getBearerToken(req: { headers: { authorization?: string } }) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}
