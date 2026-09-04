# P-E3 배치 실행 결과 보고서 (REPORT)

> **P-E3: FAQ·후기 CMS화 + 공유 고지 (F1-3·F1-6)**
> 플랜: `_prod_batches/COMBINED_PE_M40_PLAN.md` §P-E3
> 검증 명령: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E3` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **CMS 스키마 및 콘텐츠 저장소 확장 (`partnersSchemas.ts`, `db/content.ts`)**:
   - `contentTypeSchema`에 `"faq"`, `"testimonial"` 추가.
   - `contentInputSchema`에 FAQ 필드(`category`, `question`, `answer`, `sortOrder`) 및 후기 필드(`name`, `role`, `quote`, `asOf`, `consentRecordedAt`) 반영.
   - `listContent`에서 `publishedOnly: true`인 공개 API 조회 시, `testimonial`은 **`consentRecordedAt`이 등록된 건만 필터링하여 노출**(미동의 광고성 후기 노출 원천 차단).
   - 서버 단위 테스트 `server/content.test.ts`: `faq`/`testimonial` 스키마 검증 및 `consentRecordedAt` 유무에 따른 공개 필터링 전수 검증 통과.

2. **FAQ 폴백 및 동적 CMS 연동 (`client/src/data/faqFallback.ts`, `Home.tsx`)**:
   - 기존 하드코딩 FAQ 및 추천 검색어/카테고리를 `client/src/data/faqFallback.ts`로 분리 추출.
   - `Home.tsx`에서 `trpc.public.content.useQuery({ type: "faq" })`를 호출하여 CMS에 등록된 FAQ가 있으면 우선 적용하고, 데이터가 비어있으면 안전하게 폴백 FAQ를 서빙.
   - 카테고리 탭도 등록된 FAQ의 카테고리를 동적으로 반영.

3. **생생 후기 카드 컴포넌트 (`client/src/components/TestimonialCards.tsx`)**:
   - `trpc.public.content.useQuery({ type: "testimonial" })` 연동.
   - 데이터가 0건이거나 로딩 중일 때는 섹션 자체를 렌더하지 않음(`null` 반환, 가짜 후기 방지 원칙 준수).
   - 후기 카드 렌더 시 따옴표 아이콘, 본문 인용구, 파트너명(가명), 역할, 기준 시점(`asOf`)을 단정하게 표시.
   - `Home.tsx`의 활동 시나리오 트랙과 FAQ 섹션 사이에 마운트 연동.

4. **공유 유틸 및 필수 고지 문구 (`client/src/lib/share.ts`, `share.test.ts`)**:
   - `buildSharePayload`, `share` 함수 구현.
   - 유입된 추천인 코드(`attribution.referralCode`)가 있을 경우 URL에 `?ref={referralCode}` 자동 부착.
   - 공정위 경제적 이해관계 고지 필수 문구 상시 포함:
     `"※ 본 링크를 통한 파트너스 가입 시 추천인에게 수수료가 발생할 수 있습니다."`
   - `navigator.share` 미지원 환경(데스크톱 브라우저 등)에서는 클립보드 복사(`navigator.clipboard.writeText`)로 자동 폴백.
   - 단위 테스트 `client/src/lib/share.test.ts`: ref 파라미터 부착 여부, 고지 문구 포함 여부, 클립보드 폴백 전건 검증 통과.
   - `Home.tsx` 상단바의 공유 버튼에 `share()` 유틸 직접 연동.

5. **소셜 공유 메타태그 및 OG 이미지 (`index.html`, `og-partners.png`)**:
   - 기존 merit 사진(`coway-merit-income_db7096b6.jpg`)을 활용하여 1200×630 규격의 `og-partners.png` 에셋 생성 (새 에셋 제작 금지 원칙 준수).
   - `client/index.html`에 `<meta property="og:image" content="/og-partners.png" />` 및 `<meta name="twitter:card" content="summary_large_image" />` 메타태그 등록.

6. **기존 관리자 콘텐츠 편집 UI 경로 확인 (P-E3 요구사항 4)**:
   - 검색 결과 파트너스 전용 관리자 UI는 customer-home 내부에 통합되어 있음:
     - 프론트엔드 관리 화면: `customer-home/client/src/pages/AdminPartnerContent.tsx`
     - 관리자 tRPC 라우터: `customer-home/server/routers/partnerAdmin.ts`
     - 관리자 스키마 및 DB: `customer-home/server/db/partnerContentSchemas.ts`, `customer-home/server/db/partnerContent.ts`
   - 현재 `AdminPartnerContent.tsx`는 `education`, `resource`, `notice`, `event`, `region`, `product`, `comparison` 7종을 편집하고 있으며, 이번 P-E3에서는 파트너스 공개 사이트 서빙(`contentTypeSchema` 및 `listContent`)에 집중 구현 완료.

---

## 2. 200줄 단일 책임 원칙 준수 확인

- `partners-recruiting/server/db/content.ts`: 199줄 (<= 200)
- `partners-recruiting/server/partnersSchemas.ts`: 121줄 (<= 200)
- `partners-recruiting/server/content.test.ts`: 53줄 (<= 200)
- `partners-recruiting/client/src/data/faqFallback.ts`: 21줄 (<= 200)
- `partners-recruiting/client/src/components/TestimonialCards.tsx`: 42줄 (<= 200)
- `partners-recruiting/client/src/lib/share.ts`: 56줄 (<= 200)
- `partners-recruiting/client/src/lib/share.test.ts`: 61줄 (<= 200)
- `partners-recruiting/client/src/pages/Home.tsx`: 189줄 (<= 200)

---

## 3. 검증 결과 요약

- TypeScript Check (`tsc --noEmit`): 0 Errors (Exit code 0)
- Vitest (`vitest run`): 21 test files passed (68 tests passed, 0 failed)
- Production Build (`vite build && esbuild ...`): 정상 번들링 완료 (dist 생성)
- Artifacts Check (`node scripts/check-artifacts.mjs P-E3`):
  `✅ [check-artifacts] Batch P-E3: PASS (files, grep, wired, absent, maxLines, minCount verified)`
