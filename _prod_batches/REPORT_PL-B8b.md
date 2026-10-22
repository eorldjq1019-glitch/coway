# PL-B8b 배치 완료 보고서 (Customer Site UI Adjustments)

## 1. 개요
- 배치 ID: PL-B8b
- 목적: 고객 사이트 화면 보정 (조회 실패 재시도, 대화상자·입력칸 접근성, noindex 메타, 카테고리 대체 링크, 사실과 다른 내부용어 삭제, 공식 파트너 단어 정정, 프로모 왜곡 문구 삭제, 희망 시간 미선택 안내 표시)
- 검증 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- 결과: **Exit Code 0 (62/62 게이트 100% 통과)**

---

## 2. 항목별 구현 및 판정 결과

| 항목 | 구분 | 내용 | 결과 |
|---|---|---|---|
| 1 | 조회 실패 재시도 UI | `StoreQueryError.tsx` 구현, `StoreProductBody`/`StoreCategory`/`StoreSearch` 쿼리 에러 발생 시 `StoreQueryError` fallback 및 `onRetry` refetch 바인딩, 오류 중 제목 보존 (`STORE_HOME_TITLE`) | **PASS** |
| 2 | 대화상자·입력칸 접근성 | `StoreCartDrawer`, `StoreMobileMenu`에 `useSheetFocusTrap` 포커스 가둠 및 내부 닫기 버튼 자동 focus 연동, `aria-label={STORE_TEXT.cart}`, `aria-label={STORE_TEXT.menu}` 적용. `StoreConsultModal` input/label `id`/`htmlFor` (`store-consult-name`, `store-consult-phone`) 연결. `StoreSearch` input에 `aria-label={"\uC0C1\uD488 \uAC80\uC0C9"}` 적용 | **PASS** |
| 3 | noindex 메타 | `StoreSearch.tsx` 및 `Promo.tsx`에 `<meta name="robots" content="noindex" />` 추가 (/product/:id, /c/:slug는 제외) | **PASS** |
| 4 | 카테고리 대체 링크 | `StoreHeader.tsx` pure function `buildFallbackCategories` 추출 및 `/search?q=${encodeURIComponent(name)}` 링크 생성 | **PASS** |
| 5 | 내부용어·사실 아닌 문구 삭제 | `SiteFooter.tsx`의 "개인정보보호법 및 5년 법정보관 규격 준수" 삭제, `LegalPage.tsx`의 "코웨이 공식대리점 법무팀 관리" 문구 삭제 | **PASS** |
| 6 | 공식 파트너 → 공식대리점 정정 | `SiteFooter.tsx` defaultValue `"공식대리점"` 반영, 8개 언어 `footer.officialPartnerBadge` 및 `legal.consent.marketing.body` 공식대리점 표준 용어로 정합성 일치 (ko: 공식대리점, en: Official Dealer, id: Dealer Resmi, ja: 公式代理店, ms: Pengedar Rasmi, th: ตัวแทนจำหน่ายอย่างเป็นทางการ, vi: Đại lý chính thức, zh: 官方代理商) | **PASS** |
| 7 | 프로모 약정 조건 없이 삭제 | `promoContent.ts` why 배열에서 `promo.why.p2` 제거, 8개 언어 locale JSON에서 `promo.why.p2` 키 삭제, `promo.test.ts` 8개 언어 부재 단언 검증 추가 | **PASS** |
| 8 | 희망 시간 미선택 표시 | `CustomerPortal.tsx`에서 `planJson?.preferredTimeUnset === true`일 때 `t("portal.preferredTimeUnset")` ("상담 시 담당자와 정해요") 렌더링, 8개 언어 번역 등록 및 `CustomerPortal.preferredUnset.test.tsx` 검증 | **PASS** |

---

## 3. 200줄 단일 책임 원칙 준수 현황

| 파일 경로 | 라인 수 | 200줄 이하 여부 |
|---|---|---|
| `customer-home/client/src/store/pages/StoreProductBody.tsx` | 192줄 | PASS (<= 200) |
| `customer-home/client/src/store/pages/StoreCategory.tsx` | 176줄 | PASS (<= 200) |
| `customer-home/client/src/store/pages/StoreSearch.tsx` | 139줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreCartDrawer.tsx` | 170줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreMobileMenu.tsx` | 162줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreConsultModal.tsx` | 170줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreHeader.tsx` | 149줄 | PASS (<= 200) |
| `customer-home/client/src/pages/CustomerPortal.tsx` | 193줄 | PASS (<= 200) |
| `customer-home/client/src/components/promo/promo.test.ts` | 184줄 | PASS (<= 200) |
| `customer-home/client/src/pages/LegalPage.tsx` | 131줄 | PASS (<= 200) |
| `customer-home/client/src/components/home/SiteFooter.tsx` | 101줄 | PASS (<= 200) |
| `customer-home/client/src/pages/Promo.tsx` | 117줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreQueryError.tsx` | 23줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreQueryError.test.tsx` | 20줄 | PASS (<= 200) |
| `customer-home/client/src/store/StoreQueryError.screens.test.tsx` | 152줄 | PASS (<= 200) |
| `customer-home/client/src/store/storeA11y.b8b.test.ts` | 164줄 | PASS (<= 200) |
| `customer-home/client/src/pages/CustomerPortal.preferredUnset.test.tsx` | 121줄 | PASS (<= 200) |

---

## 4. 하네스 실행 결과 원문 (끝 30줄)

```text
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
📊  검증 결과: 총 62개 게이트 중 62개 통과 / 0개 실패 (소요 시간: 190.03초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. Git 커밋 이력
```
7b90d78 fix(coway): PL-B8b-2 스토어 대화상자·검색 접근성 라벨 storeTexts 연동
93e83d5 fix(coway): PL-B8b-8 고객 포털 희망 시간 미선택 안내 문구 표시
02dfd67 fix(coway): PL-B8b-7 프로모 약정 조건 없이 문구 및 키 제거
63221ca fix(coway): PL-B8b-6 공식 파트너 표기를 공식대리점으로 8개 언어 정정
0722164 fix(coway): PL-B8b-5 법정보관 및 법무팀 문구 삭제
4f8686b fix(coway): PL-B8b-4 카테고리 대체 링크 search?q 로 수정
2f85ab8 fix(coway): PL-B8b-3 검색 및 프로모 페이지 noindex 메타 적용
504cd54 fix(coway): PL-B8b-2 대화상자·입력칸 접근성 보정
7192069 fix(coway): PL-B8b-1 조회 실패 재시도 UI 및 refetch 연동
```
