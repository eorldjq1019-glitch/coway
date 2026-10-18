import { adminPath } from "./adminPath";

export const DEVELOPER_SECTIONS = [
  "home",
  "integrations",
  "seo",
  "safety",
  "features",
  "monitoring",
] as const;

export type DeveloperSection = (typeof DEVELOPER_SECTIONS)[number];

export interface DeveloperSectionMeta {
  id: DeveloperSection;
  title: string;
  description: string;
  href: string;
}

export const DEVELOPER_SECTION_META: Record<DeveloperSection, DeveloperSectionMeta> = {
  home: {
    id: "home",
    title: "개발자 홈",
    description: "전체 기술 시스템 요약, 킬스위치 상태 및 개발자 섹션 바로가기",
    href: adminPath("/developer/home"),
  },
  integrations: {
    id: "integrations",
    title: "연동·API",
    description: "서버 API 키, Solapi SMS 및 Aligo 문자 서비스 연동 설정",
    href: adminPath("/developer/integrations"),
  },
  seo: {
    id: "seo",
    title: "검색·SEO",
    description: "네이버/구글 사이트 소유 확인, 검색엔진 색인 및 정적 셸 스냅샷 관리",
    href: adminPath("/developer/seo"),
  },
  safety: {
    id: "safety",
    title: "운영 규칙·안전",
    description: "민감 정보 보관 주기, 규모 임계치, SLA 및 전량 동기화 시드 관리",
    href: adminPath("/developer/safety"),
  },
  features: {
    id: "features",
    title: "기능 스위치",
    description: "런타임 기능 플래그 제어, 비디오 패널 및 AI 콜센터 데모 링크",
    href: adminPath("/developer/features"),
  },
  monitoring: {
    id: "monitoring",
    title: "관제·로그",
    description: "LLM 사용량, 보안 경보, 시스템 상태 및 클라이언트 에러 관제",
    href: adminPath("/developer/monitoring"),
  },
};

export function isDeveloperSection(section: unknown): section is DeveloperSection {
  return typeof section === "string" && (DEVELOPER_SECTIONS as readonly string[]).includes(section);
}

export function resolveDeveloperSection(param?: string | null): DeveloperSection {
  if (param && isDeveloperSection(param)) {
    return param;
  }
  return "home";
}
