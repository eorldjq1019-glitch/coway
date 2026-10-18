import type { ScreenHelp } from "../types";

export const TODAY_HELP: Record<string, ScreenHelp> = {
  "/": {
    route: "/",
    summary: "오늘 들어온 상담 수와 상담원 근무 상태를 한눈에 보는 첫 화면입니다.",
    tasks: [
      { text: "숫자 카드 9개를 누르기 → 상담원 인박스로 이동합니다." },
      { text: "새로고침 → 숫자를 다시 불러옵니다(2분 자동 폴링 ON/OFF로 켜고 끌 수 있으며 선택이 기억됩니다)." },
      { text: "+ 신규 고객 등록(Alt+N) → 전화로 온 고객을 직접 등록합니다." },
      { text: "최근 접수 상담 줄의 배정 → 상담 관리 화면으로 이동합니다." },
      { text: "승인 센터 → 직원 승인 화면으로 이동합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "골든타임 초과는 접수 후 30분 초과 신규 건이며 최근 300건 기준입니다." },
      { text: "고객 이름과 전화번호는 마스킹 처리되어 일부가 가려져 보입니다." },
      { text: "10분간 조작이 없으면 지표 자동 갱신이 일시정지되지만 새 상담 감지와 알림 종은 계속 동작합니다." },
      { text: "자주 묻는 것: 평균 첫 응답 기록이 없으면 — 로 표기됩니다." },
    ],
    sourceFiles: ["client/src/pages/AdminDashboard.tsx"],
    sourceHash: "97a4fbc10c24",
    reviewedAt: "2026-10-19",
  },
  "/inbox": {
    route: "/inbox",
    summary: "나에게 배정된 상담을 카드로 보고 바로 처리하는 곳입니다.",
    tasks: [
      { text: "내 배정/지점 전체 탭 및 필터로 목록을 좁히며 Live 자동 갱신을 켭니다." },
      { text: "카드를 누르면 상담 관리 창이 열려 진행 단계와 일정을 확인합니다." },
      { text: "대리 접수 건의 확인 문자 문구를 만들어 복사합니다." },
      { text: "취소 확정 및 파기/마스킹 요청을 확인창을 거쳐 처리합니다." },
      { text: "고객 데이터 엑셀 및 본사 보고용 내보내기를 사유 입력 후 실행합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "파기 및 마스킹 처리는 되돌릴 수 없습니다." },
      { text: "엑셀 내려받기 시 연락처 마스킹 해제는 감사 기록에 남으며 10분 내 받아야 합니다." },
      { text: "자주 묻는 것: 미배정 탭은 담당자가 지정되지 않은 상담 목록입니다." },
    ],
    sourceFiles: ["client/src/pages/AdminInbox.tsx"],
    sourceHash: "40ee97892cb0",
    reviewedAt: "2026-10-17",
  },
  "/customers": {
    route: "/customers",
    summary: "상담 건을 단계별 칸반이나 표로 보고 통화·견적·예약·본사 접수를 처리하는 곳입니다.",
    tasks: [
      { text: "칸반 보드에서 단계별 카드를 확인하고 내가 받기로 담당을 지정합니다." },
      { text: "고객 테이블에서 검색 및 필터 저장을 활용합니다." },
      { text: "다중 체크 후 일괄 막대에서 담당자·접수 상태·태그를 한 번에 적용합니다.", minRole: "manager" },
      { text: "상담 상세 창을 열면 15분 선점 잠금이 적용됩니다." },
      { text: "다른 사람의 선점 잠금을 팀장 해제 버튼으로 강제 해제합니다.", minRole: "manager" },
      { text: "상세 창에서 진행 단계 변경, 자동 배정, 재통화 예약, 견적 및 방문 일정을 등록합니다." },
      { text: "전화번호 눈 모양 아이콘을 누르고 사유를 선택해 번호를 확인합니다." },
    ],
    cautions: [
      { text: "본사 전산 등록 후 본사 이관 완료 처리를 눌러야 주민번호 보관본 자동 삭제가 예약됩니다." },
      { text: "문구 복사 버튼은 클립보드 복사만 수행하며 실제 전송은 문자 칸에서 발송합니다." },
      { text: "계약 완료 변경 시 계약 건수와 정산에 즉시 반영되며 개인정보 파기는 취소 불가합니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminCustomers.tsx"],
    sourceHash: "2b9cbd02e963",
    reviewedAt: "2026-10-14",
  },
};
