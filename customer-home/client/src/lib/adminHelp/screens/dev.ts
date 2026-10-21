import type { ScreenHelp } from "../types";

export const DEV_HELP: Record<string, ScreenHelp> = {
  "/developer/home": {
    route: "/developer/home",
    summary: "기술 시스템 전체 요약, 비상 셧다운 킬스위치 및 개발자 섹션 바로가기 화면입니다.",
    tasks: [
      { text: "전사 비상 셧다운 킬스위치에서 긴급 상황 시 고객 사이트 및 관리자 전체를 점검 모드로 전환합니다.", minRole: "super_admin" },
      { text: "개발자 제어 영역 안내 카드를 통해 연동, SEO, 안전·운영, 기능 플래그, 모니터링·기록 섹션으로 이동합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "비상 셧다운 킬스위치를 켜면 고객 사이트와 관리자 전체에 점검 화면이 뜨고 모든 서버 요청이 멈춥니다(상담 접수 포함). 개발자 계정만 들어와서 해제할 수 있습니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloper.tsx", "client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "0e743d5323b4",
    reviewedAt: "2026-10-21",
  },
  "/developer/integrations": {
    route: "/developer/integrations",
    summary: "서버 API 키, Solapi SMS 및 Aligo 문자 서비스 연동을 설정하는 화면입니다.",
    tasks: [
      { text: "서버 API 키 카드에서 OpenAI, Gemini 등 외부 연동 API 자격 증명을 설정합니다.", minRole: "super_admin" },
      { text: "솔라피 SMS 연동 및 알리고 문자 연동 카드에서 문자 발송 키와 발신번호를 등록하고 연결을 확인합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "API 키와 시크릿은 저장 후 마스킹되어 안전하게 보관됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "f75b75dcb255",
    reviewedAt: "2026-10-21",
  },
  "/developer/seo": {
    route: "/developer/seo",
    summary: "네이버/구글 사이트 소유 확인, 검색엔진 색인 및 정적 셸 스냅샷을 관리하는 화면입니다.",
    tasks: [
      { text: "사이트 소유 확인 카드에서 구글 서치콘솔 및 네이버 서치어드바이저 인증 파일명을 등록합니다.", minRole: "super_admin" },
      { text: "SEO 정적 셸 스냅샷 카드에서 카테고리별 요금·FAQ 정적 HTML을 새로고침해 검색엔진에 반영합니다.", minRole: "super_admin" },
      { text: "검색엔진 색인 패널에서 IndexNow 색인 요청 및 사이트맵 갱신을 실행합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "정적 셸 스냅샷 갱신은 수 분 소요될 수 있으며 검색엔진 수집 결과에 즉시 반영됩니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "f75b75dcb255",
    reviewedAt: "2026-10-21",
  },
  "/developer/safety": {
    route: "/developer/safety",
    summary: "정산 정책 방식, 개인정보 보관 주기, 규모 임계치, SLA 및 카탈로그 전량 동기화를 관리하는 화면입니다.",
    tasks: [
      { text: "정산 정책 원장 카드에서 현재 정산 정책 상태를 확인하고 정산 단가 방식(제품군 단가 시작·구간 방식)으로 전환합니다.", minRole: "super_admin" },
      { text: "개인정보 보관 주기 카드에서 주민등록번호 등 민감정보 보관 기간 및 자동 파기 정책을 운영합니다.", minRole: "super_admin" },
      { text: "시스템 규모 임계치 카드와 시스템 운영 설정 폼에서 오류 임계치, SLA 기준 시간, 자동 배정을 조정합니다.", minRole: "super_admin" },
      { text: "제품 카탈로그 전량 동기화 버튼으로 카탈로그 매니페스트 데이터를 Firestore 원장으로 강제 시드합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "제품 카탈로그 전량 동기화는 누르면 코드에 정의된 제품 카탈로그 매니페스트 데이터가 Firestore 원장에 강제 덮어쓰기·동기화됩니다.", minRole: "super_admin" },
      { text: "만료된 개인정보는 배치 시 영구 파기되어 복구할 수 없습니다.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "f75b75dcb255",
    reviewedAt: "2026-10-21",
  },
  "/developer/features": {
    route: "/developer/features",
    summary: "고객 홈 유튜브 영상 설정 및 런타임 기능 플래그를 제어하는 화면입니다.",
    tasks: [
      { text: "고객 홈 유튜브 영상 패널에서 고객 홈에 노출되는 유튜브 영상 URL을 설정하거나 기본값으로 복원합니다.", minRole: "super_admin" },
      { text: "기능 스위치 카드에서 분류·상태·대상을 한국어로 확인하고 핵심 런타임 기능 스위치를 토글합니다(IoT 필터·정산 켜기/끄기 스위치는 제거됨).", minRole: "super_admin" },
    ],
    cautions: [
      { text: "기능 플래그 토글은 전사 접속자에게 즉시 반영되므로 변경 전 영향도를 확인하세요.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "f75b75dcb255",
    reviewedAt: "2026-10-21",
  },
  "/developer/monitoring": {
    route: "/developer/monitoring",
    summary: "사용량 현황, LLM 사용량, 보안 경보, 시스템 상태 및 클라이언트 에러를 실시간 확인하는 화면입니다.",
    tasks: [
      { text: "사용량 현황에서 Vercel 지출·DB 용량·동시 접속·월 방문자가 주의(75%)·위험(90%)을 넘었는지 확인하고, 넘으면 요금제·한도를 조정합니다.", minRole: "super_admin" },
      { text: "LLM 사용량 패널에서 토큰 소비량과 호출 추이를 모니터링합니다.", minRole: "super_admin" },
      { text: "보안 점검 & 경보 카드와 시스템 상태 위젯에서 비정상 접근 시도와 백업 상태를 점검합니다.", minRole: "super_admin" },
      { text: "클라이언트 오류 패널에서 사용자 브라우저 런타임 에러 발생 통계와 순위를 확인합니다.", minRole: "super_admin" },
    ],
    cautions: [
      { text: "Vercel 지출은 Vercel 대시보드에서 지출 웹훅을 연결해야 측정됩니다.", minRole: "super_admin" },
      { text: "이상 징후 발생 시 감사 로그(/audit-logs) 메뉴에서 상세 접근 IP와 조작 이력을 함께 확인하세요.", minRole: "super_admin" },
    ],
    sourceFiles: ["client/src/pages/AdminDeveloperSections.tsx"],
    sourceHash: "f75b75dcb255",
    reviewedAt: "2026-10-21",
  },
};
