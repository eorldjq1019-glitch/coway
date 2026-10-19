/**
 * 공정위 지침 준수 경제적 이해관계 고지 문구
 */
export const FTC_DISCLOSURE_NOTICE =
  "[공정위 지침 준수: 본 추천 링크를 통해 렌탈 계약 체결 시 작성자에게 소정의 수수료가 지급될 수 있습니다]";

/**
 * 고객용 추천 링크 빌더
 */
export function buildReferralLink(
  code: string,
  origin: string = typeof window !== "undefined" && window.location ? window.location.origin : ""
): string {
  return `${origin}/m/${encodeURIComponent(code)}`;
}

/**
 * 고객용 추천 링크 + 공정위 경제적 이해관계 고지 문구 결합
 */
export function buildReferralShareText(
  code: string,
  origin: string = typeof window !== "undefined" && window.location ? window.location.origin : ""
): string {
  const link = buildReferralLink(code, origin);
  return `${link}\n${FTC_DISCLOSURE_NOTICE}`;
}

/**
 * 관리자 및 추천인 UI 상수 (TSX 한글 리터럴 증가 방지)
 */
export const REFERRAL_UI_TEXT = {
  issuedCodeLabel: "발급된 코드",
  customerLinkLabel: "고객용 링크",
  copyShareTextBtn: "링크+고지 문구 복사",
  copyShareSuccessToast: "공정위 고지 포함 세컨드잡 추천 링크를 복사했습니다.",
  copyCodeSuccessToast: "추천인 코드를 복사했습니다.",
  thirtyDayNotice: "이 링크로 들어온 고객의 상담은 30일 동안 이 사람 추천으로 기록돼요",
  issuerHeaderTitle: "추천인 코드 자동 발급",
  issuerHeaderDesc: "지점을 선택하고 이름과 연락처를 입력하면 코드가 자동 발급됩니다.",
  issuerSubmitPending: "발급 중...",
  issuerSubmitBtn: "코드 발급하기",
  issuerBranchLabel: "소속 *",
  issuerNoBranches: "등록된 소속이 없습니다. 운영 설정 › 지점·조직 관리에서 먼저 등록해 주세요.",
  issuerSelectBranch: "지점 선택",
  issuerOwnerLabel: "이름 *",
  issuerOwnerPlaceholder: "예: 홍길동",
  issuerPhoneLabel: "전화번호 *",
  issuerPhonePlaceholder: "010-1234-5678",
  issuerErrorSelectBranch: "지점을 선택해 주세요.",
  issuerErrorOwnerLength: "이름은 2자 이상 입력해 주세요.",
  issuerErrorPhoneFormat: "올바른 휴대폰 번호 형식이 아닙니다.",
  issuerErrorDefault: "추천인 코드 발급 중 오류가 발생했습니다.",
  loadingList: "불러오는 중…",
  loadErrorList: "추천인 목록을 불러오지 못했어요. 새로고침해 주세요.",
  emptyList: "등록된 추천인 코드가 없습니다.",
  refreshBtn: "새로고침",
  changeCodeBtn: "코드 변경",
} as const;
