import { describe, expect, it, vi, beforeEach } from "vitest";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { encryptLeadField } from "./db/leadCrypto.js";

let mockConsultations: any[] = [];
let mockAuditLogs: any[] = [];

vi.mock("./_core/firestore.js", () => {
  function makeQuery(items: any[]) {
    let filtered = [...items];
    const qObj: any = {
      where: vi.fn(() => qObj),
      orderBy: vi.fn(() => qObj),
      limit: vi.fn(() => qObj),
      get: vi.fn(async () => ({
        docs: filtered.map((l) => ({ id: l.id, data: () => l })),
      })),
    };
    return qObj;
  }

  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "auditLogs") {
          return {
            add: vi.fn(async (data: any) => {
              mockAuditLogs.push(data);
              return { id: `audit-${mockAuditLogs.length}` };
            }),
          };
        }
        return makeQuery(mockConsultations);
      }),
    },
  };
});

describe("SEC1: CSV Export Decryption and Rate Limiting Tests", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    mockConsultations = [];
    mockAuditLogs = [];
    vi.clearAllMocks();
  });

  it("1. 상담 내보내기 시 암호화된 전화번호가 복호화된 후 마스킹되어 CSV에 포함된다 (enc:v1: 노출 차단)", async () => {
    const rawPhone = "010-1234-5678";
    const encPhone = encryptLeadField(rawPhone);
    const encName = encryptLeadField("홍길동");

    mockConsultations.push({
      id: "lead-csv-1",
      customerName: encName,
      phone: encPhone,
      createdAt: new Date("2026-09-01T00:00:00Z"),
      status: "new",
      leadStage: "new",
    });

    const caller = consultationsExportRouter.createCaller({
      user: { id: "p1", openId: "pres-csv-1", role: "president", email: "pres@coway.test" },
    } as any);

    const res = await caller.exportCsv({
      reason: "보안 테스트",
      includeContact: false,
    });

    expect(res.csv).not.toContain("enc:v1:");
    expect(res.csv).toContain("010-****-5678");
    expect(res.csv).toContain("홍길동");
  });

  it("2. 마케팅 내보내기 시 암호화된 필드가 복호화되고 맨 위에 내보낸 사람/시각 행이 포함된다", async () => {
    const rawPhone = "010-9876-5432";
    const encPhone = encryptLeadField(rawPhone);
    const encName = encryptLeadField("이순신");

    mockConsultations.push({
      id: "lead-mkt-1",
      name: encName,
      phone: encPhone,
      marketingConsentAt: new Date("2026-08-01T12:00:00Z"),
      source: "customer",
    });

    const caller = marketingConsentsRouter.createCaller({
      user: { id: "p2", openId: "pres-mkt-1", role: "president", email: "ceo@coway.test" },
    } as any);

    const res = await caller.exportCsv({
      reason: "마케팅 발송 준비",
    });

    expect(res.csv.startsWith("\uFEFF내보낸 사람: ceo@coway.test, 내보낸 시각:")).toBe(true);
    expect(res.csv).not.toContain("enc:v1:");
    expect(res.csv).toContain("이순신");
    expect(res.csv).toContain("010-9876-5432");
  });

  it("3. 마케팅 내보내기 11번째 호출 시 TOO_MANY_REQUESTS가 발생한다", async () => {
    mockConsultations.push({
      id: "lead-mkt-2",
      name: "테스트고객",
      phone: "010-0000-0000",
      marketingConsentAt: new Date(),
    });

    const caller = marketingConsentsRouter.createCaller({
      user: { id: "p3", openId: "pres-mkt-limit", role: "president", email: "limit@coway.test" },
    } as any);

    for (let i = 0; i < 10; i++) {
      const res = await caller.exportCsv({ reason: `반복 내보내기 ${i + 1}` });
      expect(res.csv).toBeDefined();
    }

    await expect(caller.exportCsv({ reason: "11번째 내보내기 초과 시도" })).rejects.toThrow(/요청이 너무 많습니다/);
  });
});
