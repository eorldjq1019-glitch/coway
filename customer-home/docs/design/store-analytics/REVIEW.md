P1 — 핵심 지표 누락: 제품·안내·상담 이벤트 타입과 접수·섹션 성적표가 없다(shared/analytics.ts:31-42, AdminVisitorAnalytics.tsx:74-166) → `product_view/guide_view/consult_open/consult_submit` 및 섹션별 노출·클릭·접수·전환율 추가.
P1 — 방문 지표 왜곡: 모든 이벤트를 `views`로 더한다(server/routers/analytics.ts:68-75) → 방문수는 `page_view`의 고유 SID/세션만 집계.
P1 — 유입·기기 지표 왜곡: 이벤트마다 중복 가산한다(server/routers/analytics.ts:98-113) → 세션 첫 `page_view` 기준 1회 집계.
P1 — 요구한 유입 분류가 없다: 검색·AI·광고·파트너별 방문/접수를 구분하지 못한다(server/routers/analytics.ts:61-104) → 최초 유입을 정규화해 세션과 접수에 고정.
P1 — 섹션 귀속 불가: 상담 payload에 `sectionId`·`sid`가 없다(storeConsultLogic.ts:155-160) → 상담 열기 시 귀속 스냅샷을 source에 싣고 서버 생성 성공 시 접수 이벤트 기록.
P1 — 세션당 섹션 1회 규칙이 없다: 범용 큐만 존재한다(track.ts:24-80) → SID별 `seenSectionIds`로 50%·1초 노출을 한 번만 발행.
P1 — 여러 섹션 경유 규칙이 반드시 필요하다(PRD.md:13,33) → 마지막 유효 섹션 CTA를 접수 귀속으로 고정하고, 보조 경로는 별도 assisted 지표로 보존.
P1 — 클라이언트 귀속값 조작 방어가 없다(track.ts:64-80, storeConsultLogic.ts:155-160) → 서버가 동일 SID의 선행 이벤트와 시간창을 검증하거나 서명된 귀속 토큰 사용.
P1 — 13개월 보관이 Supabase에는 적용되지 않는다(analyticsEvents.ts:28-53,65-70) → `expire_at` 저장·정기 삭제를 양 저장소 모두에 강제.
P1 — 처리방침이 실제 수집과 불일치: 익명 SID 30일·이벤트 13개월·일별 IP 해시가 없고 원 IP/3개월만 적었다(legalDefaults.privacy.ts:16-24,63-65) → 게시 전 실제 항목·기간·해시 방식을 명시.
P1 — IP 비밀값 실패 폐쇄 미구현: 기본 비밀값으로 계속 기동한다(server/_core/track.ts:26-30) → 운영 환경에서 누락 시 기동 실패.
P1 — 쿠키 동의 필요성은 미확정이다(PRD.md:22,44; legalDefaults.privacy.ts:63-65) → 자체 분석이라는 이유만으로 면제하지 말고 법률 검토 전에는 비필수 SID 분석을 동의 전 차단하거나 옵트아웃 제공.
P1 — 월 300만 이벤트면 13개월 정상상태 약 3,900만 건인데 원시 조회가 1천/5천 건에서 잘린다(analyticsEvents.ts:76-105) → 원시 조회를 관리자 통계에서 제거하고 일별 롤업만 조회.
P1 — 롤업 자체가 구현되지 않았고 하루 1문서는 차원 조합·문서 크기·지연 이벤트·재실행 중복 규칙이 없다(PRD.md:14,26-27; analyticsEvents.ts:97-128) → 멱등 upsert, KST 마감, 지연 보정, 차원별 제한/샤딩을 설계.
P1 — 봇이 방문자·퍼널에 포함된다(server/_core/track.ts:14-23; server/routers/analytics.ts:65,68-121) → 저장 시 bot 표시 후 사업 지표에서 제외하고 별도 진단값으로만 제공.
P2 — 관리자·직원 자기 트래픽 제외가 없다(analyticsEvents.ts:28-36, AdminVisitorAnalytics.tsx:13-20) → 관리자 인증/전용 쿠키·내부 IP 규칙으로 표시하여 기본 통계에서 제외.
P1 — 배치 분할 결함: flush가 한 번에 20건만 제거해 종료 시 잔여 큐가 유실될 수 있다(track.ts:32-61,82-91) → 큐가 빌 때까지 청크 전송하고 실패 복구·재시도하며 ANL1~3은 수직 통합 배치로 함께 배포.
최종 판정: **P1 다수—첫 줄 목표인 “어느 진열·유입이 상담을 만드는지”를 현재 구현으로는 신뢰성 있게 판단할 수 없어 출시 불가.**
