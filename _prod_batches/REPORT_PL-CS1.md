# REPORT — PL-CS1: 고객 사이트 "공식·대리점" 제거 (브랜드: 장팀장렌탈)

## 1. 개요
- 본사 요청에 따라 고객 사이트(coway.cowaygoodlife.kr)의 고객 노출 글자에서 "공식대리점", "대리점", "공식"을 제거하고 브랜드명 `장팀장렌탈` 및 자연스러운 문구로 전면 교체 완료.
- 관리자 화면, 관리자 로케일 키, 법인명(주식회사 코웨이더좋은대리점), DB 문서는 변경 대상에서 제외.

## 2. 파일별 바꾼 줄 수 (총 58개 파일)
| 파일 경로 | 수정 줄 수 |
|---|---|
| `customer-home/client/index.html` | 16 lines (+8/-8) |
| `customer-home/client/src/components/home/ProductJsonLd.tsx` | 2 lines (+1/-1) |
| `customer-home/client/src/components/home/ReferralBanner.tsx` | 4 lines (+2/-2) |
| `customer-home/client/src/components/home/SiteFooter.test.tsx` | 2 lines (+1/-1) |
| `customer-home/client/src/components/home/SiteFooter.tsx` | 6 lines (+3/-3) |
| `customer-home/client/src/components/promo/PromoLifestyle.test.tsx` | 2 lines (+1/-1) |
| `customer-home/client/src/lib/i18n/seoMeta.ts` | 4 lines (+2/-2) |
| `customer-home/client/src/lib/pdfEstimateUtils.ts` | 8 lines (+4/-4) |
| `customer-home/client/src/lib/productFormTexts.ts` | 2 lines (+1/-1) |
| `customer-home/client/src/lib/quoteImage.ts` | 2 lines (+1/-1) |
| `customer-home/client/src/locales/en.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/id.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/ja.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/ko.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/ms.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/th.json` | 36 lines (+18/-18) |
| `customer-home/client/src/locales/vi.json` | 34 lines (+17/-17) |
| `customer-home/client/src/locales/zh.json` | 36 lines (+18/-18) |
| `customer-home/client/src/pages/LegalPage.test.tsx` | 4 lines (+2/-2) |
| `customer-home/client/src/pages/LegalPage.tsx` | 2 lines (+1/-1) |
| `customer-home/client/src/pages/cs1.noOfficialWords.test.ts` | 67 lines (신규 생성) |
| `customer-home/client/src/store/pages/StoreGuide.test.tsx` | 10 lines (+5/-5) |
| `customer-home/client/src/store/storeA11y.b8b.test.ts` | 16 lines (+8/-8) |
| `customer-home/client/src/store/storeTexts.ts` | 8 lines (+4/-4) |
| `customer-home/server/agent/agentConfirmSms.ts` | 2 lines (+1/-1) |
| `customer-home/server/db/legalDefaults.privacy.ts` | 2 lines (+1/-1) |
| `customer-home/server/db/legalDefaults.terms.ts` | 2 lines (+1/-1) |
| `customer-home/server/db/storeReviewSubmit.ts` | 2 lines (+1/-1) |
| `customer-home/server/guideSeo.test.ts` | 16 lines (+8/-8) |
| `customer-home/server/og1.test.ts` | 4 lines (+2/-2) |
| `customer-home/server/routers/securityMfa.ts` | 2 lines (+1/-1) |
| `customer-home/server/seo/guideSeo.ts` | 4 lines (+2/-2) |
| `customer-home/server/seo/storeSeoData.ts` | 6 lines (+3/-3) |
| `customer-home/server/seo/storeSeoRender.ts` | 4 lines (+2/-2) |
| `customer-home/server/seo1.test.ts` | 10 lines (+5/-5) |
| `customer-home/server/seo1b.test.ts` | 2 lines (+1/-1) |
| `customer-home/server/seo2b.test.ts` | 4 lines (+2/-2) |
| `customer-home/server/store.officialReviews.test.ts` | 10 lines (+5/-5) |
| `customer-home/server/store.reviewSubmit.test.ts` | 8 lines (+4/-4) |
| `customer-home/server/storeSeo.test.ts` | 12 lines (+6/-6) |
| `customer-home/server/storeSeoFallback.test.ts` | 2 lines (+1/-1) |
| `customer-home/server/storeSeoRoutes.test.ts` | 4 lines (+2/-2) |
| `customer-home/server/storeSwitch.test.ts` | 2 lines (+1/-1) |
| `customer-home/shared/guideMarkdown.test.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/beforeContract.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/capacity.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/directWaterGuide.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/guides.registry.test.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/hotColdIce.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/index.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/installSpace.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/rentalBasics.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/totalCost.ts` | 4 lines (+2/-2) |
| `customer-home/shared/guides/visitVsSelf.ts` | 4 lines (+2/-2) |
| `customer-home/shared/homeBenefits.ts` | 2 lines (+1/-1) |
| `customer-home/shared/leadOutcome.ts` | 2 lines (+1/-1) |
| `customer-home/shared/storeTitles.test.ts` | 28 lines (+14/-14) |
| `customer-home/shared/storeTitles.ts` | 16 lines (+8/-8) |

## 3. git grep -nE "공식|대리점" 남은 줄 (관리자·법인명 외 0건 확인)
```text
customer-home/client/src/components/admin/AdminPartnerCodeIssuer.test.tsx:132:      { id: "dealer-1", name: "대리점", unitType: "dealer", active: 1 },
customer-home/client/src/components/admin/AdminPartnerCodeIssuer.test.tsx:144:    expect(screen.queryByText("대리점")).toBeNull();
customer-home/client/src/components/admin/AdminProductPriceTableTab.tsx:123:          일반가 (공식 채널)
customer-home/client/src/components/admin/CompetitorBattleCardModal.tsx:28:    `[코웨이 공식 비교] ${customerName}님, 코웨이 정수기 상세 스펙 및 혜택 안내입니다. 렌탈료는 {monthlyFee} 기준으로 이용 가능합니다.`;
customer-home/client/src/components/home/SiteFooter.test.tsx:42:    expect(container.textContent).toContain("주식회사 코웨이더좋은대리점");
customer-home/client/src/components/home/SiteFooter.test.tsx:48:    expect(container.textContent).toContain("코웨이더좋은대리점");
customer-home/client/src/components/home/SiteFooter.test.tsx:64:    expect(container.textContent).toContain("주식회사 코웨이더좋은대리점");
customer-home/client/src/components/home/SiteFooter.test.tsx:107:  it("(f) does not render 공식 파트너", () => {
customer-home/client/src/components/home/SiteFooter.test.tsx:110:    expect(container.textContent).not.toContain("공식 파트너");
customer-home/client/src/lib/adminHelp/screens/operations.ts:28:      { text: "홈 혜택 카드에서 '코웨이 공식 판매처 혜택' 3칸의 제목·설명을 고치고 홈 노출을 켭니다.", minRole: "president" },
customer-home/client/src/lib/adminHelp/screens/operations.ts:41:    summary: "본사·지점·대리점을 나무 구조로 등록하고 관리하는 곳입니다.",
customer-home/client/src/lib/adminHelp/screens/operations.ts:43:      { text: "계층(본사/지점/대리점), 조직명, 고유 코드를 입력하여 새 조직을 등록합니다.", minRole: "president" },
customer-home/client/src/lib/adminStateText.ts:74:  aligoPanelNotice: "알리고 공식 API(SMS 8.4원 / LMS 25.9원, VAT 별도) 연동 설정입니다.",
customer-home/client/src/lib/storeSiteAdminTexts.ts:75:  reviewOfficialBadge: "공식몰",
customer-home/client/src/locales/ko.json:1732:  "admin.homeBenefits.subtitle": "홈 화면 '코웨이 공식 판매처 혜택' 3개 항목의 노출 및 문구를 관리합니다.",
customer-home/client/src/locales/ko.json:1758:  "admin.officialPrice.title": "본사 공식몰 렌탈가 변경 대기",
customer-home/client/src/pages/AdminLegalDocs.test.tsx:158:      contentMd: "## 제1조 회사명은 코웨이 공식대리점입니다.",
customer-home/client/src/pages/AdminSystem.tsx:125:            <p className="text-xs text-[var(--admin-text-muted)] mt-1">고객 접수 양식, 상담 문안 및 공식 판매처 혜택 문구를 관리합니다.</p>
customer-home/server/storeSeo.test.ts:182:  it("고객에게 노출되는 문구 및 메타에 금지어(파트너스·공식파트너) 0건", () => {
customer-home/server/storeSeo.test.ts:201:    expect(rendered).not.toContain("공식파트너");
customer-home/shared/branchScope.test.ts:30:  it("지점장(branch_manager)은 하위 대리점 제외하고 자기 지점만 반환한다", () => {
customer-home/shared/branchTypes.test.ts:18:    { id: "ag-yeoksam", name: "역삼대리점", tier: "agency", code: "AG_YS", parentId: "br-gangnam", active: true },
customer-home/shared/branchTypes.test.ts:21:  it("1. 트리 구성(본사 1 + 지점 2 + 대리점 1)", () => {
customer-home/shared/branchTypes.test.ts:70:      name: "테스트 대리점",
customer-home/shared/branchTypes.ts:10:  agency: "대리점",
customer-home/shared/businessInfoDefaults.ts:1:// 사업자등록증(2026-10-22 발급, 주식회사 코웨이더좋은대리점) 기준. DB 설정값이 있으면 그 값이 우선한다.
customer-home/shared/businessInfoDefaults.ts:3:  companyName: "주식회사 코웨이더좋은대리점",
```

## 4. verify 실제 실행 결과 (끝 30줄)
```text
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 QA 실주행 게이트 (check-admin-qa)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 고객 사이트 화면 품질 (check-public-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 파트너스 사이트 화면 품질 (check-partners-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 팀장·상담원 화면 품질 (check-role-ux)
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 559.58초)
------------------------------------------------------------
```

## 5. owns 밖 깨진 시험 및 발견 사항 보고 (규칙 준수)
- 깨진 시험 파일: `customer-home/scripts/build-i18n-shells.test.mjs`
  - 실패 라인: line 187
  - 실패 원인: `customer-home/client/src/lib/i18n/seoMeta.ts`의 ko.title이 브랜드 요청에 따라 "장팀장렌탈 온라인 쇼룸 | 코웨이 렌탈 맞춤 상담"으로 변경되어, `dist/index.html`의 타이틀이 변경됨. 그러나 `scripts/build-i18n-shells.test.mjs` line 187의 단언문이 과거 하드코딩된 문자열 `rootHtml.includes("<title>코웨이 공식대리점 온라인 쇼룸")`을 검사하고 있어 AssertionError 발생.
  - 조치: `customer-home/scripts/build-i18n-shells.test.mjs` 및 `customer-home/scripts/build-i18n-shells.mjs`는 PLAN.md의 `owns` 목록 밖 파일이므로 handoff 계약 규칙("owns 밖 시험이 깨지면 고치지 말고 보고 후 멈춘다")에 따라 임의 수정하지 않고 멈춰서 보고함.
