export type ContractorType = "individual" | "soleProprietor" | "corporate" | "nonProfit";

export type IntakeFieldType =
  | "text"
  | "date"
  | "select"
  | "phone"
  | "address"
  | "file"
  | "checkbox"
  | "sensitive";

export interface IntakeSchemaField {
  key: string;
  label: string;
  type: IntakeFieldType;
  required: Record<ContractorType, boolean>;
  options?: string[];
  help?: string;
  hqOrder: number;
}

export interface IntakeSchema {
  version: number;
  contractorTypes: ContractorType[];
  fields: IntakeSchemaField[];
}

export const DEFAULT_INTAKE_SCHEMA: IntakeSchema = {
  version: 1,
  contractorTypes: ["individual", "soleProprietor", "corporate", "nonProfit"],
  fields: [
    {
      key: "contractorName",
      label: "계약자 성명 / 법인명",
      type: "text",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 1,
    },
    {
      key: "birthOrRegNo",
      label: "생년월일 (법인/사업자등록번호)",
      type: "text",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 2,
    },
    {
      key: "phone",
      label: "연락처 (휴대폰)",
      type: "phone",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 3,
    },
    {
      key: "installAddress",
      label: "설치 장소 주소",
      type: "address",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 4,
    },
    {
      key: "preferredDate1",
      label: "1차 희망 설치일",
      type: "date",
      required: { individual: true, soleProprietor: true, corporate: true, nonProfit: true },
      hqOrder: 5,
    },
    {
      key: "preferredDate2",
      label: "2차 희망 설치일",
      type: "date",
      required: { individual: false, soleProprietor: false, corporate: false, nonProfit: false },
      hqOrder: 6,
    },
    {
      key: "businessLicenseFile",
      label: "사업자등록증 사본",
      type: "file",
      required: { individual: false, soleProprietor: true, corporate: true, nonProfit: true },
      help: "발급일 3개월 이내의 서류",
      hqOrder: 7,
    },
    {
      key: "corporateSealFile",
      label: "법인인감증명서",
      type: "file",
      required: { individual: false, soleProprietor: false, corporate: true, nonProfit: false },
      help: "발급일 3개월 이내의 서류",
      hqOrder: 8,
    },
  ],
};

/**
 * 서류 발급일(issueDate)이 기준일(now)로부터 3개월 이내인지 검증하는 순수 함수
 */
export function isDocumentDateValidWithinMonths(
  issueDate: string | Date,
  maxMonths = 3,
  now = new Date()
): boolean {
  const date = typeof issueDate === "string" ? new Date(issueDate) : issueDate;
  if (isNaN(date.getTime())) return false;
  if (date > now) return false;

  const diffMonths =
    (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth());

  if (diffMonths < maxMonths) return true;
  if (diffMonths === maxMonths) return now.getDate() >= date.getDate();
  return false;
}

export function evaluateIntakePacket(
  schema: IntakeSchema,
  contractorType: ContractorType,
  values: Record<string, any>
): {
  isReady: boolean;
  missingFields: IntakeSchemaField[];
  completedFields: IntakeSchemaField[];
  hqOrderedFields: Array<{ field: IntakeSchemaField; value: any }>;
} {
  const sortedFields = [...schema.fields].sort((a, b) => a.hqOrder - b.hqOrder);
  const missingFields: IntakeSchemaField[] = [];
  const completedFields: IntakeSchemaField[] = [];
  const hqOrderedFields: Array<{ field: IntakeSchemaField; value: any }> = [];

  for (const field of sortedFields) {
    const isRequired = field.required[contractorType] ?? false;
    const val = values[field.key];
    const hasVal = val !== undefined && val !== null && String(val).trim() !== "";

    hqOrderedFields.push({ field, value: hasVal ? val : "" });

    if (isRequired && !hasVal) {
      missingFields.push(field);
    } else if (hasVal) {
      completedFields.push(field);
    }
  }

  return {
    isReady: missingFields.length === 0,
    missingFields,
    completedFields,
    hqOrderedFields,
  };
}

export function formatHqTabSeparated(
  hqOrderedFields: Array<{ field: IntakeSchemaField; value: any }>
): string {
  return hqOrderedFields
    .map(({ field, value }) => `${field.hqOrder}\t${field.label}\t${value || "-"}`)
    .join("\n");
}

/**
 * 민감정보 봉투(sensitive) 허용 여부 판정 순수 함수
 * 오직 주민등록번호(및 외국인등록번호) 필드만 sensitive 타입 허용
 * 주소, 생년월일, 연락처 등은 일반 필드로 상담 기록에 보관
 */
export function isAllowedSensitiveField(key: string, label?: string): boolean {
  const combined = `${key} ${label || ""}`.toLowerCase();
  return (
    combined.includes("residentregistration") ||
    combined.includes("residentnumber") ||
    combined.includes("alienregistration") ||
    combined.includes("resident_reg") ||
    combined.includes("rrn") ||
    combined.includes("주민등록번호") ||
    combined.includes("외국인등록번호") ||
    combined.includes("주민번호")
  );
}

export function validateIntakeFieldType(field: IntakeSchemaField): boolean {
  if (field.type === "sensitive") {
    return isAllowedSensitiveField(field.key, field.label);
  }
  return true;
}

