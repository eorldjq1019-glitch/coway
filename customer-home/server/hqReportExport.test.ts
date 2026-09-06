import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { hqReportExportRouter } from "./routers/hqReportExport.js";
import { encryptSensitiveData } from "./_core/sensitiveEnvelope.js";
// @ts-expect-error untyped
import XlsxPopulate from "xlsx-populate";

const auditLogStore: any[] = [];
const consultationStore: any[] = [];
const envelopeStore: Map<string, any> = new Map();
let lastUploadedBuffer: Buffer | null = null;

vi.mock("./storage.js", () => ({
  storagePut: vi.fn(async (key: string, data: Buffer) => {
    lastUploadedBuffer = data;
    return { key, url: `/assets/${key}` };
  }),
  storageGetSignedUrl: vi.fn(async (key: string) => `https://r2.example.com/${key}?signed=1`),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "auditLogs") {
        return {
          add: vi.fn(async (data: any) => {
            auditLogStore.push(data);
            return { id: `audit-${auditLogStore.length}` };
          }),
        };
      }
      if (col === "sensitiveEnvelopes") {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => {
              const env = envelopeStore.get(id);
              return { exists: Boolean(env), id, data: () => env };
            }),
          })),
        };
      }
      return {
        limit: vi.fn(() => ({
          get: vi.fn(async () => ({
            docs: consultationStore.map((c) => ({ id: c.id, data: () => c })),
          })),
        })),
      };
    }),
  },
}));

describe("hqReportExport router", () => {
  beforeEach(() => {
    auditLogStore.length = 0;
    consultationStore.length = 0;
    envelopeStore.clear();
    lastUploadedBuffer = null;
    process.env.SENSITIVE_ENVELOPE_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });

  it("rejects manager (팀장) caller with FORBIDDEN (403)", async () => {
    const caller = hqReportExportRouter.createCaller({
      user: { id: "mgr-1", role: "manager", name: "김팀장", email: "mgr@coway.test" },
    } as any);

    await expect(
      caller.create({ reason: "본사 분기 보고서 정산 목적 제출" })
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("allows president (사장) caller, filters by 60-day limit and envelope existence, logs audit, and generates password-encrypted xlsx", async () => {
    const now = Date.now();
    const tenDaysAgo = new Date(now - 10 * 86400000);
    const sixtyFiveDaysAgo = new Date(now - 65 * 86400000);

    const activeRrn = "900101-1234567";
    const encActive = encryptSensitiveData(activeRrn);
    envelopeStore.set("lead-active", {
      cipherText: encActive.cipherText,
      iv: encActive.iv,
      authTag: encActive.authTag,
      last4: encActive.last4,
    });

    const expiredRrn = "850202-2345678";
    const encExpired = encryptSensitiveData(expiredRrn);
    envelopeStore.set("lead-expired-60d", {
      cipherText: encExpired.cipherText,
      iv: encExpired.iv,
      authTag: encExpired.authTag,
      last4: encExpired.last4,
    });

    consultationStore.push(
      {
        id: "lead-active",
        name: "홍길동",
        phone: "010-1234-5678",
        status: "submitted-to-hq",
        submittedToHqAt: tenDaysAgo,
        productName: "아이콘 정수기",
        contractNumber: "CW-2026-0001",
        address: "서울시 강남구 테헤란로 1",
        assigneeName: "이플래너",
      },
      {
        id: "lead-no-envelope",
        name: "이몽룡",
        phone: "010-9876-5432",
        status: "submitted-to-hq",
        submittedToHqAt: tenDaysAgo,
      },
      {
        id: "lead-expired-60d",
        name: "성춘향",
        phone: "010-5555-6666",
        status: "submitted-to-hq",
        submittedToHqAt: sixtyFiveDaysAgo,
      }
    );

    const caller = hqReportExportRouter.createCaller({
      user: { id: "pres-1", role: "president", name: "김대표", email: "ceo@coway.test" },
    } as any);

    const result = await caller.create({
      reason: "2026년 9월 본사 정기 월간 보고 데이터 추출",
    });

    expect(result.success).toBe(true);
    expect(result.count).toBe(1);
    expect(result.password).toHaveLength(16);
    expect(result.url).toContain("https://r2.example.com/");

    expect(auditLogStore.length).toBe(1);
    const audit = auditLogStore[0];
    expect(audit.action).toBe("hq_report.export");
    expect(audit.count).toBe(1);
    expect(audit.consultationIds).toEqual(["lead-active"]);
    expect(audit.consultationIds.length).toBe(audit.count);
    expect(audit.sha256).toBeDefined();

    expect(lastUploadedBuffer).not.toBeNull();
    const uploadedBuffer = lastUploadedBuffer!;

    await expect(XlsxPopulate.fromDataAsync(uploadedBuffer)).rejects.toThrow();

    const opened = await XlsxPopulate.fromDataAsync(uploadedBuffer, { password: result.password });
    const sheet = opened.sheet(0);
    expect(sheet.cell("A1").value()).toBe("접수일");
    expect(sheet.cell("B2").value()).toBe("홍길동");
    expect(sheet.cell("C2").value()).toBe("010-1234-5678");
    expect(sheet.cell("E2").value()).toBe(activeRrn);
    expect(sheet.cell("G2").value()).toBe("아이콘 정수기");
    expect(sheet.cell("H2").value()).toBe("CW-2026-0001");
  });
});
