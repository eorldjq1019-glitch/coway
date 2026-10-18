import type { FeatureFlag } from "./featureFlags.js";
import { FLAG_WIRING } from "../../shared/featureFlagWiring.js";

FLAG_WIRING.partner_code_auto_issue = "server";
FLAG_WIRING.agent_confirm_sms = "server";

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
  {
    key: "agent_confirm_sms",
    name: "에이전트 접수 확인 문자",
    description: "AI 에이전트 대리 접수 고객 확인 문자 발송 기능",
    category: "SYSTEM",
    isEnabled: true,
    disabledMessage: "확인 문자를 보내지 않습니다(개발자 콘솔에서 꺼짐).",
    targetScope: "ADMIN_ONLY",
    updatedBy: "system",
    updatedAt: new Date(),
  },
];
