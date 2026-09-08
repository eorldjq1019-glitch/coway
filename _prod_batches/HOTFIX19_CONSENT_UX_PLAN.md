---
intent: 사장님 지시(2026-09-07) — 고객용·파트너스 상담/지원 폼에 "전체 동의" 마스터 체크박스 + 항목별 아코디언(펼치면 전문) 방식의 동의 블록을 넣고, 광고성 정보 수신 동의를 실제로 마케팅에 쓸 수 있게(관리자 필터·CSV 컬럼·드로어 표시) 연결한다. 고객용에는 선택 동의 체크박스가 이미 있으나 파트너스에는 없고, 어느 쪽도 관리자 화면에서 동의자를 골라낼 수 없다
risk: medium
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX19 — 동의 블록 UX(전체 동의 + 아코디언) & 마케팅 동의 활용 (2026-09-07)

## 법적 요건(둘 다 공통, 문구에 반드시 포함)
- 광고성 정보 수신 동의는 **선택**이며 미동의 시 상담 접수에 불이익 없음을 명시.
- 전문에 **전송자(코웨이 파트너/특장점 상호)·수신 채널(문자·카카오톡·전화)·내용(결합 할인·프로모션·신제품 안내)·보유기간(동의 철회 시 또는 마지막 거래 후 2년)·철회 방법(문자 회신 "수신거부", 관리자 연락처)**을 적는다.
- **야간(21:00~08:00) 전송 동의는 별도 항목**(선택). 미체크면 야간 발송 금지 플래그.
- 동의 일시를 저장(`marketingConsentAt`, `nightConsentAt`)하고, 2년 경과 시 재동의 안내가 필요하다는 점을 관리자 드로어에 표시(이번엔 표시만, 자동 발송은 다음 배치).

## 컴포넌트 규격(두 앱 동일 동작, 파일은 각자)
`ConsentAccordion` — props `items: {key, required, label, body}[]`, `values: Record<key,boolean>`, `onChange(key, bool)`.
- 맨 위 **"전체 동의"** 체크박스(굵게). 전부 체크면 checked, 일부면 `indeterminate`(ref로 `el.indeterminate = true`), 클릭 시 전부 on/off.
- 각 항목: 체크박스 + 라벨(`[필수]`/`[선택]` 접두) + 우측 chevron 버튼(`aria-expanded`, `aria-controls`). chevron만 펼침, 라벨/체크박스는 토글만(오작동 방지).
- 펼침 영역: 전문(`body`, 줄바꿈 유지), `max-height` 트랜지션 200ms, `prefers-reduced-motion`이면 즉시.
- 필수 항목 미체크 시 제출 버튼 비활성 + 첫 미체크 항목 옆 `role="alert"` 문구.
- 키보드: Tab 순서 전체동의→항목 체크→chevron. Space/Enter로 펼침.
- 모바일 375에서 한 줄에 체크박스·라벨·chevron이 잘리지 않게(라벨은 2줄 허용).

---
## HOTFIX19-A: 고객용(customer-home)
1. `client/src/components/home/ConsentAccordion.tsx` 신설 + 테스트(전체동의 토글·indeterminate·펼침 aria·필수 미체크 시 제출 비활성).
2. `ConsultDialogFields.tsx`의 `.consent-box-dark` 블록을 `ConsentAccordion`으로 교체. 항목: `privacy`(필수, 기존 `legal.consent.required` + 전문 `legal.consent.privacy.body` 신설: 수집항목 이름·연락처·희망일·상담내용, 목적, 보유 5년/비계약 1년 — HOTFIX13 정책과 일치), `marketing`(선택, 기존 `legal.consent.marketing` + 전문 `legal.consent.marketing.body`), `night`(선택, `legal.consent.night` + body). 상태는 `useConsultForm`/`HomeDialogHub`에 `nightConsent` 추가, 기존 `consentAgreed`·`marketingConsent` 유지.
3. 서버 `consultations.ts` 스키마 `nightConsent: z.boolean().default(false)` → 문서 `nightConsentAt`. 기존 `marketingConsentAt` 유지.
4. 관리자: `leadInbox.ts` list 입력에 `marketingConsent?: boolean` 필터(true면 `marketingConsentAt != null`만) + `AdminInbox` 필터 칩 "마케팅 동의". `AdminLeadDetailDrawer` 고객 섹션에 "광고 수신 동의 ○/× (일시) · 야간 ○/×" + 2년 경과 시 "재동의 필요" 배지. `consultationsExport.ts` CSV 헤더에 `마케팅동의,야간동의,동의일` 3컬럼 추가(값 Y/N, KST 일시).
5. 8로케일 실번역(`legal.consent.privacy.body`, `legal.consent.marketing.body`, `legal.consent.night`, `legal.consent.night.body`, `legal.consent.all`, `admin.filter.marketing` 등).
**owns**: `customer-home/client/src/components/home/{ConsentAccordion,ConsentAccordion.test,ConsultDialogFields,ConsultDialog,HomeDialogHub}.tsx`, `customer-home/client/src/hooks/useConsult*.ts`, `customer-home/client/src/pages/HomeUx.css`, `customer-home/client/src/components/admin/{AdminInbox*,AdminLeadDetailDrawer}.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/server/routers/{consultations,leadInbox,consultationsExport}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX19-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX19-A && npx vitest run && npm run build && npm run harness`
커밋 제목 `HOTFIX19-A: 동의 블록 전체동의+아코디언, 야간 수신 동의, 관리자 마케팅 동의 필터·CSV`.

## HOTFIX19-B: 파트너스(partners-recruiting) — 16-C 종료 후
1. `client/src/components/ConsentAccordion.tsx` 신설(위 규격, 테스트 포함).
2. `pages/Apply.tsx`(파트너 지원)와 `pages/LeadSurvey.tsx`·`CampaignLanding.tsx`(고객 상담 폼이 있으면) 동의 영역을 교체. 항목: `privacy`(필수, 기존 `privacyConsentSections` 전문 재사용), `marketing`(선택: 파트너 모집·교육·프로모션 안내 수신), `night`(선택).
3. 서버 스키마(`partnersSchemas.ts`) `marketingConsent`·`nightConsent` boolean default false → 문서 `marketingConsentAt`·`nightConsentAt`(고객앱과 **같은 필드명**, `leadFlow.parity.test.ts`에 단언 추가).
4. 관리자(고객앱 `partner-hub`)의 지원자 목록에 "광고 수신 ○/×" 표시 — 고객앱 파일은 19-A owns와 겹치므로 **서버 응답에 필드만 포함**하고 표시는 REPORT에 "고객앱 표시 필요"로 남긴다.
**owns**: `partners-recruiting/client/src/components/ConsentAccordion*.tsx`, `partners-recruiting/client/src/pages/{Apply,LeadSurvey,CampaignLanding}.tsx`, `partners-recruiting/client/src/pages/*.test.tsx`, `partners-recruiting/client/src/lib/privacyConsent.ts`, `partners-recruiting/client/src/index.css`, `partners-recruiting/server/partnersSchemas.ts`, `partners-recruiting/server/routers.ts`, `partners-recruiting/server/db/core.ts`, `partners-recruiting/server/**/*.test.ts`, `_prod_batches/HOTFIX19-B/**`
**verify**: `cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX19-B && npm test && npm run build`
커밋 제목 `HOTFIX19-B: 파트너스 동의 블록 전체동의+아코디언, 마케팅·야간 수신 동의 저장`.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 필수 동의를 기본 체크 상태로 두는 것 금지(다크패턴). 선택 동의 미체크로 제출을 막는 것 금지. REPORT 원문 + 375px 실제 스크린샷(접힘/펼침 각 1장).

## HOTFIX19-C: 관리자 "마케팅 수신 동의자" 페이지 — 19-A 종료 후(사장님 추가 지시 2026-09-07)
1. 관리자 메뉴(`AdminNavAccordion`) "고객" 그룹에 **"마케팅 수신 동의자"** 항목, 경로 `/admin/marketing-consents`, 권한 매니저 이상 열람·사장 이상 내보내기.
2. 서버 `routers/marketingConsents.ts` 신설: `list({ source?: "customer"|"partner", night?: boolean, needsRenewal?: boolean, cursor })` — `consultationRequests`에서 `marketingConsentAt != null`이고 `marketingOptOutAt == null`인 문서 + 파트너 지원 문서(같은 필드) 통합. 복합 인덱스 `marketingConsentAt DESC` 필요분을 **루트 `firestore.indexes.json`에만** 추가(customer-home 사본은 HOTFIX18-A에서 삭제 예정이므로 둘 다 동일하게 갱신). 전화는 마스킹(`maskPhoneNumber`), 원문은 사장 이상 CSV에만.
3. 화면 `pages/AdminMarketingConsents.tsx`: 표(이름·마스킹 전화·출처·동의일·야간 여부·재동의 필요 배지(2년 경과)·최근 발송일), 필터 칩(출처·야간 가능·재동의 필요), 체크박스 선택 → "선택 CSV 내보내기"(presidentProcedure, 사유 입력 필수, 감사로그 `marketing.export`, HOTFIX13 CSV 규격: BOM·수식 접두 방지) / "수신거부 처리"(`marketingOptOutAt` 기록 + 감사로그 `marketing.opt_out`, 사유 필수). 발송 기능은 이번 배치에 넣지 않는다(문자 발송은 기존 `messageJobs`와 별도 캠페인 설계가 필요 — 다음 배치).
4. 상단 안내 박스: "광고성 정보 전송 시 전송자 표기·수신거부 방법·야간 제한(21~08시)을 지켜야 합니다. 동의 후 2년마다 재확인이 필요합니다."
5. 테스트: list가 옵트아웃·미동의를 제외, 매니저가 CSV 호출 시 403, 옵트아웃 후 list에서 사라짐.
**owns**: `customer-home/server/routers/{marketingConsents}.ts`, `customer-home/server/routers.ts`(라우터 등록 1줄), `customer-home/server/**/*.test.ts`, `customer-home/client/src/pages/AdminMarketingConsents.tsx`, `customer-home/client/src/pages/AdminMarketingConsents.css`, `customer-home/client/src/components/admin/AdminNavAccordion.tsx`, `customer-home/client/src/App.tsx`(라우트 1줄), `customer-home/client/src/**/*.test.tsx`, `customer-home/client/src/locales/*.json`, `firestore.indexes.json`, `customer-home/firestore.indexes.json`, `_prod_batches/HOTFIX19-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX19-C && npx vitest run && npm run build && npm run harness`
커밋 제목 `HOTFIX19-C: 관리자 마케팅 수신 동의자 페이지(목록·필터·CSV·수신거부)`.

> `status:` 대체됨 → MERGED_PLAN_20260907.md — 17-B·18-A·18-B·19-B·19-C는 P1/C1/X1 묶음으로만 투입(2026-09-07). 항목 원문은 이 파일이 진실원.
