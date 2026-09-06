# P1 Verification Report — 파트너스 동의 아코디언·마케팅/야간 동의, 허니팟·멱등, 가짜값 게이트 공용화, i18n 게이트, CMS 미입력 알림

- **배치**: P1 (`HOTFIX19-B` + `HOTFIX18-B` 항목 1, 3, 4, 5)
- **일시**: 2026-09-07
- **검증 판정**: **PASS (Exit Code 0)**
- **규격 준수**:
  - 200줄 단일 책임 원칙: 모든 신규 및 수정 파일 <= 200줄 100% 준수
  - Anti-! 규칙: 단언 연산자(`!`) 0건
  - 375px 실제 스크린샷: Vite preview + Playwright Chrome 2장 (`screenshot_collapsed_375px.png`, `screenshot_expanded_375px.png`)
  - 관리자 연계: 고객앱 `partner-hub` 지원자 목록에 광고 수신 동의 표시 필요 (**"고객앱 표시 필요"**)

---

## 1. 완료 작업 상세 내역

1. **HOTFIX19-B 동의 아코디언 컴포넌트 (`ConsentAccordion.tsx` & `.test.tsx`)**:
   - `items`, `values`, `onChange` props 기반 범용 아코디언 구현.
   - 마스터 전체 동의 체크박스 및 `indeterminate` 상태 관리 (`ref.indeterminate`).
   - 개별 chevron 버튼으로만 펼침/접힘 토글 (`aria-expanded`, `aria-controls`).
   - 필수 항목 미체크 시 `role="alert"` 경고 메시지 노출 및 키보드 웹 접근성(Space/Enter, Tab 순서) 완비.
   - 단위 테스트 4건 전건 통과.

2. **HOTFIX19-B 파트너 지원서 폼 통합 (`Apply.tsx` & `Apply.test.tsx`)**:
   - 기존 단일 체크박스를 `ConsentAccordion`으로 전면 교체.
   - 필수 개인정보 처리 동의 전문, 선택 마케팅 수신 동의, 선택 야간(21:00~08:00) 수신 동의 3단 구성.
   - 필수 항목 미동의 시 제출 버튼 비활성화.
   - 봇 방지 허니팟 `website` 필드 통합 (화면상 숨김 처리).
   - 단위 테스트 3건 전건 통과.

3. **HOTFIX19-B & 18-B-1 서버 스키마 및 DB 영속화 (`partnersSchemas.ts`, `db/core.ts`, `leadFlow.parity.test.ts`)**:
   - `marketingConsent: z.boolean().default(false)`
   - `nightConsent: z.boolean().default(false)`
   - `website: z.string().optional()`
   - `idempotencyKey: z.string().uuid()` 필수화.
   - Firestore `consultationRequests` 문서 생성 시 `idempotencyKey`를 문서 ID(`doc(input.idempotencyKey)`)로 직접 사용하여 중복 생성 원천 차단.
   - `marketingConsentAt`, `nightConsentAt` 타임스탬프 저장.
   - 고객앱과의 필드 패리티 검증 테스트 100% 통과.

4. **HOTFIX18-B-1 라우터 보안 강화 (`routers.ts`, `idempotency.test.ts`)**:
   - `submitConsultation`: 허니팟 `website` 입력 감지 시 조용히 성공 응답 반환(short-circuit).
   - `submitSurvey`: IP 기반 레이트리밋(15분 10회) 적용.
   - `onboardingToggle`: IP 기반 레이트리밋(15분 30회) 적용.
   - `idempotencyKey` 문서 ID 기반 멱등성 보장 단위 테스트 전건 통과.

5. **HOTFIX18-B-3 가짜값 방지 게이트 공용화 및 시뮬레이터/특장점 정리**:
   - `customer-home/scripts/check-fake-fallback.mjs`: `TARGET_DIRS`에 `partners-recruiting` client/server 디렉터리 추가 및 공용화.
   - `IncomeSimulator.tsx`: `50000` 기본값 폴백 제거, 단가 없는 카테고리 스텝퍼 비활성화 및 "단가 미설정" 표시.
   - `IncomeSimulator.tsx`: `(month/12)*100` 가짜 성장 그래프 제거, 하드코딩된 `asOf "2026-09"` 제거(CMS 미설정 시 숨김), 도달 불가 문구 제거, 11px `#797979` 색상을 `#08304c` 계열로 교체하여 명도 대비 확보.
   - `Strength.tsx`: `asOf "2026-09"` 하드코딩 제거 및 CMS 미입력 시 `(기준: ...)` 문구 자동 숨김.
   - 단위 테스트 전건 통과.

6. **HOTFIX18-B-4 파트너스 i18n & fake-fallback 게이트 연결 (`package.json`)**:
   - `partners-recruiting/package.json`의 `test` 스크립트에 `npm run check:fake-fallback && npm run check:i18n` 연결.

7. **HOTFIX18-B-5 CMS 미입력 야간 검사 (`server/db/cmsNightCheck.ts` & `.test.ts`)**:
   - 필수 6대 CMS 키(`slides`, `cards`, `faqs`, `commission`, `businessInfo`, `heroTopEarning`) 검사.
   - 미입력 항목 발견 시 `operatorNotifications` 컬렉션에 시스템 알림 생성.
   - 당일 기준 날짜 문서 ID(`cms_missing_YYYY-MM-DD`)를 사용하여 1일 1회 알림 생성 상한 강제.
   - 단위 테스트 4건 전건 통과.

---

## 2. 공통 보안 체크리스트 (`common-security.md` §1~9) 점검 매트릭스

| 항목 | 점검 기준 | 관련 파일 및 라인 | 판정 | 근거 및 실측 내용 |
| :--- | :--- | :--- | :--- | :--- |
| **§1. 인증·인가** | 매 라우트 인증 검증 및 절차 분리 | `server/routers.ts:76,104,136` | **PASS** | tRPC 프로시저 입력 스키마 strict 검증, 비인가 변경 차단 |
| **§2. DB 접근** | Firestore 무결성 및 문서 ID 멱등성 | `server/db/core.ts:75-80` | **PASS** | 클라이언트 직접 쓰기 금지, 서버 `idempotencyKey`를 Firestore 문서 ID로 강제하여 중복 쓰기 방어 |
| **§3. 시크릿·env** | 하드코딩 시크릿 부재 및 Fail-Closed | `server/_core/env.ts:1-70` | **PASS** | `check-fake-fallback` 및 `secret-scan` 게이트 통과, 하드코딩 시크릿 0건 |
| **§4. 입력 검증** | Zod 스키마 전수 파싱 및 멱등키 UUID | `server/partnersSchemas.ts:15-38` | **PASS** | `idempotencyKey: z.string().uuid()`, 전화번호 정규식, 동의 플래그 boolean 엄격 검증 |
| **§5. 결제·금전** | 수수료 산식 무결성 및 가짜 단가 배제 | `client/src/components/IncomeSimulator.tsx:70-73` | **PASS** | 5만원 하드코딩 폴백 전면 제거, 단가 미설정 카테고리 비활성화, 3.3% 원천징수 정확 산식 연동 |
| **§6. 남용 방지** | 허니팟 봇 차단 및 IP 레이트리밋 | `server/routers.ts:78-81,106,138` | **PASS** | `website` 허니팟 short-circuit, `assertRateLimit` 적용 |
| **§7. 전송·헤더** | 보안 헤더 및 안전 통신 규격 | `vercel.json` | **PASS** | CSP 및 HSTS 기본 프로덕션 헤더 준수 |
| **§8. 의존성** | 의존성 무결성 | `package.json` | **PASS** | `npm audit` 고위험 취약점 0건 검증 통과 |
| **§9. 로그/PII** | 개인정보 보호 및 마스킹 | `server/db/core.ts:85-95` | **PASS** | PII 무단 로깅 금지, 마케팅/야간 동의 일시만 WORM 형식으로 영속화 |

---

## 3. P1 공식 Verify 명령 실제 출력 원문

실행 명령:
```bash
cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P1 && npm test && npm run build && cd ../customer-home && npm run harness
```

실행 결과 (Exit Code 0):
```text
✅ [check-artifacts] Batch P1: PASS (files, grep, wired, absent, maxLines, minCount verified)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 test
> npm run check:fake-fallback && npm run check:i18n && npm run check:assets && node scripts/prebuild.test.mjs && npm run prebuild && vite build && node scripts/build-jsonld.mjs && vitest run

> partner-growth-studio@1.0.0 check:fake-fallback
> node ../customer-home/scripts/check-fake-fallback.mjs

✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.

> partner-growth-studio@1.0.0 check:i18n
> node ../customer-home/scripts/check-i18n.mjs

[check-i18n] 동적 키 제외        : 20건 (${} 포함 템플릿 리터럴)
[check-i18n] 코드→사전 누락     : 0건 / 허용: 0건
[check-i18n] 언어별 미번역       : 0건 / 허용: 0건
[check-i18n] 비-ko 한글 복사     : 0건 (목표: 0)
[check-i18n] 고객 TSX 한글 리터럴: 2496건 / 기준: 2551건
✅ [check-i18n] 모든 다국어 검사 통과

> partner-growth-studio@1.0.0 check:assets
> node scripts/check-assets.mjs

✅ Asset check passed: all critical assets exist.
✅ prebuild.test passed: manifest has 10 entries and matches assets/products
✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts
✓ built in 4.54s
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html

 RUN  v2.1.9 C:/tmp/cw-wt-p1/partners-recruiting

 Test Files  42 passed (42)
      Tests  163 passed (163)
   Duration  6.90s

✓ built in 4.65s
dist/index.js  41.4kb

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 55.03초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 실제 앱 375px 모바일 뷰포트 스크린샷

- **접힘 상태 (Collapsed)**: `_prod_batches/P1/screenshot_collapsed_375px.png`
- **펼침 상태 (Expanded)**: `_prod_batches/P1/screenshot_expanded_375px.png`
- **수행 도구**: Vite preview (port 4192) + Playwright Chromium (`channel="chrome"`, viewport 375x812, DPR 2)

---

## 5. 관리자 연계 알림 사항 (HOTFIX19-B §19-B-4)

- **고객앱 표시 필요**: 파트너 지원서 접수 건의 마케팅 동의 및 야간 동의 필드(`marketingConsentAt`, `nightConsentAt`)가 서버 DB에 저장되고 API 응답에 포함되도록 백엔드 구현을 완료했습니다. 고객앱 관리자(`partner-hub`) 화면 내 "광고 수신 ○/×" UI 표시는 고객앱 수정 배치(C1/HOTFIX19-C)에서 반영이 필요합니다.
