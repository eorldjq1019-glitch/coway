---
intent: PL-AP2 — 사장님 10-30 "선호 연락 방법(전화·문자·카카오톡)을 관리자에서 온오프로 껐다 켰다 할 수 있게, 세컨드잡 운영에 넣고 대표부터 관리" + "칸을 끄면 칸도 사라져서 선택 못 하게, 안 보이게". 관리자 세컨드잡 운영 → 사이트 설정(대표 이상 탭)에 연락 방법 켜고 끄기 카드, 끈 방법은 신청 화면에서 선택지 자체가 사라지고, 서버도 끈 방법으로 온 신청을 거부. 최소 1개는 켜져 있어야 저장된다. 기본값(설정 없음) = 셋 다 켬(지금 동작).
risk: medium
owns:
  - customer-home/server/partnerSchemas.ts
  - customer-home/server/partnerSettingsGuard.ts
  - customer-home/server/partnerSettingsGuard.test.ts
  - customer-home/server/db/partnerSettings.ts
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/components/admin/AdminPartnerContactMethodsCard.tsx
  - customer-home/client/src/components/admin/ap2.contactMethodsCard.test.tsx
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/applyContactMethods.ts
  - partners-recruiting/server/applyContactMethods.test.ts
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/ap2.contactMethods.test.tsx
  - partners-recruiting/client/src/pages/useEnabledContactMethods.ts
  - _prod_batches/REPORT_PL-AP2.md
owns_source: 클로드 확인(main 1cc8fa0, 서브 조사 + 직접 확인). 본보기 = 신청 잠금 요일(applyLockedWeekdays, PL-OW1) 경로 전체. 저장소 Firestore siteSettings/{키} {settingKey, settingValue(JSON 문자열)}. 관리자 입력 스키마 customer-home/server/partnerSchemas.ts:91 `applyLockedWeekdays: z.array(…).optional()`. 키별 검증 가드 customer-home/server/partnerSettingsGuard.ts(19줄) :8-15 checks 배열(입력이 z.record 라 가드가 유일한 서버 검증). 저장 customer-home/server/db/partnerSettings.ts(177줄) get :23-54, update :79-82 applyLockedWeekdays 본보기. 저장 프로시저 customer-home/server/routers/partnerAdmin.ts:105 `updateSettings: presidentProcedure`(대표·super_admin 만 — 수정 불필요). 관리자 화면 client/src/pages/AdminPartnerSiteSettings.tsx(176줄) :29 상태·:43 로드·:72 save 인자·:99 잠금 요일 카드 자리, 카드 본보기 client/src/components/admin/AdminPartnerApplyDaysCard.tsx(69줄). 이 화면은 AdminPartnerHub.tsx:22 "사이트 설정" 탭(minRole president) 안에 있다. 도움말 해시 원천(adminHelp/screens/partners.ts:79)은 AdminPartnerHub.tsx 라 이 계약 파일과 무관. 공개 전달 partners-recruiting/server/routers.ts(178줄) public.config :42 getSetting("applyLockedWeekdays")·:55-63 파싱·:69-75 반환. 제출 서버 검증 본보기 partners-recruiting/server/applyDayLock.ts(36줄, assertApplyDayOpen — 설정 읽기 실패 시 fail-open) 를 routers.ts:80 submitConsultation 맨 앞에서 호출. 신청 화면 partners-recruiting/client/src/pages/Apply.tsx(194줄) :19-21 contactMethodOptions(전화·문자 메시지·카카오톡), :44 상태 초기값 ""(임시저장 복원), :174 라디오 fieldset, 설정은 configData(trpc.public.config). 서버 허용값 partners-recruiting/server/partnersSchemas.ts:6 contactMethods(바꾸지 마라).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-AP2 — 세컨드잡 선호 연락 방법 켜고 끄기(대표 이상)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드(하네스·시험을 백그라운드로 띄우고 기다리지 마라). 한글은 파일 편집 도구로. 모든 파일 200줄 이하. 커밋 `feat(coway): PL-AP2 세컨드잡 선호 연락 방법 켜고 끄기(대표 이상)` + REPORT. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라(checkout 으로 되돌림).

## 설정 모양 (확정)
- 키 `applyContactMethods`, 값 = 켜 둔 방법 배열(JSON 문자열), 원소는 "전화"·"문자 메시지"·"카카오톡" 중에서, 중복 없이, **1~3개**. 저장 시 위 고정 순서로 정렬.
- 설정 없음·형식 오류·빈 배열 → 셋 다 켬(지금 동작).

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - `customer-home/server/partnerSettingsGuard.test.ts` 에 **추가**: applyContactMethods `[]` → BAD_REQUEST("연락 방법은 최소 1개를 켜 두어야 합니다"), `["팩스"]` → BAD_REQUEST, `["카카오톡","전화"]` → 통과.
   - 새 `customer-home/client/src/components/admin/ap2.contactMethodsCard.test.tsx`: 체크 3개, 마지막 하나를 끄려 하면 막히고 안내 문구, 바꾸면 onChange 로 고정 순서 배열.
   - 새 `partners-recruiting/server/applyContactMethods.test.ts`: `readEnabledContactMethods(getSetting)` — 없음·깨진 JSON·빈 배열·모르는 값만 → 셋 다, `["카카오톡"]` → ["카카오톡"]. `assertContactMethodEnabled(method, getSetting)` — 꺼진 방법이면 BAD_REQUEST("선택할 수 없는 연락 방법입니다. 다시 선택해 주세요."), 켜진 방법이면 통과, 설정 읽기가 던지면 통과(fail-open, applyDayLock 과 같음).
   - 새 `partners-recruiting/client/src/pages/ap2.contactMethods.test.tsx`: config.applyContactMethods=["전화","카카오톡"] 이면 "문자 메시지" 라디오가 **DOM 에 없다**(queryByDisplayValue null — 숨김·비활성이 아니라 렌더 안 함), 임시저장에 "문자 메시지" 가 있으면 선택이 비워진다, 켜진 게 하나뿐이면 그 하나가 자동 선택된다, config 가 없으면 셋 다 보인다.
2. 관리자: partnerSchemas.ts 에 `applyContactMethods: z.array(z.enum(["전화","문자 메시지","카카오톡"])).min(1, "연락 방법은 최소 1개를 켜 두어야 합니다").max(3).optional()`, 가드 checks 에 한 줄, partnerSettings.ts get(배열로 파싱, 기본 셋 다)·update(중복 제거·고정 순서 정렬 후 JSON 저장 — applyLockedWeekdays 와 같은 모양). 새 카드 `AdminPartnerContactMethodsCard.tsx`(AdminPartnerApplyDaysCard 모양: 제목 "신청 화면 연락 방법", 설명 "끈 방법은 신청 화면에서 보이지 않고 선택할 수 없습니다. 최소 1개는 켜 두세요.", 체크 3개), AdminPartnerSiteSettings.tsx 에 상태·로드·저장 인자·카드 배치(잠금 요일 카드 바로 아래). 200줄 넘지 않게.
3. 세컨드잡 서버: 새 `server/applyContactMethods.ts`(위 두 함수). routers.ts public.config 에 `getSetting("applyContactMethods")` 를 기존 Promise.all 에 더하고 반환에 `applyContactMethods`(readEnabledContactMethods 결과). submitConsultation 맨 앞 applyDayLock 호출 다음에 `await assertContactMethodEnabled(input.preferredContactMethod, getSetting)`. 178줄 → 200 이하.
4. 신청 화면 Apply.tsx: 표시 목록 = `contactMethodOptions.filter(o => enabled.includes(o.value))`(enabled = configData?.applyContactMethods ?? 셋 다). 현재 선택이 목록에 없으면 "" 로, 목록이 하나뿐이면 그 값으로 자동 설정(useEffect). 라디오 렌더는 걸러진 목록으로만. 194줄 → 200 이하(넘으면 걸러내기·자동 선택을 작은 훅 파일로 빼되 그 파일도 owns 로 본다: partners-recruiting/client/src/pages/useEnabledContactMethods.ts).
5. 단일 vitest(새 시험 4개 + partnerSettingsGuard.test.ts + Apply.test.tsx·Apply.consent.test.tsx·Apply.dayLock.test.tsx + partners server applyDayLock.test.ts) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, verify 끝 30줄(두 앱). owns 밖 시험이 깨지면 고치지 말고 멈춰 실패 원문을 REPORT 에.

## 하지 마라 / 해도 된다
- 하지 마라: partnersSchemas.ts 의 contactMethods 허용값 변경, 끈 방법을 회색·비활성으로만 표시, 저장 프로시저 권한 변경, 기존 시험 단언 수정·삭제, 새 Firestore 컬렉션.
- 해도 된다: 설정 키 1개, 새 파일(카드·서버 함수·시험·필요시 훅), 기존 가드·스키마·저장·config 에 한 항목씩.
