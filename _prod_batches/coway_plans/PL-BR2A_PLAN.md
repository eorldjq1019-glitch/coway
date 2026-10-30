---
intent: PL-BR2A — 사장님 10-31 묶음 3건. ① "공식 안내(개인정보처리방침·이용약관)에 들어가면 옛날 세컨드잡처럼 뜬다, 이거 자체가 오류" → 처리방침·약관 화면을 장팀장렌탈(랜딩 v2) 스타일로, 본문 전체를 이 페이지 안에 표시 ② "카카오톡은 관리자에서 on 되어 있을 때 떠야" → 카카오 버튼을 연락 방법 설정의 카카오톡 켜고 끄기와 묶음, 관리자 칸 이름에 개인 오픈채팅 가능 표시 ③ "신청은 무슨 요일이든 받아야, 상담이 그 요일에 안 되는 거지" → 잠금 요일 = 상담 쉬는 요일(신청은 365일 접수).
risk: medium
owns:
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/pages/LegalPage.tsx
  - partners-recruiting/client/src/pages/legalMarkdown.tsx
  - partners-recruiting/server/legalDocRead.ts
  - partners-recruiting/server/legalDocRead.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/applyDayLock.ts
  - partners-recruiting/server/applyDayLock.test.ts
  - partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Apply.dayLock.test.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.test.tsx
  - partners-recruiting/client/src/pages/hk4.test.tsx
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx
  - partners-recruiting/client/src/components/landing/LandingApply.tsx
  - partners-recruiting/client/src/components/landing/lp2.content.test.tsx
  - partners-recruiting/client/src/components/landing/br2a.legalKakaoDays.test.tsx
  - customer-home/client/src/components/admin/AdminPartnerApplyDaysCard.tsx
  - customer-home/client/src/components/admin/AdminPartnerOw1.test.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
  - _prod_batches/REPORT_PL-BR2A.md
owns_source: 클로드 확인 — git grep -ln "LegalPage\ 또는 assertApplyDayOpen\ 또는 ApplyDayLockNotice\ 또는 isDayLocked\ 또는 신청을 받지 않\ 또는 kakaoChannelUrl"(partners client/src·server) 와 git grep -ln "ApplyDaysCard\ 또는 신청 잠금 요일\ 또는 접수 버튼이 잠"(customer-home) 결과 중 이 계약에 해당하는 파일. ① 지금 LegalPage.tsx(72줄)는 데이터를 읽지 않는 요약 카드 + 외부 "전문 확인하기" 링크이고, App.tsx:46·63 이 /privacy·/terms 에 옛 SiteHeader(메뉴 "공식대리점이란·특장점")·ConsultBar("궁금한 점이 있으신가요?")를 붙인다. 본문 원천은 같은 Firestore(coway-2026)의 legal_docs/{privacy_policy 또는 terms_of_service} 문서 {title, contentMd, version, effectiveDate} — 관리자 앱 customer-home/server/db/legalDocs.ts:51-70 getLegalDoc 이 읽는 방식(앱 간 import 금지 → partners 서버에 읽기 전용 함수를 새로 만든다). 운영 처리방침 본문 첫 줄이 "코웨이 더좋은 공식대리점(이하 "회사")…" 이다(데이터 — 이 계약에서 바꾸지 않는다, 클로드가 사장님께 따로 보고). 마크다운 렌더 의존성 없음(package.json) — 새 의존성 금지, 간단 렌더러를 직접. ② LandingApply.tsx:48·95 와 ApplyComplete.tsx 가 kakaoChannelUrl 만 보고 버튼을 띄운다(연락 방법 config.applyContactMethods 와 무관). 관리자 칸 AdminPartnerSiteSettings.tsx "카카오 채널 URL"(스키마는 아무 URL 허용 — 개인 오픈채팅 주소 가능). ③ 서버 routers.ts:88 await assertApplyDayOpen() 이 잠금 요일 신청을 거부, Apply.tsx:49·190 과 InquirySheet(PL-LP8B) 가 버튼 잠금, ApplyDayLockNotice.tsx 문구 "…신청을 받지 않아요", 관리자 AdminPartnerApplyDaysCard.tsx:33-34 "신청 화면에 안내가 뜨고 접수 버튼이 잠깁니다", 도움말 partners.ts:69.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-BR2A — 처리방침·약관 장팀장렌탈 화면, 카카오 켜고 끄기 연결, 상담 쉬는 요일

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 새로 쓰는 글자에 "공식"·"대리점" 금지. 강조색 위 글자는 흰색 하드코딩 금지(랜딩 토큰). 커밋 `feat(coway): PL-BR2A 처리방침·약관 장팀장렌탈 화면·카카오 켜고 끄기 연결·상담 쉬는 요일` + REPORT(§별 결과).

## §1 처리방침·약관 화면
- 새 `server/legalDocRead.ts`: `readLegalDoc(docId: "privacy_policy" | "terms_of_service")` — `legal_docs/{docId}` 읽기 전용, `{ title, contentMd, version, effectiveDate }` 반환, 문서 없음·읽기 실패면 `null`(던지지 마라). `routers.ts` public 에 `legalDoc: publicProcedure.input(z.object({ docId: z.enum(["privacy_policy","terms_of_service"]) })).query(...)` — 기존 public 프로시저와 같은 방식(진입점 api/index.ts 가 쓰는 appRouter 에 붙는지 확인). `legalDocRead.test.ts`: 있음 → 필드 반환, 없음·예외 → null.
- 새 `legalMarkdown.tsx`: 의존성 없는 작은 렌더러 — `# `/`## `/`### ` 줄 → h2/h3/h4, `- `·`* ` 줄 묶음 → ul/li, `1. ` 묶음 → ol, 빈 줄 → 문단 구분, `**굵게**` → strong, 그 외 텍스트 노드. **HTML 해석·dangerouslySetInnerHTML 금지.**
- `LegalPage.tsx` 재작성: `<div className="lp">` 래퍼 + 랜딩 스타일 머리(장팀장렌탈 로고 `/landing/logo.png` → "/" 링크, 오른쪽 "상담 신청" 버튼 → "/apply", 랜딩 `.btn--primary`), 제목(개인정보처리방침/이용약관), "시행일 {effectiveDate} · 버전 {version}" 한 줄, 본문 = legalMarkdown(contentMd). 로딩 중 "불러오는 중입니다", 문서 null 이면 "문서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."(외부 링크로 돌리지 마라). 아래에 랜딩 `LandingFooter`. 랜딩 CSS(`@/styles/landing.css`·`landing-footer.css`)를 import. 375px 가로 넘침 없음.
- `App.tsx`: `const isLegal = location === "/privacy" || location === "/terms";` → SiteHeader·ConsultBar 조건에 `!isLegal` 추가(옛 헤더·옛 하단 바 숨김). 그 외 그대로.

## §2 카카오 켜고 끄기 연결
- `LandingApply.tsx`·`ApplyComplete.tsx`: 카카오 버튼은 **`config.kakaoChannelUrl` 이 있고 + 연락 방법 설정(config.applyContactMethods, 없으면 셋 다 켬)에 "카카오톡" 이 있을 때만** 보인다. 끄면 선택지·버튼 둘 다 없음.
- 관리자 `AdminPartnerSiteSettings.tsx`: 칸 이름 "카카오 채널 URL" → `카카오톡 연결 주소`, 아래 작은 글씨 `카카오 채널 또는 개인 오픈채팅 주소(https://open.kakao.com/…)를 넣을 수 있어요. "신청 화면 연락 방법"에서 카카오톡을 켜야 홈에 버튼이 보입니다.`

## §3 상담 쉬는 요일(신청은 365일)
- 서버 `routers.ts:88` 의 `await assertApplyDayOpen()` 호출 삭제(submitConsultation 이 요일과 무관하게 접수). `applyDayLock.ts` 의 함수는 남겨도 되나 호출부 0 — 시험은 "잠금 요일에도 제출 성공"으로 교체.
- `ApplyDayLockNotice.tsx`: 문구 → `{요일}요일은 상담 연락이 쉬어요. 신청은 언제든 가능하고, 가능한 날 연락드려요.`(오늘이 쉬는 날일 때만 보이던 조건은 유지하되 **버튼 잠금용 판정으로 쓰지 않는다**).
- `Apply.tsx`·`InquirySheet.tsx`: `isLocked` 로 버튼을 막거나 제출을 막는 코드 삭제(안내만 표시). 관련 시험(Apply.dayLock·lp8b.sheetLock·hk4)은 "안내는 보이고 버튼은 활성·제출 mutate 1회"로 **기대값 교체**(단언 삭제 금지 — 바뀐 동작을 단언).
- 관리자 `AdminPartnerApplyDaysCard.tsx`: 제목 → `상담 쉬는 요일`, 설명 → `고른 요일에는 상담 연락을 하지 않아요. 신청은 매일 받고, 신청 화면에 "그 요일은 상담 연락이 쉬어요" 안내가 보여요.` 관련 시험(AdminPartnerOw1.test)은 기대 문자열 교체. 도움말 partners.ts 의 신청 잠금 요일 줄도 같은 뜻으로 + 해시가 걸린 원천이면 `node scripts/admin-help-hash.mjs` 갱신·`node scripts/check-admin-help.mjs` exit 0.

## §4 (묶음) 글자 목록 사본 동일성 게이트 등록
`customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs` 의 PAIRS 배열에 `"landingTextFields.json"` 한 줄 추가(PL-LT2 가 빠뜨렸다). customer-home/shared·partners-recruiting/shared 두 파일이 바이트 동일해야 하네스가 통과한다 — 다르면 고치지 말고 REPORT 에 적어라.

## 시험·마무리
- 새 `br2a.legalKakaoDays.test.tsx`: LegalPage 가 legalDoc 목의 contentMd(`## 제1조\n- 항목`)를 h3·li 로 렌더, `<script>` 문자열은 글자로만; App 에서 /privacy 에 SiteHeader·ConsultBar 없음; 카카오 — URL 있음+카카오톡 켬 → 버튼, URL 있음+카카오톡 끔 → 없음, URL 없음 → 없음; 잠금 요일 오늘 → 안내 보임·제출 버튼 활성.
- 단일 vitest → verify 포그라운드 끝까지 exit 0(두 앱) → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 §별 바꾼 줄, verify 끝 30줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: legal_docs 데이터 쓰기, 관리자 약관 편집기 수정, 새 의존성, 홈 랜딩 다른 섹션·디자인 변경, 저장 키(applyLockedWeekdays·kakaoChannelUrl) 이름 변경, InquirySheet 의 드래그·동의 등 PL-BR2B 가 넣은 코드 변경.
- 해도 된다: 위 owns 의 새 파일·교체, 시험 기대값을 바뀐 동작으로 교체.
