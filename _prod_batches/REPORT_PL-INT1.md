# REPORT PL-INT1

## 수정 파일 (owns 대조: 전부 owns 안)
- customer-home/client/src/lib/adminHelp/screens/today.ts, operations.ts
- partners-recruiting/server/publicMappers.test.ts, publicMappers.campaign.test.ts, publicMappers.content.test.ts, assignPool.test.ts, assignPool.extra.test.ts
- partners-recruiting/package.json, package-lock.json
- _prod_batches/REPORT_PL-INT1.md

## 항목별 판정
1. 도움말 원장 (e7cd81b): /inbox 문구 변경 O('더 보기'·300건 상한 안내), /pricing-rules 문구 변경 O(조회 실패 시 저장 비활성). sourceHash 갱신, reviewedAt 2026-10-23. 하네스 62/62 PASS.
2. line-guard (b4aa299): it( 30→30, expect( 62→62. 각 파일 200줄 이하(195/188/79/199/87). 5개 파일 30건 통과.
3. audit (3b052ed): vite ^7.1.7→^7.3.7(7.x 안). npm audit --omit=optional: high+critical 0 (low 6, moderate 4).

## verify
exit=0 (customer-home 하네스 PASS → check → harness PASS → test 469 passed → build OK). 끝 30줄:
### v1
```
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)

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
📊  검증 결과: 총 62개 게이트 중 62개 통과 / 0개 실패 (소요 시간: 294.23초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

```
### v2
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

```
### v3
```
  ✅ PASS : 3. i18n (0.65s)
  ✅ PASS : 4. assets (0.45s)
  ✅ PASS : 5. prebuild-test (0.76s)
  ✅ PASS : 6. build (6.32s)
  ✅ PASS : 7. brand (0.50s)
  ✅ PASS : 8. test (13.59s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.38s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.10s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 28.71초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 4.21s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.69s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.65s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.45s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.76s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 6.32s | `npm run build` |
| 7 | brand | ✅ PASS | 0.50s | `npm run check:brand` |
| 8 | test | ✅ PASS | 13.59s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.05s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.38s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.10s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

```
### v4
```
[2m../dist/public/[22m[36massets/vendor-C3Oj9HI5.js              [39m[1m[2m401.86 kB[22m[1m[22m[2m │ gzip: 127.98 kB[22m
[32m✓ built in 4.15s[39m
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
npm warn Unknown env config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check:brand
> node scripts/check-brand.mjs

[check-brand] 금지 명칭 0건 (검사 대상 5개 파일)

 RUN  v4.1.11 C:/tmp/plint1/partners-recruiting

(node:28504) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:33912) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:30848) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:40888) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)
(node:39752) ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.
(Use `node --trace-warnings ...` to show where the warning was created)

 Test Files  96 passed (96)
      Tests  469 passed (469)
   Start at  01:49:38
   Duration  13.01s (transform 12.28s, setup 1.68s, import 79.03s, tests 13.22s, environment 42.71s)

```
### v5
```
[2m../dist/public/[22m[36massets/PageTransition-sXyWVhCF.js      [39m[1m[2m  0.66 kB[22m[1m[22m[2m │ gzip:   0.38 kB[22m
[2m../dist/public/[22m[36massets/ExperienceState-Dyd8o6L8.js     [39m[1m[2m  0.71 kB[22m[1m[22m[2m │ gzip:   0.43 kB[22m
[2m../dist/public/[22m[36massets/NotFound-C99edS9R.js            [39m[1m[2m  1.32 kB[22m[1m[22m[2m │ gzip:   0.69 kB[22m
[2m../dist/public/[22m[36massets/customerJourney-Dt2lzSB9.js     [39m[1m[2m  1.61 kB[22m[1m[22m[2m │ gzip:   0.76 kB[22m
[2m../dist/public/[22m[36massets/SiteFooter-Br0DU2GL.js          [39m[1m[2m  1.66 kB[22m[1m[22m[2m │ gzip:   0.97 kB[22m
[2m../dist/public/[22m[36massets/CampaignLanding-C2MCKXpM.js     [39m[1m[2m  2.10 kB[22m[1m[22m[2m │ gzip:   1.18 kB[22m
[2m../dist/public/[22m[36massets/LegalPage-BZZtlzu-.js           [39m[1m[2m  3.61 kB[22m[1m[22m[2m │ gzip:   1.75 kB[22m
[2m../dist/public/[22m[36massets/HeroDiagOverlay-j2gB9Jy2.js     [39m[1m[2m  3.76 kB[22m[1m[22m[2m │ gzip:   1.37 kB[22m
[2m../dist/public/[22m[36massets/LeadSurvey-BmpX0_Ha.js          [39m[1m[2m  4.07 kB[22m[1m[22m[2m │ gzip:   1.74 kB[22m
[2m../dist/public/[22m[36massets/ApplyComplete-CGu3MdKR.js       [39m[1m[2m  5.11 kB[22m[1m[22m[2m │ gzip:   2.14 kB[22m
[2m../dist/public/[22m[36massets/vendor-icons-ClVVGvtw.js        [39m[1m[2m  5.65 kB[22m[1m[22m[2m │ gzip:   2.26 kB[22m
[2m../dist/public/[22m[36massets/CustomerPortal-D0CLLiAY.js      [39m[1m[2m  6.09 kB[22m[1m[22m[2m │ gzip:   2.33 kB[22m
[2m../dist/public/[22m[36massets/Strength-CcvX7li3.js            [39m[1m[2m  6.58 kB[22m[1m[22m[2m │ gzip:   2.93 kB[22m
[2m../dist/public/[22m[36massets/PartnerTools-BH8eb9Sq.js        [39m[1m[2m 13.62 kB[22m[1m[22m[2m │ gzip:   5.02 kB[22m
[2m../dist/public/[22m[36massets/vendor-primitives-BJICEJki.js   [39m[1m[2m 15.83 kB[22m[1m[22m[2m │ gzip:   5.77 kB[22m
[2m../dist/public/[22m[36massets/Apply-BbYD0mJn.js               [39m[1m[2m 16.20 kB[22m[1m[22m[2m │ gzip:   6.10 kB[22m
[2m../dist/public/[22m[36massets/index-W6h6FkWf.js               [39m[1m[2m 22.59 kB[22m[1m[22m[2m │ gzip:   8.01 kB[22m
[2m../dist/public/[22m[36massets/Home-Dy-K579t.js                [39m[1m[2m 29.03 kB[22m[1m[22m[2m │ gzip:   8.91 kB[22m
[2m../dist/public/[22m[36massets/vendor-data-4vr0BT9X.js         [39m[1m[2m 98.36 kB[22m[1m[22m[2m │ gzip:  27.17 kB[22m
[2m../dist/public/[22m[36massets/HeroScrollSequence-Ce7dGEaT.js  [39m[1m[2m176.09 kB[22m[1m[22m[2m │ gzip:  34.92 kB[22m
[2m../dist/public/[22m[36massets/vendor-C3Oj9HI5.js              [39m[1m[2m401.86 kB[22m[1m[22m[2m │ gzip: 127.98 kB[22m
[32m✓ built in 6.28s[39m

  server-dist\index.js  78.8kb

Done in 40ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
check-public-artifacts: OK
```
