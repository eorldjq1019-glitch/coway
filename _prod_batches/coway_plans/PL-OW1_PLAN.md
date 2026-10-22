---
intent: PL-OW1 — 사장님 요청(10-23). 파트너스(세컨드잡) 사이트에 ① 관리자가 고른 요일에는 신청 자체를 받지 않는 '신청 잠금 요일' 설정 ② 첫 화면 문구(윗줄·큰 제목·아랫줄)를 관리자 '세컨드잡 운영 > 사이트 설정'에서 바꾸는 칸 ③ 모바일 첫 화면 큰 제목의 글자 간격·줄 간격 보정(실측 375폭: 24px·줄높이 30px(1.25)·자간 -0.6px, 마지막 단어 '수수료'만 inline-block+padding 0.96px 이라 앞 간격이 더 벌어져 보임).
risk: medium
owns:
  - customer-home/server/partnerSchemas.ts
  - customer-home/server/db/partnerSettings.ts
  - customer-home/server/partnerSettingsGuard.ts
  - customer-home/server/partnerSettingsGuard.test.ts
  - customer-home/server/partnerOps.m4.test.ts
  - customer-home/server/routers/partnerAdmin.test.ts
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx
  - customer-home/client/src/components/admin/AdminPartnerApplyDaysCard.tsx
  - customer-home/client/src/components/admin/AdminPartnerOw1.test.tsx
  - customer-home/client/src/pages/AdminPartnerHub.test.tsx
  - customer-home/client/src/lib/adminHelp/screens/partners.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/applyDayLock.ts
  - partners-recruiting/server/applyDayLock.test.ts
  - partners-recruiting/server/cmsStatus.test.ts
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/heroCopy.ts
  - partners-recruiting/client/src/components/heroCopy.test.ts
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - partners-recruiting/client/src/components/RainbowWord.tsx
  - partners-recruiting/client/src/tokens.portrait.css
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/ApplyDayLockNotice.tsx
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/Apply.dayLock.test.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - _prod_batches/REPORT_PL-OW1.md
owns_source: 클로드 확인(서브 조사 + 375폭 운영 실측, main 098c9e7) — 첫 화면 큰 제목은 partners-recruiting/client/src/components/HeroScrollSequence.tsx:142-147·169(Home.tsx:71, 모바일 래퍼 :167 max-w-[190px], h1 `text-2xl … leading-[1.25] tracking-tight`, 마지막 단어 RainbowWord), 같은 구조 HeroCollage.tsx:124-135·77(캠페인·모션 줄임용). 문구 우선순위 지금: prop → trpc.public.heroSlides[0](eyebrow·headline·statLine) → 하드코딩("코웨이 공식 세컨드잡 모집" / "상담만 연결해도 쌓이는 수수료" / "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원") / .rainbow-word 는 tokens.portrait.css:135-145(display:inline-block; padding:0 .04em .12em) + index.css:80-85 / 관리자 '세컨드잡 운영'=client/src/pages/AdminPartnerHub.tsx, '사이트 설정' 탭=client/src/pages/AdminPartnerSiteSettings.tsx(153줄, settings.useQuery·updateSettings.useMutation, 전체 저장 버튼 1개) / 서버 customer-home/server/routers/partnerAdmin.ts:111·117(presidentProcedure, 입력 z.record → assertSiteSettingsInput → updatePartnerSiteSettings → 감사 partner_settings_updated) / 저장 customer-home/server/db/partnerSettings.ts:17-22 siteSettings/{key}.settingValue(문자열), :24-45 get, :47-70 update(하드코딩 키만), 스키마 customer-home/server/partnerSchemas.ts:67-91, 가드 server/partnerSettingsGuard.ts / 파트너스 읽기 partners-recruiting/server/routers.ts:35-80 public.config(getSetting = server/db/core.ts:190-195), 반환 :69-79 / 신청 partners-recruiting/server/routers.ts:81 submitConsultation, 폼 client/src/pages/Apply.tsx(200줄, 요일 체크박스 :175) / KST 날짜 헬퍼 partners-recruiting/server/db/assignPool.ts:9 getYmdKst / 도움말 customer-home/client/src/lib/adminHelp/screens/partners.ts:54-79 '/partner-hub'(sourceFiles 에 AdminPartnerSiteSettings.tsx 없음 → 해시 영향 없음, screensContent.test.ts:29-30 단언 유지) / 시험은 `grep -rln "AdminPartnerSiteSettings\|partnerSiteSettingsInputSchema\|updatePartnerSiteSettings\|getPartnerSiteSettings\|HeroScrollSequence\|HeroCollage\|public\.config\|submitConsultation"` 로 열거. **주의: PL-B7b2 레인이 partners routers.ts 의 submitConsultation 알림 줄(:99-103)을 고치는 중 — 이 계약은 submitConsultation 맨 앞(레이트리밋 다음 줄)에만 한 줄 추가하고 그 외 줄은 건드리지 마라.**
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-OW1 — 신청 잠금 요일 · 첫 화면 문구 편집 · 큰 제목 간격

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 기존 디자인(색·배치·카드)은 유지 — 아래에 적은 간격 외 시각 변경 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(파트너스는 시험 파일도 200줄로 센다 — 새 시험은 새 파일, 기존 시험 파일 줄 수를 늘리지 마라). Apply.tsx 는 이미 200줄 — 늘어나는 만큼 ApplyDayLockNotice.tsx 로 빼라.
4. 커밋은 항목별(`feat(coway): PL-OW1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지. 고객앱(customer-home) 파일을 파트너스에서 import 금지(반대도 금지).
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 저장 형식(두 앱 공통 — 정확히 이대로)
siteSettings 문서 4개(기존 partnerUpsertSetting 방식, settingValue 는 문자열):
- `heroEyebrow`: 윗줄(trim, 0~40자). `heroHeadline`: 큰 제목(trim, 0~40자, 줄바꿈 `\n` 최대 2개 — 관리자가 직접 줄을 나눌 수 있게). `heroStatLine`: 아랫줄(trim, 0~80자). 빈 문자열이면 '설정 안 함'(아래 우선순위에서 다음 값 사용).
- `applyLockedWeekdays`: JSON 배열 문자열, 원소는 KST 요일 번호 0(일)~6(토) 정수, 중복 없음, 오름차순 정렬해 저장(예 `"[0,6]"`). 빈 배열 `"[]"` = 잠금 없음. 7개 모두 잠그는 것도 허용(신청 일시 중단).

## 할 일
1. **관리자 저장(customer-home)**: partnerSchemas.ts 의 사이트 설정 입력 스키마에 위 4키를 선택 필드로 추가(위 길이·형식 규칙을 zod 로 — applyLockedWeekdays 는 `z.array(z.number().int().min(0).max(6)).max(7)` 를 받아 서버에서 중복 제거·정렬 후 JSON 문자열로 저장). partnerSettingsGuard.ts 에 같은 검증(헤드라인 줄바꿈 3개 이상 거부, 제어문자 거부). partnerSettings.ts get 에 4키 읽기(applyLockedWeekdays 는 파싱 실패·형식 위반이면 `[]` 로 돌려준다), update 에 4키 쓰기(입력에 키가 없으면 그 문서는 건드리지 않는다 — 다른 설정 저장 시 지워지지 않게).
   - 화면: AdminPartnerSiteSettings.tsx 에 카드 두 개를 새 컴포넌트로 붙인다 — `AdminPartnerHeroCopyCard.tsx`("첫 화면 문구": 윗줄 input, 큰 제목 textarea(rows 2, 안내 "Enter 로 줄을 나눌 수 있습니다. 마지막 단어는 색이 바뀝니다."), 아랫줄 input, 각 칸 아래 "비우면 기본 문구: …" 로 지금 기본값 표시, 글자 수 표시), `AdminPartnerApplyDaysCard.tsx`("신청 잠금 요일": 월화수목금토일 체크박스 7개 — 순서는 월~일로 보이되 값은 KST 번호, 안내 "체크한 요일에는 세컨드잡 신청을 받지 않습니다(한국 시간 기준). 신청 화면에 안내가 뜨고 접수 버튼이 잠깁니다."). 값은 기존 '전체 설정 저장' 버튼 하나로 함께 저장(새 저장 버튼 금지). 디자인은 같은 화면 기존 카드·form-row 패턴 그대로.
   - 도움말 partners.ts '/partner-hub' tasks 에 두 줄 추가: "사이트 설정에서 첫 화면 윗줄·큰 제목·아랫줄 문구를 바꿀 수 있습니다(비우면 기본 문구)." / "사이트 설정의 신청 잠금 요일을 체크하면 그 요일(한국 시간)에는 세컨드잡 신청을 받지 않습니다." — screensContent 시험 기존 단언 유지. check-admin-help 가 낡음을 보고하면 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /partner-hub` 출력값으로 갱신(지어내지 마라).
   - 시험 `client/src/components/admin/AdminPartnerOw1.test.tsx`: 두 카드 렌더·체크 토글 후 저장 시 mutation 인자에 `applyLockedWeekdays:[0,6]`·문구 3키 포함 / 서버(partnerSettingsGuard.test.ts 는 줄 수 늘리지 말고 필요하면 새 파일): 줄바꿈 3개 거부, 41자 거부, 요일 7 거부, `[6,0,6]` → 저장값 `"[0,6]"`, 키 없는 저장은 기존 문서 미변경.
2. **파트너스 읽기·첫 화면 문구**: routers.ts public.config 반환에 `heroCopy: { eyebrow, headline, statLine }`(각각 문자열 또는 null — 빈 값은 null)와 `applyLockedWeekdays: number[]`(파싱 실패 시 [])를 추가. 새 파일 `client/src/components/heroCopy.ts` 에 순수 함수 `resolveHeroCopy({ prop, config, slide })` → 우선순위 **prop → 관리자 설정(config.heroCopy) → 슬라이드 → 지금 하드코딩 기본값**, 그리고 `splitHeadline(text)` → 줄 배열(`\n` 기준) + 마지막 줄의 마지막 단어 분리(지금처럼 마지막 단어만 RainbowWord). HeroScrollSequence.tsx·HeroCollage.tsx 는 이 함수를 쓰고 줄은 `<br />` 로 나눈다(dangerouslySetInnerHTML 금지).
   - 시험 `client/src/components/heroCopy.test.ts`: 설정 헤드라인이 슬라이드보다 우선 / 설정이 null 이면 슬라이드 / 둘 다 없으면 기본값 / `"상담만 연결해도\n쌓이는 수수료"` → 줄 2개·마지막 단어 "수수료" / 한 단어 헤드라인 / 앞뒤 공백.
3. **큰 제목 간격(모바일)**: HeroScrollSequence.tsx:169 h1 을 `leading-[1.35] tracking-[-0.01em] sm:leading-[1.25] sm:tracking-tight`(모바일만 줄 간격 넓히고 자간 완화, 데스크톱 그대로), HeroCollage.tsx:77 도 같은 방식. `.rainbow-word`(tokens.portrait.css:135-145)의 좌우 padding 을 0 으로(`padding: 0 0 .12em`) — 위아래는 그대로. 모바일 래퍼 폭 max-w-[190px] 은 바꾸지 마라(주변 제품 카드와 겹침 방지).
   - REPORT 에 바꾼 클래스·CSS 줄 원문 전·후.
4. **신청 잠금(서버)**: 새 파일 `server/applyDayLock.ts` — `export function kstWeekday(now: Date): number`(KST 기준 0~6 — getYmdKst 와 같은 +9h 방식) 와 `export async function assertApplyDayOpen(now = new Date())`: siteSettings `applyLockedWeekdays` 를 getSetting(core.ts) 으로 읽어 파싱(실패·형식 위반이면 잠금 없음으로 — 설정 오류로 신청이 전부 막히지 않게), 오늘 KST 요일이 들어 있으면 `TRPCError({ code: "PRECONDITION_FAILED", message: "오늘은 세컨드잡 신청을 받지 않는 날입니다. 다른 요일에 다시 신청해 주세요." })`. routers.ts submitConsultation 에서 **레이트리밋 바로 다음 줄에** `await assertApplyDayOpen();` 한 줄만 추가(허니팟 응답보다 앞 — 그 외 줄 변경 금지).
   - 시험 `server/applyDayLock.test.ts`: UTC 2026-10-24T15:30Z(=KST 10-25 일요일 00:30)·잠금 [0] → 거부 / UTC 2026-10-24T14:30Z(=KST 토 23:30)·잠금 [0] → 통과 / 잠금 "[]"·설정 없음·"abc"·"[9]" → 통과 / 거부 시 createConsultation 0회(라우터 경유 시험 1건, 기존 목 방식 복사).
5. **신청 화면 잠금 안내**: Apply.tsx 가 public.config 의 applyLockedWeekdays 와 브라우저의 지금 시각으로 KST 요일을 계산(서버와 같은 +9h 방식 — 순수 함수는 ApplyDayLockNotice.tsx 안에 두고 export)해 잠긴 날이면 폼 위에 안내 박스("오늘(○요일)은 신청을 받지 않습니다. 잠금 요일: ○·○. 다른 요일에 다시 신청해 주세요.")를 보이고 제출 버튼을 disabled 로. 서버가 PRECONDITION_FAILED 를 돌려주면(자정 경계 등) 그 메시지를 기존 오류 표시 방식으로 보인다. 잠긴 요일이 아니면 화면 변화 없음.
   - 시험 `client/src/pages/Apply.dayLock.test.tsx`: 잠긴 날 → 안내 보임·버튼 disabled / 아닌 날 → 안내 없음·버튼 활성 / config 로딩 중 → 버튼 상태 지금과 동일.
6. 마지막에 레인 루트에서 `cd customer-home && node scripts/ds/scan-public-writes.mjs --write` 로 public-writes.json 재생성(손 편집 금지).

## 하지 마라 / 해도 된다
- 하지 마라: partnerHeroSlides·히어로 슬라이드 관리 화면 수정, 희망 요일 체크박스(상담 가능 요일) 의미 변경, Firestore 규칙·색인 수정, 관리자 권한 변경(사이트 설정은 지금처럼 대표 전용), 새 컬렉션.
- 해도 된다: AdminPartnerSiteSettings.tsx 의 기존 상태 초기화(useEffect)에 4키 추가, 새 시험 파일, public.config 목에 새 키 추가.
