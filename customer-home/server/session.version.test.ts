import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { sdk } from "./_core/sdk.js";
import { getSessionCookieOptions } from "./_core/cookies.js";
import { COOKIE_NAME } from "../shared/const.js";
import * as db from "./db.js";

vi.mock("./db.js", () => ({
  getUserByOpenId: vi.fn(),
  upsertUser: vi.fn(),
}));

describe("Session Version & Cookie Hardening", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    vi.clearAllMocks();
  });

  describe("Cookie Options", () => {
    it("enforces secure: true and sameSite: 'lax' in production even on http", () => {
      process.env.NODE_ENV = "production";
      const req = {
        protocol: "http",
        headers: {},
      } as unknown as Request;

      const options = getSessionCookieOptions(req);
      expect(options).toEqual({
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: true,
      });
    });

    it("uses isSecureRequest in development", () => {
      process.env.NODE_ENV = "development";
      const httpReq = {
        protocol: "http",
        headers: {},
      } as unknown as Request;
      expect(getSessionCookieOptions(httpReq).secure).toBe(false);

      const httpsReq = {
        protocol: "https",
        headers: {},
      } as unknown as Request;
      expect(getSessionCookieOptions(httpsReq).secure).toBe(true);
      expect(getSessionCookieOptions(httpsReq).sameSite).toBe("lax");
    });
  });

  describe("Session Version Verification (sv)", () => {
    const mockUser = {
      id: "test-id",
      openId: "test-openid",
      email: "test@example.com",
      name: "Test User",
      role: "agent" as const,
      sessionVersion: 2,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };

    it("rejects token when sv does not match DB sessionVersion (UNAUTHORIZED)", async () => {
      vi.mocked(db.getUserByOpenId).mockResolvedValue(mockUser);

      // Token has sv: 1, DB has sessionVersion: 2
      const token = await sdk.signSession({
        openId: "test-openid",
        appId: "",
        name: "Test User",
        sv: 1,
      });

      const req = {
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as unknown as Request;

      await expect(sdk.authenticateRequest(req)).rejects.toThrow(/Session version mismatch/);
    });

    it("allows token with matching sv", async () => {
      vi.mocked(db.getUserByOpenId).mockResolvedValue(mockUser);
      vi.mocked(db.upsertUser).mockResolvedValue(mockUser);

      const token = await sdk.signSession({
        openId: "test-openid",
        appId: "",
        name: "Test User",
        sv: 2,
      });

      const req = {
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as unknown as Request;

      const user = await sdk.authenticateRequest(req);
      expect(user.openId).toBe("test-openid");
    });

    it("treats missing sv in token as 1 (allows if DB sessionVersion is 1)", async () => {
      vi.mocked(db.getUserByOpenId).mockResolvedValue({
        ...mockUser,
        sessionVersion: 1,
      });
      vi.mocked(db.upsertUser).mockResolvedValue({
        ...mockUser,
        sessionVersion: 1,
      });

      // Token signed without sv field
      const token = await sdk.signSession({
        openId: "test-openid",
        appId: "",
        name: "Test User",
      });

      const req = {
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as unknown as Request;

      const user = await sdk.authenticateRequest(req);
      expect(user.openId).toBe("test-openid");
    });

    it("rejects missing sv in token if DB sessionVersion was bumped to 2", async () => {
      vi.mocked(db.getUserByOpenId).mockResolvedValue({
        ...mockUser,
        sessionVersion: 2,
      });

      const token = await sdk.signSession({
        openId: "test-openid",
        appId: "",
        name: "Test User",
      });

      const req = {
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as unknown as Request;

      await expect(sdk.authenticateRequest(req)).rejects.toThrow(/Session version mismatch/);
    });
  });

  describe("Bearer Fallback Filtering", () => {
    it("accepts valid session JWT in Bearer header when no cookie present", async () => {
      const mockUser = {
        id: "test-id",
        openId: "test-openid",
        role: "agent" as const,
        sessionVersion: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      };
      vi.mocked(db.getUserByOpenId).mockResolvedValue(mockUser);
      vi.mocked(db.upsertUser).mockResolvedValue(mockUser);

      const token = await sdk.signSession({
        openId: "test-openid",
        appId: "",
        name: "Test User",
        sv: 1,
      });

      const req = {
        headers: {
          authorization: `Bearer ${token}`,
        },
      } as unknown as Request;

      const user = await sdk.authenticateRequest(req);
      expect(user.openId).toBe("test-openid");
    });

    it("ignores foreign / non-session token in Bearer header", async () => {
      const req = {
        headers: {
          authorization: "Bearer firebase-foreign-id-token-xyz",
        },
      } as unknown as Request;

      await expect(sdk.authenticateRequest(req)).rejects.toThrow(/Invalid session cookie/);
    });
  });
});
