---
intent: 사장님 프로덕션 확인(2026-09-07 저녁)에서 나온 3건 + 클로드 실측 잔여 2건. (1) 고객앱 쇼룸 시트(라인업·장바구니)가 뷰포트 아래(top=뷰포트 높이)에 렌더돼 화면은 어두워지고 스크롤이 잠기는데 시트는 안 보임 — Radix Portal에서 Overlay(flex, align-items:flex-end)와 Content가 형제라 Content가 문서 흐름 끝으로 밀림. (2) Firestore 색인 배포 400 — `consultationRequests.marketingConsentAt` 단일 필드 색인은 복합 색인 파일에 넣으면 거부됨. (3) 파트너스 CSP `report-uri /api/csp-report`가 404(엔드포인트 없음)로 콘솔 스팸, `font-src 'self' data:`가 실제 폰트 URL을 차단(Report-Only). (4) 실사 뷰 상단에 가전 라벨 행이 희미하게 비침. (5) 인덕션 실사 이미지가 인덕션이 아닌 제품으로 보임
risk: medium
owns:
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.css
  - customer-home/client/src/components/home/1an/MobileCartSheet.css
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - customer-home/client/src/components/home/1an/MobileCartSheet.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - customer-home/client/src/lib/applianceCategoryMap.ts
  - customer-home/client/src/lib/*.test.ts
  - firestore.indexes.json
  - partners-recruiting/vercel.json
  - partners-recruiting/server/_core/app.ts
  - partners-recruiting/server/**/*.test.ts
  - _prod_batches/C3/**
verify: cd customer-home && node scripts/check-artifacts.mjs C3 && npx vitest run && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build && python ../_prod_batches/C3/check_sheets.py
attempt: 1
prior_failure:
  - none
open:
  - none
---
# C3 — 시트 위치·색인·CSP 리포트·실사 뷰 잔여 (2026-09-07)

## 사실(클로드 실측, 프로덕션 4dsk 1005×1880 터치)
- 라인업 버튼 클릭 후 `[role=dialog]` rect `top=1880, h=1066, w=480`(뷰포트 밖), body `data-scroll-locked=1`, `pointer-events:none`. 장바구니도 `top=1880, h=443`. `.mobile-model-sheet-backdrop`·`.mobile-cart-backdrop`가 `position:fixed; display:flex; align-items:flex-end`이지만 Radix `Portal`은 Overlay와 Content를 **형제**로 렌더 → Content는 flex 자식이 아니라 문서 끝에 정적 배치.
- `firestore.indexes.json` 56번째 항목 `{consultationRequests, fields:[marketingConsentAt DESC]}` 단일 필드 → Firebase CLI 400 "this index is not necessary".
- 파트너스 `vercel.json` CSP에 `report-uri /api/csp-report`가 있으나 파트너스 서버에 라우트 없음 → 페이지당 POST 404 ×10. `font-src 'self' data:`에 차단되는 폰트 URL이 있음(어느 URL인지 `Loading the font '<URL>'` 리포트에서 확인해 REPORT에 적는다).

## 할 일
1. **시트 위치**(두 시트 동일): Content에 `position: fixed; left: 50%; bottom: 0; transform: translateX(-50%); width: 100%; max-width: 480px; z-index: (backdrop+1)`. 슬라이드업 keyframe은 `translate(-50%, 100%) → translate(-50%, 0)`. backdrop은 `display:block`으로(flex 정렬 의미 없음). `prefers-reduced-motion` 시 애니메이션 제거. 시트 열림 중 body 스크롤락은 Radix 기본 유지. 테스트: jsdom에서 Content 클래스에 `position: fixed` 규칙이 CSS 파일에 존재(문자열 검사) + `check_sheets.py`(vite preview + Playwright chrome, 375×812·1005×1880): 라인업·장바구니 열었을 때 dialog rect가 뷰포트 안(`top < innerHeight`, `bottom <= innerHeight+1`), Escape로 닫힘 후 `data-scroll-locked` 제거. 스크린샷 4장 → `_prod_batches/C3/shots/`.
2. **색인**: 루트 `firestore.indexes.json`에서 필드 1개짜리 항목 전부 삭제(현재 1건). 다른 항목 변경 금지. 테스트: `shared`나 scripts에 있는 인덱스 검사 게이트가 있으면 그대로 통과해야 함(하네스 "복합 쿼리 Firestore 인덱스 정의 검사"). **삭제한 단일 필드 색인이 필요한 쿼리(`marketingConsents.list`의 `orderBy marketingConsentAt`)는 단일 필드 자동 색인으로 동작함**을 REPORT에 근거와 함께 적는다.
3. **파트너스 CSP**: `server/_core/app.ts`에 `POST /api/csp-report`(고객앱 `customer-home/server/_core/app.ts:84-…`와 같은 형태: `express.json` 16kb, `application/csp-report`·`application/reports+json` 타입, 204 응답, 콘솔 로그는 `document-uri`·`violated-directive`·`blocked-uri`만). 차단된 폰트 URL의 출처 도메인을 `font-src`에 추가(자체 호스팅 폰트면 URL 오타 수정). 테스트: 라우트가 204 반환, 본문 100KB면 413.
4. **실사 뷰 상단 유령 라벨**(`_prod_batches/HOTFIX20-B/shots/683-realscene-induction.png` 상단 y≈130에 "정수기 공기청정기 … 안마의자" 행이 희미하게 보임): 원인 요소를 DOM에서 찾아(가전바 라벨의 복제, 또는 `AnimatePresence` exit 잔상, 또는 힌트 배너 뒤 요소) REPORT에 파일:행으로 적고 제거. 게이트: 683 실사 뷰에서 상단 200px 영역에 `.dock-item-label`(또는 해당 클래스) rect 0개.
5. **인덕션 실사 이미지**: `applianceCategoryMap`(또는 `pickProductImage` 호출부)에서 `induction`이 어떤 매니페스트 제품을 고르는지 추적. 매니페스트 induction 첫 제품(`CUP-30KS`)이 인덕션이 아니라면 카테고리 필터를 `displayName`에 "인덕션|전기레인지|하이라이트"가 포함된 제품으로 우선 정렬. 원인과 선택 결과를 REPORT에.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 목업 스크린샷 금지. 커밋 1개 `C3: 쇼룸 시트 뷰포트 고정, 단일필드 색인 제거, 파트너스 CSP 리포트 엔드포인트·font-src, 실사 뷰 유령 라벨·인덕션 이미지`. REPORT 원문.
