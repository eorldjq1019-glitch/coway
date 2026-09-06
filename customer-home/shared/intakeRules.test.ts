import { describe, expect, it } from "vitest";
import {
  DEFAULT_INTAKE_SCHEMA,
  evaluateIntakePacket,
  isDocumentDateValidWithinMonths,
  formatHqTabSeparated,
  IntakeSchema,
  isAllowedSensitiveField,
} from "./intakeRules.js";

describe("M26: 본사 접수 스키마 및 패킷 완결성 검증 (intakeRules.test.ts)", () => {
  it("1. 유형별 필수 항목: 개인 고객은 사업자 서류가 없어도 필수 충족 시 isReady=true", () => {
    const values = {
      contractorName: "김철수",
      birthOrRegNo: "900101-1",
      phone: "010-1234-5678",
      installAddress: "서울시 강남구 테헤란로 1",
      preferredDate1: "2026-09-10",
    };

    const res = evaluateIntakePacket(DEFAULT_INTAKE_SCHEMA, "individual", values);
    expect(res.isReady).toBe(true);
    expect(res.missingFields.length).toBe(0);
  });

  it("2. 법인 고객 필수 항목: corporate 유형은 법인인감증명서(corporateSealFile) 누락 시 isReady=false", () => {
    const values = {
      contractorName: "(주)코빌",
      birthOrRegNo: "123-81-00000",
      phone: "010-1234-5678",
      installAddress: "서울시 서초구 서초대로 2",
      preferredDate1: "2026-09-15",
      businessLicenseFile: "https://r2.example.com/license.pdf",
      // corporateSealFile 누락
    };

    const res = evaluateIntakePacket(DEFAULT_INTAKE_SCHEMA, "corporate", values);
    expect(res.isReady).toBe(false);
    expect(res.missingFields.some((f) => f.key === "corporateSealFile")).toBe(true);
  });

  it("3. 사업자 서류 발급일 3개월 경계: 70일 전은 유효, 110일 전은 만료 처리", () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const validDate = new Date("2026-07-01T00:00:00Z"); // 약 2개월 전
    const expiredDate = new Date("2026-05-01T00:00:00Z"); // 4개월 전
    const futureDate = new Date("2026-10-01T00:00:00Z"); // 미래 일자

    expect(isDocumentDateValidWithinMonths(validDate, 3, now)).toBe(true);
    expect(isDocumentDateValidWithinMonths(expiredDate, 3, now)).toBe(false);
    expect(isDocumentDateValidWithinMonths(futureDate, 3, now)).toBe(false);
  });

  it("4. 코드 수정 없는 동적 스키마 반영: 스키마에 새 필드를 추가하면 즉시 필수 검사에 반영된다", () => {
    const dynamicSchema: IntakeSchema = {
      version: 2,
      contractorTypes: ["individual", "soleProprietor", "corporate", "nonProfit"],
      fields: [
        ...DEFAULT_INTAKE_SCHEMA.fields,
        {
          key: "customPasscode",
          label: "공동현관 비밀번호",
          type: "text",
          required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
          hqOrder: 99,
        },
      ],
    };

    const values = {
      contractorName: "김철수",
      birthOrRegNo: "900101-1",
      phone: "010-1234-5678",
      installAddress: "서울시 강남구 테헤란로 1",
      preferredDate1: "2026-09-10",
      // customPasscode 미입력
    };

    const res = evaluateIntakePacket(dynamicSchema, "individual", values);
    expect(res.isReady).toBe(false);
    expect(res.missingFields.some((f) => f.key === "customPasscode")).toBe(true);
  });

  it("5. 본사 입력 순서(hqOrder) 및 탭 구분 텍스트 복사 형식", () => {
    const values = {
      contractorName: "홍길동",
      phone: "010-9999-8888",
    };
    const res = evaluateIntakePacket(DEFAULT_INTAKE_SCHEMA, "individual", values);
    const tabText = formatHqTabSeparated(res.hqOrderedFields);

    expect(tabText).toContain("1\t계약자 성명 / 법인명\t홍길동");
    expect(tabText).toContain("3\t연락처 (휴대폰)\t010-9999-8888");
  });

  it("6. isAllowedSensitiveField: 주민등록번호·외국인등록번호만 민감정보 허용", () => {
    expect(isAllowedSensitiveField("residentRegistrationNumber")).toBe(true);
    expect(isAllowedSensitiveField("foreignerRegistrationNumber")).toBe(true);
    expect(isAllowedSensitiveField("anyKey", "주민등록번호")).toBe(true);
    expect(isAllowedSensitiveField("anyKey", "주민 등록 번호")).toBe(true);
    expect(isAllowedSensitiveField("anyKey", "외국인등록번호")).toBe(true);

    expect(isAllowedSensitiveField("rrn", "주민번호")).toBe(false);
    expect(isAllowedSensitiveField("installAddress", "설치 장소 주소")).toBe(false);
    expect(isAllowedSensitiveField("birthOrRegNo", "생년월일")).toBe(false);
    expect(isAllowedSensitiveField("phone", "연락처")).toBe(false);
  });

  it("7. (d) 주소 필드는 민감 봉투가 아닌 일반 상담 기록(intakePackets)에 저장된다", () => {
    const addressField = DEFAULT_INTAKE_SCHEMA.fields.find((f) => f.key === "installAddress");
    expect(addressField).toBeDefined();
    expect(addressField?.type).toBe("address");
    expect(addressField?.type).not.toBe("sensitive");
    expect(isAllowedSensitiveField(addressField?.key || "", addressField?.label)).toBe(false);

    const evaluated = evaluateIntakePacket(DEFAULT_INTAKE_SCHEMA, "individual", {
      contractorName: "홍길동",
      birthOrRegNo: "900101-1",
      phone: "010-1234-5678",
      installAddress: "서울특별시 강남구 테헤란로 123",
      preferredDate1: "2026-09-10",
    });

    const addrResult = evaluated.hqOrderedFields.find((f) => f.field.key === "installAddress");
    expect(addrResult?.value).toBe("서울특별시 강남구 테헤란로 123");
    expect(addrResult?.field.type).toBe("address");
  });
});

