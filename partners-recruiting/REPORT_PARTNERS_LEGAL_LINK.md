# PARTNERS_LEGAL_LINK — 전문 링크 폴백을 고객 사이트로 검증 보고서

## 1. 개요 및 변경 목적
- **목적**: `/privacy` 및 `/terms` 페이지의 '공식 개인정보처리방침 전문 확인하기' / '공식 이용약관 전문 확인하기' 링크가 `customerSiteUrl` 미설정 시 기존 `https://www.coway.com`으로 이동하던 문제를 해결.
- **수정 내용**: 고객 사이트 `https://coway.cowaygoodlife.kr`로 폴백하도록 상수 `CUSTOMER_SITE_FALLBACK` 정의 및 `${base}/privacy`, `${base}/terms` 분기 적용.

## 2. 소유권(owns) 준수 내역
- `owns` 목록:
  - `client/src/pages/LegalPage.tsx`
  - `REPORT_PARTNERS_LEGAL_LINK.md`
- 실제 수정/생성 파일:
  - `client/src/pages/LegalPage.tsx` (수정 완료, 200줄 이하 준수)
  - `REPORT_PARTNERS_LEGAL_LINK.md` (보고서 생성)
- `owns` 외 임의 수정 파일: **0건**

## 3. 코드 정적 검증 (`coway.com` 잔존 여부 확인)
명령:
```bash
grep -n "coway.com" client/src/pages/LegalPage.tsx
```
출력:
```
(출력 없음 - 0건 검출, exit code 1)
```
판정: **PASS** (`coway.com` 폴백 완전 제거)

## 4. 하네스 검증 전문 (`npm run harness`)
명령:
```bash
npm run harness
```
실제 출력:
```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (5.73s)
  ✅ PASS : 2. fake-fallback (0.93s)
  ✅ PASS : 3. i18n (0.92s)
  ✅ PASS : 4. assets (0.71s)
  ✅ PASS : 5. prebuild-test (1.03s)
  ✅ PASS : 6. build (14.59s)
  ✅ PASS : 7. brand (2.29s)
  ✅ PASS : 8. test (36.27s)
  ✅ PASS : 9. line-guard (0.13s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (5.51s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 68.10초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 5.73s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.93s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.92s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.71s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 1.03s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 14.59s | `npm run build` |
| 7 | brand | ✅ PASS | 2.29s | `npm run check:brand` |
| 8 | test | ✅ PASS | 36.27s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.13s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 5.51s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
종료 코드: **0 (PASS 10/10)**

## 5. 전사 보안 표준 점검 (common-security.md)
| 항목 | 파일:행 | 판정 | 설명 |
|---|---|---|---|
| 1. 인증/인가 | `client/src/pages/LegalPage.tsx` | N/A | 공개 고지 페이지 (`/privacy`, `/terms`)로 별도 인증 불필요 |
| 2. Firestore/DB | `client/src/pages/LegalPage.tsx` | N/A | DB 직접 쓰기 없음 (`trpc.public.config` 읽기만 수행) |
| 3. 시크릿/환경변수 | `client/src/pages/LegalPage.tsx:13` | PASS | `VITE_CUSTOMER_SITE_URL` 공개 환경변수만 참조, 민감 시크릿 노출 없음 |
| 4. 입력 검증/주입 | `client/src/pages/LegalPage.tsx:14` | PASS | URL 슬래시 정규화 (`replace(/\/$/, "")`) 및 고정 상수 폴백 사용 |
| 5. 결제/금전 | - | N/A | 결제 로직 무관 |
| 6. 남용 방지 | - | N/A | 정적 고지 링크 제공 컴포넌트 |
| 7. 전송/헤더 | `client/src/pages/LegalPage.tsx:60` | PASS | `target="_blank" rel="noopener noreferrer"` 적용으로 reverse tabnabbing 차단 |
| 8. 의존성/빌드 | `scripts/harness.mjs` | PASS | 빌드 0-error 및 audit 래칫 baseline 준수 |
| 9. 로그/개인정보 | `client/src/pages/LegalPage.tsx` | PASS | PII 수집/노출 없음, 공식 약관/방침 링크로 안전 안내 |

## 6. 미처리 및 특이사항
- 미처리 항목: 없음
- 범위 밖 미수정 사항: 없음
