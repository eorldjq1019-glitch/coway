import type { ScreenHelp } from "../types";

export const PARTNERS_HELP: Record<string, ScreenHelp> = {
  "/partner-leads": {
    route: "/partner-leads",
    summary: "세컨드잡(파트너) 지원자를 검토하고 승인·거절하는 곳입니다.",
    tasks: [
      { text: "지원자를 누르면 상세(이름·가린 전화, '번호 보기'는 사유 입력 후)를 확인하고 검토합니다." },
      { text: "상태·담당자를 한글로 변경하고 내부 메모와 처리 이력을 기록·확인합니다." },
      { text: "대표 이상은 [엑셀로 받기](사유 입력·기록 남음·전화 기본 가림, '연락처 포함'은 확인 한 번 더)로 지원자 목록을 다운로드합니다.", minRole: "president" },
      { text: "정식 파트너 승인 시 추천 코드와 전용 페이지 링크를 발급하거나 거절합니다.", minRole: "manager" },
      { text: "심사 기록 남기기로 의견을 기록하고 새 포털 링크를 발급하여 전달합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "승인과 거절은 되돌릴 수 없으며 전용 페이지 주소는 본인에게만 전달하세요." },
      { text: "지점이 없거나 코드 없이 유입된 지원서는 대표 및 개발자 계정에만 보입니다." },
      { text: "자주 묻는 것: 심사 기록 남기기는 의견용이며 승인은 정식 파트너 승인으로 합니다." },
    ],
    sourceFiles: ["client/src/pages/AdminPartnerLeads.tsx"],
    sourceHash: "bb37c4256bde",
    reviewedAt: "2026-10-19",
  },
  "/partner-referrals": {
    route: "/partner-referrals",
    summary: "추천 코드별 실적을 보고, 세컨드잡 보상을 승인하고, 월 정산을 마감·확정·지급 처리하는 곳입니다.",
    tasks: [
      { text: "추천 코드나 이름으로 검색하고 행을 펼쳐 최근 6개월 실적(계약·소개 건수, 금액, 지급 상태)과 최근 유입 상담을 확인합니다." },
      { text: "맨 위 '추천 코드 발급'(대표 이상 — 이름·전화·지점 넣으면 CW로 시작하는 코드 발급, 발급 뒤 고객용 링크+광고 고지 문구 복사)으로 새 코드를 생성합니다.", minRole: "president" },
      { text: "코드 목록의 [탈퇴 처리](대표 이상 — 사유 입력, 이후 그 링크 상담은 본사 실적, 지난 실적·정산은 유지, 되돌리기는 개발자)로 파트너 활동을 종료합니다.", minRole: "president" },
      { text: "링크 복사는 회원 전용 주소(사이트 주소 뒤 /m/코드)를 복사합니다. 고객이 링크를 누르면 30일 동안 그 사람 추천으로 기억(코드 자체는 기한 없음)되며, 이 기간 상담 접수 시 해당 회원 실적으로 들어갑니다(예전 ?ref= 링크도 호환)." },
      { text: "코드 변경으로 과거 이력까지 일괄 이관합니다.", minRole: "president" },
      { text: "보상 승인 대기에서 상담원이 신청한 보상을 보고 계약 보상·소개 보상 중 하나를 골라 승인하거나, 사유를 적어 반려합니다.", minRole: "manager" },
      { text: "건당 단가표를 설정 및 저장하여 정산 계산에 반영합니다.", minRole: "president" },
      { text: "월 정산은 마감 → 회원별 확정 → 실제 송금 뒤 회원별 지급 완료 체크 순서로 처리합니다. 남은 회원 모두 지급 완료로 한 번에 처리할 수도 있습니다.", minRole: "president" },
      { text: "지급 뒤 계약이 취소된 건은 차감 후보로 올라옵니다. 적용할 달을 골라 차감하거나 면제합니다.", minRole: "president" },
      { text: "국세청 양식 CSV 다운로드로 세무 신고용 정산 자료를 내보냅니다.", minRole: "president" },
    ],
    cautions: [
      { text: "계약 완료 단계만으로는 보상이 생기지 않습니다. 상담 상세에서 계약번호로 신청하고 팀장 이상이 승인해야 정산에 들어갑니다." },
      { text: "신청한 사람은 승인할 수 없고(대표 제외), 같은 계약번호는 한 번만 쓸 수 있습니다." },
      { text: "지급 완료 체크는 장부 표시이며 실제 송금은 따로 해야 합니다. 잘못 체크했으면 사유를 적고 되돌릴 수 있습니다.", minRole: "president" },
      { text: "본사 실적 대조는 참고용이며 판매인코드가 없어도 확정할 수 있습니다.", minRole: "president" },
      { text: "자주 묻는 것: 개발자 센터에서 정산 스위치가 꺼져 있으면 메뉴 및 정산이 제한됩니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminReferralPerformance.tsx"],
    sourceHash: "a48a0ef09725",
    reviewedAt: "2026-10-19",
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
