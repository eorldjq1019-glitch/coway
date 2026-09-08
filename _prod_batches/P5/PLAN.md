---
intent: 사장님 모바일 실사용 지적 — 파트너스 화면이 375에서 여러 곳 깨진다. (1) 상담 신청의 동의 항목 3개가 **글자 없이 체크박스만** 보이고 "약관 전체 동의"가 한 단어씩 3줄로 쪼개진다, (2) 활용 도구(/tools)의 자가진단 4문항이 줄바꿈 없이 한 덩어리로 붙는다, (3) 같은 페이지 "교육 콘텐츠 허브" 카드가 제목·설명 없이 "11 11"만 표시된다, (4) 상담 CTA 배너가 아래 카드 제목을 덮는다, (5) 헤더 아래 뒤로가기·Aa 버튼이 헤더와 겹친다, (6) 애니메이션 줄이기(절전 모드) 단말에서 나오는 정적 히어로가 카드와 글자가 겹쳐 깨져 보인다
risk: medium
owns:
  - partners-recruiting/client/src/components/ConsentAccordion.tsx
  - partners-recruiting/client/src/components/ConsentAccordion.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/SiteHeader.tsx
  - partners-recruiting/client/src/components/TextSizeControl.tsx
  - partners-recruiting/client/src/pages/PartnerTools.tsx
  - partners-recruiting/client/src/pages/PartnerTools.test.tsx
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Apply.test.tsx
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/quality.css
  - _prod_batches/P5/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P5 && npm run check && npm test -- --run && npm run build && python ../_prod_batches/P5/check_mobile_layout.py
attempt: 1
prior_failure:
  - none
open:
  - none
---
# P5 — 파트너스 모바일 레이아웃 정정 6건

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지 수정 금지. UI 기준 320·375·768px. 8개 로케일이 있는 문자열을 새로 만들면 실번역을 채울 것(기계 반복 금지). 검증 포그라운드. 커밋 1개 `P5: 파트너스 모바일 레이아웃 정정(동의 라벨·자가진단·교육 허브·CTA 겹침·헤더 겹침·정적 히어로)`. REPORT는 명령 출력 원문 + 스크린샷 목록.

## 사실(클로드 확인, 프로덕션 375 실측 + 코드)
- `ConsentAccordion.tsx:87` 항목 라벨 `<span class="text-xs ... truncate sm:whitespace-normal">`가 `<label class="flex items-center gap-2 flex-1 min-w-0">` 안에 있는데 375에서 **텍스트가 하나도 보이지 않는다**(`[필수]` 배지까지 사라짐). `:53` 전체 동의 `<label>`은 `flex-shrink` 기본값이라 우측 `선택 동의 포함`(`:64`)에 밀려 "약관/전체/동의" 3줄로 쪼개진다. 라벨 문자열 자체는 `pages/Apply.tsx:27-45`에 정상 존재한다(개인정보 수집 및 이용 동의 / 광고성 정보 수신 동의 / 야간 수신 동의).
- `/tools` 375 스크린샷: 자가진단 문항 4개가 체크박스와 함께 한 문단으로 이어짐. "교육 콘텐츠 허브" 카드 본문이 `11` `11` 두 줄뿐. "예상 활동 수익 계산기" 카드 제목 위를 상담 CTA 배너가 덮음. 헤더 아래 뒤로가기·`Aa` 버튼이 헤더와 겹침. 푸터 `개인정보처리방침|이용약관` 구분자가 붙어 보임.
- 정적 히어로: `HeroScrollSequence.tsx:138-145`가 `shouldReduceMotion`일 때 `HeroCollage` + `WalletCard`를 세로로 렌더한다. 절전 모드 단말에서 이 경로를 타는데, `HeroCollage`의 카드가 절대 위치라 헤드라인 위에 겹친다(사장님 화면·재현 스크린샷 `_prod_batches/P4/reduced/reduced.png` 동일).

## 할 일(순서대로, 각 단계 후 테스트 통과 유지)
1. **동의 라벨(최우선)**: `ConsentAccordion.tsx`
   - 항목 라벨 `span`에서 `truncate` 제거하고 `whitespace-normal break-keep leading-snug`로 바꾼다(두 줄까지 자연스럽게 접히게). `[필수]/[선택]` 배지는 `shrink-0`.
   - 전체 동의 헤더: 좌측 `label`에 `min-w-0 flex-1`, 우측 `선택 동의 포함` span에 `shrink-0 whitespace-nowrap`를 준다. 제목은 `whitespace-nowrap` 금지(글자 쪼개짐 방지는 `break-keep`으로).
   - **원인을 추측으로 덮지 말 것**: 고치기 전에 375에서 라벨 span의 `getBoundingClientRect().width`와 `getComputedStyle`의 `overflow`·`white-space`를 측정해 REPORT에 적고, 고친 뒤 같은 측정을 다시 적어 비교한다.
2. **자가진단 문항**: `PartnerTools.tsx` 자가진단 4문항을 `<ul>` + 문항별 `<li>`로 감싸 한 줄씩 세로 배치(체크박스와 문구가 같은 줄, 문항 사이 `gap-2`). 진행도 `0/4` 표기는 유지.
3. **교육 콘텐츠 허브 "11 11"**: 카드가 제목·설명 대신 숫자만 그리는 렌더 버그를 고친다. 데이터가 비어 있으면 다른 카드들과 **같은 빈 상태 문구**("운영자가 콘텐츠를 준비하고 있어요…")를 쓰고, 값이 있으면 항목 제목과 링크를 표시한다. 숫자만 남는 분기를 없앨 것.
4. **CTA 배너 겹침**: 상담 CTA(궁금한 점이 있으신가요? / 파트너스 신청하기)가 스크롤 중 카드 제목을 덮지 않도록, 배너가 떠 있을 때 본문 하단/상단에 배너 높이만큼 여백을 준다(배너를 없애지 말 것). 375에서 배너 rect와 모든 카드 제목 rect의 교차가 0이어야 한다.
5. **헤더 겹침**: `SiteHeader`가 고정될 때 그 아래 첫 요소(뒤로가기·`Aa`)가 헤더 rect와 겹치지 않도록 상단 여백을 준다. 320·375·768 전부에서 교차 0.
6. **정적 히어로 정돈**(애니메이션 줄이기 단말): `shouldReduceMotion` 경로에서 `HeroCollage`의 카드가 절대 위치로 겹치지 않게, 정적 모드 전용 레이아웃을 쓴다 — 헤드라인·설명·CTA를 위에 두고 제품 카드 6장을 **그 아래 3×2 그리드**로 배치. 애니메이션을 강제로 켜지 말 것(접근성 설정 존중). 지갑 섹션은 그대로 아래.
7. 푸터 `개인정보처리방침|이용약관` 사이에 여백(`gap-2`)과 구분자 간격을 준다.

## 게이트 `_prod_batches/P5/check_mobile_layout.py`
vite preview + Playwright chrome. 뷰포트 320·375·768, 페이지 `/apply`·`/tools`·`/`(정상)·`/`(reduced_motion="reduce").
- (a) `/apply` 동의 항목 3개 각각: 라벨 span의 `innerText`가 비어 있지 않고 rect 폭 ≥ 120px, `[필수]`/`[선택]` 배지 존재. "약관 전체 동의" 요소의 rect 높이 ≤ 2줄(폰트 line-height×2 + 4).
- (b) `/tools` 자가진단: 문항 요소 4개가 각각 별도 블록이고 top 좌표가 서로 다르다(4개 서로 다른 값).
- (c) `/tools` 텍스트 `11`만 있는 리프 요소 0개. "교육 콘텐츠 허브" 카드 안에 한글 문장(길이 ≥ 8) 1개 이상.
- (d) CTA 배너 rect와 모든 `h2/h3` rect 교차 0. 헤더 rect와 그 다음 형제 요소 rect 교차 0.
- (e) reduced-motion 모드 `/`: 제품 카드 6장 rect가 헤드라인 rect와 교차 0, 카드끼리도 교차 0.
- 콘솔 error 0. 스크린샷 `_prod_batches/P5/shots/`에 12장 이상(페이지×뷰포트 조합), 컨택트 시트 `contact.png`.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
`_prod_batches/ARTIFACTS.json`에 아래 `P5` 키를 그대로 추가한다(다른 키 유지, BOM 없이 indent 2). 통과가 어려우면 명세를 고치지 말고 REPORT에 사유를 적고 중단한다.
```json
"P5": {
  "files": ["_prod_batches/P5/REPORT.md", "_prod_batches/P5/check_mobile_layout.py", "_prod_batches/P5/contact.png"],
  "grep": [["partners-recruiting/client/src/components/ConsentAccordion.tsx", "break-keep"],
           ["partners-recruiting/client/src/components/ConsentAccordion.tsx", "^(?![^]*truncate)[^]*$"],
           ["partners-recruiting/client/src/pages/PartnerTools.tsx", "<li"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "hero-scroll-static"]],
  "wired": [], "absent": ["_prod_batches/P5/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/P5/shots", 12]]
}
```

## 금지·허용
- 애니메이션을 강제로 켜는 코드(감속 모션 설정 무시) 금지. 단 정적 모드 레이아웃 개선은 허용.
- 상담 CTA 배너·헤더를 삭제하지 말 것. 여백·z-index 조정만.
- 동의 항목 문구(법적 고지 본문) 내용 변경 금지. 줄바꿈·스타일만.
- 기존 테스트 삭제 금지. 200줄 래칫에 걸리면 REPORT에 적고 그대로 두는 것도 허용.
