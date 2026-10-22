import { describe, it, expect, vi, beforeEach } from "vitest";
import { filterSensitiveFields, getEffectiveIntakeSchema, isRrnCollectionEnabled } from "./db/intakeSchemaGate.js";
import { getIntakePacket } from "./db/intakePackets.js";
import { intakeRouter } from "./routers/intake.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import type { IntakeSchema } from "../shared/intakeRules.js";

const mockFlagState = { isEnabled: false };
let listFlagsShouldThrow = false;

vi.mock("./db/featureFlags.js", () => {
  const getFlags = () => {
    if (listFlagsShouldThrow) {
      throw new Error("Firestore connection error");
    }
    return [
      {
        key: "rrn_collection",
        name: "주민등록번호 수집",
        description: "테스트 플래그",
        category: "SYSTEM",
        isEnabled: mockFlagState.isEnabled,
        disabledMessage: "주민등록번호 수집이 꺼져 있습니다.",
        targetScope: "ADMIN_ONLY",
        updatedBy: "system",
        updatedAt: new Date(),
      },
    ];
  };
  return {
    listFeatureFlags: vi.fn(async () => getFlags()),
    listFeatureFlagsWithState: vi.fn(async () => ({ flags: getFlags(), state: "fresh" })),
  };
});

const mockSchema: IntakeSchema = {
  version: 1,
  contractorTypes: ["individual"],
  fields: [
    {
      key: "contractorName",
      label: "계약자명",
      type: "text",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 1,
    },
    {
      key: "residentRegistrationNumber",
      label: "주민등록번호",
      type: "sensitive",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 2,
    },
  ],
};

const storeDocMap = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => {
              if (docId === "intakeSchema") {
                return { exists: true, data: () => mockSchema };
              }
              return { exists: false, data: () => undefined };
            }),
          })),
        };
      }
      return {
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => {
            const data = storeDocMap.get(`${colName}/${docId}`);
            return { exists: Boolean(data), data: () => data };
          }),
        })),
      };
    }),
  },
}));

const mockStoreEnvelope = vi.fn();
const mockRevealEnvelope = vi.fn();

vi.mock("./db/sensitiveEnvelopes.js", () => ({
  storeSensitiveEnvelope: (...args: any[]) => mockStoreEnvelope(...args),
  revealSensitiveEnvelope: (...args: any[]) => mockRevealEnvelope(...args),
  getSensitiveRetentionDays: vi.fn().mockResolvedValue(30),
}));

vi.mock("./db/crm.js", () => ({
  getConsultationRequestByPortalToken: vi.fn(async (token: string) => {
    if (token === "valid-portal-token-1234567890") {
      return { id: "cons-123", name: "홍길동" };
    }
    return null;
  }),
  getConsultationRequestById: vi.fn(async (id: string) => ({ id, name: "홍길동", branchId: "branch-1" })),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async () => true),
}));

describe("FX-C2 rrn_collection feature flag toggle unit tests", () => {
  beforeEach(() => {
    mockFlagState.isEnabled = false;
    listFlagsShouldThrow = false;
    storeDocMap.clear();
    mockStoreEnvelope.mockClear();
    mockRevealEnvelope.mockClear();
  });

  it("(a) 꺼짐: getEffectiveIntakeSchema 결과에 sensitive 필드 없음, 원본 스키마 불변", async () => {
    mockFlagState.isEnabled = false;
    const effective = await getEffectiveIntakeSchema();
    expect(effective.fields.some((f) => f.type === "sensitive")).toBe(false);
    expect(mockSchema.fields.some((f) => f.type === "sensitive")).toBe(true);

    const filterTest = filterSensitiveFields(mockSchema, false);
    expect(filterTest.fields.some((f) => f.type === "sensitive")).toBe(false);
    expect(mockSchema.fields.length).toBe(2);
  });

  it("(b) 꺼짐 + 스키마에 required sensitive 필드 + 나머지 필수 값 다 있음 -> isReady true, missingKeys 및 hqOrderedFields 에 sensitive 없음", async () => {
    mockFlagState.isEnabled = false;
    storeDocMap.set("intakePackets/cons-123", {
      consultationId: "cons-123",
      contractorType: "individual",
      schemaVersion: 1,
      values: { contractorName: "홍길동" },
    });

    const packet = await getIntakePacket("cons-123");
    expect(packet).not.toBeNull();
    expect(packet?.isReady).toBe(true);
    expect(packet?.missingKeys).not.toContain("residentRegistrationNumber");
    expect(packet?.hqOrderedFields.some((f) => f.field.type === "sensitive")).toBe(false);
  });

  it("(c) 켜짐: 같은 상황에서 sensitive 키가 missingKeys 에 있음", async () => {
    mockFlagState.isEnabled = true;
    storeDocMap.set("intakePackets/cons-123", {
      consultationId: "cons-123",
      contractorType: "individual",
      schemaVersion: 1,
      values: { contractorName: "홍길동" },
    });

    const packet = await getIntakePacket("cons-123");
    expect(packet).not.toBeNull();
    expect(packet?.isReady).toBe(false);
    expect(packet?.missingKeys).toContain("residentRegistrationNumber");
    expect(packet?.hqOrderedFields.some((f) => f.field.type === "sensitive")).toBe(true);
  });

  it("(d) 꺼짐: storeSensitive·revealSensitive 가 FORBIDDEN, storeSensitiveEnvelope·revealSensitiveEnvelope 호출 0회", async () => {
    mockFlagState.isEnabled = false;
    const publicCaller = intakeRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const agentCaller = intakeRouter.createCaller({
      user: { openId: "agent-1", role: "agent", name: "상담원", branchId: "branch-1" },
      req: { ip: "127.0.0.1" },
    } as any);

    await expect(
      publicCaller.storeSensitive({
        portalToken: "valid-portal-token-1234567890",
        plainText: "900101-1234567",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(
      agentCaller.revealSensitive({ consultationId: "cons-123" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockStoreEnvelope).toHaveBeenCalledTimes(0);
    expect(mockRevealEnvelope).toHaveBeenCalledTimes(0);
  });

  it("(e) 플래그 조회 throw(캐시 없음) -> isRrnCollectionEnabled false, storeSensitive FORBIDDEN", async () => {
    listFlagsShouldThrow = true;
    const enabled = await isRrnCollectionEnabled();
    expect(enabled).toBe(false);

    const publicCaller = intakeRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await expect(
      publicCaller.storeSensitive({
        portalToken: "valid-portal-token-1234567890",
        plainText: "900101-1234567",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("(f) systemConfigs.portalIntakeSchema 는 꺼짐일 때 sensitive 없음, intakeSchema 는 꺼짐이어도 sensitive 유지", async () => {
    mockFlagState.isEnabled = false;
    const caller = systemConfigsRouter.createCaller({} as any);

    const portalSchema = await caller.portalIntakeSchema();
    expect(portalSchema.fields.some((f) => f.type === "sensitive")).toBe(false);

    const rawSchema = await caller.intakeSchema();
    expect(rawSchema.fields.some((f) => f.type === "sensitive")).toBe(true);
  });

  it("(g) 꺼짐 + 옛 values 에 sensitive 키 값 -> 응답 values 에 그 키 없음", async () => {
    mockFlagState.isEnabled = false;
    storeDocMap.set("intakePackets/cons-old-sensitive", {
      consultationId: "cons-old-sensitive",
      contractorType: "individual",
      schemaVersion: 1,
      values: { contractorName: "홍길동", residentRegistrationNumber: "900101-1234567" },
    });

    const packet = await getIntakePacket("cons-old-sensitive");
    expect(packet?.values.residentRegistrationNumber).toBeUndefined();
    expect(packet?.values.contractorName).toBe("홍길동");
  });

  it("(h) 켜짐 + 옛 values 에 sensitive 키 값 -> 응답 values 에 그 키 있음", async () => {
    mockFlagState.isEnabled = true;
    storeDocMap.set("intakePackets/cons-old-sensitive", {
      consultationId: "cons-old-sensitive",
      contractorType: "individual",
      schemaVersion: 1,
      values: { contractorName: "홍길동", residentRegistrationNumber: "900101-1234567" },
    });

    const packet = await getIntakePacket("cons-old-sensitive");
    expect(packet?.values.residentRegistrationNumber).toBe("900101-1234567");
    expect(packet?.values.contractorName).toBe("홍길동");
  });
});

