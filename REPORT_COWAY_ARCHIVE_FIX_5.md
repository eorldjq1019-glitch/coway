# REPORT_COWAY_ARCHIVE_FIX_5

**작업 일자**: 2026-09-14  
**PLAN**: PLAN.md (COWAY-ARCHIVE-FIX-5 — 요약 기록 실패 격리)  
**attempt**: 1

---

## 1. wc -l (두 파일 줄 수)

```
customer-home/server/db/auditLogArchive.ts  :  195 lines  (≤200 ✅)
customer-home/server/auditLogArchive.fix4.test.ts  :  185 lines  (≤200 ✅)
```

---

## 2. git diff --stat (working tree)

```
 .handoff-snapshot.json                            | 17842 +++++++++++---------
 PLAN.md                                           |   145 +-
 _prod_batches/N2-push-main/PLAN.md                |   124 +-
 _prod_batches/N2-push-main/agy_stdout.txt         |   112 +-
 _prod_batches/P1/agy_stdout.txt                   |   106 +-
 _prod_batches/coway_plans/CL-P1_PLAN.md           |    26 +-
 customer-home/server/auditLogArchive.fix2.test.ts |    12 +-
 customer-home/server/db/auditLogArchive.ts        |    30 +-
 8 files changed, 10102 insertions(+), 8295 deletions(-)
```

*(target 파일 2개: `auditLogArchive.ts` +30/-30, `auditLogArchive.fix4.test.ts` +27 줄)*

---

## 3. vitest 출력 (harness 내 포함)

harness `npm run harness` 실행 결과 (76.08초):

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), ...
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 76.08초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

**exit code: 0** ✅

---

## 4. 수정 파일 목록 (owns 범위 대조)

| 파일 | owns 범위 | 변경 내용 |
|------|-----------|-----------|
| `customer-home/server/db/auditLogArchive.ts` | ✅ owns 내 | 요약 `add()` `.catch()` 래핑 + `scope: "summary"` 추가 (195줄) |
| `customer-home/server/auditLogArchive.fix4.test.ts` | ✅ owns 내 | FIX5-1 테스트 추가 (185줄) |
| `REPORT_COWAY_ARCHIVE_FIX_5.md` | ✅ owns 내 | 본 파일 |

---

## 5. 못 한 항목 / 범위 밖 발견 사항

- 없음. PLAN.md 전 항목 완료.
- `owns` 밖 파일 수정 없음.
- 커밋·push 없음.

---

## 6. 핵심 변경 요약

**`auditLogArchive.ts` 변경 (lines 188-193)**:
```typescript
// BEFORE: await로 직접 호출 — 요약 write 실패 시 함수 전체 reject
await firestore.collection("retention_runs").add({
  runAt: Timestamp.now(), type: "audit_logs_archive", status: summaryStatus,
  ...
});

// AFTER: .catch()로 격리 — scope:"summary" 추가, 실패해도 함수 정상 반환
await firestore.collection("retention_runs").add({
  scope: "summary", runAt: Timestamp.now(), ...
}).catch((e) => console.error("[auditLogArchive] 요약 기록 실패(원본은 삭제됨)", e));
```

**`auditLogArchive.fix4.test.ts` 추가 (FIX5-1)**:
- 1차 `add()` (pending 레코드) → 성공
- `batch.commit()` → 성공 (삭제 완료)
- 2차 `add()` (summary) → `mockRejectedValueOnce(new Error("summary write failed"))`
- 검증: `res.deleted === 1`, `console.error` 1회, `batch.commit` 1회
