import { describe, expect, it, vi, beforeEach } from "vitest";
import { encryptLeadField, maskDisplayName } from "./db/leadCrypto.js";
import { maskPhoneNumber, maskEmail } from "../shared/pii.js";

const mockUpsert = vi.fn().mockResolvedValue({ data: null, error: null });
const mockDelete = vi.fn().mockResolvedValue(undefined);
const mockUpdate = vi.fn().mockResolvedValue(undefined);

let syncFailuresList: any[] = [];
const consultationRequestsMap = new Map<string, any>();

const leaseMap = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ref.get()),
        set: vi.fn(async (ref: any, data: any, opts?: any) => ref.set(data, opts)),
        update: vi.fn(async (ref: any, data: any) => ref.update?.(data)),
        create: vi.fn(async (ref: any, data: any) => ref.set(data)),
        delete: vi.fn(async (ref: any) => ref.delete?.()),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "cron_leases") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: leaseMap.has(docId), data: () => leaseMap.get(docId) })),
            set: vi.fn(async (data: any) => { leaseMap.set(docId, data); }),
            delete: vi.fn(async () => { leaseMap.delete(docId); }),
          })),
        };
      }
      if (colName === "sync_failures") {
        return {
          where: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => ({
            empty: syncFailuresList.length === 0,
            docs: syncFailuresList.map((item) => ({
              data: () => item,
              updateTime: { nanoseconds: 0, seconds: 12345 },
              ref: { delete: mockDelete, update: mockUpdate },
            })),
          })),
        };
      }
      if (colName === "consultationRequests") {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({
              exists: consultationRequestsMap.has(id),
              data: () => consultationRequestsMap.get(id),
            })),
          })),
        };
      }
      return { doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false }) })) };
    }),
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({ from: vi.fn(() => ({ upsert: mockUpsert })) }),
}));

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

import { retrySyncFailures } from "./db/syncFailures.js";

describe("PH26: Supabase 재시도 경로 PII 마스킹 (syncFailures.mask.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    leaseMap.clear();
    syncFailuresList = [];
    consultationRequestsMap.clear();
  });

  it("① 암호화된 Firestore 리드: 복호화 및 마스킹 적용 후 Supabase upsert 전송 및 enc:v1: 미포함 검증", async () => {
    const rawName = "홍길동", rawPhone = "010-1234-5678", rawEmail = "user@example.com";
    const encName = encryptLeadField(rawName), encPhone = encryptLeadField(rawPhone), encEmail = encryptLeadField(rawEmail);

    expect(encName.startsWith("enc:v1:")).toBe(true);
    expect(encPhone.startsWith("enc:v1:")).toBe(true);
    expect(encEmail.startsWith("enc:v1:")).toBe(true);

    const consultId = "consult-enc-001";
    consultationRequestsMap.set(consultId, {
      name: encName, phone: encPhone, email: encEmail,
      preferredAt: new Date("2026-10-10T12:00:00.000Z"),
      planJson: { monthlyTotal: 33900, term: "5년", productIds: ["icon-ice-1"] },
      preferredChannel: "sms", createdAt: new Date("2026-10-01T09:00:00.000Z"),
    });

    syncFailuresList = [{ stage: "supabaseSync", consultationId: consultId, attempts: 0, nextRetryAt: null }];

    const result = await retrySyncFailures();
    expect(result.retried).toBe(1);
    expect(result.succeeded).toBe(1);
    expect(result.failed).toBe(0);

    expect(mockUpsert).toHaveBeenCalledTimes(1);
    const payload = mockUpsert.mock.calls[0]?.[0];
    expect(payload).toBeDefined();

    expect(payload.name).toBe(maskDisplayName(rawName));
    expect(payload.name).toBe("홍**");
    expect(payload.phone).toBe(maskPhoneNumber(rawPhone));
    expect(payload.phone).toBe("010-****-5678");
    expect(payload.email).toBe(maskEmail(rawEmail));
    expect(payload.email).toBe("us**@example.com");

    const serialized = JSON.stringify(payload);
    expect(serialized.includes("enc:v1:")).toBe(false);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("② 평문(레거시) Firestore 리드: 동일한 마스킹 형식으로 Supabase upsert 전송 검증", async () => {
    const rawName = "이순신", rawPhone = "010-9876-5432", rawEmail = "legacy@example.com";
    const consultId = "consult-plain-002";
    consultationRequestsMap.set(consultId, {
      name: rawName, phone: rawPhone, email: rawEmail,
      preferredAt: new Date("2026-10-15T15:00:00.000Z"),
      planJson: { monthlyTotal: 45000, term: "3년", productIds: ["noble-water-2"] },
      preferredChannel: "phone", createdAt: new Date("2026-09-30T10:00:00.000Z"),
    });

    syncFailuresList = [{ stage: "supabaseSync", consultationId: consultId, attempts: 1, nextRetryAt: null }];

    const result = await retrySyncFailures();
    expect(result.retried).toBe(1);
    expect(result.succeeded).toBe(1);

    expect(mockUpsert).toHaveBeenCalledTimes(1);
    const payload = mockUpsert.mock.calls[0]?.[0];

    expect(payload.name).toBe(maskDisplayName(rawName));
    expect(payload.name).toBe("이**");
    expect(payload.phone).toBe(maskPhoneNumber(rawPhone));
    expect(payload.phone).toBe("010-****-5432");
    expect(payload.email).toBe(maskEmail(rawEmail));
    expect(payload.email).toBe("le****@example.com");
    expect(JSON.stringify(payload).includes("enc:v1:")).toBe(false);
  });

  it("③ 필수 필드 누락 시 syncResult 실패 및 재시도 에러 기록 검증", async () => {
    const consultId = "consult-missing-003";
    consultationRequestsMap.set(consultId, { phone: "010-1111-2222" });

    syncFailuresList = [{ stage: "supabaseSync", consultationId: consultId, attempts: 0, nextRetryAt: null }];

    const result = await retrySyncFailures();
    expect(result.retried).toBe(1);
    expect(result.succeeded).toBe(0);
    expect(mockUpsert).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ lastError: "missing_required_field" }));
  });
});
