# HOTFIX13-B: 상담 기록 CSV 내보내기 (사장 이상, 감사·레이트리밋) 보고서

## 1. 개요 및 구현 내역

사장님 결정(2026-09-07)에 따른 5년 보존 상담 기록의 CSV 내보내기 기능 구현 완료:
- **`customer-home/server/routers/consultationsExport.ts`**:
  - `exportCsv: presidentProcedure`로 권한 격리 (팀장·상담원 403 FORBIDDEN).
  - 레이트리밋: 사용자당 1시간 10회 제한 (`assertRateLimit("consultations:export_csv:${actorId}", { maxRequests: 10, windowMs: 60 * 60 * 1000 })`).
  - UTF-8 BOM (`\uFEFF`) 적용 및 표준 열 구조:
    `접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액`
  - **주민등록번호 부재 원칙**: 주민번호 또는 외국인등록번호 등 민감식별정보는 어떤 경우에도 CSV 열에 포함되지 않음.
  - 마스킹: `includeContact=false` 시 `maskPhoneNumber(phone)` 적용 (`010-****-5678`). `includeContact=true` 시에만 복호화/실번호 포함.
  - WORM 감사로그: `consultations.export_csv` 액션으로 행 수(`rowCount`), 필터 조건(`filters`), 연락처 포함 여부(`includeContact`) 기록.
  - 비용 가드: Firestore `limit(1000)` 바운딩 적용.
- **`customer-home/server/routers.ts`**:
  - `consultationsExport: consultationsExportRouter` 라우터 등록 완료 (85줄, 200줄 룰 준수).
- **`customer-home/client/src/components/admin/AdminInboxExportButton.tsx`**:
  - `president` 및 `super_admin` 역할에만 "CSV 내보내기" 버튼 노출. 팀장 및 상담원에게는 완전 미노출(클라이언트 은닉 + 서버 403 이중 방어).
  - 모달 다이얼로그: 기간(시작일/종료일), 상태 필터, 연락처 마스킹 해제 체크박스 제공.
  - 다운로드 시 브라우저 Blob 기반 안전 다운로드 수행.
  - 100% i18n 다국어 키 체계 적용 및 안전한 옵셔널 체이닝.
- **`customer-home/client/src/pages/AdminInbox.tsx`**:
  - 상단 필터 및 스코프 액션 바에 `AdminInboxExportButton` 마운트 (193줄, 200줄 룰 준수).
- **8개 로케일 실번역 (`locales/*.json`)**:
  - `ko`, `en`, `ja`, `zh`, `id`, `ms`, `th`, `vi` 전체에 누락 없이 정확한 번역 추가.
- **단위 및 통합 테스트**:
  - `consultationsExport.test.ts`: 팀장/상담원 403 검증, 사장 200 + BOM + 헤더 검증 + 주민번호 부재 검증 + 연락처 마스킹/해제 검증 + 감사로그 검증 + 레이트리밋 초과 차단 검증.
  - `AdminInboxExportButton.test.tsx`: 역할별 버튼 노출/미노출 및 모달 상호작용 검증.

---

## 2. 모바일 (375px) 스크린샷 검증

- **사장님(president) 뷰**: "CSV 내보내기" 버튼 정상 노출
  ![사장님 뷰](screenshot-president-375.png)

- **지점장/팀장(manager) 뷰**: "CSV 내보내기" 버튼 완전 미노출 (보안 격리)
  ![팀장 뷰](screenshot-manager-375.png)

---

## 3. 검증 명령어 및 실행 결과 (Verify Commands & Raw Outputs)

### (1) `node scripts/check-artifacts.mjs HOTFIX13-B`
```
✅ [check-artifacts] Batch HOTFIX13-B: PASS (4 files, 5 greps, 0 wired, 1 minCounts)
```

### (2) `npx vitest run server/consultationsExport.test.ts`
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/consultationsExport.test.ts (6 tests) 1329ms
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > 팀장(manager) 호출 시 403 FORBIDDEN 에러가 발생한다
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > 상담원(agent) 호출 시 403 FORBIDDEN 에러가 발생한다
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > 사장(president) 호출 시 200 + UTF-8 BOM + 헤더 검사 + 주민번호 열 부재 확인
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > includeContact=true 호출 시 마스킹 해제된 연락처가 출력되고 감사로그에 반영된다
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > 상태 및 기간 필터링이 정상 적용된다
   ✓ HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기) > 1시간 내 10회 초과 요청 시 레이트리밋 에러가 발생한다

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  03:06:29
   Duration  4.70s
```

### (3) `npm run build`
```
✓ built in 6.23s
  dist\server\index.js  854.4kb
Done in 41ms
[copy-dist] Mirrored local dist/public to local dist
```

### (4) `npm run harness`
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 44.74초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
