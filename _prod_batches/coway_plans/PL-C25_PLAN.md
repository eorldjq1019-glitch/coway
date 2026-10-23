---
intent: PL-C25 — 출시 전 점검 6·7·3번. 사장님 답(10-22): 상담 운영 평일 09:00~17:00, 30분 이내 회신, 주말·공휴일 처리 안 함 — 이 안내가 두 사이트 어디에도 없고(공용 상수 없음), 파트너스 신청서 희망 시간 선택지에 18시 이후·주말이 있어 안내와 어긋난다. 파트너스 하단 고정 버튼은 아이폰 하단 안전 영역을 안 보고, 입력 중에도 떠 있으며, 누르는 영역이 44px 미만이다. **prelaunch 브랜치 전용 — 사장님 확인 전 운영 공개 금지.**
risk: low
owns:
  - customer-home/shared/operatingHours.ts
  - customer-home/shared/operatingHours.test.ts
  - customer-home/client/src/store/storeTexts.ts
  - customer-home/client/src/store/sections/HomeQuickConsult.tsx
  - customer-home/client/src/store/StoreConsultModal.tsx
  - partners-recruiting/shared/operatingHours.ts
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/ApplyComplete.tsx
  - partners-recruiting/client/src/pages/ApplyTimeOptions.ts
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/pages/Apply.consent.test.tsx
  - partners-recruiting/client/src/pages/Apply.dayLock.test.tsx
  - partners-recruiting/client/src/components/ConsultBar.tsx
  - partners-recruiting/client/src/components/ConsultBar.test.tsx
  - partners-recruiting/client/src/components/TextSizeControl.tsx
  - partners-recruiting/client/index.html
  - partners-recruiting/client/src/index.css
  - partners-recruiting/shared/operatingHours.parity.test.ts
  - _prod_batches/REPORT_PL-C25.md
owns_source: 클로드 확인(서브 조사, main b273691) — 운영시간 고객 문구·공용 상수 0건, 고객 완료 문구 customer-home/client/src/store/storeTexts.ts:43 consultCompleteDesc "빠른 시일 내에 …"(사용 HomeQuickConsult.tsx:73·StoreConsultModal.tsx:98) / customer-home/client/src/lib/hqIntakeCopy.ts:61 "16시 이전 접수…"는 본사 설치 배정 안내라 **건드리지 마라** / 파트너스 partners-recruiting/client/src/pages/Apply.tsx(200줄):16-22 timeOptions(오후 6시 이후·주말 오전·주말 오후 포함), :135 안내 문구, ApplyComplete.tsx:57 / 하단 버튼 partners-recruiting/client/src/components/ConsultBar.tsx:45 `fixed bottom-4 left-4 right-4 z-50`·:49 h-14·:56 신청 링크 `px-4 py-2 text-xs`(약 32px), :18-24 IntersectionObserver 만, index.css:229-231 body padding-bottom 88px, client/index.html:5 viewport 에 viewport-fit 없음, env(safe-area-inset-bottom) 0건 / TextSizeControl.tsx:37 `w-8 h-8`(32px). 코드 공유는 복사본+동일성 시험 방식(고객앱 import 금지).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C25 — 운영 안내·파트너스 하단 버튼

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 디자인(색·배치) 변경 금지 — 안내 한 줄·크기·여백만.
2. 모든 명령은 동기로 끝까지 기다린다. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(파트너스는 시험 파일도 센다 — 기존 시험 줄 수 늘리지 말고 새 파일로). Apply.tsx 200줄 — 시간 선택지는 새 파일 ApplyTimeOptions.ts 로 빼라.
4. 커밋은 항목별(`feat(coway): PL-C25-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄).
5. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **운영 안내 공용 상수**: customer-home/shared/operatingHours.ts 에 `OPERATING_HOURS = { start: "09:00", end: "17:00", replyWithinMinutes: 30, closedOnWeekendsAndHolidays: true }` 와 `OPERATING_NOTICE = "상담 운영: 평일 09:00~17:00 · 접수 후 30분 이내 연락 · 주말·공휴일은 다음 영업일에 연락드립니다."`. partners-recruiting/shared/operatingHours.ts 는 바이트 동일 복사본, partners-recruiting/shared/operatingHours.parity.test.ts 가 두 파일 동일성(줄바꿈 \r\n→\n 정규화 후) 검사. 고객: storeTexts.ts consultCompleteDesc 아래에 OPERATING_NOTICE 를 완료 화면 두 곳(HomeQuickConsult.tsx·StoreConsultModal.tsx)에 작은 글씨 한 줄로. 파트너스: Apply.tsx :135 안내 근처와 ApplyComplete.tsx 완료 화면에 같은 한 줄.
2. **파트너스 희망 시간 선택지 정합**: ApplyTimeOptions.ts 로 옮기며 — "오전 9시~12시"(그대로), "오후 12시~3시"(그대로), "오후 3시~5시"(슬롯 3~4시·4~5시), "시간 조율 희망"(슬롯 ["평일 중 편한 시간"]) 만 남기고 '오후 6시 이후'·'평일 저녁'·'주말 오전·오후' 는 없앤다. 서버 스키마(preferredTime 문자열 max)는 바꾸지 마라 — 옛 값이 저장된 리드는 그대로 둔다. **초안 복원(Apply.tsx:38-50 localStorage)** 시 새 선택지에 없는 시간·슬롯은 빈 값으로 초기화. **상담 가능 요일**(:26 weekdayOptions)은 월~금만 노출하고 복원 초안의 토·일은 제거.
   - 시험(새 파일 `client/src/pages/ApplyTimeOptions.test.ts` — owns 로 본다): 선택지 라벨에 "6시 이후"·"주말" 없음 / 요일 선택지에 토·일 없음 / 초안에 "오후 6시 이후"·"주말 오전"·요일 ["토"] 가 있으면 복원 후 빈 값·제출 payload 에 없음 / 기존 신청 흐름 단언 유지.
3. **하단 버튼**: client/index.html viewport 에 `viewport-fit=cover` 추가. ConsultBar 의 위치를 `bottom: calc(16px + env(safe-area-inset-bottom))`(Tailwind 임의값 또는 style), index.css body padding-bottom 도 `calc(88px + env(safe-area-inset-bottom))` — **ConsultBar.tsx:30-39 의 인라인 `body.style.paddingBottom` effect 는 지운다**(index.css 단일 출처). 입력 중 숨김: 상태를 `heroOutOfView`(기존 IntersectionObserver)와 `isEditing`(document 의 focusin/focusout 에서 대상이 input·textarea·select(체크박스·라디오 제외))로 나누고 `visible = heroOutOfView && !isEditing`(언마운트 시 리스너 해제). 신청 링크 `min-h-[44px] min-w-[44px]` + 세로 가운데 정렬, TextSizeControl 버튼 `min-w-[44px] min-h-[44px]`(아이콘 크기는 그대로).
   - 시험 `client/src/components/ConsultBar.test.tsx`: 입력 focus → 숨김, blur → 다시 보임, 체크박스 focus → 그대로 / 히어로 CTA 가 보이는 중 입력 blur → 여전히 숨김 / body 인라인 paddingBottom 설정 0 / 신청 링크 클래스에 min-h-[44px] / 언마운트 후 리스너 해제(addEventListener·removeEventListener 짝).

## 하지 마라 / 해도 된다
- 하지 마라: hqIntakeCopy.ts(본사 설치 16시 안내) 수정, 신청 잠금 요일 기능 수정, 서버 수정, 관리자 SLA 설정 수정.
- 해도 된다: 새 시험 파일, 안내 문구 글자 크기 클래스 선택(기존 보조 문구와 같게).
