export const STORE_TEXT = {
  // 브랜드 및 네비게이션
  brandName: "코웨이",
  home: "홈",
  menu: "메뉴",
  openMenu: "메뉴 열기",
  closeMenu: "메뉴 닫기",
  searchPlaceholder: "제품명이나 모델명을 검색해보세요",
  search: "검색",
  navBenefits: "혜택",
  navReviews: "리뷰",
  viewAll: "전체보기",
  categoryProduct: "제품",

  // 공통 버튼 및 액션
  consultApply: "상담 신청",
  callConsult: "전화 상담",
  expertCall: "전문가 전화상담",
  callNumberUnavailable: "상담 안내",
  scrollTop: "맨 위로",
  addToCart: "담기",
  cartAdded: "담김",
  cart: "장바구니",
  total: "합계",
  won: "원",
  perMonth: "월",
  close: "닫기",
  remove: "삭제",
  retry: "다시 시도",

  // 동적 문구 생성 함수
  otherUnknownCount: (n: number) => `외 ${n}개 상담 시 안내`,
  managerBanner: (name: string) => `${name} 매니저가 안내합니다`,
  termMonths: (term: number) => `${term}개월`,
  cartCountLabel: (count: number) => `장바구니 (${count})`,

  // 가격 및 상담 관련 문구
  consultNotice: "상담 시 안내",
  consultCompleteTitle: "상담 신청이 완료되었습니다",
  consultCompleteDesc: "빠른 시일 내에 전문 상담 매니저가 연락드리겠습니다.",
  rateLimitNotice: "잠시 후(최대 15분) 다시 시도하거나 전화 상담을 이용해주세요.",
  generalError: "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",

  // 상담 신청 창 (모달) 필드 라벨
  modalTitle: "상담 신청",
  nameLabel: "이름",
  namePlaceholder: "이름을 입력해주세요 (최대 20자)",
  phoneLabel: "휴대폰 번호",
  phonePlaceholder: "010-0000-0000",
  interestLabel: "관심 품목",
  interestMaxHint: "최대 5개까지 선택 가능",
  noteLabel: "상담 메모",
  notePlaceholder: "희망 상담 시간 등 메모를 남겨주세요 (최대 40자)",
  privacyConsent: "개인정보 수집 및 이용 동의 (필수)",
  marketingConsent: "마케팅 정보 수신 동의 (선택)",
  viewPrivacyTerms: "약관 보기",

  // 버튼 종류 이름 (intakeIntent)
  btnConsult: "제품 상담 문의",
  btnApply: "렌탈 신청",
  btnPurchase: "구매 상담 문의",
  submitting: "신청 접수 중...",

  // 관리 방식
  careTypeVisit: "방문관리",
  careTypeSelf: "자가관리",

  // 입력 검증 오류
  nameError: "이름을 1~20자의 한글 또는 영문으로 입력해주세요.",
  phoneError: "올바른 휴대폰 번호 형식을 입력해주세요.",
  noteError: "메모는 40자 이하로 입력해주세요.",
  privacyError: "개인정보 수집 및 이용 동의가 필요합니다.",
  interestError: "관심 품목을 올바르게 선택해주세요.",

  // 장바구니 서랍
  cartEmpty: "담은 제품이 없습니다.",
  continueShopping: "계속 둘러보기",
  applyAllCart: "한 번에 상담 신청",
  calculating: "계산 중...",
  benefitTitle: "코웨이 공식 판매처 혜택",
} as const;
