import { OPERATING_NOTICE } from "../../../shared/operatingHours";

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
  addToCartLabel: "장바구니 담기",
  addToCartShort: "담기",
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
  careOnlyNotice: (care: string) => `이 제품은 ${care}만 가능합니다`,

  // 가격 및 상담 관련 문구
  consultNotice: "상담 시 안내",
  consultCompleteTitle: "상담 신청이 완료되었습니다",
  consultCompleteDesc: "빠른 시일 내에 전문 상담 매니저가 연락드리겠습니다.",
  consultOperatingNotice: OPERATING_NOTICE,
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
  btnConsult: "상담 신청",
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

  // 탭 라벨
  tabDetail: "상세 설명",
  tabSpec: "제품 사양",
  tabPrice: "가격표",
  tabCard: "제휴카드 혜택",

  // 정렬 라벨
  sortRecommend: "추천순",
  sortPriceAsc: "렌탈료 낮은순",
  sortPriceDesc: "렌탈료 높은순",

  // 목록 및 검색
  loadMore: "더 보기",
  totalCount: (n: number) => `총 ${n}개`,
  searchResultCount: (q: string, n: number) => `‘${q}’ 검색 결과 ${n}개`,
  categoryEmpty: "이 분류에는 지금 보여드릴 제품이 없습니다",
  searchEmpty: "검색 결과가 없습니다",
  reviewsEmpty: "후기 준비 중입니다",
  searchGuide: "2자 이상의 검색어를 입력해주세요.",

  // 홈 섹션
  bestSectionTitle: "베스트 추천",
  reviewSectionTitle: "고객 리얼 리뷰",
  recommendSectionTitle: "추천 기획전",
  videoSectionTitle: "제품 영상",
  monthlyBenefitTitle: "이달의 혜택",
  viewMoreReviews: "리뷰 전체보기",
  officialReviewBadge: "코웨이 공식몰 구매 후기",
  officialReviewSource: "출처: 코웨이 공식몰",
  viewAllReviews: "후기 전체 보기",
  productReviewsTitle: "구매 후기",
  quickConsultTitle: "빠른 상담 신청",
  quickConsultSubtitle: "전문 상담 매니저가 친절하게 맞춤 안내를 도와드립니다.",

  // 혜택 3가지
  benefit1Num: "01",
  benefit1Title: "부담 DOWN",
  benefit1Desc: "초기 등록비·설치비 부담 없이 시작",
  benefit2Num: "02",
  benefit2Title: "제휴카드 할인",
  benefit2Desc: "전월 실적에 따른 매월 청구 할인",
  benefit3Num: "03",
  benefit3Title: "공식 특별 사은품",
  benefit3Desc: "정품 사은품 및 추가 혜택 제공",

  // 제품 상세
  selectType: "타입",
  selectColor: "색상 선택",
  selectCare: "관리 방식",
  selectTerm: "의무 약정 기간",
  selectCard: "제휴카드 선택",
  noCardSelect: "제휴카드 선택 안 함",
  cardDiscountBadge: "제휴카드 적용 시",
  cardFullDiscount: "제휴카드 실적 충족 시 전액 할인",
  promoLine: (months: number, fee: string | null) =>
    `렌탈료 납부 월부터 ${months}개월간 월 ${fee}원`,
  promoNote: "행사 기간 이후에는 약정 할인 렌탈료가 청구됩니다",
  manualsTitle: "사용설명서",
  manualDefault: "사용설명서 PDF",
  dutyTotalLabel: "의무기간 총 요금",
  transferMonthLabel: (m: number) => `${m}개월 후 소유권 이전`,
  expandDetail: "상세정보 펼쳐보기",
  foldDetail: "상세정보 접기",
  relatedCombos: "함께 쓰면 좋은 제품",
  emptyDetailInfo: "상세 정보가 준비 중입니다.",
  emptySpecInfo: "사양 정보가 준비 중입니다.",

  // 혜택 페이지
  benefitTabPromo: "프로모션",
  benefitTabCard: "제휴카드",
  benefitTabGift: "사은품",
  cardTableTitle: "제휴카드 할인 안내",
  cardIssuerCol: "카드사",
  cardMinSpendCol: "전월 실적",
  cardDiscountCol: "할인 금액",
  cardMinSpendDesc: (spend: number) => `${spend.toLocaleString()}원 이상`,
  cardDiscountDesc: (discount: number) => `${discount.toLocaleString()}원 할인`,
  cardSummary: (count: number, maxDiscount: number) =>
    `제휴카드 ${count}종 · 전월 실적에 따라 월 최대 ${(maxDiscount || 0).toLocaleString()}원 할인`,
  cardToggleExpand: "카드별 보기 ▾",
  cardToggleCollapse: "카드별 접기 ▴",
  cardFootnote: "전월 카드 이용 실적 기준 월 할인 금액",
  cardEmpty: "등록된 제휴카드가 없습니다.",

  // 404 및 안내
  notFoundTitle: "페이지를 찾을 수 없습니다",
  notFoundDesc: "존재하지 않거나 삭제된 페이지입니다.",
  goHome: "홈으로 이동",

  // 후기 작성
  writeReviewBtn: "후기 쓰기",
  reviewFormTitle: "후기 작성",
  reviewRatingLabel: "별점",
  reviewRatingAria: (n: number) => `별점 ${n}점`,
  reviewAuthorLabel: "이름",
  reviewAuthorPlaceholder: "이름을 입력해주세요 (최대 20자)",
  reviewTitleLabel: "제목 (선택)",
  reviewTitlePlaceholder: "제목을 입력해주세요 (최대 40자)",
  reviewBodyLabel: "내용",
  reviewBodyPlaceholder: "제품 사용 후기를 20자 이상 1,000자 이하로 작성해주세요.",
  reviewOptionLabel: "선택 옵션 (선택)",
  reviewOptionPlaceholder: "예: 화이트 / 자가관리 (최대 60자)",
  reviewConsentText: "관리자 확인 후 게시되며 이름 일부는 가려집니다",
  reviewSubmitBtn: "후기 등록",
  reviewSubmittingBtn: "등록 중...",
  reviewSubmitSuccess: "후기가 접수되었습니다. 관리자 확인 후 게시됩니다.",
  reviewRatingRequired: "별점을 선택해주세요.",
  reviewAuthorRequired: "이름을 입력해주세요.",
  reviewBodyMinLength: "후기 내용은 최소 20자 이상 작성해주세요.",
  reviewBodyMaxLength: "후기 내용은 최대 1,000자까지 작성할 수 있습니다.",
  reviewConsentRequired: "안내 사항 확인 및 동의가 필요합니다.",
} as const;
