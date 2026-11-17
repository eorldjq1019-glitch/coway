---
intent: PL-KK1 — 리크루팅 랜딩(partners-recruiting 홈)에 화면 우측 하단 "카카오톡 바로 상담" 떠 있는 버튼 추가. 원본 정적 랜딩(장팀장렌탈 v1)에 2026-11-17 들어간 F19 를 팀 앱에 옮긴다. 하단 '신청 문의하기' 바에 가려 안 눌리던 원본 버그(바 높이 고정 가정)도 같이 막는다.
bundle: 랜딩 1묶음 — 새 컴포넌트 1 + 새 CSS 1 + 하단 바에 끼우기 + 문구 키 1(두 사본 동일) + 시험 1.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/LandingKakaoFloat.tsx
  - partners-recruiting/client/src/styles/landingKakaoFloat.css
  - partners-recruiting/client/src/components/landing/LandingBar.tsx
  - partners-recruiting/shared/landingTextFields.json
  - customer-home/shared/landingTextFields.json
  - partners-recruiting/client/src/components/landing/kk1.kakaoFloat.test.tsx
  - partners-recruiting/client/src/components/landing/br2b.behaviors.test.tsx
  - _prod_batches/REPORT_PL-KK1.md
owns_source: 클로드 확인(2026-11-17, main 2c195c16) — 카카오 주소는 관리자 설정 `kakaoChannelUrl`(server/routers.ts:33·38·80 → trpc.public.config), 연락 방법 허용은 `applyContactMethods`. 같은 판정이 LandingApply.tsx:44-53(showKakaoBtn = kakaoUrl && 카카오톡 허용)에 이미 있다. 클릭 기록은 track({ eventType: "kakao_click" }) — server/partnersSchemas.ts:33 enum 에 이미 있음(서버 수정 불필요). 하단 바·맨 위로는 LandingBar.tsx(107줄, Home.tsx:101 에서만 렌더), 위치 CSS 는 styles/landing.css:290·293·657-659(705줄 — 200줄 규칙 때문에 손대지 않고 새 CSS 파일로). 문구 JSON 은 두 사본이 바이트 동일해야 함(customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs). LandingBar 를 렌더하는 시험은 br2b.behaviors.test.tsx 하나(grep -rl "LandingBar" client/src).
verify: cd partners-recruiting && npx tsc --noEmit && npx vitest run client/src/components/landing/kk1.kakaoFloat.test.tsx client/src/components/landing/br2b.behaviors.test.tsx client/src/components/landing/lt1.landingTexts.test.tsx shared/landingTexts.test.ts --testTimeout=20000 && cd .. && node customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
attempt: 1
open:
  - none
---

# PL-KK1 — 랜딩 우측 하단 카카오톡 바로 상담 버튼

이 레인에서 실행. owns 밖 수정 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 하네스 전체·전체 npm test·QA 레인을 돌리지 마라, 백그라운드 실행 금지. 새 파일 200줄 이하. 커밋 `feat(coway): PL-KK1 랜딩 우측 하단 카카오톡 바로 상담 버튼` + REPORT. push 는 사장님 확인 뒤(이 계약은 커밋까지).

## 보이는 모습 (원본 정적 랜딩과 같게)
- 카카오 노란 알약 버튼: 배경 `#FEE500`, 글자 `rgb(0 0 0 / .85)`, 높이 48px(1024px↑ 52px), 모서리 24px, 그림자 `var(--shadow-2)`.
- 왼쪽 말풍선 아이콘(아래 SVG 그대로) + 글자. 글자는 문구 키 `bar.kakao`(기본값 `카톡 상담`). 600px↑ 에서는 `카카오톡으로 바로 상담하기`(코드 고정 문구, aria-label 과 같다).
- 위치: 오른쪽 16px(1024px↑ 32px). **하단 바 실제 높이 + 12px** 위(1024px↑ +20px). 맨 위로 버튼(.top)은 그 위(바 높이 + 72px, 1024px↑ +84px).
- z-index 52(하단 바 50 보다 위) — 겹쳐도 카톡 버튼이 눌린다.
- 하단 바와 같은 규칙으로 숨김: 입력칸 포커스 중(LandingBar 의 isEditing)에는 안 보인다.

```svg
<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c-5 0-9 3.2-9 7.1 0 2.5 1.6 4.7 4.1 5.9l-.9 3.4c-.1.3.3.6.6.4l4-2.6c.4 0 .8.1 1.2.1 5 0 9-3.2 9-7.2S17 3.5 12 3.5z" fill="currentColor"/></svg>
```

## 언제 보이나
- `LandingApply` 의 카카오 버튼과 **같은 판정**: `config.kakaoChannelUrl` 이 있고 `applyContactMethods` 가 비었거나 "카카오톡" 을 포함할 때만. 아니면 렌더하지 않는다(빈 주소로 가는 버튼 금지).
- 링크: `href={kakaoChannelUrl}` `target="_blank"` `rel="noopener noreferrer"` `data-ev="float_kakao"`. 클릭 시 `track({ eventType: "kakao_click", path: "/#kakao-float", visitorId, ...attribution })` — LandingApply 와 같은 방식.

## 할 일
1. 새 시험 `kk1.kakaoFloat.test.tsx`(먼저 실패 확인): ① 설정에 주소 있고 카카오 허용 → `a#kakaoFloat` 1개, href 가 그 주소, target=_blank ② 주소 없음 → 0개 ③ `applyContactMethods` 가 ["전화"] 만 → 0개 ④ 클릭 시 track 이 eventType "kakao_click" 으로 1회 ⑤ 입력칸 focusin 후 사라지고 focusout 후 다시 보임. trpc 는 br2b.behaviors.test.tsx 의 목 방식을 따른다.
2. `LandingKakaoFloat.tsx` — 위 판정·링크·track. 판정 로직은 LandingApply 에서 **복사하지 말고** 같은 식을 짧게 쓴다(LandingApply 는 owns 밖).
3. `landingKakaoFloat.css` — `.lp .kk` 와 `.lp .top` 위치 덮어쓰기. 바 높이는 CSS 변수 `--bar-h`(기본 `calc(64px + env(safe-area-inset-bottom))`, 1024px↑ `calc(72px + env(safe-area-inset-bottom))`)로 받는다. 이 파일을 LandingKakaoFloat.tsx 에서 import.
4. `LandingBar.tsx` — `!isEditing` 블록 안, 맨 위로 버튼 다음에 `<LandingKakaoFloat />`. 그리고 `.bar` 높이를 재서 `document.documentElement.style.setProperty("--bar-h", ...)` 하는 effect 하나(ResizeObserver 가 없으면 건너뜀). 바가 글자 줄바꿈·safe-area 로 커져도 카톡 버튼이 가리지 않게 하는 것이 목적이다.
5. 문구 키 추가 — 두 JSON 에 **똑같이**, `bar.main` 항목 바로 다음:
   `{ "key": "bar.kakao", "section": "하단 바", "label": "하단 카톡 버튼 문구", "default": "카톡 상담", "max": 20 }   ← 카탈로그 시험이 max ≥ 20 을 요구`
6. br2b.behaviors.test.tsx 가 LandingBar 렌더 결과의 링크 개수 등을 단언해 깨지면 기대값만 새 버튼을 포함하게 고쳐라(단언 삭제·완화 금지).
7. verify 명령 통과 → owns 파일만 경로 지정 add → 커밋 → REPORT(시험 출력, 360·390·1280 폭에서 카톡 버튼 중심점 `document.elementFromPoint` 가 버튼 자신인지 확인한 결과 표).

## 하지 마라 / 해도 된다
- 하지 마라: landing.css·LandingApply.tsx·Home.tsx·서버 수정, 카카오 주소 하드코딩, 새 eventType 추가, 단언 삭제, push.
- 해도 된다: 새 컴포넌트·CSS·시험, LandingBar 에 컴포넌트와 높이 effect 추가, 두 JSON 에 같은 키 추가.

## 운영 메모 (코드 밖 — 사장님/운영자)
- 버튼이 실제로 보이려면 관리자 > 파트너 사이트 설정의 카카오 채널 주소가 채워져 있어야 한다. 원본 정적 랜딩은 `https://pf.kakao.com/_xbYxiWX` 를 쓴다(2026-11-17 확정). 이 값을 운영 설정에 넣는 것은 이 계약 밖.
