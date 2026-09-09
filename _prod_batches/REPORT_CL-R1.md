# CL-R1 완료 보고서 — 사장님 지시 3건 (단가표 제거 · 교육 FAQ 제거 · 로고 교체)

## 1. 수정 및 삭제 파일 목록 (`owns` 대조)

계획서 `PLAN.md`의 `owns`에 명시된 파일 범위 내에서만 수정/삭제/생성되었습니다.

| 파일 경로 | 작업 유형 | 라인 수 | `owns` 포함 여부 |
|---|---|---|---|
| `partners-recruiting/client/src/pages/Home.tsx` | 수정 | 418줄 | 포함 |
| `partners-recruiting/client/src/pages/Apply.tsx` | 수정 | 187줄 (≤ 200줄) | 포함 |
| `partners-recruiting/client/src/components/CommissionTable.tsx` | 삭제 | 0줄 (파일 삭제) | 포함 |
| `partners-recruiting/client/src/components/CommissionTable.css` | 삭제 | 0줄 (파일 삭제) | 포함 |
| `partners-recruiting/client/src/data/faqFallback.ts` | 수정 | 19줄 (≤ 200줄) | 포함 |
| `_prod_batches/REPORT_CL-R1.md` | 생성 | 본 보고서 | 포함 |

---

## 2. 항목별 구현 상세 (file:line)

### 1) 건당 지급 단가 표 제거
- `partners-recruiting/client/src/pages/Home.tsx:7`: `import { CommissionTable } from "@/components/CommissionTable";` 제거.
- `partners-recruiting/client/src/pages/Home.tsx:229-231`: `<ErrorBoundary><CommissionTable /></ErrorBoundary>` 블록 제거.
- `partners-recruiting/client/src/components/CommissionTable.tsx` 및 `partners-recruiting/client/src/components/CommissionTable.css`: 단독 소비처(`Home.tsx`) 제거에 따라 두 파일 모두 완전 삭제(`git rm`).
- `shared/commissionTable.ts` 및 서버 라우터(`server/routers.ts`, `server/db/settingsConfig.ts`)는 `owns` 밖이므로 손대지 않고 보존(`IncomeSimulator` 정상 작동).

### 2) 교육 FAQ 및 홈 법정필수교육 각주 제거
- `partners-recruiting/client/src/data/faqFallback.ts:8`: `defaultFaqCategories`에서 `"교육"` 제거 (`["전체", "지원", "활동", "보험", "직장인"]`).
- `partners-recruiting/client/src/data/faqFallback.ts:10`: `defaultFaqKeywords`에서 `"교육"` 제거 (`["지원 자격", "보험", "수수료", "직장인"]`).
- `partners-recruiting/client/src/data/faqFallback.ts:15`: `id: "training"` FAQ 항목 삭제 (기존 7개 중 1개 삭제되어 6개 유지).
- `partners-recruiting/client/src/pages/Home.tsx:207-209`: 3단계 활동 절차 카드 02("20분 모바일 수강") 내 `※ 이수 후 산업안전교육(120분), 정보보안교육(12분) 추가수강(법정필수교육)` 각주 `<span>` 블록만 외과적으로 제거. 카드 02 자체와 제목("간편한 3단계 활동 절차")은 그대로 유지.

### 3) 신청 페이지 상단 로고 교체
- `partners-recruiting/client/src/pages/Apply.tsx:143`: 타 앱 로고 참조(`/manus-storage/rental-guide-logo.webp`)를 공식 코웨이 원형 로고인 `/brand/coway-logo-circle-64.webp`로 교체.
- 레이아웃 시프트(CLS) 방지를 위해 `width={24} height={24}` 명시. `alt="코웨이"` 및 `className="coway-logo-mark"` 유지.
- `/manus-storage/rental-guide-logo.webp` 파일 자체는 `client/public/`이 `owns` 밖이므로 삭제하지 않고 보존.

---

## 3. 완료 조건 2 검증 출력 원문 (Break Condition & Code Verification)

```
1. CommissionTable in client/src count: 0
2. CommissionTable files exist: NONE
3. training in faqFallback.ts count: 0
4. "교육" in faqFallback.ts count: 0
5. 법정필수교육|산업안전교육 in Home.tsx count: 0
6. 3단계 in Home.tsx count: 1
7. 20분 모바일 수강 in Home.tsx count: 1
8. rental-guide-logo in Apply.tsx count: 0
9. coway-logo-circle in Apply.tsx count: 1
   -> <span className="coway-logo"><img src="/brand/coway-logo-circle-64.webp" alt="코웨이" className="coway-logo-mark" width={24} height={24} /><small>파트너스</small></span>
```

---

## 4. 완료 조건 3: 375px 모바일 실측 및 스크린샷

Playwright Chrome 브라우저(`viewport: 375x812`, `is_mobile=True`, `device_scale_factor=2`)를 통해 실측 및 화면 캡처를 수행했습니다.

### 실측 평가 결과 (DOM Evaluation)
- **`/` 단가표**: `commTableExists: false` (단가표 완전 미노출, `IncomeSimulator`와 `AssuranceBadges` 간 빈 공간이나 레이아웃 깨짐 없음).
- **`/` 3단계 절차**: `stepTitle: true`, `step2Card: true`, `step2Footnote: false` (카드 3장 유지, 02 카드 하단 산업안전교육/법정필수교육 각주만 제거됨).
- **`/` FAQ 섹션**: 카테고리 탭(`전체`, `지원`, `활동`, `보험`, `직장인`)에 `교육` 없음(`hasEduTab: false`), 추천 키워드에도 `#교육` 없음. 폴백 FAQ 6개 정상 렌더.
- **`/apply` 헤더 로고**: `logoFound: true`, `src: "/brand/coway-logo-circle-64.webp"`, `width: 24`, `height: 24`, `naturalWidth: 64`, `naturalHeight: 64`, `complete: true` (원형 코웨이 로고로 정상 로드 확인).

### 스크린샷 파일 경로
1. **3단계 절차 및 단가표 제거 위치**: `_prod_batches/R1/shot1-3steps-no-commission.png`
2. **FAQ 섹션 (교육 카테고리/키워드 제거)**: `_prod_batches/R1/shot2-faq-7items-no-edu.png`
3. **신청 페이지 상단 원형 로고**: `_prod_batches/R1/shot3-apply-coway-logo.png`

---

## 5. Frontmatter Verify 명령 7종 실제 실행 결과

| 순번 | 명령 | 종료 코드 | 마지막 요약 줄 |
|---|---|---|---|
| 1 | `npm run check` | `0` | `> tsc --noEmit` |
| 2 | `npm run check:assets` | `0` | `✅ [check-assets] All public images are within the 200KB limit.` |
| 3 | `npm run check:fake-fallback` | `0` | `✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.` |
| 4 | `npm run check:i18n` | `0` | `✅ [check-i18n] 모든 다국어 검사 통과` |
| 5 | `npx vitest run` | `0` | `Test Files  47 passed (47) / Tests  211 passed (211)` |
| 6 | `npx tsc --noEmit` | `0` | `0 errors (exit code 0)` |
| 7 | `npx vite build` | `0` | `✓ 2497 modules transformed. / ✓ built in 5.04s` |

---

## 6. `owns` 밖 파일 관련 참고 사항

### 1) `rental-guide-logo` 참조 현황
- `client/src` 내 소스코드에서는 `Apply.tsx` 1건 외에 다른 참조가 없었으며, 이번 변경으로 전면 제거되었습니다 (`grep` 결과 0건).
- 저장소 내 과거 배치 기획서/보고서 아카이브 문서 및 `.handoff-snapshot.json`에 텍스트로 남아있으나, 이는 실행 소스코드가 아닙니다.

### 2) `owns` 밖 교육 문구 파일 목록
계획서에 명시된 바와 같이 아래 파일들은 `owns` 밖이므로 계약을 준수하여 수정하지 않았습니다:
- `partners-recruiting/client/src/pages/PartnerTools.tsx`: 파트너 온보딩 퀘스트 및 활동 도구 안내 문구(`online training`, `Learning hub`, `Events & training` 등)
- `partners-recruiting/client/src/pages/CustomerPortal.tsx`: 고객 포털 상태 확인 단계
- `partners-recruiting/client/src/pages/CampaignLanding.tsx`: 캠페인 랜딩 설명 문구

### 3) FAQ 폴백 개수 정정 사항
- 계획서 본문 55행에 "FAQ 8개가 이 파일 목록과 정확히 일치한다 -> 지우면 7개"로 기재되어 있었으나, 실제 코드베이스 원본(`9b6a74d`) `faqFallback.ts`의 `fallbackFaqs` 항목은 애초에 총 7개였습니다.
- 본 작업에서는 계약대로 `id: "training"` 1건만 정확히 삭제하였으므로, 최종 폴백 항목은 6개입니다.

---

## 7. 미처리 항목

- 없음 (지시된 3건 모두 계획서 및 계약 규격대로 완벽하게 이행 완료).
