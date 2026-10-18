import type { ScreenHelp } from "../types";

export const DEV_HELP: Record<string, ScreenHelp> = {
  "/developer/home": {
    route: "/developer/home",
    summary: "기술 시스템 전체 요약, 비상 셧다운 킬스위치 및 개발자 섹션 바로가기 화면입니다.",
    tasks: [
      { text: "전사 긴급 셧다운으로 비상 모드를 켜서 주요 민감 기능과 관리자 메뉴를 차단합니다.", minRole: "super_admin" },
      { text: "개발자 제어 영역 안내 카드를 통해 각 관리 섹션으로 이동합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "비상 모드 발동 시 전사 관리자 메뉴가 즉시 차단되며 감사 로그에 기록됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloper.tsx", "client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-home-v1",
    reviewedAt: "2026-10-18",
  },
  "/developer/integrations": {
    route: "/developer/integrations",
    summary: "서버 API 키, Solapi SMS 및 Aligo 문자 서비스 연동을 설정하는 화면입니다.",
    tasks: [
      { text: "서버 API 키 및 Gemini·OpenAI 등 외부 연동 자격 증명을 설정합니다.", minRole: "super_admin" },
      { text: "Solapi 및 Aligo 문자 발송 서비스 키와 발신번호를 등록하고 연결 상태를 점검합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "API 키는 저장 후 마스킹 처리되어 복호화되지 않으며 안전하게 보관됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-integ-v1",
    reviewedAt: "2026-10-18",
  },
  "/developer/seo": {
    route: "/developer/seo",
    summary: "네이버/구글 사이트 소유 확인, 검색엔진 색인 및 정적 셸 스냅샷을 관리하는 화면입니다.",
    tasks: [
      { text: "구글 서치콘솔 및 네이버 서치어드바이저의 HTML 소유 확인 파일명을 등록합니다.", minRole: "super_admin" },
      { text: "SEO 최적화를 위한 정적 셸 스냅샷을 즉시 새로고침하여 내보냅니다.", minRole: "super_admin" },
      { text: "IndexNow 검색엔진 색인 요청을 실행하고 변경 알림 상태를 확인합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "정적 셸 스냅샷 갱신은 수 분 소요될 수 있으며 검색엔진 크롤러에 직접 반영됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-seo-v1",
    reviewedAt: "2026-10-18",
  },
  "/developer/safety": {
    route: "/developer/safety",
    summary: "민감 정보 보관 주기, 규모 임계치, SLA 및 카탈로그 강제 시드를 관리하는 화면입니다.",
    tasks: [
      { text: "주민등록번호 및 민감 정보 보관 기간을 설정하여 자동 파기 정책을 운영합니다.", minRole: "super_admin" },
      { text: "오류 및 방문자 수 임계치와 상담 응대 SLA 기준을 설정합니다.", minRole: "super_admin" },
      { text: "제품 카탈로그 매니페스트를 Firestore 원장으로 강제 시드 동기화합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "만료된 주민등록번호는 야간 배치 시 영구 파기되며 복구할 수 없습니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-safety-v1",
    reviewedAt: "2026-10-18",
  },
  "/developer/features": {
    route: "/developer/features",
    summary: "런타임 기능 플래그 제어, 비디오 패널 및 AI 콜센터 데모 링크를 다루는 화면입니다.",
    tasks: [
      { text: "쇼룸 3D, 온라인 견적 등 핵심 기능 플래그의 런타임 스위치를 토글합니다.", minRole: "super_admin" },
      { text: "고객 홈에 노출되는 유튜브 영상 주소를 등록하거나 기본값으로 복원합니다.", minRole: "super_admin" },
      { text: "AI 콜센터 시뮬레이터 데모 화면으로 이동하여 음성 응대를 시험합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "기능 플래그 토글은 전사 사용자 및 고객 화면에 최대 5분 내 반영됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-features-v1",
    reviewedAt: "2026-10-18",
  },
  "/developer/monitoring": {
    route: "/developer/monitoring",
    summary: "LLM 사용량, 보안 경보, 시스템 상태 및 클라이언트 에러를 실시간 관제하는 화면입니다.",
    tasks: [
      { text: "LLM API 호출량 및 토큰 사용량 통계를 모니터링합니다.", minRole: "super_admin" },
      { text: "최근 24시간 보안 점검 카드와 비인가 접근 경보를 확인합니다.", minRole: "super_admin" },
      { text: "시스템 백업 상태 및 브라우저 클라이언트 에러 순위를 관제합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "심야 시간대 대량 조회 경보는 감사 로그에서 상세 이력을 확인할 수 있습니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "dev-monitoring-v1",
    reviewedAt: "2026-10-18",
  },
};
