# 야간 실행 플랜 2026-09-04 — M28b~M32 (완료 · 09-04 검수 끝 · 정정은 M33_PLAN.md)

> 프로젝트: `C:/Users/cs376/안티그래비티/코웨이/customer-home`. **`_prod_batches/ADMIN_EXECUTION_PLAN_2.md` §0 실행 규칙을 그대로 적용한다**: 이 문서를 요약·재작성·재해석하지 않는다, 순서대로, 배치마다 verify 전부 exit 0 → `owns`만 커밋(`git add -A -- <owns>` 후 `git commit -m "<ID>: <제목>" -- <owns>`) → `_prod_batches/PROGRESS_ADMIN_2.md`에 기록 → 다음. verify 두 번 실패하면 멈추고 보고. 불가능한 항목은 대체 기능 없이 REPORT.md에 "미완: 이유"만. 금지: push, 세컨드브레인 접근, 외부 API, 프로시저 등급 하향, 하네스 게이트 약화, `_prod_batches/ARTIFACTS.json` 수정, baseline 올리기. 200줄 상한, 고객 문구는 8개 로케일 실번역(ko 복사 금지). 하네스는 16게이트가 정상. 각 배치 끝에 `_prod_batches/<ID>-<slug>/REPORT.md`.
> 이전 배치(M15~M28)는 전부 커밋·배포 완료 상태(origin/main 5d02654). 이 파일에는 남은 여섯 배치(M28b~M32, M31b 포함)만 있다. **M28b(핫픽스)를 가장 먼저 한다.**

## 현재 사실(직접 확인함, 2026-09-04 00:40)
- 보안 헤더는 `customer-home/vercel.json` `headers`에 정의(HSTS·X-Frame-Options DENY·nosniff·Referrer-Policy·Permissions-Policy). **CSP 없음.** `client/index.html`에 외부 스크립트·폰트 CDN 없음(폰트 self-host, M10).
- `server/_core/app.ts:31 express.json({ limit: "50mb" })`. `/api/track`는 자체 32KB 검사(`server/_core/track.ts`).
- 속도 제한 `server/rateLimit.ts`는 Upstash 없으면 인스턴스 메모리 폴백. 프로덕션 `/api/health`가 `redis: missing`. 서버리스라 인스턴스별 카운트는 실질 무력. 사용처: `consultations.ts:72`(5회/15분).
- 법적 페이지 없음: `client/src/App.tsx` 라우트에 `/privacy`·`/terms` 없음, 홈 하단 사업자 정보 없음. 상담 폼 동의 문구 `legal.consent.required`·`legal.consent.marketing`(`ko.json:341-342`)은 있으나 전문 링크 없음. 파트너스 지원 폼(`partners-recruiting/client/src/pages/Apply.tsx`)에는 M14 서약 다이얼로그가 있음.
- `systemConfigs` 키 `contact`(관리자 연락처) 존재. 개인정보처리방침·이용약관 **원문은 09-04 회사에서 수령 예정** → 이번에는 관리자 화면에서 붙여 넣을 수 있는 껍데기만 만든다. 문구를 지어내지 않는다.

---

## M28b — 긴급 핫픽스(가장 먼저): 주거 선택 화면 스타일 소실 + 도면 뷰 레이아웃 붕괴 (M28 회귀)
**사실(2026-09-04 01:10, 프로덕션 5d02654 실측 + 코드 대조)**
1. **주거 선택 화면이 스타일 없이 렌더된다**(제목·부제·언어 버튼·반려동물 배너가 맨 텍스트로). 원인: M28이 `HousingSelectionScreen.tsx` 마크업의 클래스를 전부 바꿨는데(`housing-selection-screen`, `housing-hero-header`, `housing-title-line`, `housing-eyebrow`, `housing-main-title`, `housing-subtitle`, `housing-pet-toggle-wrap`, `pet-filter-pill`) `HousingSelectionScreen.css`는 옛 클래스(`housing-screen-wrap`, `housing-screen-header`, `housing-top-eyebrow` …)만 갖고 있다 — **새 클래스 8개가 CSS에 0건**. 카드 영역(`housing-cards-row`)만 살아 있다. tsx에 색상 리터럴 `#ea580c`·`#9ca3af`도 남음.
2. **도면 뷰 붕괴**: `ShowroomFloorplanView.css .floorplan-stage`가 `height: 80vh; max-width: 960px`의 고정 상자이고 이미지는 `object-fit: contain`. 도면 이미지는 가로형이라 세로 화면에서 상자 폭에 맞춰 작게 그려지고 위아래가 빈다. 핀은 `left/top %`를 **상자 기준**으로 찍어(`ShowroomFloorplanView.tsx:99-100`) 실제 그려진 이미지 밖(안마의자·인덕션)에 놓이고, `resolvePinCollisions(rawPins, 8, 24)`는 세로 24px만 밀어 정수기↔인덕션이 여전히 겹친다. 요약 카드(`:113`)가 좁은 화면에서 이미지 옆으로 밀려 붕 뜬다.
**할 일**
1. 주거 선택: `HousingSelectionScreen.css`의 선택자를 **현재 tsx 클래스명으로 교체**(옛 선택자 삭제, 스타일 값은 M28 이전 디자인을 유지 — `git show 04aa2db:customer-home/client/src/components/home/1an/HousingSelectionScreen.css`와 `…tsx`를 대조해 어떤 옛 클래스가 어떤 새 클래스에 대응하는지 표로 REPORT에 남긴다). 다크 그린 토큰(`[data-theme="showroom"]`)만 사용, `#ea580c`·`#9ca3af`는 `var(--…)`로. **회귀 방지 테스트** `client/src/lib/cssClassGuard.test.ts`: `client/src/components/home/**/*.tsx`에서 `className="…"`·템플릿의 정적 클래스 토큰을 추출해, 같은 폴더 `*.css`와 `index.css`(Tailwind 유틸리티·`data-*`·동적 토큰은 허용 목록)에 정의가 없는 커스텀 클래스(접두어 `housing-|floorplan-|capsule-|showroom-|pet-`)가 0건이어야 한다.
2. 도면 뷰: (a) 이미지가 그려진 실제 사각형을 계산(`naturalWidth/Height` × 컨테이너 크기, `ResizeObserver`)해 핀 `left/top`을 **이미지 사각형 기준**으로 변환하는 순수 함수 `client/src/lib/containRect.ts`(테스트: 가로 이미지/세로 상자, 세로 이미지/가로 상자, 동일 비율). (b) 상자는 `width: 100%; height: auto; aspect-ratio: <이미지 비율>`로 이미지에 맞추고, 세로 화면에서는 `max-height: 60vh`, 남는 세로 공간은 아래 요약 카드가 채운다(옆으로 밀리지 않게 `flex-direction: column`). (c) `resolvePinCollisions`를 가로·세로 양방향(핀 pill 실제 폭 추정 = 글자수×7px+28px)으로 확장하고 이미지 사각형 밖으로 나가면 안쪽으로 클램프. 테스트 갱신. (d) 핀 색은 토큰(파란 리터럴 제거).
3. 375px·430px·768px 세 폭에서 `npm run build` 후 `dist`를 로컬 정적 서빙해 스크린샷 3장(주거 선택·도면·실사)을 `_prod_batches/M28b-hotfix/shots/`에 저장(Playwright 없으면 `vite preview` + 브라우저 수동 캡처 대신 **REPORT에 DOM 검사 결과**: 새 클래스 8개 각각의 computed `background/color/font-size`가 기본값이 아님을 `getComputedStyle`로 확인한 JSON).
**owns**: `customer-home/client/src/components/home/1an/{HousingSelectionScreen,ShowroomFloorplanView}.tsx`, `customer-home/client/src/components/home/1an/{HousingSelectionScreen,ShowroomFloorplanView}.css`, `customer-home/client/src/lib/{containRect,pinCollisions}.ts`, `customer-home/client/src/lib/{containRect,pinCollisions,cssClassGuard}.test.ts`, `customer-home/client/src/index.css`, `customer-home/_prod_batches/M28b-hotfix/**`
**verify**: `cd customer-home && npm test -- client/src/lib/containRect.test.ts client/src/lib/pinCollisions.test.ts client/src/lib/cssClassGuard.test.ts && node scripts/check-artifacts.mjs M28b && npm run harness`

---

## M29 — M28 잔여: 카피 잔존 3건 · 금지어 목록 축소 · 색상 리터럴 62건
**사실(M28 검수)**: (1) `ko.json`에 `careMode.visitPeriod`="4개월 주기 하트서비스", `careMode.visitDesc`="코웨이 전담 코디의 유로관 내부 고온·파동 살균 케어", `installCheck.perfect`="완벽합니다! …"가 남았다(주거 선택 화면 "라이프스타일 맞춤 관리 방식" 섹션에 노출). (2) `client/src/lib/copyGuard.ts FORBIDDEN_COPY_PATTERNS`가 4개(전액 면제·스트레스 0%·최저가 보장·100% 여유)뿐 — 캐시백·완벽·무조건이 빠졌고 검사 대상 키 접두어·8개 로케일 전수 검사가 없다. (3) `client/src/components/home/**`에 색상 리터럴(`#hex`·`oklch(`) 62건 잔존: `EstimateReceiptWidget.tsx` 18, `CareModeSelectionWidget.tsx` 18, `PenaltySimulationWidget.tsx` 14, `DiscountBenefitBanner.tsx` 4, `ConsultSentView.tsx` 4, 기타 4.
**할 일**
1. 카피: `careMode.visitPeriod`→"방문관리 4개월 주기", `careMode.visitDesc`→"코웨이 방문관리 시 필터 교체와 내부 관리를 받습니다", `installCheck.perfect`→"설치 가능합니다". 8개 로케일 실번역.
2. `copyGuard.ts`: 패턴을 `/(?<![0-9])0%/, /전액\s*면제/, /캐시백/, /100%/, /완벽/, /무조건/, /최저가\s*보장/, /하트서비스/, /고온·파동/, /스트레스\s*0/`로 확장("10%"는 통과해야 한다). `copyGuard.test.ts`가 **8개 로케일 파일을 실제로 읽어** 접두어 `showroom.|housing.|budget.|quiz.|catalog.|careMode.|installCheck.|entry.|selfQuote.|howItWorks.` 키 값 전부를 검사한다.
3. 색상 리터럴: 위 6개 파일의 `#hex`·`oklch(`·`rgb(`를 `[data-theme="showroom"]` 토큰(`var(--…)`)으로 교체. 테스트 `client/src/lib/colorLiteralGuard.test.ts`가 `client/src/components/home/**/*.tsx`(테스트 제외)를 읽어 리터럴 0건을 강제(`SceneImage.tsx`의 투명 placeholder 1건은 허용 목록에 명시).
4. 로케일 변경 외 UI 동작 변경 없음. 200줄 초과 시 위젯 분리.
**owns**: `customer-home/client/src/lib/copyGuard.ts`, `customer-home/client/src/lib/{copyGuard,colorLiteralGuard}.test.ts`, `customer-home/client/src/components/home/{EstimateReceiptWidget,CareModeSelectionWidget,PenaltySimulationWidget,DiscountBenefitBanner,ConsultSentView}.tsx`, `customer-home/client/src/components/home/common/FilterHealthGauge.tsx`, `customer-home/client/src/components/home/1an/{SceneImage,MyRoomPlacer}.tsx`, `customer-home/client/src/index.css`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/copyGuard.test.ts client/src/lib/colorLiteralGuard.test.ts && node scripts/check-artifacts.mjs M29 && npm run harness`

---

## M30 — 보안 보강 3건: CSP · 본문 한도 · 속도 제한 정직화
**할 일**
1. **CSP**: `vercel.json` `headers`에 `Content-Security-Policy` 추가. 시작값: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.supabase.co https://*.r2.cloudflarestorage.com https://*.r2.dev; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. **먼저 `Content-Security-Policy-Report-Only`로 넣고** 빌드된 `dist/` HTML·JS를 스캔하는 스크립트 `scripts/check-csp.mjs`로 인라인 `<script>`·외부 origin을 전수 확인해 정책과 대조(위반 0이면 REPORT에 "강제 모드 전환 가능"이라고만 적고 **강제 전환은 사장님 결정**). R2 공개 도메인·Supabase URL은 `.env.example`의 변수명을 근거로 넣고, 값이 커스텀 도메인이면 REPORT에 표시. 테스트 `server/csp.test.ts`: 정책 문자열이 `'unsafe-eval'`을 포함하지 않고 `frame-ancestors 'none'`을 포함.
2. **본문 한도**: `app.ts`의 `express.json({ limit: "50mb" })`를 기본 `1mb`로 낮추고, 큰 본문이 필요한 라우트(엑셀 일괄 `pricingRules.importPriceTables`, R2는 presign이므로 해당 없음)만 라우트 단위 `express.json({ limit: "10mb" })`. 초과 시 413 JSON 응답. 테스트 `server/bodyLimit.test.ts`(1.5MB → 413, 500KB → 통과).
3. **속도 제한 정직화**: Upstash 미설정일 때 (a) `/api/health`가 지금처럼 `redis: missing`을 유지하고, (b) 서버 기동 로그에 한 번 "rate limit: in-memory fallback (serverless에서는 인스턴스별)" 경고, (c) 상담 신청 `consultations.create`에 **Redis 없이도 동작하는 2차 방어**를 추가: 같은 정규화 전화번호로 10분 내 재신청은 Firestore 문서(`rate_guard/{phoneHash}`)로 차단(idempotencyKey·중복 리드 병합 M4와 충돌하지 않게 — 병합 경로는 통과, 신규 생성만 제한), 허니팟 필드(`website`)가 채워져 있으면 조용히 200 반환·저장 안 함. 테스트 `server/consultations.guard.test.ts`.
4. 관리자 `SystemStatusWidget`(M6)에 CSP 모드(report-only/enforce)·본문 한도·rate limit 백엔드(redis/memory) 표시 한 줄.
**owns**: `customer-home/vercel.json`, `customer-home/scripts/check-csp.mjs`, `customer-home/server/_core/{app,health}.ts`, `customer-home/server/rateLimit.ts`, `customer-home/server/db/rateGuard.ts`, `customer-home/server/routers/{consultations,pricingRules}.ts`, `customer-home/server/{csp,bodyLimit,consultations.guard}.test.ts`, `customer-home/client/src/components/home/ConsultDialog.tsx`(허니팟 hidden input만), `customer-home/client/src/components/admin/SystemStatusWidget.tsx`, `customer-home/.env.example`
**verify**: `cd customer-home && npm test -- server/csp.test.ts server/bodyLimit.test.ts server/consultations.guard.test.ts && npm run build && node scripts/check-csp.mjs && node scripts/check-artifacts.mjs M30 && npm run harness`

---

## M31 — 법적 문서 껍데기: 개인정보처리방침·이용약관 페이지 + 하단 사업자 정보 + 동의 링크 (원문은 09-04 수령 후 관리자가 붙여 넣음)
**원칙**: 법적 문구를 **지어내지 않는다.** 페이지·버전·링크·관리자 편집기만 만들고, 본문이 비어 있으면 "준비 중" 안내를 보여 준다.
**할 일**
1. `systemConfigs` 키 `legalDocs`: `{ privacy: { version, effectiveAt, bodyMarkdown, history: [{version, effectiveAt, bodyMarkdown, updatedBy, updatedAt}] }, terms: {…같음}, business: { companyName, ceo, registrationNo, address, phone, email, mailOrderNo?, partnerLabel } }`. 저장 프로시저 `legal.save`(president), 조회 `legal.get`(public, 본문·버전만). 저장마다 history에 이전 버전 push + 감사로그. 새 라우터 `server/routers/legal.ts`, `routers.ts` 등록.
2. 관리자 `AdminLegalDocs.tsx`(`/admin/legal`, president, 사이드바 "법적 문서"): 방침/약관 탭 — 마크다운 텍스트영역(붙여 넣기용)·시행일·버전 표시·미리보기·이전 버전 목록·"이 버전 복원". 사업자 정보 탭 — 항목 입력. 저장 전 경고: 방침 본문에 "제3자 제공"·"보유 기간"·"처리 위탁"·"책임자" 단어가 없으면 노란 경고(저장은 허용).
3. 고객 페이지 `LegalPage.tsx`(`/privacy`, `/terms`, `/:lang/privacy`, `/:lang/terms`): 마크다운 렌더(외부 라이브러리 금지 — `client/src/lib/miniMarkdown.ts` 제목·목록·굵게·링크·줄바꿈만 지원, 테스트), 상단에 "시행일·버전", 본문이 비면 "문서 준비 중입니다" + 관리자 연락처(`systemConfigs.contact`). 마크다운은 관리자만 쓰므로 HTML 태그는 이스케이프한다(XSS 방지 테스트).
4. 하단 `SiteFooter.tsx`(홈·포털·공유 페이지·법적 페이지 공통): 사업자 정보(비어 있으면 회사명만), `partnerLabel`(예: "코웨이 공식 특판 파트너 · 계약 당사자는 코웨이") — 값이 비면 렌더하지 않음, 개인정보처리방침·이용약관 링크, 고객 문의 창구. 모바일 375px에서 2줄 이내로 접힘.
5. 동의 링크: 상담 폼의 `legal.consent.required` 옆 "전문 보기" → `/privacy` 새 탭. 만 14세 미만 수집 금지 문구(`legal.consent.age`) 추가. 파트너스 `Apply.tsx` 서약 다이얼로그에도 방침 링크(customer-home 도메인 절대경로는 `VITE_CUSTOMER_SITE_URL` env, 없으면 링크 숨김).
6. 로케일: 페이지 껍데기 문구(`legal.page.*`, `footer.*`, `legal.consent.age`) 8개 로케일 실번역. 방침·약관 본문 자체는 관리자가 넣은 ko 단일본(번역은 나중).
7. 테스트 `client/src/lib/miniMarkdown.test.ts`(제목·목록·링크·**HTML 이스케이프**), `server/legal.test.ts`(history push·president만 저장·public get은 본문·버전만).
**owns**: `customer-home/server/routers/legal.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/legalDocs.ts`, `customer-home/server/legal.test.ts`, `customer-home/client/src/pages/{LegalPage,AdminLegalDocs,Home,CustomerPortal,SharedPlanPage}.tsx`, `customer-home/client/src/components/home/{SiteFooter,ConsultDialog}.tsx`, `customer-home/client/src/components/admin/AdminSidebar.tsx`, `customer-home/client/src/lib/miniMarkdown.ts`, `customer-home/client/src/lib/miniMarkdown.test.ts`, `customer-home/client/src/App.tsx`, `partners-recruiting/client/src/pages/Apply.tsx`, `partners-recruiting/.env.example`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- client/src/lib/miniMarkdown.test.ts server/legal.test.ts && node scripts/check-artifacts.mjs M31 && npm run harness && cd ../partners-recruiting && npm run check`

---

## M31b — G12: PRD 이전 "집투어" 모델을 코빌웹 레퍼런스로 이관 (M32 삭제 전에 반드시)
**사실**: 사장님 지시("예전에 쓰던 렌탈 페이지는 코빌웹에 데이터로 써먹자", 2026-09-03; "PRD 쓰기 이전 모델", 09-04). PRD 덱 커밋은 `704dbcc`, 그 직전 스냅샷은 **`92d2766`(2026-08-25)**. 그 시점 홈은 외관→현관→거실… 공간 이동형 집투어였고 파일은 `customer-home/client/src/components/home/{HomeTourStage,HomeMinimap,RoomSheet,PlannerBar,ProductDetailPanel,HomeDialogHub,BookingDialog,PlanShareDialog,PlanSummaryDialog,AllProductsDialog,TextSizeControl,types}.tsx`, `hooks/{useHomeNavigation,useComposition,useTextScale,useWishlist,useHomePlan,useHomeProducts}.ts`, `pages/Home.tsx`, 로케일 `spatial.*` 22키, 에셋 `client/public/manus-storage/rental-exterior_*.jpg` 등. 현재 트리에는 `HomeTourStage.tsx`(205줄, 참조 0)만 남았고 **M32가 이것을 삭제한다** → 삭제 전에 이관해야 한다. `COBIL-web`(`C:/Users/cs376/안티그래비티/COBIL-web`)에는 집투어 관련 파일이 0건.
**할 일**
1. `git archive 92d2766 customer-home/client/src/components/home customer-home/client/src/hooks customer-home/client/src/pages/Home.tsx customer-home/client/src/index.css customer-home/client/src/locales/ko.json customer-home/client/src/locales/en.json` 를 풀어 **`C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/src/`** 에 넣는다(코드는 한 글자도 고치지 않는다, 복사만). 그 시점 `Home.tsx`·`HomeTourStage.tsx`·`RoomSheet.tsx`·`HomeMinimap.tsx`가 참조하는 이미지 경로를 전수 추출(`grep -o '"/[^"]*\.\(jpg\|png\|webp\)"'`)해 `git show 92d2766:<경로>`로 `…/assets/`에 함께 저장. 없는 에셋은 `MISSING_ASSETS.txt`에.
2. `…/coway-home-tour-legacy/README.md`(한국어, 비개발자용): 이 모델이 무엇이었는지(공간 이동형 집투어: 외관→현관→거실→주방→욕실→침실, 마커 클릭 → 제품 패널, 플래너 바), 왜 교체됐는지(PRD 덱 `704dbcc` 이후 주거 선택형 쇼룸으로 전환), 코빌웹에서 재사용할 때 필요한 것(React·wouter·i18n 키 `spatial.*`·이미지 목록), 진입점 파일과 흐름 다이어그램(`> C4 Level 3 (Component)` 라벨을 상단에 적은 mermaid), 원 커밋 해시. 4대 의사결정 카드(결정/이유/제약/다음 확인) 포함.
3. `…/coway-home-tour-legacy/MANIFEST.json`: 복사한 파일 목록·원 커밋·원 경로·SHA-1. `scripts/verify-legacy-tour-manifest.mjs`(코웨이 repo)로 MANIFEST의 각 파일이 `git show 92d2766:<원경로>`와 바이트 동일한지 검사 → 이것이 verify.
4. 코웨이 repo에는 `_prod_batches/M31b-legacy-tour-export/REPORT.md`만 남기고 코드는 건드리지 않는다. COBIL-web 쪽 커밋은 하지 않는다(그 repo의 규칙은 별도, 사장님이 확인 후 커밋).
**owns**: `C:/Users/cs376/안티그래비티/COBIL-web/reference/coway-home-tour-legacy/**`, `customer-home/scripts/verify-legacy-tour-manifest.mjs`, `_prod_batches/M31b-legacy-tour-export/**`
**verify**: `cd customer-home && node scripts/verify-legacy-tour-manifest.mjs && node scripts/check-artifacts.mjs M31b`

---

## M32 — 200줄 래칫 청산: 우리 코드 9개 파일 (삭제 4 · 분리 5), shadcn UI 킷은 제외
**사실(2026-09-04 baseline 대조)**: baseline에 200줄 초과 16개. 그중 `client/src/components/ui/*.tsx` 7개(sidebar 735, menubar 275, dropdown-menu 256, context-menu 251, field 243, calendar 212, dialog 210)는 shadcn 벤더 파일이라 **건드리지 않는다**(baseline 유지, 커지지만 않으면 됨). 우리 코드 9개:
| 파일 | 줄 | 참조 | 처리 |
|---|---|---|---|
| `server/_core/llm.ts` | 455 | 0 | **삭제** |
| `server/_core/map.ts` | 320 | 0 | **삭제** |
| `server/_core/voiceTranscription.ts` | 285 | 0 | **삭제** |
| `client/src/components/home/HomeTourStage.tsx` | 205 | 0 | **삭제** |
| `server/db/business.ts` | 492 | `server/db.ts`만 | 분리 |
| `server/db/admin.ts` | 372 | 다수 | 분리 |
| `client/src/components/DashboardLayout.tsx` | 263 | `DashboardLayoutSkeleton.tsx` | 참조가 실제 import인지 확인 → import면 분리, 이름만 겹치면 삭제 |
| `server/seedProducts.ts` | 226 | 0(수동 실행 스크립트) | 데이터 배열을 `server/seedProducts.data.ts`로 분리 |
| `server/db/catalogTypes.ts` | 206 | 다수 | 가격·색상 타입을 `server/db/catalogPricingTypes.ts`로 분리(re-export 유지) |
**할 일**
1. **삭제 4개**: 삭제 전에 `grep -rn "<파일명 stem>" server client shared scripts`로 참조 0건을 REPORT에 증거로 남긴다. 관련 테스트·env 변수(`.env.example`의 LLM/지도/음성 키)·`package.json` 의존성 중 그 파일만 쓰던 것도 함께 제거(`npm ls`로 확인). `/api/health`나 라우터에 흔적이 있으면 같이 정리. 삭제 후 baseline에서 해당 항목 제거(줄이는 방향이므로 허용).
2. **분리 5개**: 동작 변경 금지, 순수 이동만. 규칙: 한 파일 = 한 책임, 원본은 얇은 re-export(`export * from "./business.leads.js"`)로 남겨 기존 import 경로를 깨지 않는다. `business.ts`는 도메인별(leads/estimates/attendance 등 실제 내용 기준), `admin.ts`는 users/roles/sessions 기준으로. 각 결과 파일 200줄 이하. 분리 후 baseline 값을 실제 줄 수로 **낮춘다**.
3. **검증**: `npm run check`, 전체 `npx vitest run`, `npm run build`, 하네스 16/16. 분리한 모듈마다 기존 테스트가 그대로 통과해야 하고, 테스트가 없던 `business.ts`·`admin.ts`는 분리 전후 export 이름 목록이 같은지 검사하는 테스트 `server/moduleSurface.test.ts`(분리 전 export 목록을 테스트 파일에 고정해 두고 비교) 추가.
4. **완료 기준**: `node scripts/harness/line-limit.mjs` 기준으로 baseline 200줄 초과 항목이 shadcn `components/ui/*` 7개만 남는다. REPORT에 before/after 표.
**owns**: `customer-home/server/_core/{llm,map,voiceTranscription}.ts`, `customer-home/server/db/{business,business.*,admin,admin.*,catalogTypes,catalogPricingTypes}.ts`, `customer-home/server/db.ts`, `customer-home/server/{seedProducts,seedProducts.data}.ts`, `customer-home/server/moduleSurface.test.ts`, `customer-home/client/src/components/{DashboardLayout,DashboardLayoutSkeleton}.tsx`, `customer-home/client/src/components/layout/**`, `customer-home/client/src/components/home/HomeTourStage.tsx`, `customer-home/scripts/harness/line-limit-baseline.json`, `customer-home/.env.example`, `customer-home/package.json`, `customer-home/package-lock.json`, `customer-home/server/_core/{health,env}.ts`(삭제 흔적 정리만)
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M32 && npm run harness`

## 완료 후 보고
`PROGRESS_ADMIN_2.md`와 각 REPORT.md. push 금지. 보고서에 M29~M32 `check-artifacts` 출력 전문과 하네스 마지막 6줄을 붙인다. M30의 CSP는 Report-Only로 들어갔음을, M32는 삭제 파일 4개의 참조 0건 증거와 baseline before/after 표를 명시한다.
