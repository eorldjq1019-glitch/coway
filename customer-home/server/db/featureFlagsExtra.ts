import type { FeatureFlag } from "./featureFlags.js";

export const EXTRA_FLAGS: FeatureFlag[] = [
  {
    key: "partner_doc_upload",
    name: "파트너 서류(신분증·통장 사본) 업로드",
    description:
      "켜면 파트너 포털 서류 업로드·조회 API 가 열린다. 비공개 저장소 준비 전에는 켜지 마라",
    category: "PARTNERS",
    isEnabled: false,
    disabledMessage: "서류 제출 기능은 아직 준비 중입니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "rrn_collection",
    name: "주민등록번호 수집 (외국인등록번호 포함)",
    description:
      "켜면 손님 접수 양식에 주민등록번호 칸이 나오고 본사 보고 엑셀에 주민등록번호 열이 포함된다. 끄면 칸·저장·열람·엑셀 열이 모두 막힌다. (외국인등록번호 포함)",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "주민등록번호 수집이 꺼져 있습니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "sms_send",
    name: "상담원 문자 발송",
    description: "상담원이 손님 1명에게 문자 1건을 직접 발송하는 서버 기능",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "문자 발송은 아직 개발 전입니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
];
