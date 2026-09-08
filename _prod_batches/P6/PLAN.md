---
intent: 파트너스 공개 화면 묶음 보완(모바일 375 우선) — (1) `/tools`·`/customer`·`/survey`·`/campaign` 이 쓰는 CSS 클래스 21개에 규칙이 없어 레이아웃이 무너지고 체크리스트 숫자가 "1. 1"처럼 겹친다, (2) 개인정보처리방침·이용약관 링크가 404다(라우트 없음), (3) 히어로 CTA "이미 파트너인가요? 포털"이 항상 오류 화면으로 간다, (4) 공개 수입 계산기가 설정 없으면 건당 18만원 상수를 그대로 보여준다, (5) 홈 CTA에 Vercel 미리보기 주소가 노출돼 있다, (6) 모바일에서 다이얼로그가 화면을 넘고 상담 바가 푸터를 가린다
risk: high
owns:
  - partners-recruiting/client/src/quality.css
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/pages/PartnerTools.tsx
  - partners-recruiting/client/src/pages/PartnerTools.test.tsx
  - partners-recruiting/client/src/pages/CustomerPortal.tsx
  - partners-recruiting/client/src/pages/LeadSurvey.tsx
  - partners-recruiting/client/src/pages/CampaignLanding.tsx
  - partners-recruiting/client/src/pages/LegalPage.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/components/SiteFooter.tsx
  - partners-recruiting/client/src/components/ConsultBar.tsx
  - partners-recruiting/client/src/components/ManusDialog.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.tsx
  - partners-recruiting/client/src/components/TestimonialCards.tsx
  - partners-recruiting/client/src/**/*.test.tsx
  - partners-recruiting/shared/commissionDefaults.ts
  - partners-recruiting/server/routers/*.ts
  - _prod_batches/P6/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P6 && npm run check && npm test -- --run && npm run build && python ../_prod_batches/P6/check_public_pages.py
attempt: 1
prior_failure:
  - P5까지의 게이트는 홈과 상담 화면만 봤다. `/tools`·`/customer`·`/survey`·`/campaign`은 한 번도 실측하지 않아 CSS 부재가 발견되지 않았다
open:
  - none
---
# P6 — 파트너스 공개 화면 묶음 보완 (모바일 375 우선)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지 수정 금지. **모바일 375가 주력** — 모든 판정은 375를 먼저 만족해야 한다. 검증 포그라운드. 커밋 1개 `P6: 공개 화면 CSS 복구·법정 문서 라우트·데드링크 정정·수수료 상수 제거·모바일 넘침 해소`. REPORT는 명령 출력 원문 + 스크린샷 목록.

## 사실(클로드 확인, 파일:줄)
- 공개 화면이 쓰는데 CSS 규칙이 **없는** 클래스 21개: `.customer-page`, `.customer-card`, `.customer-dashboard`, `.customer-status`, `.customer-progress`, `.survey-page`, `.campaign-page`, `.tool-assessment`, `.tool-calculator`, `.tool-onboarding`, `.assessment-list`, `.assessment-result`, `.tool-range`, `.calculator-total`, `.tool-content-list`, `.tools-brand`, `.locale-toggle`, `.completion-steps`, `.customer-portal-link`, `.apply-home`, `.customer-assignee-guide`.
- `pages/PartnerTools.tsx:106` `<ol>` 안에 `<span>{index + 1}</span>` — `.tool-onboarding ol`에 규칙이 없어 브라우저 기본 마커와 배지 숫자가 **겹쳐 보인다**. `:95` `<strong>{score}/4</strong>`도 `.assessment-result` 무스타일이라 맨숫자로 뜬다.
- `components/SiteFooter.tsx:10,27,32`가 `/privacy`·`/terms`로 링크하는데 `App.tsx:41-48`에 그 라우트가 없다 → **404**.
- `components/HeroScrollSequence.tsx:176`·`HeroCollage.tsx:166`의 "이미 파트너인가요? 포털" 링크가 `/customer`로 가는데 `pages/CustomerPortal.tsx:12`는 `?token=` 필수 → 항상 오류 카드.
- `shared/commissionDefaults.ts:11` `perUnitKrw: 180000`이 `components/WalletCard.tsx:63` 폴백으로 쓰여 **설정이 없어도 건당 18만원**이 공개 화면에 나온다.
- `pages/Home.tsx:401` `href="https://eorldjq1019-glitch-coway-4dsk.vercel.app/"` — 고객에게 Vercel 미리보기 주소 노출.
- `components/ManusDialog.tsx:54` `w-[400px]` 고정 → 375 화면 넘침. `components/ConsultBar.tsx:34` `fixed bottom-4`인데 페이지 하단 패딩 보정이 없어 푸터를 가린다. `components/WalletCard.tsx:153,167` `max-w-[240px]`·`max-w-[340px]`.
- `components/IncomeSimulator.tsx:66-68`·`components/TestimonialCards.tsx:7-9`는 데이터가 없으면 `return null`로 섹션이 **안내 없이 사라진다**.

## 할 일(순서대로)
### A. 공개 화면 CSS 복구(최우선)
1. `quality.css`에 위 21개 클래스의 규칙을 추가한다. 이미 있는 파트너스 디자인 톤(카드 라운드 20px, 흰 배경, `#08304c` 텍스트, 그림자 약하게)을 따르고 새 디자인 언어를 만들지 말 것. 375에서 좌우 여백 16px, 카드 사이 12px.
2. `.tool-onboarding ol`은 `list-style: none; padding-left: 0`으로 기본 마커를 없앤다(배지 숫자만 남게). `.assessment-result`는 점수와 문구가 한 덩어리로 보이도록 카드 스타일을 준다.
3. `PartnerTools.tsx` 자가진단 문항 4개를 `<ul>`+`<li>`로 한 줄씩 세로 배치(체크박스와 문구 같은 줄). 진행도 `0/4` 표기는 유지하되 `점수 0/4`처럼 라벨을 붙인다.

### B. 법정 문서 라우트
4. `App.tsx`에 `/privacy`·`/terms` 라우트를 추가하고 `pages/LegalPage.tsx`를 만든다. 내용은 **고객앱과 동일한 원천**(`legal.get` tRPC)이 파트너스 서버에도 있으면 그것을 쓰고, 없으면 고객앱 공개 URL로 **외부 링크**(새 탭)로 연결한다. 두 방법 중 하나를 택하되 404는 남기지 말 것. 문서를 새로 지어내지 말 것.
5. `SiteFooter.tsx`의 링크가 새 경로를 가리키게 하고, 구분자 `|` 좌우에 여백(`gap-2`)을 준다.

### C. 데드링크
6. "이미 파트너인가요? 포털" 링크를 **토큰 없이 열 수 있는 안내 화면**으로 바꾼다. `/customer`를 토큰 없이 열면 오류 대신 "상담 안내 문자에 담긴 링크로 접속해 주세요" 안내와 상담 신청 버튼을 보여준다(`CustomerPortal.tsx`의 토큰 없음 분기를 오류에서 안내로 변경).

### D. 수수료 상수·주소
7. `shared/commissionDefaults.ts:11`의 `perUnitKrw: 180000`을 삭제한다. 설정이 없으면 `WalletCard`·`IncomeSimulator`가 금액을 지어내지 말고 "관리자 설정 후 표시됩니다" 안내를 보여준다(0원 표기 금지).
8. `Home.tsx:401`의 Vercel 주소를 서버 설정(`public.config`/`getSetting`)의 고객 사이트 URL로 바꾼다. 설정이 없으면 **버튼을 렌더하지 않는다**.

### E. 빈 상태
9. `IncomeSimulator.tsx`·`TestimonialCards.tsx`가 `return null` 대신 **빈 상태 카드**를 렌더한다(제목 + "준비 중" 대신 구체 안내 한 줄). 섹션이 통째로 사라지지 않게.

### F. 모바일 넘침
10. `ManusDialog.tsx:54` `w-[400px]` → `w-[min(400px,calc(100vw-32px))]`. `ConsultBar.tsx`가 떠 있을 때 페이지 하단에 그 높이만큼 패딩을 준다(바를 없애지 말 것). `WalletCard.tsx:153,167`의 고정 max-width를 375에서 넘치지 않게 조정.

### G. P5 잔여 2건(클로드 실측, `_prod_batches/P5/contact.png`)
11. **320px에서 상담 CTA 배너가 자가진단 문항을 덮는다**(375에서는 정상). 320에서도 배너와 카드 제목·문항 rect 교차가 0이 되게 여백을 준다.
12. `/tools` 상단 브랜드 표기가 `coway 파트너스EN`으로 붙어 보인다(언어 토글 `EN`이 제목에 이어짐). 토글을 제목과 분리해 간격을 주거나 줄을 나눈다. 토글 기능은 유지.

## 게이트 `_prod_batches/P6/check_public_pages.py`
vite preview + Playwright chrome. 경로 `/`, `/tools`, `/customer`, `/survey`, `/campaign/test`, `/privacy`, `/terms`, `/apply`. 뷰포트 **375×812(주력)**, 768, 1280.
- (a) 모든 경로에서 404·ErrorBoundary 0건, 콘솔 error 0건.
- (b) 21개 클래스 각각에 대해 해당 요소가 존재하면 `getComputedStyle`이 기본값이 아님을 확인(예: 카드류는 `background-color`가 `rgba(0,0,0,0)`가 아니고 `border-radius` > 0). 규칙이 없는 클래스가 남아 있으면 목록 출력 후 FAIL.
- (c) `/tools` 자가진단 문항 4개가 서로 다른 top 좌표. 리스트 마커와 배지 숫자가 겹치지 않는다(`<li>`의 `list-style-type`이 `none`).
- (d) 텍스트가 `숫자/숫자`만 단독으로 있는 리프 요소 0개.
- (e) 가로 넘침: 모든 경로에서 `documentElement.scrollWidth - clientWidth <= 0`(375 기준).
- (f) `ConsultBar`가 있는 페이지에서 푸터 마지막 요소의 bottom이 바의 top보다 작다(가리지 않음).
- (g) 화면 텍스트에 `180000`·`18만원`이 설정 없는 상태에서 0건, `vercel.app` 0건.
- (h) `/customer`를 토큰 없이 열었을 때 "오류"가 아니라 안내 문구와 상담 신청 버튼이 보인다.
- 스크린샷 24장 이상 `_prod_batches/P6/shots/`(경로×뷰포트), 컨택트 시트 `contact_p6.png`.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"P6": {
  "files": ["_prod_batches/P6/REPORT.md", "_prod_batches/P6/check_public_pages.py", "_prod_batches/P6/contact_p6.png"],
  "grep": [["partners-recruiting/client/src/quality.css", "\\.tool-onboarding"],
           ["partners-recruiting/client/src/quality.css", "\\.customer-card"],
           ["partners-recruiting/client/src/App.tsx", "/privacy"],
           ["partners-recruiting/client/src/pages/Home.tsx", "^(?![^]*vercel\\.app)[^]*$"],
           ["partners-recruiting/shared/commissionDefaults.ts", "^(?![^]*180000)[^]*$"],
           ["partners-recruiting/client/src/components/ManusDialog.tsx", "^(?![^]*w-\\[400px\\])[^]*$"],
           ["partners-recruiting/client/src/pages/PartnerTools.tsx", "<li"]],
  "wired": [], "absent": ["_prod_batches/P6/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/P6/shots", 24]]
}
```

## 금지·허용
- 새 디자인 언어를 만들지 말 것. 기존 파트너스 톤을 따른다.
- 법적 문서 본문을 지어내지 말 것. 원천이 없으면 외부 링크로.
- 금액·주소를 코드에 새로 적지 말 것. 설정이 없으면 표시하지 않는다.
- 상담 바·히어로 시퀀스 동작 변경 금지(P2-FIX·P4 구조 유지). 여백·폭 조정만.
- 게이트 기준 완화 금지.
