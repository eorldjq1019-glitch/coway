import { describe, expect, it } from "vitest";
import { importPKCS8, SignJWT } from "jose";

if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  console.warn("⚠️ [SKIP] FIREBASE_SERVICE_ACCOUNT_JSON missing: skipping Firebase Admin service account test");
}

describe("Firebase Admin service account", () => {
  it.skipIf(!process.env.FIREBASE_SERVICE_ACCOUNT_JSON)(
    "authenticates against the Firebase project metadata endpoint",
    async () => {
      const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      expect(raw, "FIREBASE_SERVICE_ACCOUNT_JSON must be configured").toBeTruthy();
      const account = JSON.parse(raw!);
      expect(account.client_email).toBeTruthy();
      const privateKey = String(account.private_key)
        .replace("BEGINPRIVATEKEY", "BEGIN PRIVATE KEY")
        .replace("ENDPRIVATEKEY", "END PRIVATE KEY");
      expect(privateKey).toContain("BEGIN PRIVATE KEY");
      expect(account.project_id).toBeTruthy();
      const now = Math.floor(Date.now() / 1000);
      const key = await importPKCS8(privateKey, "RS256");
      const assertion = await new SignJWT({
        scope: "https://www.googleapis.com/auth/cloud-platform",
      })
        .setProtectedHeader({ alg: "RS256", typ: "JWT" })
        .setIssuer(account.client_email)
        .setSubject(account.client_email)
        .setAudience("https://oauth2.googleapis.com/token")
        .setIssuedAt(now)
        .setExpirationTime(now + 300)
        .sign(key);
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion,
        }),
      });
      expect(tokenResponse.ok).toBe(true);
      const token = ((await tokenResponse.json()) as { access_token: string }).access_token;
      const projectResponse = await fetch(
        `https://firebase.googleapis.com/v1beta1/projects/${account.project_id}`,
        { headers: { authorization: `Bearer ${token}` } }
      );
      expect(projectResponse.ok).toBe(true);
    },
    15000
  );
});
