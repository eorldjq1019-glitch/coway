import type { ScreenHelp } from "../types";

export const DEV_HELP: Record<string, ScreenHelp> = {
  "/developer-console": {
    route: "/developer-console",
    summary: "기능 스위치, 비상 정지, 외부 서비스 연결 키를 다루는 개발자 전용 화면입니다.",
    tasks: [
      { text: "전사 긴급 셧다운으로 비상 모드를 켜서 주요 민감 기능과 관리자 메뉴를 차단합니다.", minRole: "super_admin" },
      { text: "기능 카드의 토글 스위치로 서버 차단, 메뉴 표시, 고객 화면 변경을 개별 제어합니다.", minRole: "super_admin" },
      { text: "쇼룸 3D, 온라인 견적, 필터 배송 스위치를 제어합니다(비상 모드에서도 유지).", minRole: "super_admin" },
      { text: "상담 리드 15분 선점 락을 비활성화하거나 AI 보이스·리크루팅 메뉴 표시를 전환합니다.", minRole: "super_admin" },
      { text: "AI 및 문자 발송 서비스(솔라피·알리고) API 키를 설정하고 연결 테스트를 진행합니다.", minRole: "super_admin" },
      { text: "홈 유튜브 영상 칸에서 고객 홈에 나오는 유튜브 영상 주소를 바꾸거나 기본 영상으로 되돌립니다(저장 이력이 기록됩니다).", minRole: "super_admin" },
      { text: "검색엔진 변경 알림 칸에서 바뀐 제품·카테고리 주소를 네이버·빙 등에 알립니다(6시간마다 자동, 수동은 하루 3회).", minRole: "super_admin" },
    ],
    cautions: [
      { text: "스위치 및 비상 모드 조작은 서비스 전체에 즉시 반영되며 이력이 기록됩니다.", minRole: "super_admin" },
      { text: "API 키는 저장 후 재조회할 수 없으며 알리고 시험 모드는 실제 요금이 청구되지 않습니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperConsole.tsx"],
    sourceHash: "cd1f191f8461",
    reviewedAt: "2026-10-17",
  },
  "/callcenter": {
    route: "/callcenter",
    summary: "AI 응대 말하기를 연습해 보는 시뮬레이터입니다.",
    tasks: [
      { text: "고객명과 제품을 선택하고 음성 통화를 시작하여 가상 상담 시나리오를 진행합니다.", minRole: "super_admin" },
      { text: "마이크 음성 입력 또는 빠른 시나리오 버튼을 클릭하여 AI 응답을 확인합니다.", minRole: "super_admin" },
      { text: "통화 종료 버튼으로 시뮬레이션을 중단합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "실제 통화 연결이나 저장이 없는 데모이므로 실제 고객 정보를 입력하지 마세요.", minRole: "super_admin" },
      { text: "음성 인식 및 재생은 브라우저 미디어 기능을 지원하는 환경에서만 동작합니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminCallCenter.tsx"],
    sourceHash: "1e1cd6f29015",
    reviewedAt: "2026-10-14",
  },
};
