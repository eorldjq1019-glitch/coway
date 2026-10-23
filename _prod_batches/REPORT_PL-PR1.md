# PL-PR1 작업 완료 보고서 (REPORT)

## 1. 개요 및 계약 이행 내역
- **계약 ID**: PL-PR1
- **목적**: 사장님 10-23 승인("ㅇㅇ") 불필요 기능 정리 A·D·E
  - **A**: 제품 편집에서 고객 사이트가 더 이상 쓰지 않는 칸 숨김(AI 공간 합성 버튼·추천 주거 형태 체크박스·대표 배지·제품 크기 mm·9년 약정). `SHOW_LEGACY_PRODUCT_FIELDS = false` 상수로 감싸고 기존 저장 값은 무손실 보존.
  - **D**: 간단 요금 칸을 3·5·6·7년으로 개편(`plan6` 추가, `rentalPlans["6년"]`), 기존 9년 약정 값 유지 보존, 팀장(canEditPrice=false) 저장 시 기존 가격 보존.
  - **E**: 본사 실적표 대사(`matchHq`) 완료 후 대표·개발자 권한 화면에 '이 달 정산 확정' 버튼(`partnerSettlement.confirmHq`) 제공, idempotencyKey 재시도 시 고정 보장.

---

## 2. 수정한 파일 목록 (owns 대조)

| 파일 경로 | owns 여부 | 상태/줄 수 | 작업 내용 |
|---|---|---|---|
| `customer-home/client/src/components/admin/AdminProductFormBasic.tsx` | ✅ owns 포함 | 192줄 (<=200) | `SHOW_LEGACY_PRODUCT_FIELDS = false` 적용하여 배지·주거형태·크기·AI공간합성 숨김 |
| `customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx` | ✅ owns 포함 | 149줄 (<=200) | 간단 요금 칸 3·5·6·7년으로 변경 (9년 숨김) |
| `customer-home/client/src/components/admin/AdminProductForm.tsx` | ✅ owns 포함 | 179줄 (<=200) | `plan6` 상태 및 `initialProduct.rentalPlans["6년"]` 매핑 |
| `customer-home/client/src/components/admin/AdminProductFormTypes.ts` | ✅ owns 포함 | 121줄 (<=200) | `plan6: number \| ""` 타입 및 `DEFAULT_FORM` 추가 |
| `customer-home/client/src/components/admin/useProductSave.ts` | ✅ owns 포함 | 191줄 (<=200) | `plan6`을 `rentalPlans["6년"]`로 빌드 및 9년 보존 |
| `customer-home/client/src/components/admin/AdminProductForm.pr1.test.tsx` | ✅ owns 포함 (신규) | 131줄 (<=200) | 6년 요금, 9년/배지/치수 보존, 팀장 보존, 숨긴 칸 4종 미렌더 시험 4종 통과 |
| `customer-home/client/src/components/admin/HqSettlementUpload.tsx` | ✅ owns 포함 | 189줄 (<=200) | `matchResult` 시 확정 버튼 연동 및 200줄 준수 |
| `customer-home/client/src/components/admin/HqConfirmButton.tsx` | ✅ owns 허용 (신규 분리) | 65줄 (<=200) | 200줄 규칙 준수를 위해 신규 파일 분리, 권한/확인/멱등키 처리 |
| `customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx` | ✅ owns 포함 (신규) | 106줄 (<=200) | 권한별 버튼 노출, confirm 취소, confirm 실행 및 idempotencyKey 동일성 시험 4종 통과 |
| `customer-home/client/src/lib/productFormPayload.test.ts` | ✅ owns 확인 | 152줄 (<=200) | 기존 payload 빌드 시험 6종 전체 통과 |
| `customer-home/client/src/lib/adminHelp/screens/showroom.ts` | ✅ owns 확인 | 51줄 (<=200) | '/products' 도움말 문구 점검 (숨긴 칸 언급 없음 확인) |
| `_prod_batches/REPORT_PL-PR1.md` | ✅ owns 포함 (신규) | 본 문서 | 작업 완료 보고서 |

---

## 3. 커밋 이력
1. `33973d6`: `feat(coway): PL-PR1-1 약정 요금 칸 3·5·6·7년 지원 및 기존 9년 요금 보존`
2. `ef66cc7`: `feat(coway): PL-PR1-2 본사 실적표 대사 확정(confirmHq) 버튼 및 권한 제어 UI 구현`
3. `8471863`: `feat(coway): PL-PR1-3 제품 편집 안 쓰는 칸(배지·주거 형태·크기·공간합성) 숨김 및 기본 태그 빈 배열 처리`

---

## 4. verify 실행 결과 (하네스 출력)

실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
하네스 종합: 총 63개 게이트 중 62개 통과

원문 끝 40줄:
```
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
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 341.64초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 실패 시험 (1개): client/src/components/admin/AdminProductFormBasic.test.tsx
```

---

## 5. 범위 밖이라 수정하지 않은 발견 사항 (계약 준수)
- **`customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx` (owns 밖)**:
  - 계약 1번(숨김 A)에 따라 `AdminProductFormBasic.tsx`에서 AI 공간 합성 스튜디오 열기 버튼과 모달을 숨겼으나(`SHOW_LEGACY_PRODUCT_FIELDS = false`), 과거 테스트 파일 `AdminProductFormBasic.test.tsx`의 2·3·4번 테스트 케이스가 해당 버튼과 모달이 화면에 렌더되는 것을 직접 단언하고 있습니다.
  - 해당 파일은 PLAN.md의 `owns` 목록에 포함되어 있지 않으므로 계약 규칙에 따라 수정하지 않고 보존하였습니다. (향후 계약에서 `AdminProductFormBasic.test.tsx`의 렌더 단언을 `SHOW_LEGACY_PRODUCT_FIELDS`에 맞추거나 정리 필요)
- **대사 확정 안내 도움말 화면**:
  - `/partner-hub` 등 대사 화면과 관련된 도움말(`client/src/lib/adminHelp/screens/partners.ts`)은 이번 `owns` 밖이므로 수정하지 않고 보고에 기록합니다.
