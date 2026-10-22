import { describe, expect, it, vi, beforeEach } from "vitest";
import { hqReportExportRouter, consumeToken, hqReportTokens, escapeXlsxCell } from "./routers/hqReportExport.js";
import { encryptSensitiveData } from "./_core/sensitiveEnvelope.js";
import { encryptLeadField } from "./db/leadCrypto.js";
// @ts-expect-error untyped
import XlsxPopulate from "xlsx-populate";

const auditLogStore: any[] = [];
const consultationStore: any[] = [];
const envelopeStore: Map<string, any> = new Map();
const tokenStore: Map<string, any> = new Map();
const blobStore: Map<string, any> = new Map();
let lastUploadedBuffer: Buffer | null = null;
const mockStoragePut = vi.fn(async (key: string, data: Buffer) => {
  lastUploadedBuffer = data;
  return { key, url: `/assets/${key}` };
});
const mockStorageDelete = vi.fn(async () => true);

let rrnFlagEnabled = true;

vi.mock("./db/featureFlags.js", () => {
  const getFlags = () => [
    {
      key: "rrn_collection",
      name: "주민등록번호 수집",
      category: "SYSTEM",
      isEnabled: rrnFlagEnabled,
      disabledMessage: "꺼짐",
      targetScope: "ADMIN_ONLY",
      updatedBy: "system",
      updatedAt: new Date(),
    },
  ];
  return {
    listFeatureFlags: vi.fn(async () => getFlags()),
    listFeatureFlagsWithState: vi.fn(async () => ({ flags: getFlags(), state: "fresh" })),
  };
});

vi.mock("./storage.js", () => ({
  storagePut: (...args: any[]) => mockStoragePut(...args),
  storageDelete: (k: string) => mockStorageDelete(k),
  storageGetObject: vi.fn(async () => null),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        delete: async (ref: any) => ref.delete(),
        set: async (ref: any, val: any) => ref.set(val),
      };
      return cb(tx);
    }),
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
      if (col === "hqReportTokens") {
        return {
          doc: vi.fn((id: string) => ({
            set: vi.fn(async (d: any) => { tokenStore.set(id, d); }),
            get: vi.fn(async () => ({ exists: tokenStore.has(id), data: () => tokenStore.get(id) })),
            delete: vi.fn(async () => { tokenStore.delete(id); }),
          })),
        };
      }
      if (col === "hqReportBlobs") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            set: vi.fn(async (d: any) => { blobStore.set(id, d); }),
            get: vi.fn(async () => ({ exists: blobStore.has(id), id, data: () => blobStore.get(id) })),
            delete: vi.fn(async () => { blobStore.delete(id); }),
          })),
        };
      }
      const q: any = {
        where: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn(async () => ({
          docs: consultationStore.map((c) => ({ id: c.id, data: () => c })),
        })),
      };
      return q;
    }),
  },
}));

const mockBatchGetSensitiveEnvelopes = vi.fn();

vi.mock("./db/sensitiveEnvelopes.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/sensitiveEnvelopes.js")>();
  return {
    ...actual,
    batchGetSensitiveEnvelopes: (ids: string[]) => {
      mockBatchGetSensitiveEnvelopes(ids);
      return actual.batchGetSensitiveEnvelopes(ids);
    },
  };
});

describe("hqReportExport router", () => {
  beforeEach(() => {
    auditLogStore.length = 0;
    consultationStore.length = 0;
    envelopeStore.clear();
    tokenStore.clear();
    blobStore.clear();
    hqReportTokens.clear();
    lastUploadedBuffer = null;
    mockStoragePut.mockClear();
    mockStorageDelete.mockClear();
    mockBatchGetSensitiveEnvelopes.mockClear();
    rrnFlagEnabled = true;
    process.env.SENSITIVE_ENVELOPE_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });


  it("1. 팀장 호출 시 403 거부", async () => {
    const caller = hqReportExportRouter.createCaller({
      user: { id: "mgr-1", role: "manager", name: "김팀장" },
    } as any);
    await expect(caller.create({ from: "2026-08-01", to: "2026-08-31", reason: "본사 분기 보고서" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("2. from/to 필수 검증 및 92일 초과 시 에러", async () => {
    const caller = hqReportExportRouter.createCaller({ user: { id: "p1", role: "president" } } as any);
    await expect((caller as any).create({ reason: "사유만 입력" })).rejects.toThrow();
    await expect(caller.create({ from: "2026-01-01", to: "2026-06-01", reason: "92일 초과 범위" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("3. 대표 정상 추출, 암호화 엑셀, 단일 사용 토큰 및 R2 즉시 삭제", async () => {
    const now = Date.now();
    const tenDaysAgo = new Date(now - 10 * 86400000);
    const encActive = encryptSensitiveData("900101-1234567");
    envelopeStore.set("lead-active", { ...encActive, last4: encActive.last4 });
    envelopeStore.set("lead-corrupt", { cipherText: "corrupted-hex", iv: "invalid-iv", authTag: "invalid", last4: "0000" });

    consultationStore.push(
      { id: "lead-active", name: "홍길동", phone: "010-1234-5678", status: "submitted-to-hq", submittedToHqAt: tenDaysAgo, productName: "아이콘", contractNumber: "CW-1", address: "서울시 강남구" },
      { id: "lead-no-env", name: "이몽룡", phone: "010-9876-5432", status: "submitted-to-hq", submittedToHqAt: tenDaysAgo },
      { id: "lead-corrupt", name: "성춘향", phone: "010-5555-6666", status: "submitted-to-hq", submittedToHqAt: tenDaysAgo }
    );

    const caller = hqReportExportRouter.createCaller({ user: { id: "pres-1", role: "president", name: "대표" } } as any);
    const result = await caller.create({ from: "2026-08-01", to: "2026-09-07", reason: "본사 보고 데이터 추출" });

    expect(result.success).toBe(true);
    expect(result.count).toBe(1);
    expect(result.password).toHaveLength(16);
    expect(result.url).toMatch(/^\/api\/hq-report\/[a-f0-9]{64}$/);
    expect(result.failedIds).toContain("lead-corrupt");
    expect(result.truncated).toBe(false);

    expect(auditLogStore.length).toBe(1);
    expect(auditLogStore[0].consultationIds).toEqual(["lead-active"]);
    expect(auditLogStore[0].failedIds).toContain("lead-corrupt");

    // storagePut 호출 0회 및 hqReportBlobs 저장 확인
    expect(mockStoragePut).toHaveBeenCalledTimes(0);
    expect(blobStore.has(result.token)).toBe(true);

    // 1회용 토큰 및 hqReportBlobs 소거 확인
    const token = result.token;
    const consumed = await consumeToken(token);
    expect(consumed).not.toBeNull();
    expect(consumed?.filename).toBe(result.filename);
    expect(blobStore.has(token)).toBe(false);
    expect(mockStorageDelete).toHaveBeenCalledTimes(0);

    // 엑셀 암호화 확인
    const opened = await XlsxPopulate.fromDataAsync(consumed!.buffer!, { password: result.password });
    expect(opened.sheet(0).cell("B2").value()).toBe("홍길동");

    // 2회째 다운로드 404 (토큰 소거 확인)
    const consumedAgain = await consumeToken(token);
    expect(consumedAgain).toBeNull();
  }, 30_000);

  it("4. 1000건 초과 시 truncated: true 반영", async () => {
    for (let i = 0; i < 1005; i++) {
      consultationStore.push({ id: `lead-${i}`, status: "submitted-to-hq", submittedToHqAt: new Date() });
    }
    const caller = hqReportExportRouter.createCaller({ user: { id: "pres-1", role: "president" } } as any);
    const result = await caller.create({ from: "2026-09-01", to: "2026-09-07", reason: "대량 데이터 추출" });
    expect(result.truncated).toBe(true);
    expect(auditLogStore[auditLogStore.length - 1].truncated).toBe(true);
  }, 30_000);

  it("5. XLSX 셀 수식(=, +, -, @, \\t, \\r) 이스케이프 방어 (=1+1 -> '=1+1)", async () => {
    const enc = encryptSensitiveData("900101-1234567");
    envelopeStore.set("lead-formula", { ...enc, last4: enc.last4 });
    consultationStore.push({
      id: "lead-formula",
      name: "=1+1",
      phone: "+821012345678",
      address: "@malicious",
      productName: "-discount",
      status: "submitted-to-hq",
      submittedToHqAt: new Date(),
    });

    const caller = hqReportExportRouter.createCaller({ user: { id: "pres-1", role: "president" } } as any);
    const result = await caller.create({ from: "2026-09-01", to: "2026-09-07", reason: "수식 인젝션 테스트" });

    expect(escapeXlsxCell("=1+1")).toBe("'=1+1");
    expect(escapeXlsxCell("+SUM(A1)")).toBe("'+SUM(A1)");
    expect(escapeXlsxCell("-100")).toBe("'-100");
    expect(escapeXlsxCell("@admin")).toBe("'@admin");
    expect(escapeXlsxCell("\tcmd")).toBe("'\tcmd");
    expect(escapeXlsxCell("\rcmd")).toBe("'\rcmd");
    expect(escapeXlsxCell("일반문자열")).toBe("일반문자열");

    const consumed = await consumeToken(result.token);
    expect(consumed).not.toBeNull();
    const opened = await XlsxPopulate.fromDataAsync(consumed!.buffer!, { password: result.password });
    const sheet = opened.sheet(0);
    // B2 = name, C2 = phone, F2 = address, G2 = product
    expect(sheet.cell("B2").value()).toBe("'=1+1");
    expect(sheet.cell("C2").value()).toBe("'+821012345678");
    expect(sheet.cell("F2").value()).toBe("'@malicious");
    expect(sheet.cell("G2").value()).toBe("'-discount");
  }, 30_000);

  it("6. rrn_collection 꺼짐 시: 8열 헤더, 주민등록번호 열 없음, 봉투 없는 후보도 행에 포함", async () => {
    rrnFlagEnabled = false;
    const now = Date.now();
    const tenDaysAgo = new Date(now - 10 * 86400000);

    consultationStore.push(
      { id: "lead-1", name: "홍길동", phone: "010-1234-5678", status: "submitted-to-hq", submittedToHqAt: tenDaysAgo, productName: "아이콘", contractNumber: "CW-1", address: "서울시 강남구" },
      { id: "lead-no-env", name: "이몽룡", phone: "010-9876-5432", status: "submitted-to-hq", submittedToHqAt: tenDaysAgo }
    );

    const caller = hqReportExportRouter.createCaller({ user: { id: "pres-1", role: "president", name: "대표" } } as any);
    const result = await caller.create({ from: "2026-08-01", to: "2026-09-07", reason: "본사 보고 데이터 추출 (꺼짐)" });

    expect(result.success).toBe(true);
    expect(result.count).toBe(2);
    expect(mockBatchGetSensitiveEnvelopes).not.toHaveBeenCalled();

    const consumed = await consumeToken(result.token);

    expect(consumed).not.toBeNull();
    const opened = await XlsxPopulate.fromDataAsync(consumed!.buffer!, { password: result.password });
    const sheet = opened.sheet(0);
    expect(sheet.cell("A1").value()).toBe("접수일");
    expect(sheet.cell("B1").value()).toBe("고객명");
    expect(sheet.cell("C1").value()).toBe("연락처");
    expect(sheet.cell("D1").value()).toBe("생년월일");
    expect(sheet.cell("E1").value()).toBe("설치 주소");
    expect(sheet.cell("F1").value()).toBe("상품");
    expect(sheet.cell("G1").value()).toBe("계약번호");
    expect(sheet.cell("H1").value()).toBe("담당");
    expect(sheet.cell("I1").value()).toBeUndefined();
  }, 30_000);
  it("7. 본사 리포트 고객명·연락처 enc:v1: 복호화 및 손상 시 '확인 불가' 대체", async () => {
    rrnFlagEnabled = false;
    const encName = encryptLeadField("홍길동");
    const encPhone = encryptLeadField("010-1234-5678");
    const corruptName = "enc:v1:corrupt:invalid:data";
    const corruptPhone = "enc:v1:bad";

    consultationStore.push(
      {
        id: "lead-enc-normal",
        name: encName,
        phone: encPhone,
        status: "submitted-to-hq",
        submittedToHqAt: new Date(),
        productName: "정수기",
      },
      {
        id: "lead-enc-corrupt",
        name: corruptName,
        phone: corruptPhone,
        status: "submitted-to-hq",
        submittedToHqAt: new Date(),
        productName: "공기청정기",
      }
    );

    const caller = hqReportExportRouter.createCaller({ user: { id: "pres-1", role: "president", name: "대표" } } as any);
    const result = await caller.create({ from: "2026-08-01", to: "2026-09-07", reason: "복호화 검증" });
    expect(result.success).toBe(true);

    const consumed = await consumeToken(result.token);
    expect(consumed).not.toBeNull();
    const opened = await XlsxPopulate.fromDataAsync(consumed!.buffer!, { password: result.password });
    const sheet = opened.sheet(0);

    // Row 2: lead-enc-normal -> decrypted to "홍길동", "010-1234-5678"
    expect(sheet.cell("B2").value()).toBe("홍길동");
    expect(sheet.cell("C2").value()).toBe("010-1234-5678");

    // Row 3: lead-enc-corrupt -> "확인 불가"
    expect(sheet.cell("B3").value()).toBe("확인 불가");
    expect(sheet.cell("C3").value()).toBe("확인 불가");
    expect(sheet.cell("F3").value()).toBe("공기청정기");
  }, 30_000);
});
