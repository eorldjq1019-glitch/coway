# 세컨드잡 관리자 감사 — 화면 문구 (2026-10-23, 서브 감사 원문 C·D절 보존)

> 출처: 10-23 세컨드잡 관리 전체 감사. A절 실제 결함은 PL-SJ1·PL-SJ2 로 처리, 아래 C절 문구는 PL-SJ3 대상. 약어: LFU=partner-leads/leadFilterUtils.ts, PLT=client/src/lib/partnerLeadTexts.ts(추정 — 계약 전 grep 확인), ko=client/src/locales/ko.json

## C. 화면별 고객 문구·옵션 (표: 화면 | 위치 | 지금 | 이유 | 바꿀 문구)
**세컨드잡 리드 /partner-leads**

| 화면 | 위치 | 지금 | 이유 | 바꿀 문구 |
|---|---|---|---|---|
| 목록 상태 드롭다운 | LFU:1-6 | 신규/연락 완료/상담 진행/완료/보관 | A-4 | 신규 지원/연락 완료/면접·안내 진행/종료(보류·탈락)/보관 (파트너 전용 라벨 맵) |
| 상태 배지 | PartnerLeadDetailPanel.tsx:97 | getStatusLabel(status) | A-5 | `partnerStageOf` 결과(지원 중/승인 완료/보류·탈락) |
| 행 골든타임 배지 | PartnerLeadRow.tsx:54, 75 | 직장인 골든 (17:30~18:30) / 주부 골든 (14:00~15:30) | 렌탈 상담 전화 시간 추정이라 지원자와 무관 | 삭제 (또는 '희망 시간'만 표시) |
| 행 결과칩 | PartnerLeadRow.tsx:56 | 결과 미정 | 상담 결과 개념 | 진행 미정 |
| 상담 결과 필터 | PartnerLeadFilterChips.tsx:100-109 | 상담 결과 필터 / 결과: 전체 | 필드명이 상담 | 지원 진행 결과 |
| 결과 선택지 | PLT:116-122, server/db/partnerTypes.ts:6 | 상담 예정/관심 있음/보류/관심 없음/전환 완료 | 고객 영업 단계 | 표시만 매핑: 면접·상담 예정/지원 의사 있음/보류/지원 의사 없음/활동 시작. 서버 enum과 `partnerStageOf`가 "보류"·"관심 없음"에 의존하므로 값은 유지 |
| 서랍 컨트롤 | PLT:79, 81 | 담당 상담원 / 상담 결과 | 상담 용어 | 담당자 / 지원 진행 결과 |
| 메모 | PLT:33, 86 | 상담 메모가 저장되었습니다 / 상담 내용과 다음 조치를 기록하세요 | 상담 용어 | 메모가 저장되었습니다 / 지원자와 통화한 내용과 다음 조치를 기록하세요 |
| 이력 | PartnerLeadHistory.tsx:34, 36 | 상담 및 변경 이력 / 작성자 기본값 상담원 | 상담 용어 | 지원·변경 이력 / 담당자 |
| 빈 화면 | PLT:96 | 상세 상담 내역과 세컨드잡 승인 | 상담 용어 | 지원 내용 확인과 세컨드잡 승인 |
| 번호 보기 모달 | MaskingReasonModal.tsx:18, 37 | prop `customerName`, 기본값 "고객", 기본 사유가 렌탈 상담·설치·A/S·해피콜 (PLT:109-114) | 파트너 폴더인데 고객용 기본값이 남음. 지금은 `reasons`·이름을 넘겨서 가려져 있음 | prop을 `personName`, 기본값 "지원자", 기본 사유를 PARTNER_MASKING_REASONS로. DEFAULT_CUSTOMER_MASKING_REASONS 삭제 |
| 코드 라벨 | PLT:59, PartnerLeadRow.tsx:91, PLT:79 근처 | '추천 코드'(지원자가 들어온 소개자 코드)와 '추천인 코드'(발급받은 본인 코드)가 혼용 | 혼동 | 소개자 코드 / 발급 코드 |
| 거절 표기 | PartnerLeadRow.tsx:70-72, PLT:69, 탭 | 파트너 거절 / 가입 거절됨 / 보류·탈락 | 용어 불일치 | 승인 태그는 승인 완료, 거절은 '탈락(거절)'로 통일 |
| 안내 | client/src/lib/partnerLeadsText.ts:6 | '정식 파트너 승인'으로 코드를 발급하세요 | 버튼 이름은 '정식 승인'(PLT:70) | '정식 승인'으로 코드를 발급하세요 |
| 리드 화면 제목 | AdminPartnerLeads.tsx:197 / client/src/lib/adminNavGroups.ts:59 | 세컨드잡 리드 | 영업 용어, h1은 '지원자 관리' | 세컨드잡 지원자 (소제목 PLT:4의 '지점 세컨드잡 지원서'는 그대로) |
| 확인 필요 문구 | ko:986 + ComplianceFlags.tsx:75, 31 | 제목 "확인 필요 문구", 상태 FLAGGED/HELD/CLEARED, 토스트 [held] | 내용은 어뷰징 탐지인데 제목이 엉뚱, 영문 노출 | 제목 "추천 코드 이상 징후", 상태 확인 필요/보류 중/해제됨, 토스트 한글 |
| 심사 패널 | ko:984 + PartnerReviewPanel.tsx:29-30 | 신분·계좌·교육 이수 검증 및 정식 승인/거절 처리 / [승인] 처리 | 실제로는 의견 기록만 함 (A-7) | 심사 의견 기록 (승인은 위 '정식 승인'으로) / 의견이 기록되었습니다 |
| 공정위 문구 | PLT:74, client/src/lib/referralLink.ts:5 | 렌탈 계약 체결 시 수수료 지급 | 최종 소비자 고지문으로 정상 | 변경 불필요 |
| 포털 링크 SMS | client/src/lib/smsTemplates.ts:14 | 파트너 등록이 승인되었습니다 | 정상 | 변경 불필요 |

**추천인 실적 /partner-referrals**

| 화면 | 위치 | 지금 | 이유 | 바꿀 문구 |
|---|---|---|---|---|
| 코드 발급 | referralLink.ts:33, 37, 38 | 고객용 링크 / 이 링크로 들어온 고객의 상담은 30일… / 추천인 코드 자동 발급 | 링크를 누르는 쪽은 실제 고객이라 맞음. 다만 대표가 직접 입력해 발급하므로 '자동'은 부정확 (server/routers/partnerAdmin.ts:77 `referral.manual_issue`) | '고객용 링크', 30일 문구는 유지. 제목만 '추천인 코드 발급' |
| 최근 유입 상담 | PerformanceUsageList.tsx:25, 39-40, 53 | 고객 / 제품(제품군) / 접수 제품 없음 | 추천으로 들어온 고객의 상담이라 맞음 | 변경 불필요 (헤더를 '유입 고객'으로 하면 더 명확) |
| 정산 카드 | AdminReferralSettlementCard.tsx:58-61, 133 | 세컨드잡 월별 정산(3.3%), 본사 판매인코드 | 파트너 정산 문구로 정상 | 변경 불필요 |
| 정산 구간 내보내기 | SettlementRangeExport.tsx:88 | 정산 내역 전체 받기 | 도움말은 24개월(client/src/lib/adminHelp/screens/partners.ts:39), 화면 문구는 최대 12개월 (SettlementRangeExport.tsx:88) | 한도 숫자를 하나로 확인 |
| 본사 실적표 업로드 | HqSettlementUpload.tsx:82, 86 | 접수일, 설치완료 예시 | 본사 CSV 형식 그대로라 정상 | 변경 불필요 |

**운영 허브 /partner-hub**

| 화면 | 위치 | 지금 | 이유 | 바꿀 문구 |
|---|---|---|---|---|
| 운영 분석 | AdminPartnerAnalytics.tsx:13, 38, 49, 89 | 상담 버튼 클릭 / 상담 신청 데이터 / 상담 신청 건수 | 지원 신청을 가리킴 | 신청 버튼 클릭 / 지원 신청 데이터 / 지원 신청 건수 (89행은 실제로 추천 코드 소개로 들어온 고객 상담 건수이므로 '유입 상담 건수'로) |
| 캠페인 | AdminPartnerCampaigns.tsx:66, 70, 78 | 캠페인 리드 / 완료 전환 | 완료 기준이 closed라 승인과 다름 (A-6) | 지원자 수 / 승인 전환 (서버 기준 `approved`로 수정) |
| 캠페인 퍼널 | CampaignFunnelSection.tsx:23, 43 | 방문→CTA→신청 시작→접수 / 상담 신청이 누적되면 | 접수 단계는 맞고 '상담 신청'만 어색 | 지원 신청이 누적되면 |
| 콘텐츠 스튜디오 | AdminPartnerContent.tsx:12 | 제품 / 비교 탭 | 파트너가 보는 교육 자료면 맞음. 고객용 상품 콘텐츠라면 부적절 | 용도 확인 후 '제품 자료'/'제품 비교 자료' |
| 발송 템플릿 | server/db/partnerMessagingTypes.ts:37-48, messageLabels.ts:12-14 | 상담 신청이 접수되었습니다 / 곧 상담 안내를 드릴 예정 / 상담 전 알림 | 지원자 대상인데 상담 문구 | 지원이 접수되었습니다 / 곧 지원 안내를 드릴 예정 / 지원 안내 전 알림. 이름 불일치도 정리 (서버 '상담 전 리마인드' vs 라벨 '상담 전 알림') |
| 사이트 설정 | AdminPartnerSiteSettings.tsx:103, 123, 135, 145 | 상담 채널 및 메시지 제공자 / recruitingClaims / evidenceNote / selfRentalAllowed (본인 렌탈 수수료 허용) | 영문 코드 키 노출. 본인 렌탈은 파트너 정책이라 개념은 정상 | 문의 채널 및 메시지 제공자 / 히어로 수익 문구 근거 / 근거 메모 / 본인 렌탈 수수료 허용 |
| 도움말 | partners.ts:8, 12, 14 | 상담 결과로 걸러 보고 / 담당, 우선순위, 상담 결과 / [엑셀 받기] | 화면 문구 수정에 맞춰 갱신 필요. 14행 버튼 이름은 현재 '고객 데이터 엑셀 받기' | 지원 진행 결과 / [지원자 목록 엑셀 받기] (sourceHash·reviewedAt 갱신) |

**알림 문구 정리**
- 파트너 전용으로 정상인 알림: "세컨드잡 회원 자동 발급"(server/db/partnerAutoIssue.ts:120), "파트너스 승인 완료/심사 보류·거절"(partnerOnboarding.ts:101).
- 수정이 필요한 알림: 위 A-8의 "새 상담 신청". 파트너 지원이면 제목 "새 세컨드잡 지원", 본문 "○○님이 세컨드잡에 지원했습니다."로 가르면 됩니다. 활동 기록 문구는 consultations.ts:109의 "파트너스 지원 상담 신청이 접수되었습니다"도 '지원이 접수되었습니다'로 맞춥니다.

## D. 우선순위 제안
1. 먼저: A-1~A-4 (내보내기 필터와 상태, 1001건 절단, 완료 라벨). 이 네 건은 데이터가 틀리게 나옵니다.
2. 다음: A-7·A-8·A-9·A-6.
3. 그다음: 모달·CSV·화면 문구 교체와 도움말 갱신 (같은 키 하나를 바꾸면 고객 쪽까지 바뀌므로 `admin.inbox.partner*` 별도 키 분기 필수).
