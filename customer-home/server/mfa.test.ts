import { describe, it, expect, vi } from "vitest";
import {
  generateTotpSecret,
  generateBackupCodes,
  hashBackupCode,
  verifyTotpToken,
  verifyAndConsumeBackupCode,
  shouldEnforceMfa,
} from "./_core/mfa.js";
import { generateSync } from "otplib";

vi.mock("./_core/firestore.js", () => {
  const tx = {
    get: vi.fn(async (_ref: any) => ({ exists: false, data: () => ({}) })),
    update: vi.fn(async () => {}),
  };
  return {
    firestore: {
      collection: vi.fn(() => ({ doc: vi.fn((id: string) => ({ id, path: `users/${id}` })) })),
      runTransaction: vi.fn(async (cb: any) => cb(tx)),
    },
  };
});

describe("M9: TOTP MFA & Backup Codes Tests", () => {
  it("1. TOTP 시크릿 및 URI 정상 생성", () => {
    const { secret, otpauthUrl } = generateTotpSecret("manager@coway.live");
    expect(secret).toBeDefined();
    expect(secret.length).toBeGreaterThanOrEqual(16);
    expect(otpauthUrl).toContain("otpauth://totp/");
  });

  it("2. TOTP 코드 정상 검증 및 잘못된 코드 거부", () => {
    const { secret } = generateTotpSecret("agent@coway.live");
    const validToken = generateSync({ secret });

    expect(verifyTotpToken(validToken, secret)).toBe(true);
    expect(verifyTotpToken("000000", secret)).toBe(false);
    expect(verifyTotpToken("invalid", secret)).toBe(false);
  });

  it("3. 백업 코드 8개 생성 및 해시 검증", () => {
    const { backupCodes, hashedBackupCodes } = generateBackupCodes(8);

    expect(backupCodes).toHaveLength(8);
    expect(hashedBackupCodes).toHaveLength(8);

    for (let i = 0; i < 8; i++) {
      expect(hashBackupCode(backupCodes[i])).toBe(hashedBackupCodes[i]);
    }
  });

  it("4. 백업 코드 1회성(One-Time) 소비 및 재사용 차단", () => {
    const { backupCodes, hashedBackupCodes } = generateBackupCodes(3);
    const codeToUse = backupCodes[0];

    // 1차 사용 -> 성공 및 남은 목록에서 제외
    const res1 = verifyAndConsumeBackupCode(codeToUse, hashedBackupCodes);
    expect(res1.valid).toBe(true);
    expect(res1.remainingHashedCodes).toHaveLength(2);
    expect(res1.remainingHashedCodes).not.toContain(hashBackupCode(codeToUse));

    // 2차 사용 시도 (동일 코드 재사용) -> 실패
    const res2 = verifyAndConsumeBackupCode(codeToUse, res1.remainingHashedCodes);
    expect(res2.valid).toBe(false);
    expect(res2.remainingHashedCodes).toHaveLength(2);
  });

  it("5. MFA_ENFORCE env 플래그 제어 검증", () => {
    const origEnv = process.env.MFA_ENFORCE;
    try {
      process.env.MFA_ENFORCE = "false";
      expect(shouldEnforceMfa()).toBe(false);

      process.env.MFA_ENFORCE = "true";
      expect(shouldEnforceMfa()).toBe(true);
    } finally {
      process.env.MFA_ENFORCE = origEnv;
    }
  });
});
