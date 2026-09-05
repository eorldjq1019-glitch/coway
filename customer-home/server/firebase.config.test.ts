import { describe, expect, it } from "vitest";

if (!process.env.VITE_FIREBASE_API_KEY || !process.env.VITE_FIREBASE_PROJECT_ID) {
  console.warn("⚠️ [SKIP] VITE_FIREBASE_API_KEY / VITE_FIREBASE_PROJECT_ID missing: skipping Firebase web config test");
}

describe("Firebase web configuration", () => {
  it.skipIf(!process.env.VITE_FIREBASE_API_KEY)(
    "reaches the configured Identity Toolkit endpoint without exposing credentials",
    async () => {
      const apiKey = process.env.VITE_FIREBASE_API_KEY;
      const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
      expect(apiKey).toMatch(/^AIza/);
      expect(projectId).toBeTruthy();

      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey!)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "firebase-config-validation@example.invalid",
            password: "invalid-only-validation",
            returnSecureToken: false,
          }),
        }
      );
      const payload = (await response.json()) as { error?: { message?: string } };
      expect(response.status).toBe(400);
      expect(payload.error?.message).not.toBe("API_KEY_INVALID");
    },
    15000
  );
});
