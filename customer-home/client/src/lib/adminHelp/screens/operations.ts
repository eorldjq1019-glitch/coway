import type { ScreenHelp } from "../types";

export const OPERATIONS_HELP: Record<string, ScreenHelp> = {
  "/operations": {
    route: "/operations",
    summary: "교대 인계 메모, 태그 일괄 부여, 진열 예약 및 자동화 스케줄을 다루는 곳입니다.",
    tasks: [
      { text: "지점 교대 인계 & 비상 공지 허브에서 메모를 등록하고 확인 여부를 기록합니다.", minRole: "manager" },
      { text: "제품 태그 일괄 배치 관리자에서 제품을 다중 선택해 태그를 부여하거나 해제합니다.", minRole: "manager" },
      { text: "진열 예약 등록 폼과 자동화 예약 게시 스케줄러에서 옛 쇼룸 장면 배포(고객 사이트 영향 없음) 예약 및 제품 카탈로그 예약을 확인·취소합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "태그 변경은 즉시 반영되며 예약 취소는 되돌릴 수 없습니다.", minRole: "manager" },
      { text: "보안 점검, 시스템 상태, 오류 관제는 개발자 › 관제·로그 메뉴로 이동했습니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminOperationsMonitor.tsx"],
    sourceHash: "85edb861104c",
    reviewedAt: "2026-10-19",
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
    summary: "직원 가입 승인, 직급 변경, 퇴사 처리, 로그인 인증(OTP) 초기화를 하는 곳입니다.",
    tasks: [
      { text: "가입 대기자에게 직급을 부여하여 승인하거나 가입을 거절합니다.", minRole: "president" },
      { text: "재직 직원의 직급을 변경하거나 권한 회수 및 퇴사 처리를 진행합니다.", minRole: "president" },
      { text: "OTP 초기화 사유(5자 이상)를 입력해 기존 인증 기기를 해제하고 재등록하도록 합니다.", minRole: "president" },
      { text: "상담 이력이 없는 계정은 완전 삭제하고 이력이 있으면 익명화 후 퇴사 처리합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "삭제·익명화는 복구할 수 없으며 익명화된 직원은 복구 승인이 불가능합니다.", minRole: "president" },
      { text: "본인 및 동급 이상 관리자, 타 지점 직원의 직급은 변경할 수 없습니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminUserApproval.tsx"],
    sourceHash: "5e747527f944",
    reviewedAt: "2026-10-14",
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
      { text: "규칙 저장 및 가격표 반영은 견적 산출에 즉시 적용되며 사전 백업을 권장합니다.", minRole: "president" },
      { text: "세컨드잡 기본 단가가 누락된 경우 미입력 제품군이 0원으로 처리되므로 주의하세요.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminPricingRules.tsx"],
    sourceHash: "166bbd21b4dc",
    reviewedAt: "2026-10-14",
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
    ],
    sourceFiles: ["client/src/pages/AdminAuditLogs.tsx"],
    sourceHash: "24233dfab50f",
    reviewedAt: "2026-10-17",
  },
};
