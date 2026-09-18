# COWAY_LEGAL_DEFAULTS_3 검증 결과 보고서

## 1. 개요 및 변경 내역
- **목적**: 법정문서 본문의 markdown 표를 앱 렌더러(`miniMarkdown`)가 지원하지 않아 파이프 문자가 그대로 보이던 현상을 해결하기 위해 `docs/legal/*.md`에서 표를 목록 형태로 변경함에 따라, 코드 기본값 상수(`server/db/legalDefaults.privacy.ts`, `server/db/legalDefaults.terms.ts`)를 해당 파일과 완전 일치(trim === trim)하도록 동기화.
- **수정 내용**:
  - `server/db/legalDefaults.privacy.ts`: `docs/legal/privacy_policy_v2.md`의 최신 본문(표 제거 및 목록 변환 버전)으로 내용 교체 (총 88줄, 200줄 원칙 엄격 준수).
  - `server/db/legalDefaults.terms.ts`: `docs/legal/terms_of_service_v2.md`와 이미 100% 동일함 확인 (총 72줄, 200줄 원칙 엄격 준수).
  - `docs/legal/*.md` 및 `server/db/legalDocs.ts`는 일체 수정하지 않음 (읽기만 수행).
- **수정 파일 (`owns` 절대 경계 준수)**:
  - `server/db/legalDefaults.privacy.ts`
  - `REPORT_COWAY_LEGAL_DEFAULTS_3.md`

---

## 2. Step 2 비교 검증 결과 (`node --input-type=module -e`)

### 실행 명령어
```bash
node --input-type=module -e "import { PRIVACY_POLICY_V2_MD } from './server/db/legalDefaults.privacy.ts'; import { TERMS_OF_SERVICE_V2_MD } from './server/db/legalDefaults.terms.ts'; import fs from 'node:fs'; const pFile = fs.readFileSync('docs/legal/privacy_policy_v2.md', 'utf8'); const tFile = fs.readFileSync('docs/legal/terms_of_service_v2.md', 'utf8'); const pTrimMatch = PRIVACY_POLICY_V2_MD.trim() === pFile.trim(); const tTrimMatch = TERMS_OF_SERVICE_V2_MD.trim() === tFile.trim(); console.log('PRIVACY_POLICY_V2_MD.trim() === docs/legal/privacy_policy_v2.md.trim():', pTrimMatch); console.log('TERMS_OF_SERVICE_V2_MD.trim() === docs/legal/terms_of_service_v2.md.trim():', tTrimMatch); if (!pTrimMatch || !tTrimMatch) process.exit(1);"
```

### 실행 출력
```text
PRIVACY_POLICY_V2_MD.trim() === docs/legal/privacy_policy_v2.md.trim(): true
TERMS_OF_SERVICE_V2_MD.trim() === docs/legal/terms_of_service_v2.md.trim(): true
```
- 판정: **둘 다 true (Exit Code 0)**

---

## 3. 하네스 전문 (`npm run harness`)

```text
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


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
📊  검증 결과: 총 36개 게이트 중 36개 통과 / 0개 실패 (소요 시간: 96.17초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- 결과: **총 36개 게이트 중 36개 통과 (100% PASS, Exit Code 0)**

---

## 4. 계약 이행 및 커밋 상태
- `PLAN.md` 계약 상 명시:
  - **"포그라운드만. 커밋 금지(클로드). `docs/legal/*.md` 는 수정 금지(읽기만). `legalDocs.ts` 수정 금지."**
  - **"완료 판정: 하네스 exit 0, 2 가 true/true. 커밋 금지."**
- 지침 계약에 따라 git commit 및 push를 수행하지 않으며, 클로드의 검수 및 통합 커밋을 대기합니다.
