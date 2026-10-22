# PL-OW1b 작업 완료 보고서 (REPORT)

## 1. 항목별 판정
- **① 시험 카운터 의도 정합 (PL-OW1b-1)**: **PASS**
  - `leadReapply.core.test.ts`의 `calls.lookups`는 배정 조회(출근자/직원 등)를 세기 위한 카운터이나, OW1에서 신청 시 잠금 요일을 확인하기 위해 `siteSettings` 조회를 수행하면서 1회 카운트되어 테스트가 실패하던 현상 해결.
  - 목 `query().get` 제외 조건에 `col !== "siteSettings"`를 추가(`col !== "trackingEvents" && col !== "siteSettings"`).
  - 기존 단언 값(`toBe(0)`) 보존 및 108줄 유지.
  - `idempotency.test.ts`는 이미 `AGENT_ATTENDANCES`, `USERS`만을 명시적으로 세고 있어 추가 수정 없이 4건 전건 통과.
  - 커밋: `c45dd3d fix(coway): PL-OW1b-1 exclude siteSettings from lookup counter in leadReapply test`

- **② 설정 저장 원자화 (PL-OW1b-2)**: **PASS**
  - `updatePartnerSiteSettings`의 기존 `Promise.all` 개별 쓰기 방식을 `firestore.batch()` 단일 원자적 배치 쓰기로 전환.
  - `partnerUpsertSetting`과 동일한 `{ settingKey, settingValue, updatedAt }` 필드 구조 및 `{ merge: true }` 적용.
  - `evidenceNote` 삭제는 기존과 동일하게 batch 외부에 try/catch 형태로 보존(삭제 실패가 설정 저장 전체를 롤백시키지 않도록 격리).
  - `partnerOps.m4.test.ts`의 목 firestore에 `batch` 지원 추가하여 기존 8건 단언 유지 및 전건 통과.
  - 새 단위 시험 `customer-home/server/partnerSettings.atomic.test.ts` 작성:
    - batch commit 실패 시 throw 및 어떤 설정 문서도 변경되지 않음 검증
    - 정상 시 입력 키 문서 모두 갱신 및 입력에 없는 키(heroHeadline 등) 미변경 검증
  - 커밋: `7462144 fix(coway): PL-OW1b-2 atomic batch update for partner site settings`

- **③ 잠금 요일 조회 실패 시 신청 허용 (PL-OW1b-3)**: **PASS**
  - `partners-recruiting/server/applyDayLock.ts`의 `assertApplyDayOpen` 내 `getSetting("applyLockedWeekdays")` 호출을 try/catch로 감싸고, 실패 시 `await captureServerError(err, { stage: "applyDayLock.read" })` 호출 후 정상 반환(신청 통과).
  - `server/applyDayLock.test.ts`에 시험 추가 (총 110줄, 기존 117줄 대비 줄 수 감소 준수):
    - getSetting reject 시 통과 및 captureServerError 호출 검증
    - getSetting 지연(timeout) 후 reject 시 정상 통과 검증
  - 커밋: `557ad22 fix(coway): PL-OW1b-3 allow consultation apply when applyLockedWeekdays lookup fails`

- **④ 쓰기 원장 갱신 (PL-OW1b-4)**: **PASS**
  - `customer-home/docs/design/dual-store/public-writes.json` 무결성 확인 후 `node scripts/ds/scan-public-writes.mjs --write` 실행하여 `applyDayLock` 경로의 `captureServerError` 호출 반영.
  - 커밋: `3c5a747 fix(coway): PL-OW1b-4 rescan public writes for captureServerError in applyDayLock`

---

## 2. 수정한 파일 목록 (owns 대조)
| 파일 경로 | owns 포함 여부 | 줄 수 (<=200) | 비고 |
|---|---|---|---|
| `partners-recruiting/server/leadReapply.core.test.ts` | ✅ owns 포함 | 108줄 | `siteSettings` 카운터 제외 |
| `partners-recruiting/server/idempotency.test.ts` | ✅ owns 포함 | 164줄 | 확인 완료 (기존 통과) |
| `partners-recruiting/server/applyDayLock.ts` | ✅ owns 포함 | 35줄 | 조회 예외 시 `captureServerError` 후 통과 |
| `partners-recruiting/server/applyDayLock.test.ts` | ✅ owns 포함 | 110줄 | 예외/지연 통과 시험 추가 |
| `customer-home/server/db/partnerSettings.ts` | ✅ owns 포함 | 177줄 | `firestore.batch()` 원자화 |
| `customer-home/server/partnerSettings.atomic.test.ts` | ✅ owns 포함 | 76줄 | 원자적 저장 검증 신규 시험 |
| `customer-home/server/partnerOps.m4.test.ts` | ✅ owns 포함 | 129줄 | 목에 batch 추가 |
| `customer-home/docs/design/dual-store/public-writes.json` | ✅ owns 포함 | 3022줄 | 쓰기 원장 갱신 |
| `_prod_batches/REPORT_PL-OW1b.md` | ✅ owns 포함 | - | 본 보고서 |

---

## 3. verify 명령 실행 결과 원문

### (1) `partners-recruiting` 검증
```text
> cd partners-recruiting && npm run check && npm run harness && npm test && npm run build

> partner-growth-studio@1.0.0 check
> tsc --noEmit

> partner-growth-studio@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.19s)
  ✅ PASS : 2. fake-fallback (0.68s)
  ✅ PASS : 3. i18n (0.70s)
  ✅ PASS : 4. assets (0.48s)
  ✅ PASS : 5. prebuild-test (0.79s)
  ✅ PASS : 6. build (6.17s)
  ✅ PASS : 7. brand (0.48s)
  ✅ PASS : 8. test (16.63s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.92s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.11s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 31.20초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

 Test Files  108 passed (108)
      Tests  537 passed (537)
   Start at  08:31:12
   Duration  15.58s (transform 14.87s, setup 1.93s, import 97.25s, tests 16.49s, environment 50.87s)

  server-dist\index.js  77.9kb
Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
check-public-artifacts: OK
```

### (2) `customer-home` 검증 (`HARNESS_SKIP_FACTS=1 npm run harness`) 끝 30줄
```text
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
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 243.51초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 
    scripts/db/classify-collections.test.mjs (classify 결과가 expected 와 같음: 70 !== 68)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 컬렉션 분류(fs-classify): 실패
```

---

## 4. 특이사항 및 범위 밖 발견 사항
- **처리하지 못한 항목**: 없음 (0건)
- **범위 밖이라 안 고친 발견 사항**:
  - `customer-home`의 `fs-classify` 게이트 및 `classify-collections.test.mjs` 실패(2건): 직전 배치(PL-B7b2)에서 `partners-recruiting`에 추가된 신규 컬렉션 `partnerLeadGuards`, `partnerLeadAliases`가 `customer-home/scripts/db/collections.expected.json`에 반영되지 않아 발생한 기인지 사항(REPORT_PL-B7b2.md에도 동일하게 기록됨). `collections.expected.json`은 본 계약의 `owns` 범위 밖이므로 손대지 않고 엄격히 보존함.
- **모든 신규/수정 파일 200줄 이하 엄격 준수**: 완료
