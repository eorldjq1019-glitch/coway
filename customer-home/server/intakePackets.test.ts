import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  buildOrUpdateIntakePacket,
  submitIntakeToHq,
  updateLeadHqStage,
} from "./db/intakePackets.js";
import { firestore } from "./_core/firestore.js";
import "../shared/intakeRules.test.js";
import { DEFAULT_INTAKE_SCHEMA } from "../shared/intakeRules.js";

describe("M26: 접수 패킷 라이프사이클 및 본사 접수 전이 테스트 (intakePackets.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(firestore, "runTransaction").mockImplementation(async (fn: any) =>
      fn({
        get: async (ref: any) => ref.get(),
        set: (ref: any, data: any) => ref.set(data),
      })
    );
  });

  it("1. 패킷 조립 및 미완결 판정: 필수 항목 누락 시 isReady=false 및 missingKeys 산출", async () => {
    const mockLead = {
      exists: true,
      data: () => ({
        customerName: "홍길동",
        phone: "010-1234-5678",
      }),
    };

    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => mockLead,
        set: vi.fn().mockResolvedValue(undefined),
      }),
    } as any);

    const packet = await buildOrUpdateIntakePacket("lead-test-1", {}, "individual");
    expect(packet.consultationId).toBe("lead-test-1");
    expect(packet.isReady).toBe(false);
    expect(packet.missingKeys).toContain("installAddress");
    expect(packet.missingKeys).toContain("preferredDate1");

    spyCol.mockRestore();
  });

  it("2. 접수 완료 거부: isReady가 false인 상태에서 submitIntakeToHq 호출 시 오류 발생", async () => {
    const mockPacket = {
      exists: true,
      data: () => ({
        consultationId: "lead-test-2",
        isReady: false,
        schemaVersion: 1,
      }),
    };

    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => mockPacket,
      }),
    } as any);

    await expect(
      submitIntakeToHq("lead-test-2", { id: "agent-1", name: "김상담", role: "branch_manager" })
    ).rejects.toThrow("접수 필수 항목이 아직 완결되지 않아");

    spyCol.mockRestore();
  });

  it("3. 접수 완료 성공: 완결된 패킷 접수 시 submitted-to-hq 및 schemaVersion 기록", async () => {
    const mockSchema = {
      ...DEFAULT_INTAKE_SCHEMA,
      version: 3,
    };
    const mockPacket = {
      exists: true,
      data: () => ({
        consultationId: "lead-test-3",
        isReady: true,
        schemaVersion: 3,
        values: {
          contractorName: "박완결",
          birthOrRegNo: "900101-1234567",
          phone: "010-1234-5678",
          installAddress: "서울시 강남구 역삼동 123",
          preferredDate1: "2026-10-25",
        },
      }),
    };

    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    const mockAdd = vi.fn().mockResolvedValue({ id: "act-1" });
    const spyCol = vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: () => ({
            get: async () => ({
              exists: true,
              data: () => mockSchema,
            }),
          }),
        } as any;
      }
      return {
        doc: () => ({
          get: async () => mockPacket,
          update: mockUpdate,
          delete: vi.fn().mockResolvedValue(undefined),
        }),
        add: mockAdd,
      } as any;
    });

    const res = await submitIntakeToHq("lead-test-3", {
      id: "agent-2",
      name: "박매니저",
      role: "branch_manager",
    });

    expect(res.success).toBe(true);
    expect(res.schemaVersion).toBe(3);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        leadStage: "submitted-to-hq",
        status: "submitted-to-hq",
        submittedBy: "agent-2",
        schemaVersion: 3,
      })
    );

    spyCol.mockRestore();
  });

  it("4. 본사 상태 전이 순서: submitted-to-hq -> hq-review -> contract-sent -> install-scheduled -> installed", async () => {
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    const mockAdd = vi.fn().mockResolvedValue({ id: "act-2" });
    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        update: mockUpdate,
      }),
      add: mockAdd,
    } as any);

    const stages = [
      "submitted-to-hq",
      "hq-review",
      "contract-sent",
      "install-scheduled",
      "installed",
    ] as const;

    for (const stage of stages) {
      await updateLeadHqStage("lead-test-4", stage, { id: "agent-1", name: "김상담" });
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          leadStage: stage,
        })
      );
    }

    spyCol.mockRestore();
  });

  it("5. 패킷 병합 우선순위 검증: 신규 입력값이 기존 패킷값을 덮어쓰고, 리드 불변 데이터(이름/연락처)는 리드 원본이 최우선", async () => {
    const mockLead = {
      exists: true,
      data: () => ({
        customerName: "원본고객명",
        phone: "010-0000-1111",
        installAddress: "서울시 강남구 리드주소",
      }),
    };
    const mockExistingPacket = {
      exists: true,
      data: () => ({
        values: {
          installAddress: "서울시 강남구 기존패킷주소",
          preferredDate1: "2026-09-10",
          notes: "기존 메모",
        },
      }),
    };

    const spyCol = vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === "consultationRequests") {
        return { doc: () => ({ get: async () => mockLead }) } as any;
      }
      if (colName === "intakePackets") {
        return {
          doc: () => ({
            get: async () => mockExistingPacket,
            set: vi.fn().mockResolvedValue(undefined),
          }),
        } as any;
      }
      return { doc: () => ({ get: async () => ({ exists: false }) }) } as any;
    });

    const packet = await buildOrUpdateIntakePacket("lead-merge-test", {
      installAddress: "서울시 서초구 신규입력주소",
      contractorName: "위조고객명",
      phone: "010-9999-9999",
      customField: "신규 커스텀",
    });

    expect(packet.values.installAddress).toBe("서울시 서초구 신규입력주소");
    expect(packet.values.contractorName).toBe("원본고객명");
    expect(packet.values.phone).toBe("010-0000-1111");
    expect(packet.values.preferredDate1).toBe("2026-09-10");
    expect(packet.values.notes).toBe("기존 메모");
    expect(packet.values.customField).toBe("신규 커스텀");

    spyCol.mockRestore();
  });
});
