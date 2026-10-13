export const TAB_TARGETS = {
  "/admin/products": ["제품 목록", "이미지 자산", "태그 사전"],
  "/admin/scenes": ["원룸", "투룸", "다가구"],
  "/admin/inbox": ["전체", "대리접수 대기", "미배정", "진행중"],
  "/admin/customers": ["칸반 보드", "고객 목록"],
  "/admin/marketing-consents": ["전체 출처", "고객 상담", "파트너 지원"],
  "/admin/growth": ["묶음 프로모션", "결합 추천 룰"],
  "/admin/partner-leads": ["전체", "신규 대기", "승인 완료", "거절됨"],
  "/admin/partner-hub": ["운영 분석", "콘텐츠 스튜디오", "세컨드잡 홈 화면", "추천 캠페인", "발송 준비 목록", "사이트 설정"],
  "/admin/partner-content": ["교육", "자료", "공지", "일정", "지역", "제품", "비교", "FAQ", "후기"],
  "/admin/partner-frontend": ["히어로 슬라이드", "커리어 카드"],
  "/admin/visitors": ["고객용 쇼룸", "세컨드잡 모집"],
  "/admin/reports": ["7일", "30일", "전체"],
  "/admin/pricing-rules": ["전역 정책 & 특판코드", "가격표 엑셀 일괄", "가격 이력 조회", "특판 성과 분석", "세컨드잡 제품 단가"],
  "/admin/legal": ["개인정보처리방침", "서비스 이용약관"],
  "/admin/system": ["가격", "약정", "가족 상의", "관리"],
};

export const DIALOG_TARGETS = [
  { path: "*", open: "button[aria-label='운영 알림 열기']", key: "알림창" },
  { path: "*", open: "button[title='내 세션 관리']", key: "내세션" },
  { path: "/admin/scenes", open: "button:has-text('카테고리 추가')", key: "카테고리추가" },
  { path: "/admin/products", open: "button:has-text('새 제품 등록')", key: "새제품", inline: true, tabs: ["기본 정보", "색상", "쇼룸 씬 이미지", "가격표", "프로모션"] },
];
