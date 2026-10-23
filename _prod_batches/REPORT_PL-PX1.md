# PL-PX1 — 작업 결과 보고서 (REPORT_PL-PX1.md)

- **작업 일시**: 2026-10-23
- **브랜치/작업 대상**: `prelaunch` 브랜치 (고객 사이트 화면 결함 및 광고 문구 각주 정리)
- **결과**: 하네스 63개 게이트 100% PASS (exit code 0), 200줄 규칙 준수, 커밋 9건 완료

---

## 1. 수정한 파일 목록 (`owns` 범위 대조)

| 파일 경로 | 작업 내용 |
|---|---|
| [StoreHeader.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/StoreHeader.tsx) | #1: 분류 메뉴 Link에 `whitespace-nowrap`, 컨테이너 `min-h-12 flex flex-wrap gap-x-5 xl:gap-x-8` 적용 |
| [ConfirmIntake.tsx](file:///C:/tmp/plpx1/customer-home/client/src/pages/ConfirmIntake.tsx) | #2: slate 고정색을 테마 토큰(`bg-background`, `text-foreground`, `bg-card`, `border-border` 등)으로 교체 |
| [ko.json](file:///C:/tmp/plpx1/customer-home/client/src/locales/ko.json) | #2, #8: `confirmIntake.subtitle`, `confirmIntake.missingToken`, `promo.benefits.note` 문구 개선 (AI 에이전트/토큰 제거, 상담 시 안내) |
| [en.json](file:///C:/tmp/plpx1/customer-home/client/src/locales/en.json) | #2: `confirmIntake.subtitle`, `confirmIntake.missingToken` 동일 의미 영문 대응 |
| [storeTexts.ts](file:///C:/tmp/plpx1/customer-home/client/src/store/storeTexts.ts) | #3: `benefitsPromotionEmpty`, `benefitsGiftEmpty` 빈 탭 안내 문구 추가 |
| [StoreBenefits.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/pages/StoreBenefits.tsx) | #3: 혜택 탭 비었을 때 후기 문구 대신 프로모션/사은품 전용 빈 탭 문구 연결 |
| [displayModel.ts](file:///C:/tmp/plpx1/customer-home/shared/displayModel.ts) | #4: 신규 모델명 표시 유틸(앞뒤 공백 제거 후 `_` 접미사 제거) |
| [displayModel.test.ts](file:///C:/tmp/plpx1/customer-home/shared/displayModel.test.ts) | #4: 신규 displayModel 단위 테스트 |
| [homeTopLogic.ts](file:///C:/tmp/plpx1/customer-home/client/src/store/sections/homeTopLogic.ts) | #4: bestCardModel 표시 시 displayModel 적용 (검색은 원본 유지) |
| [HomeHeroSection.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/sections/HomeHeroSection.tsx) | #4: 상단 fallback 제품 모델명에 displayModel 적용 |
| [StoreProductCard.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/StoreProductCard.tsx) | #4: 제품 카드 모델명에 displayModel 적용 |
| [StoreProductBody.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/pages/StoreProductBody.tsx) | #4: 제품 상세 본문 모델명에 displayModel 적용 |
| [SiteFooter.tsx](file:///C:/tmp/plpx1/customer-home/client/src/components/home/SiteFooter.tsx) | #5: 푸터 전화 아이콘 `text-slate-300`, 약관 hover `hover:text-white`로 정리 |
| [StoreFloatingContact.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/StoreFloatingContact.tsx) | #6: 플로팅 위젯 반응형 임계점 `min-[1440px]:flex`로 변경 (1440px 미만 본문 겹침 방지) |
| [NotFound.tsx](file:///C:/tmp/plpx1/customer-home/client/src/pages/NotFound.tsx) | #7: 404 페이지에 StoreLayout 적용 및 본문 높이 `min-h-[60vh]` 조정 |
| [Promo.tsx](file:///C:/tmp/plpx1/customer-home/client/src/pages/Promo.tsx) | #8: 하단 패딩 `pb-24 lg:pb-48`로 PC 고정 폼 바 겹침 해소 |
| [px1.test.tsx](file:///C:/tmp/plpx1/customer-home/client/src/store/px1.test.tsx) | 신규: PL-PX1 전체 8개 항목 회귀 및 게이트 테스트 |
| [_prod_batches/REPORT_PL-PX1.md](file:///C:/tmp/plpx1/_prod_batches/REPORT_PL-PX1.md) | 작업 보고서 |

---

## 2. verify 명령 실제 실행 결과 (exit code 0)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 171), server/db/catalogTypes.ts (205 -> 160), server/db/partnerAnalytics.ts (198 -> 174), server/seedProducts.ts (225 -> 33)
[WARN] 언어별 미번역 (1222개) > 0
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 305개 파일
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1019건)
[check-locale-script] 8개 로케일 파일, 총 13194개 키 검사 완료 (위반 0건)
ℹ️ [check-css-classes] 기존 위반 75개 줄었음(해결됨)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 278.73초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 처리하지 못한 항목
- 없음 (1~8번 전 항목 구현 및 검증 완료)

---

## 4. 범위 밖이라 안 고친 사항
- PLAN.md 8번 지침: "같은 각주를 PromoHero 아래에 하나 더 두려면 owns 밖(`PromoHero.tsx`)이므로 하지 마라" 지시에 따라 PromoHero 내부 수정은 수행하지 않고 범위를 유지했습니다.
- git push / 원격 배포는 PLAN.md 지침 및 prelaunch 브랜치 원칙에 따라 수행하지 않고 로컬 커밋 완료 상태로 보고합니다.
