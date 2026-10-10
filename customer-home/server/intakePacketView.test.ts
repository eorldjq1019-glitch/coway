import { describe, expect, it, vi, beforeEach } from "vitest";
import { buildOrUpdateIntakePacket, getIntakePacket } from "./db/intakePackets.js";
import { rebuildHqOrderedFields, buildPacketView } from "./db/intakePacketView.js";
import { DEFAULT_INTAKE_SCHEMA, evaluateIntakePacket } from "../shared/intakeRules.js";
import { firestore } from "./_core/firestore.js";
import { encryptLeadField } from "./db/leadCrypto.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: vi.fn(), runTransaction: vi.fn(), batch: vi.fn(), doc: vi.fn() },
  hasCredentials: false,
}));

describe("FX-B1: intakePacketView tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) 저장 문서에 hqOrderedFields 가 있어도 getIntakePacket 반환값의 hqOrderedFields 는 values 로 재조립한 값(저장된 가짜 값 LEAK 가 결과에 없음)", async () => {
    const rawStored = {
      consultationId: "lead-view-1",
      contractorType: "individual",
      schemaVersion: 1,
      isReady: true,
      values: {
        contractorName: encryptLeadField("홍길동"),
        phone: encryptLeadField("010-1234-5678"),
        installAddress: encryptLeadField("서울시 강남구 테헤란로 1"),
        birthOrRegNo: encryptLeadField("900101-1234567"),
      },
      hqOrderedFields: [
        { field: { key: "leak", label: "LEAK", type: "text", required: { individual: true }, hqOrder: 1 }, value: "LEAK" },
      ],
      updatedAt: new Date(),
    };

    vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: () => ({
            get: async () => ({ exists: true, data: () => DEFAULT_INTAKE_SCHEMA }),
          }),
        } as any;
      }
      return {
        doc: () => ({
          get: async () => ({ exists: true, data: () => rawStored }),
        }),
      } as any;
    });

    const packet = await getIntakePacket("lead-view-1");
    expect(packet).not.toBeNull();
    const leakFound = packet?.hqOrderedFields.some(
      (f: any) => f.value === "LEAK" || f.field.key === "leak" || f.field.label === "LEAK"
    );
    expect(leakFound).toBe(false);
    expect(packet?.hqOrderedFields.length).toBeGreaterThan(0);
    const contractorField = packet?.hqOrderedFields.find((f: any) => f.field.key === "contractorName");
    expect(contractorField?.value).toBe("홍길동");
  });

  it("(b) buildOrUpdateIntakePacket 이 tx.set 에 넘긴 객체에 hqOrderedFields 키가 없음", async () => {
    let savedPacketData: any = null;

    vi.spyOn(firestore, "runTransaction").mockImplementation(async (fn: any) =>
      fn({
        get: async (ref: any) => ref.get(),
        set: (_ref: any, data: any) => {
          savedPacketData = data;
        },
      })
    );

    const mockLead = {
      exists: true,
      data: () => ({ customerName: "홍길동", phone: "010-1234-5678" }),
    };

    vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: () => ({
            get: async () => ({ exists: true, data: () => DEFAULT_INTAKE_SCHEMA }),
          }),
        } as any;
      }
      return {
        doc: (docId: string) => ({
          id: docId,
          get: async () => (docId.includes("lead") ? mockLead : { exists: false, data: () => ({}) }),
          set: vi.fn((data: any) => { savedPacketData = data; }),
        }),
      } as any;
    });

    await buildOrUpdateIntakePacket(
      "lead-view-2",
      {
        installAddress: "서울시 서초구 서초대로 1",
        preferredDate1: "2026-10-15",
      },
      "individual"
    );

    expect(savedPacketData).not.toBeNull();
    expect("hqOrderedFields" in savedPacketData).toBe(false);
    expect(savedPacketData.hqOrderedFields).toBeUndefined();
  });

  it("(c) 반환값 hqOrderedFields 순서 = evaluateIntakePacket 결과와 같음", async () => {
    vi.spyOn(firestore, "runTransaction").mockImplementation(async (fn: any) =>
      fn({
        get: async (ref: any) => ref.get(),
        set: vi.fn(),
      })
    );

    const values = {
      contractorName: "홍길동",
      phone: "010-1234-5678",
      installAddress: "서울시 마포구 양화로 10",
      preferredDate1: "2026-10-20",
    };

    vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: () => ({
            get: async () => ({ exists: true, data: () => DEFAULT_INTAKE_SCHEMA }),
          }),
        } as any;
      }
      return {
        doc: () => ({
          get: async () => ({ exists: false, data: () => ({}) }),
          set: vi.fn(),
        }),
      } as any;
    });

    const packet = await buildOrUpdateIntakePacket("lead-view-3", values, "individual");
    const expected = evaluateIntakePacket(DEFAULT_INTAKE_SCHEMA, "individual", packet.values);

    expect(packet.hqOrderedFields.map((f) => f.field.key)).toEqual(
      expected.hqOrderedFields.map((f) => f.field.key)
    );
  });

  it("rebuildHqOrderedFields 와 buildPacketView 순수 함수 동작 검증", () => {
    const values = { contractorName: "테스트", phone: "010-0000-0000" };
    const fields = rebuildHqOrderedFields(DEFAULT_INTAKE_SCHEMA, "individual", values);
    expect(fields.find((f) => f.field.key === "contractorName")?.value).toBe("테스트");

    const data = {
      consultationId: "c-view-pure",
      contractorType: "individual",
      schemaVersion: 99,
      hqOrderedFields: [{ field: "leak", value: "LEAK" }],
      values: { ...values },
      updatedAt: new Date("2026-10-01T00:00:00Z"),
    };
    const view = buildPacketView(DEFAULT_INTAKE_SCHEMA, data, values);
    expect(view.consultationId).toBe("c-view-pure");
    expect(view.schemaVersion).toBe(DEFAULT_INTAKE_SCHEMA.version);
    expect(view.hqOrderedFields.some((f: any) => f.value === "LEAK")).toBe(false);
  });
});
