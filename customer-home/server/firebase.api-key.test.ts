import { describe, expect, it } from "vitest";

if (!process.env.VITE_FIREBASE_API_KEY) {
  console.warn("⚠️ [SKIP] VITE_FIREBASE_API_KEY missing: skipping Firebase API key validation test");
}

describe("Firebase API key", () => {
  it.skipIf(!process.env.VITE_FIREBASE_API_KEY)(
    "is accepted by the Firebase Auth endpoint",
    async () => {
      const key = process.env.VITE_FIREBASE_API_KEY;
      expect(key).toMatch(/^AIza/);
      const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(key!)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "validation-only@example.invalid",
            password: "no-account-created",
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
