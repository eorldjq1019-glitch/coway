import type { ScreenHelp } from "../types";

export const MARKETING_HELP: Record<string, ScreenHelp> = {
  "/insights": {
    route: "/insights",
    summary: "상담 접수·계약 성과, 첫 응답 시간, 유입 경로, 상담원 순위 및 제품별 통계를 한눈에 보는 곳입니다.",
    tasks: [
      { text: "오늘·어제·이번 주·이번 달·30일 칩 또는 달력으로 조회 기간을 변경합니다.", minRole: "manager" },
      { text: "상담원별 배정·계약·전환율과 응답 속도 순위를 확인하고 CSV로 저장합니다.", minRole: "manager" },
      { text: "첫 응답 중앙값과 30분 안 응답, 4시간 마감 준수율 지표를 점검합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "방문 통계는 본사 전체 보기에서만 집계되며 지점 선택 시에는 상담 및 계약 지표만 표시됩니다.", minRole: "manager" },
      { text: "조회 기간은 최대 92일까지 가능하며 5,000건을 넘으면 일부만 계산될 수 있습니다.", minRole: "manager" },
      { text: "지점 선택 목록에서 본사 단위는 이름 옆에 (본사)가 붙어 표시됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminOpsDashboard.tsx"],
    sourceHash: "7f193cb4c2a0",
    reviewedAt: "2026-10-20",
  },
  "/marketing-consents": {
    route: "/marketing-consents",
    summary: "광고 문자 수신에 동의한 고객 목록을 보고 동의를 철회 처리하는 곳입니다.",
    tasks: [
      { text: "출처 및 2년 경과 재동의 필요 필터로 목록은 100명씩 불러오며 '더 보기'로 이어서 봅니다.", minRole: "manager" },
      { text: "철회 사유(2자 이상) 입력 후 확정 시 5초 뒤 저장되며 5초 내 되돌리기 가능합니다.", minRole: "manager" },
      { text: "CSV 내보내기에서 사유(5자 이상)를 적으면 실제 번호가 든 파일이 생성됩니다.", minRole: "president" },
    ],
    cautions: [
      { text: "5초가 지나 저장된 철회는 되돌릴 수 없으며 다운로드는 1시간 10회로 제한됩니다.", minRole: "manager" },
      { text: "CSV 는 한 번에 5,000건까지이며 넘으면 필터로 나눠 내보내야 합니다. 목록이 0건이면 내보내기 버튼이 꺼집니다.", minRole: "president" },
      { text: "자주 묻는 것: 총 N명 표기는 현재 불러온 인원수입니다(더 불러올 인원이 있으면 N+ 표기).", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminMarketingConsents.tsx"],
    sourceHash: "dca67863ce97",
    reviewedAt: "2026-10-23",
  },
  "/growth": {
    route: "/growth",
    summary: "제품 상세에 노출할 프로모션 혜택 안내와 결합 추천 규칙을 만들고 수정·삭제·켜기/끄기로 운영하는 곳입니다.",
    tasks: [
      { text: "상단 안내의 링크를 통해 전환 지표 및 퍼널 분석을 운영 대시보드에서 확인합니다.", minRole: "manager" },
      { text: "묶음 프로모션 탭에서 혜택 문구, 대상 제품, 최소 수량을 설정하고 등록·수정·삭제합니다.", minRole: "manager" },
      { text: "결합 추천 룰 탭에서 2개 이상 제품을 골라 함께 추천할 규칙을 설정하고 수정·삭제합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "프로모션 문구는 고객 화면에 그대로 노출되므로 실제 혜택인지 확인 후 켜세요.", minRole: "manager" },
      { text: "규칙 삭제는 대표 이상 권한이 필요하며 삭제 시 즉시 고객 화면 캐시가 갱신됩니다.", minRole: "president" },
    ],
    sourceFiles: ["client/src/pages/AdminGrowthStudio.tsx"],
    sourceHash: "4ac43d839404",
    reviewedAt: "2026-10-20",
  },
};
