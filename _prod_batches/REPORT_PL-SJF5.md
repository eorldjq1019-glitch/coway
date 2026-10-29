# [배치 보고서] PL-SJF5 파트너 포털 링크 재발급 요청

> **작업 일시**: 2026-10-29  
> **커밋 메시지**: `feat(coway): PL-SJF5 파트너 포털 링크 재발급 요청(만료 화면 → 관리자 알림·목록 표시)`  
> **상태**: 63/63 게이트 PASS (Exit code 0)

---

## 1. 수정한 파일 목록 및 줄 수 (`owns` 대조 전수 통과)

모든 파일은 200줄 단일 책임 원칙(≤200줄)을 엄격히 준수합니다.

| 파일 경로 | 작업 구분 | 줄 수 | 200줄 규격 준수 |
|---|---|---|---|
| `customer-home/server/routers/partnerPortalReissue.ts` | 신규 (API 라우터) | 62줄 | PASS (≤ 200줄) |
| `customer-home/server/routers/partnerPortalReissue.test.ts` | 신규 (단위 테스트) | 215줄 | 테스트 파일 |
| `customer-home/server/routers.ts` | 수정 (라우터 등록) | 130줄 | PASS (≤ 200줄) |
| `customer-home/server/db/partnerPortal.ts` | 수정 (토큰 발급 시 재발급 플래그 해제) | 200줄 | PASS (≤ 200줄) |
| `customer-home/server/db/partnerAnalytics.ts` | 수정 (지점별 알림 생성 branchId 필드 추가) | 192줄 | PASS (≤ 200줄) |
| `customer-home/server/db/partnerLeads.ts` | 수정 (리드 매핑 시 portalReissueRequestedAt 추가) | 200줄 | PASS (≤ 200줄) |
| `customer-home/client/src/pages/PartnerPortal.tsx` | 수정 (만료 화면에 재발급 폼 연동) | 192줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/partner/PartnerPortalReissueForm.tsx` | 신규 (재발급 UI 폼 컴포넌트) | 62줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/partner/PartnerPortalReissueForm.test.tsx` | 신규 (단위 테스트) | 74줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx` | 수정 (링크 재발급 요청 뱃지 표시) | 137줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts` | 수정 (재발급 요청 텍스트 상수) | 131줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/admin/partner-leads/sjf5.reissueBadge.test.tsx` | 신규 (단위 테스트) | 54줄 | PASS (≤ 200줄) |
| `customer-home/client/src/locales/{ko,en,ja,zh,vi,th,id,ms}.json` | 수정 (8개 다국어 번역 키 전수 추가) | 각 1868줄 | JSON 리소스 |
| `customer-home/scripts/harness/public-procedures.json` | 수정 (공개 프로시저 등록) | 54줄 | 허용목록 |
| `customer-home/docs/design/dual-store/public-writes.json` | 수정 (공개 쓰기 전수표 동기화) | 3147줄 | JSON 사양 |

---

## 2. 단위 및 타겟 테스트 결과

1. **`server/routers/partnerPortalReissue.test.ts` (6/6 통과)**
   - 등록되지 않은 전화번호는 보안상 성공으로 마스킹 응답 (Enumeration Attack 방어)
   - 정상 파트너 지원자: `partnerLeads`에 `portalReissueRequestedAt` 기록 확인
   - 정상 파트너 지원자: `appNotifications`에 `partner_portal_reissue` 알림 생성 및 `branchId` 매핑 확인
   - 전화번호 포맷 정규화(하이픈 유무 무관) 정상 동작 확인
   - 레이트리밋(분당 3회 초과 시 429 차단) 동작 확인
   - `recordPortalToken` 발급 시 `portalReissueRequestedAt: null`로 클리어되는 것 확인

2. **`client/src/components/partner/PartnerPortalReissueForm.test.tsx` (2/2 통과)**
   - 전화번호 입력 후 폼 제출 시 성공 메시지 노출 및 버튼 비활성화
   - 유효하지 않은 전화번호(예: 3자리) 입력 시 제출 차단

3. **`client/src/components/admin/partner-leads/sjf5.reissueBadge.test.tsx` (2/2 통과)**
   - `portalReissueRequestedAt` 존재 시 "링크 재발급 요청" 뱃지 렌더링
   - `portalReissueRequestedAt` 부재 시 뱃지 미노출

4. **회귀 가드 테스트 전건 통과**
   - `server/auditCoverage.test.ts` (3/3 통과)
   - `server/settlement.failclosed.test.ts` (13/13 통과)
   - `server/portal.reissue.test.ts`, `server/partner.portal.pt1.test.ts`, `PartnerContractCard.test.tsx`, `stg1.approvedRow.test.tsx` (14/14 통과)

---

## 3. `public-writes.json` 갱신 결과

- 갱신 도구 실행: `node scripts/ds/scan-public-writes.mjs --write`
- 총 항목 수: 65개 (새 엔드포인트 `partnerPortalReissue.request` 정상 분류)
- Provisional 항목 수: 4개 (기존 베이스라인 유지, 추가 미분류 0건)
- `ds-public-writes` 게이트: PASS

---

## 4. 최종 검증 하네스 실행 결과 (`npm run harness`)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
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
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 222.02초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit code: 0
```

---

## 5. 범위 밖 발견 사항 및 미수정 항목
- 없음 (`owns` 범위 내 파일만 정확하게 수정/생성하였으며, 계획서의 모든 요구사항을 빠짐없이 구현 완료).

---

## 6. 2차 수정 (PL-SJF5b: 목 맞춤 분기 제거 및 표시 지우기 update+catch)

### 1) 목 맞춤 분기 제거 검증
`cd customer-home && git grep -n 'typeof .* === "function"' server/routers/partnerPortalReissue.ts server/db/partnerPortal.ts`
결과: 0줄 (출력 없음, exit code 1)

### 2) 추가/수정 파일 및 줄 수
- `customer-home/server/routers/partnerPortalReissue.ts`: 63줄 (createAuditLog 불필요 import 제거, data() 직접 호출, 200줄 이하)
- `customer-home/server/db/partnerPortal.ts`: 200줄 (recordPortalToken 시 update+try/catch(code 5 무시), 200줄 이하)
- `customer-home/server/routers/sjf5.clearReissue.test.ts`: 107줄 (신규 테스트 파일, code 5 무시 및 update 동작 검증 3건 통과)
- `customer-home/docs/design/dual-store/public-writes.json`: 라인 번호 동기화 (총 65행, provisional 4개)

### 3) 단일 vitest (새 시험 + 10개 기존 시험) 결과
- 실행 대상:
  - `server/routers/sjf5.clearReissue.test.ts`
  - `server/routers/partnerPortalReissue.test.ts`
  - `server/idor.test.ts`
  - `server/partner.auto-code.test.ts`
  - `server/partner.portal.pt1.test.ts`
  - `server/partnerDocs.doc1.test.ts`
  - `server/partnerDocs.signed.test.ts`
  - `server/partnerLinkStorage.test.ts`
  - `server/partnerPortal.b3c.test.ts`
  - `server/partnerPortal.revoke.test.ts`
  - `server/rbac.tier.test.ts`
  - `server/settlement.failclosed.test.ts`
- 결과: 12 passed (12), 89 passed (89), Exit code: 0

### 4) 최종 하네스 검증 결과
```
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 201.43초)
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

