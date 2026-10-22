import type { ScreenHelp } from "../types";

export const OPERATIONS_HELP: Record<string, ScreenHelp> = {
  "/overview": {
    route: "/overview",
    summary: "상담 접수, 계약, 렌탈료 현황 및 실시간 운영 지표를 한눈에 확인하는 곳입니다.",
    tasks: [
      { text: "오늘 신규 상담, 미응답 상담, 진행 중 상담 및 근무 인원을 확인합니다.", minRole: "president" },
      { text: "이번 달 총 계약 체결 건수와 예상 월 렌탈료 합계를 조회합니다.", minRole: "president" },
      { text: "기간별(7일/30일/90일) 일별 상담 및 계약 추이 그래프를 확인합니다.", minRole: "president" },
      { text: "지점별 상담 유입 및 계약 성과를 비교 분석합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "이번 달 계약 및 월 렌탈료는 선택한 조회 기간과 관계없이 이번 달 누적치입니다.", minRole: "president" },
      { text: "월 렌탈료는 확정된 최신 견적 또는 플랜 기준 추산액입니다.", minRole: "president" },
      { text: "집계 대상이 많으면 최근 일부만 집계했다는 안내가 표시되며, 이때 수치는 전체가 아닐 수 있습니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminOverview.tsx"],
    sourceHash: "16f3f8bb09f8",
    reviewedAt: "2026-10-23",
  },
  "/system": {
    route: "/system",
    summary: "고객 접수 양식, 세일즈 상담 문안, 홈 판매처 혜택 3칸을 설정하는 곳입니다.",
    tasks: [
      { text: "고객 접수 양식 카드에서 신청 폼 필드 항목과 필수 여부를 설정합니다.", minRole: "president" },
      { text: "세일즈 상담 도우미 문안 카드에서 추천 멘트 및 상담 스크립트를 개정합니다.", minRole: "president" },
      { text: "홈 혜택 카드에서 '코웨이 공식 판매처 혜택' 3칸의 제목·설명을 고치고 홈 노출을 켭니다.", minRole: "president" },
    ],
    cautions: [
      { text: "접수 양식과 세일즈 문안은 저장 즉시 고객 화면 및 상담창에 반영됩니다.", minRole: "president" },
      { text: "사실과 다른 혜택은 켜지 마세요(표시광고법). 저장 후 홈 반영까지 몇 분 걸릴 수 있습니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminSystem.tsx"],
    sourceHash: "76d155025abc",
    reviewedAt: "2026-10-18",
  },
  "/branches": {
    route: "/branches",
    summary: "본사·지점·대리점을 나무 구조로 등록하고 관리하는 곳입니다.",
    tasks: [
      { text: "계층(본사/지점/대리점), 조직명, 고유 코드를 입력하여 새 조직을 등록합니다.", minRole: "president" },
      { text: "조직명, 코드, 상위 조직 관계를 수정합니다(하위 조직을 상위로 지정 불가).", minRole: "president" },
      { text: "활성/비활성 상태를 토글하여 직원 배정 및 신규 등록 목록 노출을 제어합니다.", minRole: "president" },
      { text: "하위 조직·직원·상담이 없는 지점에 한해 영구 삭제를 처리합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "삭제는 되돌릴 수 없으며 등록 후 조직 계층 종류는 변경할 수 없습니다.", minRole: "president" },
      { text: "직원의 소속 지점 지정은 직원 승인·권한 메뉴에서 진행합니다.", minRole: "president" },
      { text: "조직 목록 및 상위 조직 선택에서 본사 단위는 이름 옆에 (본사)가 붙어 표시됩니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminBranchManager.tsx"],
    sourceHash: "4605ebe676d4",
    reviewedAt: "2026-10-19",
  },
  "/approvals": {
    route: "/approvals",
    summary: "직원 가입 승인, 직급 변경, 퇴사 처리, 로그인 인증(OTP) 초기화 및 상담원 배정 제외를 설정하는 곳입니다.",
    tasks: [
      { text: "가입 대기자에게 직급을 부여하여 승인하거나 가입을 거절합니다.", minRole: "president" },
      { text: "재직 직원의 직급을 변경하거나 권한 회수 및 퇴사 처리를 진행합니다.", minRole: "president" },
      { text: "상담원 카드에서 휴가 등으로 인한 '배정 제외(휴가)' 설정 및 복귀일을 지정하거나 제외를 해제합니다." },
      { text: "OTP 초기화 사유(5자 이상)를 입력해 기존 인증 기기를 해제하고 재등록하도록 합니다.", minRole: "president" },
      { text: "상담 이력이 없는 계정은 완전 삭제하고 이력이 있으면 익명화 후 퇴사 처리합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "삭제·익명화는 복구할 수 없으며 익명화된 직원은 복구 승인이 불가능합니다.", minRole: "president" },
      { text: "본인 및 동급 이상 관리자, 타 지점 직원의 직급은 변경할 수 없습니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminUserApproval.tsx"],
    sourceHash: "8dcba095b5fd",
    reviewedAt: "2026-10-21",
  },
  "/pricing-rules": {
    route: "/pricing-rules",
    summary: "고객 견적 할인·등록비·카드 할인, 제품 가격표, 세컨드잡 단가를 정하는 곳입니다.",
    tasks: [
      { text: "전역 정책 탭에서 결합할인, 선납할인, 사업자할인, 제휴카드 구간을 수정·저장합니다.", minRole: "president" },
      { text: "특판 코드를 추가 또는 삭제하고 코드별 성과를 분석합니다.", minRole: "president" },
      { text: "가격표 CSV 업로드 후 검증을 거쳐 프로덕션에 일괄 반영합니다.", minRole: "president" },
      { text: "가격 이력에서 이전 버전 가격표를 조회하고 선택 시점으로 롤백 복원합니다.", minRole: "president" },
      { text: "세컨드잡 제품별 건당 수수료 기준 단가를 설정합니다(원천징수 3.3% 자동 계산).", minRole: "president" },
    ],
    cautions: [
      { text: "규칙 조회 실패 시 저장 버튼이 비활성화되므로 다시 시도 후 저장해야 합니다.", minRole: "president" },
      { text: "규칙 저장 및 가격표 반영은 견적 산출에 즉시 적용되며 사전 백업을 권장합니다.", minRole: "president" },
      { text: "세컨드잡 기본 단가가 누락된 경우 미입력 제품군이 0원으로 처리되므로 주의하세요.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminPricingRules.tsx"],
    sourceHash: "f2a905290de2",
    reviewedAt: "2026-10-23",
  },
  "/legal": {
    route: "/legal",
    summary: "개인정보처리방침과 이용약관을 개정해 새 버전으로 발행하는 곳입니다.",
    tasks: [
      { text: "문서 종류를 선택하고 본문과 시행일자를 편집한 뒤 미리보기를 확인합니다.", minRole: "president" },
      { text: "개정 저장 시 새 버전이 발행되고 이전 버전은 이력에 보관되며 감사 기록이 남습니다.", minRole: "president" },
      { text: "시행일을 미래로 설정하면 개정 예정 공지로 노출되며 해당 일자 0시부터 적용됩니다.", minRole: "president" },
      { text: "과거 버전 이력에서 이전 약관 본문을 불러와 재편집할 수 있습니다.", minRole: "president" },
    ],
    cautions: [
      { text: "상호·대표자 등 필수 치환자({{...}})가 누락된 경우 저장이 차단됩니다.", minRole: "president" },
      { text: "약관은 법적 구속력을 가지므로 충분한 법률 검토를 거친 뒤 개정하세요.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminLegalDocs.tsx"],
    sourceHash: "243fb4ef4134",
    reviewedAt: "2026-10-20",
  },
  "/audit-logs": {
    route: "/audit-logs",
    summary: "누가 언제 무엇을 바꿨는지 보는 읽기 전용 기록입니다.",
    tasks: [
      { text: "기간, 작업자, 동작 유형 필터로 감사 기록을 조회하고 상세 변경 내역을 봅니다.", minRole: "president" },
      { text: "법적 소명용 CSV 다운로드로 감사 기록을 파일로 내보냅니다(선기록 검증).", minRole: "president" },
      { text: "최대 1년 기간의 감사 로그를 대용량 CSV 파일로 내보냅니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "기록에는 개인정보가 포함될 수 있으므로 내려받은 파일 보관에 유의하세요.", minRole: "president" },
      { text: "감사 로그는 총 5년간 안전하게 보존되며 임의 수정이나 삭제가 불가능합니다.", minRole: "president" },
      { text: "자주 묻는 것: 고객 번호 열람 이력은 번호 마스킹 해제 동작으로 확인합니다.", minRole: "president" },
      { text: "CSV 는 한 번에 10,000건까지이며 넘으면 기간을 좁혀야 합니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminAuditLogs.tsx"],
    sourceHash: "24233dfab50f",
    reviewedAt: "2026-10-23",
  },
};
