# REPORT_COWAY_ARCHIVE_FIX_4.md

> PLAN.md `intent`: 감사로그 R2 이관(ed9fabf) opus 승인 시 남긴 P2 3건 + P3 1건

---

## 1. 수정 파일 목록 (owns 대조)

| 파일 | 상태 | owns 범위 |
|------|------|-----------|
| `customer-home/server/db/auditLogArchive.ts` | M (수정) | ✅ |
| `customer-home/server/auditLogArchive.fix2.test.ts` | M (수정) | ✅ |
| `customer-home/server/auditLogArchive.fix4.test.ts` | ?? (신규) | ✅ |
| `REPORT_COWAY_ARCHIVE_FIX_4.md` | ?? (신규) | ✅ |

owns 밖 수정 없음.

---

## 2. verify 실제 실행 결과

```
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: ...
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, ...)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 72.86초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

**exit code: 0** ✅

---

## 3. 새 테스트 5개 결과 (auditLogArchive.fix4.test.ts)

```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/auditLogArchive.fix4.test.ts > auditLogArchive: fix4 — opus P2 3건
     > FIX4-1 혼합 라운드(성공1·skip1) → 요약 status:partial, deleted:1, skipped:1
 ✓ server/auditLogArchive.fix4.test.ts > auditLogArchive: fix4 — opus P2 3건
     > FIX4-2 transformToByteArray 목 → 삭제 1
 ✓ server/auditLogArchive.fix4.test.ts > auditLogArchive: fix4 — opus P2 3건
     > FIX4-3 Node Readable 목(Readable.from) → 삭제 1
 ✓ server/auditLogArchive.fix4.test.ts > auditLogArchive: fix4 — opus P2 3건
     > FIX4-4 transformToString 전용 목 → skipped (삭제 0, 바이트 손실 경로 제거 확인)
 ✓ server/auditLogArchive.fix4.test.ts > auditLogArchive: fix4 — opus P2 3건
     > FIX4-5 pending add() 실패 → 함수 reject, batchDelete·batchCommit 호출 0

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Duration  1.30s
```

---

## 4. grep -n transformToString customer-home/server/db/auditLogArchive.ts

```
(no output — grep exit code 1, 매치 없음)
```

**transformToString 0건 확인** ✅

---

## 5. git diff --stat

```
 customer-home/server/auditLogArchive.fix2.test.ts |  12 +-
 customer-home/server/db/auditLogArchive.ts        |  36 +-
 (신규 untracked) customer-home/server/auditLogArchive.fix4.test.ts
```

---

## 6. 구현 항목별 결과

### 항목 1: 요약 레코드 무조건 기록 + partial 상태 ✅
- `if (totalDeleted === 0)` 가드 제거
- `summaryStatus` = `partial | skipped | done_summary | empty` 로직으로 대체
- 루프 후 항상 `retention_runs.add(summaryRecord)` 실행

### 항목 2: transformToString 분기 삭제 ✅
- `streamToBuffer` 에서 `transformToString` 분기 완전 제거
- 지원 경로: `null → alloc(0)`, `Buffer → 그대로`, `string → Buffer.from`, `Uint8Array → Buffer.from`, `transformToByteArray → Buffer.from(await …)`, `on 함수(Readable) → chunk concat`, `그 외 → throw unsupported`
- FIX4-4 테스트: transformToString 전용 목 → throw → catch → skipped

### 항목 3: pending add() 실패 테스트 ✅
- FIX4-5: `mockAdd.mockRejectedValueOnce(new Error("pending fail"))` → 함수 reject, batchDelete·batchCommit 0

### 항목 4: 죽은 변수 committed 제거 ✅
- `let committed = false;` 와 `committed = true;` 두 줄 삭제

---

## 7. fix2.test.ts 기존 테스트 영향 대응 (owns 범위 수정)

요약 레코드가 항상 추가되면서 기존 fix2 테스트 2건이 영향받았음:

| 테스트 | 원인 | 수정 내용 |
|--------|------|----------|
| `A-4-(d)` callOrder 단언 | 요약 add()가 `"add:done_summary"` 추가 | 기대값에 `"add:done_summary"` 포함 |
| `FIX2-3` pendingRecord 단언 | mockAdd가 두 번 호출(pending+summary) 됨 | addCallCount 변수로 첫 번째만 캡처 |

수정 후 fix2 10개 + fix4 5개 = **15개 전부 통과**.

---

## 8. 못 한 항목

없음. 계획서 4개 항목 전부 완료.

## 9. 범위 밖이라 안 고친 발견 사항

없음.
