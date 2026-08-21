import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
const firebaseKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

type FirebaseClaims = JWTPayload & { user_id?: string; email?: string; admin?: boolean; role?: string };

export async function verifyFirebaseIdToken(token: string) {
  if (!projectId) throw new Error("Firebase project ID is not configured");
  const { payload } = await jwtVerify<FirebaseClaims>(token, firebaseKeys, {
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });
  return payload;
}

export function getBearerToken(req: { headers: { authorization?: string } }) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length).trim() || null;
}
