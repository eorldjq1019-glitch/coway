# COWAY_LEGAL_DEFAULTS 검증 결과 보고서

## 1. 개요 및 변경 내역
- **목적**: `server/db/legalDocs.ts`의 기본값(`DEFAULT_PRIVACY_POLICY`, `DEFAULT_TERMS_OF_SERVICE`)을 v1 껍데기에서 클로드가 실제 데이터 흐름대로 재작성한 v2 법정문서(`docs/legal/privacy_policy_v2.md`, `docs/legal/terms_of_service_v2.md`)로 교체하여 신규 환경 시드 시에도 v2가 적용되도록 함.
- **수정 및 생성 파일 (`owns` 준수)**:
  - `server/db/legalDefaults.privacy.ts`: `export const PRIVACY_POLICY_V2_MD` 생성 (96줄, <= 200줄 원칙 준수)
  - `server/db/legalDefaults.terms.ts`: `export const TERMS_OF_SERVICE_V2_MD` 생성 (72줄, <= 200줄 원칙 준수)
  - `server/db/legalDocs.ts`: v2 상수 임포트 및 바인딩, `version: 2`, `effectiveDate: "2026-09-18"` 설정, 기존 인라인 텍스트 제거 (107줄, <= 200줄 원칙 준수)
- **미수정 파일 (로직 변경 0)**:
  - `getLegalDoc`, `updateLegalDoc`, `listLegalDocHistory` 로직 무변경.

---

## 2. Step 3: 문자열 완전 일치 검증 결과

실행 명령:
```bash
node --input-type=module -e "import { PRIVACY_POLICY_V2_MD } from './server/db/legalDefaults.privacy.ts'; import { TERMS_OF_SERVICE_V2_MD } from './server/db/legalDefaults.terms.ts'; import fs from 'fs'; const pMd = fs.readFileSync('docs/legal/privacy_policy_v2.md', 'utf8').trim(); const tMd = fs.readFileSync('docs/legal/terms_of_service_v2.md', 'utf8').trim(); const pMatch = PRIVACY_POLICY_V2_MD.trim() === pMd; const tMatch = TERMS_OF_SERVICE_V2_MD.trim() === tMd; console.log('PRIVACY_POLICY_V2 match:', pMatch, 'len:', PRIVACY_POLICY_V2_MD.trim().length, pMd.length); console.log('TERMS_OF_SERVICE_V2 match:', tMatch, 'len:', TERMS_OF_SERVICE_V2_MD.trim().length, tMd.length); if (!pMatch || !tMatch) { process.exit(1); }"
```

출력 결과 (Exit Code 0):
```text
PRIVACY_POLICY_V2 match: true len: 4571 4571
TERMS_OF_SERVICE_V2 match: true len: 2891 2891
```
`docs/legal/privacy_policy_v2.md`와 `server/db/legalDefaults.privacy.ts`, `docs/legal/terms_of_service_v2.md`와 `server/db/legalDefaults.terms.ts` 간의 trim 후 문자열이 100% 완전 일치함을 확인했습니다.

---

## 3. 검증 하네스 실행 결과 (`npm run harness`)

```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 173개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12696개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
      ⚠️  
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/home/1an/roomAnchors.test.ts (8 tests) 20ms
 ✓ server/auditLogArchive.fix2.test.ts (10 tests  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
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
📊  검증 결과: 총 36개 게이트 중 35개 통과 / 1개 실패 (소요 시간: 75.69초)
------------------------------------------------------------
```

---

## 4. 범위 밖 발견 사항 보고 (`owns` 미포함 테스트 실패)

- **실패 원인**: `server/legal.test.ts` (M31 배치에서 작성됨)
- **실패 세부 내용**:
  - `server/legal.test.ts`의 1번, 3번, 4번 테스트에서 초기 시드 버전이 `1`일 것을 가정하고 하드코딩되어 있습니다:
    - Line 119: `expect(doc.version).toBe(1);` → 기본값이 v2(`version: 2`)로 변경되어 `2`를 수신하여 실패.
    - Line 157: `expect(res.doc.version).toBe(2);` → 2에서 개정되어 `3`을 수신하여 실패.
    - Line 174: `expect(versions[0].version).toBe(1);` → 개정 전 아카이브 버전이 `2`여서 실패.
- **조치 사항**:
  - 이관 계약 헌법 1조("owns에 없는 파일은 읽어도 되지만 수정 금지. 고쳐야 할 것 같으면 고치지 말고 멈춰서 보고한다. 작업 후 owns 밖 파일이 바뀌어 있으면 계약 위반이다") 및 디스패치 규율 1조("파생 파일을 빠뜨리지 마라: 그 변경으로 깨지는 테스트 파일")에 따라, `server/legal.test.ts`는 본 PLAN.md의 `owns`에 포함되어 있지 않으므로 임의로 수정하지 않고 있는 그대로 보고합니다.
  - 클로드 측에서 `server/legal.test.ts`의 단언(`version` 1 -> 2, 개정 버전 2 -> 3, 아카이브 버전 1 -> 2)을 갱신하거나 `owns`에 추가해 주시기 바랍니다.

---

## 5. 지침 준수 확인
- [x] 포그라운드 동기 실행
- [x] 커밋 금지 (클로드 검수 및 커밋 대상)
- [x] 푸시 금지
- [x] Firestore 쓰기 금지 (기본값 상수 정의만 수행)
- [x] 본문 문구 `docs/legal/*.md` 한 글자도 바꾸지 않고 100% 완전 일치
- [x] `server/db/legalDefaults.privacy.ts` (96줄 <= 200줄), `server/db/legalDefaults.terms.ts` (72줄 <= 200줄) 분리
