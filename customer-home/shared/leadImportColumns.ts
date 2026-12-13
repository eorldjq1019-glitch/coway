/**
 * 구글시트 업로드 — 시트 머리글(첫 줄) → 유입 인원 필드 자동 매핑. 순수 함수.
 * 시트 실제 열 구성을 모르는 상태라 흔한 한국어·메타 리드 양식 머리글을 넓게 받는다.
 * 자동 매핑이 틀리면 관리자가 화면에서 열을 직접 고친다.
 */

export const LEAD_IMPORT_FIELDS = ["phone", "name", "receivedAt", "note", "product", "region", "campaign"] as const;
export type LeadImportField = (typeof LEAD_IMPORT_FIELDS)[number];
export type LeadImportColumnMap = Partial<Record<LeadImportField, number>>;

export const LEAD_IMPORT_FIELD_LABELS: Record<LeadImportField, string> = {
  phone: "연락처",
  name: "이름",
  receivedAt: "유입 일시",
  note: "상담 내용",
  product: "관심 제품",
  region: "지역",
  campaign: "광고·캠페인",
};

/** 정규화된 머리글 기준 별칭. 앞쪽일수록 우선. */
export const LEAD_IMPORT_ALIASES: Record<LeadImportField, readonly string[]> = {
  phone: ["연락처", "전화번호", "휴대폰번호", "휴대폰", "핸드폰번호", "핸드폰", "휴대전화", "전화", "phonenumber", "phone", "mobile", "tel"],
  name: ["이름", "성함", "고객명", "성명", "고객이름", "신청자", "fullname", "name"],
  receivedAt: ["유입일시", "접수일시", "신청일시", "등록일시", "문의일시", "타임스탬프", "일시", "접수일", "신청일", "날짜", "createdtime", "createdat", "timestamp", "date"],
  note: ["상담내용", "문의내용", "문의사항", "요청사항", "상담요청", "메모", "내용", "질문", "message", "comment", "notes", "note"],
  product: ["관심제품", "희망제품", "관심상품", "제품명", "제품", "상품", "product"],
  region: ["거주지역", "지역", "주소", "region", "city", "address"],
  campaign: ["캠페인명", "캠페인", "광고명", "광고", "campaignname", "adname", "formname", "campaign"],
};

export function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[\s_\-.:()[\]/·]/g, "");
}

function findColumn(headers: string[], aliases: readonly string[], used: Set<number>): number | undefined {
  for (const alias of aliases) {
    const idx = headers.findIndex((h, i) => !used.has(i) && h === alias);
    if (idx >= 0) return idx;
  }
  for (const alias of aliases) {
    if (alias.length < 2) continue;
    const idx = headers.findIndex((h, i) => !used.has(i) && h.length > 0 && h.includes(alias));
    if (idx >= 0) return idx;
  }
  return undefined;
}

export function detectColumnMap(rawHeaders: string[]): LeadImportColumnMap {
  const headers = rawHeaders.map(normalizeHeader);
  const used = new Set<number>();
  const map: LeadImportColumnMap = {};
  for (const field of LEAD_IMPORT_FIELDS) {
    const idx = findColumn(headers, LEAD_IMPORT_ALIASES[field], used);
    if (idx !== undefined) {
      map[field] = idx;
      used.add(idx);
    }
  }
  return map;
}
