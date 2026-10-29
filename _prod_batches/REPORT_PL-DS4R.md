# REPORT_PL-DS4R

- **계약**: PL-DS4R (DS4 제어 레코드 `_ds/control` 생성 스크립트 작성, 주 저장소 Firestore)
- **수정/생성 파일 (owns 대조)**:
  - `customer-home/scripts/ds/seed-control.mjs`
  - `customer-home/scripts/ds/seed-control.test.mjs`
  - `_prod_batches/REPORT_PL-DS4R.md`
- **외부/운영 호출 배제**: 운영 Firestore 연결 및 `--apply` 실행 없음. 단위 테스트는 순수 가짜 저장소(Mock) 및 `planSeed`/`runSeed` 단언으로 수행.

---

## 1. vitest 시험 결과 (7개 통과)

```
Test Files  2 passed (2)
     Tests  19 passed (19)
  Duration  308ms

단일 시험 대상:
- scripts/ds/seed-control.test.mjs (7/7 PASS)
  - (a) both null -> action: create, record: DEFAULT, and parseControl(DEFAULT) is valid
  - (b) fsRaw null, pgRaw valid with primary firestore -> action: create, record deep equals pgRaw
  - (c) fsRaw already valid -> action: skip, writes 0
  - (d) fsRaw exists but invalid (parseControl null) -> action: abort with format reason
  - (e) pgRaw has primary supabase -> action: abort, writes 0
  - (f) runSeed fake reader/writer handling for preview and apply
  - (g) seed-control.mjs source file contains no '--project' string
- scripts/harness/ds/project-pinned.gate.test.mjs (12/12 PASS)
```

---

## 2. 미리보기 출력 예 (가짜/로컬 환경 DRY-RUN)

```
$ node --env-file=.env --env-file=.env.local --import tsx scripts/ds/seed-control.mjs
[시작] 프로젝트: coway-2026 | 모드: PREVIEW (미리보기)
[경고] PostgreSQL 메타 조회 실패 (무시하고 계속 진행): UNAVAILABLE: SUPABASE_DB_URL is not set
[미리보기] DRY-RUN 모드입니다. 생성 예정 레코드:
{
  "n": 1,
  "primary": "firestore",
  "open": true,
  "frozenAtUs": null,
  "protocol": 1,
  "rehearsal": null,
  "switching": false
}
```

---

## 3. verify (하네스 검증) 결과 요약 및 끝 30줄

- **실행 명령**: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- **결과**: 총 63개 게이트 중 62개 통과 / 1개 실패 (`audit(re2js)` - PL-DEP4 전담 항목만 남음, 계약 명시 조건 일치)

### 하네스 출력 끝 부분:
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
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 252.93초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 의존성 보안 감사 (npm audit high 0건): npm audit failed: # npm audit report

qs  6.7.0 - 6.16.0
Severity: moderate
qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS) - https://github.com/advisories/GHSA-6pq8-jhm2-2vcw
fix available via `npm audit fix`
node_modules/qs

re2js 
```

---

## 4. 인코딩 및 BOM 검사
- `seed-control.mjs`: BOM 없음, 한국어 정상 저장
- `seed-control.test.mjs`: BOM 없음
- `REPORT_PL-DS4R.md`: BOM 없음
