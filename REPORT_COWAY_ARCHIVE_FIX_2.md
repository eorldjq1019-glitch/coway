# REPORT_COWAY_ARCHIVE_FIX_2 — 이관 무결성 2차 (astra 반려 4건 완결)

## 1. 수정 파일 목록 (`owns` 대조)

PLAN.md `owns` 계약 명단:
- `customer-home/server/db/auditLogArchive.ts` (수정 완료 - P1, P2-4, P2-3, P2-2 구현)
- `customer-home/server/auditLogArchive.test.ts` (수정 완료 - test (e) 갱신 및 FIX2 신규 4개 테스트 추가)
- `customer-home/server/retention.test.ts` (수정 완료 - pending planned 스키마 반영)
- `REPORT_COWAY_ARCHIVE_FIX_2.md` (본 보고서 작성)

`owns` 범위 외 수정 파일: **0건** (엄격 준수)

---

## 2. P1 및 P2 4건 핵심 수정 내역

1. **P1 — Timestamp 판별은 `instanceof Timestamp`만 적용**
   - `sortKeys`에서 `typeof val.toDate === "function"` 및 `"_seconds" in val && "_nanoseconds" in val` 덕타이핑 분기 전면 삭제.
   - `val instanceof Timestamp`만 `{ _ts: { nanos: Number(val.nanoseconds), seconds: Number(val.seconds) } }`로 정규화.
   - 일반 객체(예: `{ beforeJson: { _seconds: 1, _nanoseconds: 2, amount: 100 } }`)는 모든 키를 정렬하여 원본 필드를 100% 보존.
   - `_seconds`, `toDate` 키워드는 `auditLogArchive.ts` 파일 전체에서 0건.

2. **P2-4 — read-back 1차 관문으로 바이트 전체 SHA-256 해시 검증**
   - read-back 본문 `text`를 split/trim하기 전에 `sha256Hex(text) !== sha256Hex(payload)` 비교를 선행.
   - 개행 제거/바이트 변조 시 줄 단위 파싱 전에 즉각 `roundValid = false` 처리 및 삭제 차단.
   - `objectSha256s`에 기록되는 해시와 실제 스토리지 보관 객체 바이트의 일치 무결성 보장.

3. **P2-3 — pending 레코드는 확정 전 값 배제**
   - `retention_runs` 최초 등록 시 `deleted`, `archived`, `processedCount` 필드 제거.
   - `planned: snap.docs.length`만 기록하여 삭제 전 허위 건수 기록 원천 차단.
   - `batch.commit()` 성공 후 `updateRun("done")`에서 `deleted/archived/processedCount` 확정 갱신.
   - `batch.commit()` 실패 시 `safeUpdate("delete_failed", { deleted: 0 })` 기록.

4. **P2-2 — 삭제 커밋과 완료 기록 예외 분리**
   - `batch.commit()` 성공 후 `updateRun("done")` 실패 시, 예외를 던지지 않고 `console.error`로 기록(이미 원본은 안전하게 삭제되었으므로 삭제 성공으로 인정 및 `deleted: 1` 정상 반환).
   - `delete_failed` 상태로 둔갑하지 않도록 예외 경로를 완전히 분리.

---

## 3. grep 검증 원문 (`_seconds` / `toDate` 0건)

명령:
```powershell
grep -n "instanceof Timestamp\|_seconds\|toDate" customer-home/server/db/auditLogArchive.ts
```

실행 결과:
```
32:    if (val instanceof Timestamp) {
```
(`_seconds` 0건, `toDate` 0건, `instanceof Timestamp`만 1건 존재 확인)

---

## 4. 새 테스트 4개 실행 결과 (원문)

명령:
```powershell
cd customer-home && npx vitest run server/auditLogArchive.test.ts -t "FIX2" --reporter=verbose
```

실행 결과 (exit code 0):
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > FIX2-1 (P1) 일반 객체의 _seconds/_nanoseconds 키 보존 및 read-back 변조 시 삭제 0
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > FIX2-2 (P2-4) read-back이 마지막 개행만 제거해 돌려주면 전체 해시 불일치로 삭제 0·skipped
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > FIX2-3 (P2-3) pending 레코드에는 확정 전 deleted·archived·processedCount 부재 단언 및 planned 단언
 ✓ server/auditLogArchive.test.ts > auditLogArchive: Cold Storage Migration to R2 Tests > FIX2-4 (P2-2) batch commit 성공 + update('done') 실패 시 성공 반환(deleted 1), delete_failed 미호출, console.error 1회

 Test Files  1 passed (1)
      Tests  4 passed | 10 skipped (14)
   Start at  23:38:03
   Duration  1.27s (transform 104ms, setup 19ms, collect 607ms, tests 20ms, environment 0ms, prepare 296ms)
```

---

## 5. 하네스 전체 검증 결과 (`verify: cd customer-home && npm run harness`)

명령:
```powershell
cd customer-home && npm run harness
```

실행 결과 (exit code 0):
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 71.35초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. git diff --stat 원문

명령:
```powershell
git diff --stat customer-home/server/
```

실행 결과:
```
 customer-home/server/auditLogArchive.test.ts | 284 +++++++++++++++++++++++++--
 customer-home/server/db/auditLogArchive.ts   | 156 +++++++++------
 customer-home/server/retention.test.ts       |   7 +-
 3 files changed, 359 insertions(+), 88 deletions(-)
```

---

## 7. 처리하지 못한 항목 및 특이사항

- 미처리 항목: **없음 (모든 항목 100% 완결)**
- 발견 사항: `auditLogArchive.ts` 최종 187줄로 200줄 단일 책임 원칙 래칫 게이트 완벽 충족.
- 원격 push 및 커밋: 사용자 지침에 따라 일체 수행하지 않고 Claude 검수 대기 상태 유지.
