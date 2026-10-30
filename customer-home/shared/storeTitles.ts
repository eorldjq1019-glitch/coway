export function truncateTitle(s: string, max = 60): string {
  const clean = s.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

export const STORE_HOME_TITLE = truncateTitle("장팀장렌탈 온라인 쇼룸 | 코웨이 렌탈 맞춤 상담");

export function storeCategoryTitle(name: string): string {
  return truncateTitle(`${name} 렌탈 제품 안내 | 장팀장렌탈`);
}

export function storeProductTitle(name: string, model?: string | null): string {
  const cleanModel = model?.trim();
  const raw = cleanModel ? `${name} (${cleanModel}) | 장팀장렌탈` : `${name} | 장팀장렌탈`;
  return truncateTitle(raw);
}

export const STORE_BENEFITS_TITLE = truncateTitle("이달의 혜택 및 사은품 안내 | 장팀장렌탈");

export const STORE_REVIEWS_TITLE = truncateTitle("고객 생생 후기 | 장팀장렌탈");

export function storeSearchTitle(q?: string | null): string {
  const cleanQ = q?.trim();
  const raw = cleanQ ? `‘${cleanQ}’ 검색 결과 | 장팀장렌탈` : "검색 | 장팀장렌탈";
  return truncateTitle(raw);
}

export const STORE_NOT_FOUND_TITLE = truncateTitle("페이지를 찾을 수 없습니다 | 코웨이");

export const STORE_GUIDE_LIST_TITLE = truncateTitle("렌탈 안내 | 장팀장렌탈");

export function storeGuideTitle(title: string): string {
  return truncateTitle(`${title} | 장팀장렌탈`);
}

