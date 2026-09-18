# REPORT — COWAY_INBOX_LANDING_BADGE: 인박스 행에 랜딩 접수 배지

## 1. 개요 및 의사결정
- **목적**: 사장님 2026-09-18 요청에 따라 "랜딩 문의도 어드민 인박스에 들어가야 한다"를 완성.
- **배경**: 프로모션 랜딩 접수 건도 동일한 `consultations.create` -> `consultationRequests` 컬렉션으로 인입되어 관리자 인박스에 노출되지만, 기존 `LeadInboxPanel`은 `source === "agent"` 문자열만 판별하여 일반 웹 접수와 구분이 불가능했음 (랜딩의 source는 `{ channel: "promo", landing: "/p/xxx", utm_* }` 객체 형태).
- **수행 항목**:
  1. `client/src/components/admin/LeadInboxPanel.tsx`:
     - `lead.source` 타입을 `string | { channel?: string; landing?: string; landingSlug?: string; utm_source?: string; utm_campaign?: string } | null | undefined`로 확장.
     - `const landing = typeof lead.source === "object" && lead.source?.channel === "promo" ? lead.source : null;` 판별 추가.
     - 렌더 가드에 `&& !landing` 추가 (`if (!isAgent && !isCancelRequested && !isDeletionRequested && !landing) return null;`).
     - 배지 영역에 sky/blue 계열 토큰(`bg-sky-500/10 border border-sky-500/30 text-sky-300`)과 `Megaphone` 아이콘을 적용한 랜딩 배지 렌더링:
       `<Megaphone className="w-3 h-3" />{t("inbox.landingBadge")} · {landing.landing ?? "/promo"}{landing.utm_source ? ` · ${landing.utm_source}` : ""}`.
     - `isAgent` 판정은 `lead.source === "agent"`를 유지하여 객체 형태일 때 false로 정확히 상호 배타성 유지.
     - 200줄 규칙 준수(139줄), TSX 한글 리터럴 0건 유지.
  2. 로케일 8개국어(`ko`, `en`, `ja`, `zh`, `id`, `ms`, `th`, `vi`):
     - `inbox.landingBadge` 키 전 언어 실번역 추가 (ko: "랜딩 접수", en: "Landing lead", ja: "LP経由", zh: "落地页线索", id: "Prospek landing", ms: "Petunjuk landing", th: "ลีดจากแลนดิ้ง", vi: "Khách từ landing").
     - `check-locale-script` 8개 로케일 12,696개 키 0-에러 검증 완료.
  3. `client/src/components/admin/LeadInboxPanel.test.tsx`:
     - 랜딩 리드 렌더 시 "랜딩 접수"·"/p/abc123"·"meta" 텍스트 노출 및 에이전트 배지 미노출 검증.
     - 에이전트 리드 렌더 시 랜딩 배지 미노출 및 기존 에이전트 배지 단독 노출 격리 검증.
     - 7/7 전건 PASS 완료 (141줄).

---

## 2. 단위 테스트 결과 (`vitest`)

```bash
$ npx vitest run client/src/components/admin/LeadInboxPanel.test.tsx

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/LeadInboxPanel.test.tsx (7 tests) 82ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  11:26:00
   Duration  3.09s (transform 362ms, setup 18ms, collect 2.21s, tests 82ms, environment 0ms, prepare 225ms)
```

---

## 3. 하네스 검증 전문 (36/36 게이트 100% PASS, Exit Code 0)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 173개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12696개 키 검사 완료 (위반 0건)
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
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)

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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 75.54초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 수정 파일 목록 (`owns` 전수 대조)

| 파일 경로 | 수정 내용 | `owns` 대조 | 줄 수 |
|---|---|---|---|
| `client/src/components/admin/LeadInboxPanel.tsx` | `lead.source` 타입 확장, `landing` 추출 및 sky 토큰 배지 렌더 | 일치 | 139줄 |
| `client/src/components/admin/LeadInboxPanel.test.tsx` | 랜딩 배지 노출 및 에이전트 분리 검증 테스트 2건 추가 (총 7건) | 일치 | 141줄 |
| `client/src/locales/ko.json` | `inbox.landingBadge: "랜딩 접수"` 추가 | 일치 | 1590줄 |
| `client/src/locales/en.json` | `inbox.landingBadge: "Landing lead"` 추가 | 일치 | 1590줄 |
| `client/src/locales/ja.json` | `inbox.landingBadge: "LP経由"` 추가 | 일치 | 1590줄 |
| `client/src/locales/zh.json` | `inbox.landingBadge: "落地页线索"` 추가 | 일치 | 1590줄 |
| `client/src/locales/id.json` | `inbox.landingBadge: "Prospek landing"` 추가 | 일치 | 1590줄 |
| `client/src/locales/ms.json` | `inbox.landingBadge: "Petunjuk landing"` 추가 | 일치 | 1590줄 |
| `client/src/locales/th.json` | `inbox.landingBadge: "ลีดจากแลนดิ้ง"` 추가 | 일치 | 1590줄 |
| `client/src/locales/vi.json` | `inbox.landingBadge: "Khách từ landing"` 추가 | 일치 | 1590줄 |
| `REPORT_COWAY_INBOX_LANDING_BADGE.md` | 완료 검증 보고서 | 일치 | - |

총 11개 파일 전부 `owns` 명세와 정확히 일치하며, `owns` 외 파일 변경 0건.

---

## 5. 커밋 및 푸시 상태
- **커밋 정책**: `PLAN.md` 라인 27 ("커밋 금지(클로드)") 및 라인 34 ("완료 판정: 하네스 exit 0. 커밋 금지") 계약 명세에 따라, 커밋을 임의 실행하지 않고 워킹 트리에 안전하게 보존합니다.
- **원격 푸시**: 미실시 (`Do not push` 원칙 준수).
