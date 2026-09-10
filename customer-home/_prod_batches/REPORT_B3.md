# 배치 B3 실행 보고서 (B3 Completion Report)

> **계약 준수 확인**:
> - `owns` 범위 내 파일만 수정/생성 (`leadSearch.ts`, `SystemStatusWidget.tsx`, `AdminCustomers.tsx`, `locales/**`, `REPORT_B3.md`)
> - `cd customer-home && npm run harness` 실행: **33개 게이트 전건 통과 (Exit Code 0)**
> - "커밋하지 마라" 지침 준수: `git commit` 미실행 (검수용으로 워킹 트리에 보존)
> - 세컨드브레인 금고 미접근 준수

---

## 1. 수정 및 신규 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 구분 | 주요 수정 내용 및 라인 번호 | 줄 수 (≤200) |
|---|---|---|---|
| `customer-home/server/routers/leadSearch.ts` | 수정 | L186 `backupData?.status || "healthy"` 폴백 제거하고 `backupData?.status || null` 적용, 빈 줄 정리로 197줄 유지 | 197줄 |
| `customer-home/client/src/components/admin/SystemStatusWidget.tsx` | 수정 | L52~L61 `|| "HEALTHY"` 제거, `"success"` 및 `"healthy"` 정상 녹색(`bg-emerald-500/10`), `null` 시 회색(`bg-slate-800/60`) 및 `t("systemStatus.noRecord")`, 기타 값 경고 황색(`bg-amber-500/10`) 연동 | 132줄 |
| `customer-home/client/src/pages/AdminCustomers.tsx` | 수정 | L43~L47 `|| "코웨이 Live Showroom"` 폴백 및 `(단일 지점)` 문구 제거, `branchName` 존재 시에만 렌더링하도록 조건부 처리, 대조 게이트 L54 `style={{` 위치 보존 | 141줄 |
| `customer-home/client/src/locales/ko.json` | 수정 | L783 `"systemStatus.noRecord": "기록 없음"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/en.json` | 수정 | L783 `"systemStatus.noRecord": "No Record"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/ja.json` | 수정 | L783 `"systemStatus.noRecord": "記録なし"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/zh.json` | 수정 | L783 `"systemStatus.noRecord": "无记录"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/id.json` | 수정 | L783 `"systemStatus.noRecord": "Tidak ada catatan"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/ms.json` | 수정 | L783 `"systemStatus.noRecord": "Tiada rekod"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/th.json` | 수정 | L783 `"systemStatus.noRecord": "ไม่มีบันทึก"` 키 추가 | 1509줄 |
| `customer-home/client/src/locales/vi.json` | 수정 | L783 `"systemStatus.noRecord": "Không có bản ghi"` 키 추가 | 1509줄 |
| `customer-home/_prod_batches/REPORT_B3.md` | 신규 생성 | B3 완료 보고서 | - |

---

## 2. 하네스 검증 결과 (Exit Code 0, 33/33 PASS)

```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 162), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 166개 파일
[check-admin-contrast] 총 위반 146건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 906건)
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
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 83.34초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 완료 조건 검증 1~6 출력 원문

### 조건 1. 폴백 제거 — 4종 전건 0건

실행 명령 및 결과:
```text
=== 1. 폴백 제거 검증 ===
server/routers/leadSearch.ts [pattern: \|\|\s*["']healthy["']]: 0건
client/src/components/admin/SystemStatusWidget.tsx [pattern: \|\|\s*["']HEALTHY["']]: 0건
client/src/pages/AdminCustomers.tsx [pattern: 코웨이 Live Showroom]: 0건
client/src/pages/AdminCustomers.tsx [pattern: 단일 지점]: 0건
✅ 폴백 제거 4종 전건 0건 통과
```

---

### 조건 2. 정상 백업이 정상으로 보이는가 (`status: "success"`)

실제 백업 스크립트(`scripts/backupFirestore.mjs:80`)가 남기는 `status: "success"`를 수신했을 때 정상 녹색 배지와 정상 텍스트가 렌더링되는지 시뮬레이션 검증:

```text
Case A (status: "success"): {
  badgeClass: 'bg-emerald-500/10 text-emerald-400',
  text: 'SUCCESS',
  isGreen: true,
  isGray: false,
  isAmber: false
}
✅ 정상 백업('success') -> 초록(emerald), SUCCESS 정상 표시 확인!

Case B (status: "healthy"): {
  badgeClass: 'bg-emerald-500/10 text-emerald-400',
  text: 'HEALTHY',
  isGreen: true,
  isGray: false,
  isAmber: false
}
✅ 정상 백업('healthy') -> 초록(emerald), HEALTHY 하위호환 정상 표시 확인!
```

---

### 조건 3. 기록 없을 때 (`status: null`)

서버에서 백업 기록이 없어 `backupStatus: null`이 내려올 때 회색 배지와 "기록 없음"이 표시되고 초록이 아닌지 검증:

```text
Case C (status: null): {
  badgeClass: 'bg-slate-800/60 text-slate-400',
  text: '기록 없음',
  isGreen: false,
  isGray: true,
  isAmber: false
}
✅ 기록 없음(null) -> 회색(slate), 초록 아님, '기록 없음' 정상 표시 확인!

Case D (status: "failed"): {
  badgeClass: 'bg-amber-500/10 text-amber-400',
  text: 'FAILED',
  isGreen: false,
  isGray: false,
  isAmber: true
}
✅ 실패 백업('failed') -> 경고(amber), FAILED 정상 표시 확인!
```

---

### 조건 4. `leadSearch.ts` 최종 줄 수 (197줄 이하)

```text
server/routers/leadSearch.ts 총 줄 수: 197줄 (기준: <= 197)
✅ 줄 수 기준 충족 (200줄 래칫 준수)
```

---

### 조건 5. 로케일 8개 파일 고유 언어 번역 검증

`systemStatus.noRecord` 키가 8개 로케일 파일에 각 언어별 실제 번역으로 입력되었으며 영어 복사본이 없음을 확인:

```text
=== 3. 8개 로케일 검증 (systemStatus.noRecord) ===
[ko] systemStatus.noRecord = "기록 없음"
[en] systemStatus.noRecord = "No Record"
[ja] systemStatus.noRecord = "記録なし"
[zh] systemStatus.noRecord = "无记录"
[id] systemStatus.noRecord = "Tidak ada catatan"
[ms] systemStatus.noRecord = "Tiada rekod"
[th] systemStatus.noRecord = "ไม่มีบันทึก"
[vi] systemStatus.noRecord = "Không có bản ghi"
```

---

### 조건 6. 콜카운터 조사 결과

> ⚠️ `attendance.ts` 및 `AdminAgentRadarBoard.tsx`는 `owns` 밖이므로 **어떠한 코드도 수정하지 않고 조사만 수행**했습니다.

#### 1) `dailyCallsCompleted` 및 `todayCallCount`를 증가시키는 코드 전수 grep 결과: **0건**
- `dailyCallsCompleted`의 유일한 쓰기는 `server/db/attendance.ts:45`의 초기화(`dailyCallsCompleted: 0`)뿐이며, 어디에서도 증가(`increment` / `+ 1`)시키지 않습니다.
- `todayCallCount` 역시 `FieldValue.increment`나 상태 변경에 따른 카운트 증가 코드가 전무합니다.

#### 2) 그 값을 읽어서 정렬·판정에 쓰는 곳 전수 목록:
1. `server/db/crmDispatcher.ts:37`
   - `const sorted = [...onDutyAgents].sort((a, b) => (a.todayCallCount ?? 0) - (b.todayCallCount ?? 0));`
   - Least-Loaded 자동 배정 엔진: 출근 상담원 중 당일 콜수가 가장 적은 상담원을 우선 배정하려 하나, 모든 상담원의 콜수가 0이므로 항상 목록의 첫 번째 상담원에게 편중 배정되는 원인이 됨.
2. `server/db/crmDispatcher.ts:56`
   - 활동 로그 기록: `[자동 배정] 출근 상담원 [${chosen.name || chosen.openId}]에게 균등 배정 완료 (당일 콜수: ${chosen.todayCallCount ?? 0}건)`
3. `server/db/attendance.ts:114`
   - 상담원 현황 조회 매핑: `todayCallCount: data.todayCallCount || data.dailyCallsCompleted || 0`
4. `client/src/components/admin/AdminAgentRadarBoard.tsx:28`
   - 실시간 관제 레이더 누적 집계: `const totalCallsToday = agents.reduce((sum, a) => sum + (a.todayCallCount ?? 0), 0);`
5. `client/src/components/admin/AdminAgentRadarBoard.tsx:46`
   - 상담원 카드 당일 콜수 및 목표(10건) 달성률: `const callCount = agent.todayCallCount ?? 0; (callCount / 10) * 100`

#### 3) 통화 종료를 처리하는 지점이 코드에 존재하는지 여부:
- `server/routers/crmActivitiesRouter.ts:59`에 `releaseLock` 프로시저가 정의되어 있어 파라미터로 `reason: z.enum(["tab_closed", "call_ended", "timeout", "manual"])`를 수신합니다.
- 그러나 해당 프로시저는 단순히 상담 락을 반환하고 Chubby 락 해제 활동 로그(`addCrmActivity`, type: `"status_change"`)를 남길 뿐, **상담원의 당일 콜수를 누적(`todayCallCount` / `dailyCallsCompleted`)하거나 통화 시간/종료 상태를 정산하는 비즈니스 로직은 전혀 존재하지 않습니다**.
- 또한 `crmActivitiesRouter.ts:26`의 `add` 프로시저에서 `type: "call"` 활동을 등록할 수 있으나 이 역시 단순 CRM 타임라인 메모에 불과합니다.

---

## 4. 지점명 실조회 전환 유보 배경 및 현재 상태

- **현재 상태**: 서버(`server/routers/admin.ts:42`)는 여전히 상수 `branchName: "코웨이 Live Showroom"`을 내려보내고 있습니다.
- **이유**: `admin.me` 프로시저는 `AdminShell`을 포함하여 관리자 전 화면 24곳에서 호출됩니다. 분산 캐시(Redis/메모리) 설계 없이 매 요청마다 Firestore `branches` 컬렉션을 실조회하도록 변경하면 관리자 전 화면의 응답 지연(Latency Spike)과 DB 읽기 비용 폭증이 발생합니다.
- **조치 내역**: 이번 배치에서는 화면 단(`AdminCustomers.tsx:44`)의 거짓 폴백(`|| "코웨이 Live Showroom"`)과 다지점 아키텍처와 모순되는 `(단일 지점)` 라벨만 안전하게 제거했습니다.

---

## 5. 범위 밖이라 하지 않은 것 (Out of Scope & Deferred)

1. `server/routers/admin.ts:42` 실조회 전환: 캐시 레이어 설계 선행 필요로 범위 밖.
2. `server/db/attendance.ts` 및 콜 카운터 증가 로직: 비즈니스 배정 정책과 직결되므로 조사만 수행하고 코드 수정 일체 배제.
3. `git commit`: PLAN.md의 명시적 지침("커밋하지 마라. 클로드가 검수 후 직접 한다")에 따라 커밋을 실행하지 않고 워킹 트리에 온전히 보존.
