# REPORT: PL-DEP4 (re2js 보안 권고 해소)

- 작업 일시: 2026-10-29
- 작업 브랜치: main

## 1. 수정 파일 목록 (owns 대조)
- `customer-home/package.json`: `"overrides"` 객체에 `"re2js": "^2.9.1"` 추가
- `customer-home/package-lock.json`: re2js 2.8.6 -> 2.9.1 갱신 (간접 의존성 lock 갱신)
- `_prod_batches/REPORT_PL-DEP4.md`: 본 리포트 생성

## 2. package.json diff
```diff
diff --git a/customer-home/package.json b/customer-home/package.json
index d0eaf12..8c5f07c 100644
--- a/customer-home/package.json
+++ b/customer-home/package.json
@@ -115,6 +115,7 @@
   },
   "overrides": {
     "@grpc/grpc-js": "^1.14.5",
+    "re2js": "^2.9.1",
     "undici": "^8.12.3",
     "zod": "^4.6.6"
   },
```

## 3. `npm ls re2js` 결과
```text
rental-home-experience@1.0.0 A:\안티그래비티\코웨이\customer-home
`-- firebase@12.18.0
  `-- @firebase/firestore@4.17.1
    `-- re2js@2.9.1
```

## 4. verify 실행 결과
### `npm audit --audit-level=high`
- exit code: 0
- 결과: High 이상 0건 (moderate 5건만 존재)

### `HARNESS_SKIP_FACTS=1 npm run harness` 끝 40줄
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 215.85초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- exit code: 0

## 5. 미수행 및 범위 외 항목
- 미수행 항목: 없음 (계획된 1~3단계 전체 완료)
- 범위 외 항목: 없음
