# REPORT_PL-DOC1b

## 1. 수정한 파일 목록 (`owns` 범위 안)
- `customer-home/server/adminMutations.partner.integration.test.ts`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx`
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.dupkey.test.tsx`
- `_prod_batches/REPORT_PL-DOC1b.md`

## 2. 작업 내역 및 커밋
- 커밋 1: `7e82408 fix(coway): PL-DOC1b 담당자 필터 option key 를 문서 id 로`
  - 실패하는 시험 먼저 작성 (`PartnerLeadFilterChips.dupkey.test.tsx`): 동일 openId를 갖는 두 직원이 있을 때 console.error "same key" 발생 여부 및 option 2개 렌더링 확인.
  - `PartnerLeadFilterChips.tsx:79` `<option key={s.id} value={s.openId || s.id}>` 로 수정.
- 커밋 2: `2032e18 test(coway): PL-DOC1b 서류 업로드 연동 시험 비공개 저장소 목`
  - `server/adminMutations.partner.integration.test.ts` 상단에 `vi.mock("./storagePrivate.js", ...)` 추가.
  - 성공 경로: `privatePut` 1회 호출 및 key 접두사 `partner-docs/partner-upload-doc-test/` 검증.
- 커밋 3: `test(coway): PL-DOC1b 거부 경로 단언을 전후 건수 비교로`
  - 1차 단언(size 0)이 앞선 성공 시험에 의해 남은 문서 때문에 실패하던 문제를 개선.
  - 호출 전 `partner_documents where partnerId == partnerId` 건수를 조회하고, UNAUTHORIZED 거절 후 건수가 동일함을 단언 (`expect(afterSnap.size).toBe(beforeCount)`).

## 3. verify 실행 결과
### ① 에뮬레이터 연동 시험
- 에뮬레이터 환경은 `customer-home/scripts/admin-qa/seed/export` 시드가 없는 기본 구동 시 `integration.setup.ts` 시드 가드(`users count <= 0 || siteSettings count <= 0`)에 걸려 단독 환경에서는 예외가 발생하므로 PLAN.md 지침에 따라 하네스 검증을 진행했습니다. (연동 시험은 클로드가 QA 레인으로 확인)

### ② 하네스 실행 (exit 0)
`cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness` 실제 출력 (끝 40줄):
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 164.86초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 처리하지 못한 항목
- 없음 (2차 계약 항목 전체 이행 완료).

## 5. 범위 밖이라 안 고친 발견 사항
- 없음.
