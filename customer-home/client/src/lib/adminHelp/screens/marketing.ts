import type { ScreenHelp } from "../types";

export const MARKETING_HELP: Record<string, ScreenHelp> = {
  "/reports": {
    route: "/reports",
    summary: "접수부터 설치까지의 전환 흐름, 상담원별 실적, 방문·설치 일정을 보는 곳입니다.",
    tasks: [
      { text: "기간(7일/30일/전체) 선택 시 전환 퍼널·실적표·유입 경로가 다시 계산됩니다.", minRole: "manager" },
      { text: "새로고침 버튼 → 최신 지표를 다시 불러옵니다(자동 새로고침이 없으며 옆에 마지막 갱신 시각이 표시됩니다).", minRole: "manager" },
      { text: "성과 대장 CSV 다운로드로 실적표를 파일로 저장합니다.", minRole: "manager" },
      { text: "방문 및 설치 캘린더에서 iCal 연동 링크를 복사해 외부 달력에 구독합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "화면을 열 때 1회 조회 후 자동 새로고침이 없으므로 최신 지표는 새로고침 버튼으로 갱신하세요.", minRole: "manager" },
      { text: "달력 구독 주소를 아는 사람은 일정을 볼 수 있으므로 외부에 공유하지 마세요.", minRole: "manager" },
      { text: "견적서 편집기는 미리보기 전용으로 저장되지 않으며 다운로드는 txt 형식입니다.", minRole: "manager" },
      { text: "자주 묻는 것: 상담 관리 창에서 계약 완료로 바꾼 건만 계약 건수에 집계됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminReports.tsx"],
    sourceHash: "7eb0cad9beb6",
    reviewedAt: "2026-10-19",
  },
  "/visitors": {
    route: "/visitors",
    summary: "사이트에 들어온 사람 수, 머문 위치, 상담 신청까지 이어진 비율을 보는 곳입니다.",
    tasks: [
      { text: "사이트(옛 3D 쇼룸/세컨드잡)와 기간(7·14·30일)을 선택해 다시 집계합니다.", minRole: "manager" },
      { text: "방문자 수·재방문율·전환율 카드와 일별 그래프, 상위 조회 장면을 확인합니다.", minRole: "manager" },
      { text: "유입 및 기기 통계에서 모바일/PC 비율, 직접 유입, 세컨드잡 유입을 봅니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "재방문율은 2일 이상 방문 비율이며 전환율은 방문 대비 신청 완료 비율입니다.", minRole: "manager" },
      { text: "모바일/PC 수치는 인원수가 아닌 행동 로그 수이며 결과는 약 1분간 보관됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminVisitorAnalytics.tsx"],
    sourceHash: "1fba13d88e0e",
    reviewedAt: "2026-10-19",
  },
  "/marketing-consents": {
    route: "/marketing-consents",
    summary: "광고 문자 수신에 동의한 고객 목록을 보고 동의를 철회 처리하는 곳입니다.",
    tasks: [
      { text: "출처 및 2년 경과 재동의 필요 필터로 최대 100명 단위 목록을 조회합니다.", minRole: "manager" },
      { text: "철회 사유(2자 이상) 입력 후 확정 시 5초 뒤 저장되며 5초 내 되돌리기 가능합니다.", minRole: "manager" },
      { text: "CSV 내보내기에서 사유(5자 이상)를 적으면 실제 번호가 든 파일이 생성됩니다.", minRole: "president" },
    ],
    cautions: [
      { text: "5초가 지나 저장된 철회는 되돌릴 수 없으며 다운로드는 1시간 10회로 제한됩니다.", minRole: "manager" },
      { text: "자주 묻는 것: 총 N명 표기는 현재 불러온 인원수입니다(100명 이상 시 100+ 표기).", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminMarketingConsents.tsx"],
    sourceHash: "1b45dac7430c",
    reviewedAt: "2026-10-14",
  },
  "/growth": {
    route: "/growth",
    summary: "제품 상세에 노출할 프로모션 혜택 안내와 결합 추천 규칙을 만들고 켜고 끄는 곳입니다.",
    tasks: [
      { text: "전체 지점의 최근 7일 탐색·플랜 저장·접수·체결 합계 지표를 확인합니다.", minRole: "manager" },
      { text: "묶음 프로모션 탭에서 혜택 문구와 대상 제품을 정해 생성하고 켜기/끄기로 관리합니다.", minRole: "manager" },
      { text: "결합 추천 룰 탭에서 2개 이상 제품을 골라 함께 보면 좋은 제품 추천을 운영합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "프로모션 문구는 고객 화면에 그대로 노출되므로 실제 혜택인지 확인 후 켜세요.", minRole: "manager" },
      { text: "수정/삭제 없이 켜기/끄기 토글로 제어하며 고객 화면 반영까지 수 분이 걸릴 수 있습니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminGrowthStudio.tsx"],
    sourceHash: "5b4e487f07eb",
    reviewedAt: "2026-10-14",
  },
};
