import { describe, expect, it, vi, beforeEach } from "vitest";
import { buildOrUpdateIntakePacket, getIntakePacket } from "./db/intakePackets.js";
import { firestore } from "./_core/firestore.js";
import { encryptLeadField } from "./db/leadCrypto.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: vi.fn(), runTransaction: vi.fn(), batch: vi.fn(), doc: vi.fn() },
  hasCredentials: false,
}));

describe("SEC1: intakePackets encryption tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("저장 시 이름·전화·주소·이메일·생년월일·예금주 문자열이 전부 enc:v1: 로 암호화되어 저장된다", async () => {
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
      data: () => ({
        customerName: "홍길동",
        phone: "010-1234-5678",
      }),
    };
    const mockPacket = {
      exists: false,
      data: () => ({}),
    };

    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: (docId: string) => ({
        id: docId,
        get: async () => (docId.includes("lead") ? mockLead : mockPacket),
        set: vi.fn((data: any) => {
          savedPacketData = data;
        }),
      }),
    } as any);

    await buildOrUpdateIntakePacket(
      "lead-enc-1",
      {
        contractorName: "홍길동",
        phone: "010-1234-5678",
        installAddress: "서울특별시 강남구 테헤란로 123",
        email: "hong@example.com",
        birthDate: "1990-01-01",
        accountHolder: "홍길동",
        agreeTerms: true,
        itemCount: 2,
      },
      "individual"
    );

    expect(savedPacketData).not.toBeNull();
    const vals = savedPacketData.values;
    expect(vals.contractorName).toMatch(/^enc:v1:/);
    expect(vals.phone).toMatch(/^enc:v1:/);
    expect(vals.installAddress).toMatch(/^enc:v1:/);
    expect(vals.email).toMatch(/^enc:v1:/);
    expect(vals.birthDate).toMatch(/^enc:v1:/);
    expect(vals.accountHolder).toMatch(/^enc:v1:/);
    // 숫자와 불리언은 암호화되지 않고 원본 유지
    expect(vals.agreeTerms).toBe(true);
    expect(vals.itemCount).toBe(2);
  });

  it("조회 시 getIntakePacket이 암호화된 값을 복호화하여 원문으로 반환한다", async () => {
    const rawStored = {
      consultationId: "lead-enc-2",
      isReady: true,
      schemaVersion: 1,
      values: {
        contractorName: encryptLeadField("김철수"),
        phone: encryptLeadField("010-9876-5432"),
        installAddress: encryptLeadField("부산광역시 해운대구 마린시티 456"),
        email: encryptLeadField("kim@example.com"),
        birthDate: encryptLeadField("1985-05-05"),
        accountHolder: encryptLeadField("김철수"),
        agreeTerms: true,
      },
    };

    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => rawStored,
        }),
      }),
    } as any);

    const packet = await getIntakePacket("lead-enc-2");
    expect(packet).not.toBeNull();
    expect(packet?.values.contractorName).toBe("김철수");
    expect(packet?.values.phone).toBe("010-9876-5432");
    expect(packet?.values.installAddress).toBe("부산광역시 해운대구 마린시티 456");
    expect(packet?.values.email).toBe("kim@example.com");
    expect(packet?.values.birthDate).toBe("1985-05-05");
    expect(packet?.values.accountHolder).toBe("김철수");
    expect(packet?.values.agreeTerms).toBe(true);
  });

  it("이미 암호화된 값(enc:v1: 접두사)은 이중 암호화되지 않고 유지된다", async () => {
    let savedPacketData: any = null;

    vi.spyOn(firestore, "runTransaction").mockImplementation(async (fn: any) =>
      fn({
        get: async (ref: any) => ref.get(),
        set: (_ref: any, data: any) => {
          savedPacketData = data;
        },
      })
    );

    const preEncryptedPhone = encryptLeadField("010-1111-2222");

    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => ({ exists: false, data: () => ({}) }),
        set: vi.fn(),
      }),
    } as any);

    await buildOrUpdateIntakePacket(
      "lead-enc-3",
      {
        phone: preEncryptedPhone,
        installAddress: "서울시 종로구",
      },
      "individual"
    );

    expect(savedPacketData).not.toBeNull();
    expect(savedPacketData.values.phone).toBe(preEncryptedPhone);
    expect(savedPacketData.values.phone).not.toMatch(/^enc:v1:enc:v1:/);
  });
});
