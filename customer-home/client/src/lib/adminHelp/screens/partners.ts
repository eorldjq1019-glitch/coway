import type { ScreenHelp } from "../types";

export const PARTNERS_HELP: Record<string, ScreenHelp> = {
  "/partner-leads": {
    route: "/partner-leads",
    summary: "세컨드잡(파트너) 지원자를 검토하고 승인·거절하는 곳입니다.",
    tasks: [
      { text: "탭과 검색으로 지원자 목록을 확인하고 상세 정보를 엽니다." },
      { text: "담당 상담원, 우선순위, 상담 결과를 변경하고 내부 메모를 저장합니다." },
      { text: "연락처 마스킹 해제 시 사유를 고르면 번호가 보이고 기록됩니다." },
      { text: "정식 파트너 승인 시 추천 코드와 전용 페이지 링크를 발급하거나 거절합니다.", minRole: "manager" },
      { text: "심사 기록 남기기로 의견을 기록하고 새 포털 링크를 발급하여 전달합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "승인과 거절은 되돌릴 수 없으며 전용 페이지 주소는 본인에게만 전달하세요." },
      { text: "지점이 없거나 코드 없이 유입된 지원서는 대표 및 개발자 계정에만 보입니다." },
      { text: "자주 묻는 것: 심사 기록 남기기는 의견용이며 승인은 정식 파트너 승인으로 합니다." },
    ],
    sourceFiles: ["client/src/pages/AdminPartnerLeads.tsx"],
    sourceHash: "670a30541738",
    reviewedAt: "2026-10-14",
  },
  "/partner-referrals": {
    route: "/partner-referrals",
    summary: "추천 코드별 실적을 보고 월 정산을 마감·확정하는 곳입니다.",
    tasks: [
      { text: "추천 코드나 이름으로 검색하고 행을 펼쳐 최근 유입 상담을 확인합니다." },
      { text: "코드 발급하기로 새 코드를 생성하고 코드 변경으로 과거 이력까지 일괄 이관합니다.", minRole: "president" },
      { text: "건당 단가표를 설정 및 저장하여 정산 계산에 반영합니다.", minRole: "president" },
      { text: "월별 실적(원천징수 3.3%)을 확인하고 판매인코드 매핑 후 정산 마감·확정·지급 완료를 처리합니다.", minRole: "president" },
      { text: "국세청 양식 CSV 다운로드로 세무 신고용 정산 자료를 내보냅니다.", minRole: "president" },
    ],
    cautions: [
      { text: "지급 완료 표시는 장부상 표기이며 실제 송금은 별도로 진행해야 합니다(취소 불가).", minRole: "president" },
      { text: "본사 판매인코드가 미매핑된 파트너가 있으면 월 확정이 차단됩니다.", minRole: "president" },
      { text: "자주 묻는 것: 개발자 센터에서 정산 스위치가 꺼져 있으면 메뉴 및 정산이 제한됩니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminReferralPerformance.tsx"],
    sourceHash: "c40641bff702",
    reviewedAt: "2026-10-14",
  },
  "/partner-hub": {
    route: "/partner-hub",
    summary: "세컨드잡 관리 화면 여섯 개를 탭으로 모아 둔 곳입니다.",
    tasks: [
      { text: "운영 분석 — 최근 30일 파트너 사이트 방문·신청 지표와 우수·무활동 파트너 현황을 확인합니다.", minRole: "manager" },
      { text: "콘텐츠 스튜디오 — 교육·공지·FAQ·후기 등 파트너 사이트 공개 콘텐츠를 등록하고 수정합니다.", minRole: "manager" },
      { text: "세컨드잡 홈 화면 — 파트너 첫 화면 히어로 슬라이드와 커리어 성공 카드를 관리합니다.", minRole: "president" },
      { text: "추천 캠페인 — 모집 캠페인 생성, 링크/QR 발급, 성과 분석 및 지원자 CSV를 받습니다.", minRole: "manager" },
      { text: "발송 준비 목록 — 알림 템플릿 문안 관리 및 대기 항목의 준비·재시도 상태를 정돈합니다.", minRole: "manager" },
      { text: "사이트 설정 — 카카오 채널 연결, 최고 수익·지원금 문구 및 산출 근거 메모를 저장합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "탭 안의 저장 및 삭제 작업은 즉시 반영되며 직급에 따라 허용된 탭만 노출됩니다.", minRole: "manager" },
      { text: "캠페인 지원자 CSV 파일에는 개인정보가 포함되어 있으므로 보관에 주의하세요.", minRole: "manager" },
      { text: "수익 및 지원금 홍보 문구는 실제 정산 실적 근거 메모가 있어야 첫 화면에 노출됩니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminPartnerHub.tsx"],
    sourceHash: "a202d9a879f8",
    reviewedAt: "2026-10-14",
  },
};
