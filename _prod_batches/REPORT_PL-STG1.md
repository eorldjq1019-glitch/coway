# PL-STG1 작업 완료 보고서

## 1. 수정 및 생성 파일 목록 (owns 대조)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/stg1.approvedRow.test.tsx` (신규)
- `_prod_batches/REPORT_PL-STG1.md` (신규)

## 2. 바꾼 줄 (PartnerLeadRow.tsx diff)
```diff
@@ -105,24 +105,26 @@ export const PartnerLeadRow: React.FC<PartnerLeadRowProps> = ({
             승인 완료
           </span>
         )}
-        <select
-          value={lead.status}
-          onClick={(e) => e.stopPropagation()}
-          onChange={(e) => onStatusChange(lead.id, e.target.value)}
-          disabled={disabled}
-          aria-label={`${lead.name} 신청 상태`}
-        >
-          {isCustomStatus && (
-            <option value={lead.status} disabled>
-              {getPartnerStatusLabel(lead.status)}
-            </option>
-          )}
-          {ROW_LEAD_STATUSES.map((st) => (
-            <option key={st} value={st}>
-              {getPartnerStatusLabel(st)}
-            </option>
-          ))}
-        </select>
+        {lead.partnerApprovalStatus !== "approved" && (
+          <select
+            value={lead.status}
+            onClick={(e) => e.stopPropagation()}
+            onChange={(e) => onStatusChange(lead.id, e.target.value)}
+            disabled={disabled}
+            aria-label={`${lead.name} 신청 상태`}
+          >
+            {isCustomStatus && (
+              <option value={lead.status} disabled>
+                {getPartnerStatusLabel(lead.status)}
+              </option>
+            )}
+            {ROW_LEAD_STATUSES.map((st) => (
+              <option key={st} value={st}>
+                {getPartnerStatusLabel(st)}
+              </option>
+            ))}
+          </select>
+        )}
       </div>
     </article>
   );
```

## 3. 시험 3개 결과 (vitest)
```
 RUN  v4.1.11 C:/tmp/stg1025/customer-home

 Test Files  3 passed (3)
      Tests  8 passed (8)
   Start at  18:06:41
   Duration  1.64s (transform 371ms, setup 91ms, import 1.22s, tests 393ms, environment 1.77s)
```
- `stg1.approvedRow.test.tsx` (3 tests passed)
  - (a) partnerApprovalStatus: 'approved', status: 'new' → 선택칸 숨김, '승인 완료' 표시
  - (b) partnerApprovalStatus: 'pending', status: 'new' → 선택칸 노출, option 5개
  - (c) partnerApprovalStatus: 'rejected', status: 'closed' → 선택칸 노출
- `sj3.test.tsx` (4 tests passed)
- `PartnerLeadRow.statusChoices.test.ts` (1 test passed)

## 4. verify 결과 (HARNESS_SKIP_FACTS=1 npm run harness)
Exit Code: 0
끝 30줄 출력:
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 192.36초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
