import type { FeatureFlag } from "./featureFlags.js";
import { MENU_FLAG_DEFS, MENU_FLAG_DISABLED_MESSAGE, menuFlagCategoryOf, menuFlagDescription } from "../../shared/adminMenuFlags.js";

// MENUFLAG1: 사이드바 메뉴 스위치(기본 켜짐, 관리자 화면 전용).
export const MENU_FLAGS: FeatureFlag[] = MENU_FLAG_DEFS.map((d) => ({
  key: d.key,
  name: `${d.label} 메뉴`,
  description: menuFlagDescription(d),
  category: menuFlagCategoryOf(d.group),
  isEnabled: true,
  disabledMessage: MENU_FLAG_DISABLED_MESSAGE,
  targetScope: "ADMIN_ONLY",
  updatedBy: "system",
  updatedAt: new Date(),
}));

export const EXTRA_FLAGS: FeatureFlag[] = [
  {
    key: "partner_code_auto_issue",
    name: "세컨드잡 회원 코드 자동 발급",
    description:
      "켜면 세컨드잡 신청이 들어올 때 자동으로 수락하고 회원 코드·회원 사이트 링크를 발급합니다(정기 작업 — 보통 10분 안, 늦어질 수 있음). 끄면 관리자가 수락할 때 발급합니다. 켠 뒤 들어온 신청만 자동 처리합니다.",
    category: "PARTNERS",
    isEnabled: false,
    disabledMessage: "",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
    hiddenFromPublic: true,
  },
  {
    key: "partner_doc_upload",
    name: "파트너 서류(신분증·통장 사본) 업로드",
    description:
      "켜면 세컨드잡 파트너 포털에서 신분증·통장 사본 서류를 업로드하고 확인할 수 있습니다. 끄면 서류 제출과 조회가 차단됩니다.",
    category: "PARTNERS",
    isEnabled: false,
    disabledMessage: "서류 제출 기능은 아직 준비 중입니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "partner_link_requires_contract",
    name: "추천 링크는 전자계약 서명 후 사용",
    description:
      "켜면 전자계약에 서명하지 않은 세컨드잡 파트너의 추천 링크로 들어온 상담은 실적·보상으로 잡히지 않고, 포털에서 추천 링크 대신 서명 안내가 보입니다. 외주 전자계약 연결 뒤에 켜세요.",
    category: "PARTNERS",
    isEnabled: false,
    disabledMessage: "",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "rrn_collection",
    name: "주민등록번호 수집 (외국인등록번호 포함)",
    description:
      "켜면 고객 접수 양식에 주민등록번호 입력칸이 표시되고 본사 보고 엑셀에 포함됩니다. 끄면 입력칸·저장·조회·엑셀 열이 모두 차단됩니다. (외국인등록번호 포함)",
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
    description: "상담원이 고객 1명에게 안내 문자를 직접 발송하는 기능입니다.",
    category: "SYSTEM",
    isEnabled: false,
    disabledMessage: "문자 발송이 꺼져 있습니다.",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  {
    key: "agent_confirm_sms",
    name: "상담 접수 확인 문자 발송",
    description: "대리 접수 또는 상담 신청 완료 시 고객에게 확인 문자를 자동으로 발송하는 기능입니다.",
    category: "SYSTEM",
    isEnabled: true,
    disabledMessage: "확인 문자를 보내지 않습니다(설정에서 꺼짐).",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
  ...MENU_FLAGS,
];
