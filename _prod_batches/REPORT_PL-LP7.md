# REPORT_PL-LP7: 나머지 화면 헤더·강조색·공유 문구 장팀장렌탈 톤 개편

## 1. 개요 및 수정 파일 목록 (owns 대조)
- **배경**: 홈 화면은 새 랜딩 v2(장팀장렌탈)가 적용되었으나, 신청(Apply)·완료·개인정보처리방침·이용약관 등 나머지 화면은 옛 헤더(코웨이 원형 로고 + "코웨이 더좋은 공식대리점")와 옛 기본색(검정 #111111) 및 공유 문구가 남아있었습니다. 이를 장팀장렌탈 브랜드 톤으로 통일했습니다.
- **수정 파일 (`owns` 100% 일치)**:
  1. `partners-recruiting/client/src/components/SiteHeader.tsx` (118줄, 200줄 이하 준수)
  2. `partners-recruiting/client/src/components/SiteHeader.test.tsx` (160줄, 200줄 이하 준수)
  3. `partners-recruiting/client/src/pages/Apply.tsx` (197줄, 200줄 이하 준수)
  4. `partners-recruiting/client/src/index.css` (:root `--color-primary: #4154FF;`)
  5. `partners-recruiting/client/src/lib/share.ts` (기본 title, text 장팀장렌탈 톤)
  6. `partners-recruiting/client/src/components/landing/lp7.brandChrome.test.tsx` (83줄, 신규 4개 테스트)
  7. `_prod_batches/REPORT_PL-LP7.md` (본 보고서)

## 2. 세부 변경 내역 (Diff 요약)
- `SiteHeader.tsx`:
  - aria-label: `"장팀장렌탈 홈으로 이동"`
  - 브랜드 블록: `/landing/logo.png` (alt: "장팀장렌탈", width: 120, height: 24, className: "h-6 w-auto") + 작은 글자 "가전렌탈 세컨드잡"
  - 코웨이 원형 로고 및 "코웨이 더좋은 공식대리점" 문구 제거
- `SiteHeader.test.tsx`:
  - 새 aria-label 및 로고 속성 단언으로 갱신 (단언 삭제 없이 유지)
- `Apply.tsx`:
  - 상단 헤더 로고를 `<img src="/landing/logo.png" alt="장팀장렌탈" className="coway-logo-mark" width={100} height={20} style={{ width: "auto", height: 20 }} />`로 변경 (`<small>공식대리점</small>` 제거)
- `index.css`:
  - `:root` 블록의 `--color-primary`를 `#111111`에서 `#4154FF`로 변경 (dark 모드는 유지)
- `share.ts`:
  - `baseTitle`: `"장팀장렌탈 | 가전렌탈 세컨드잡"`
  - `rawText`: `"약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원으로 시작하는 가전렌탈 세컨드잡."`

## 3. verify 명령 실제 실행 결과 (exit 0)
`cd partners-recruiting && npm run check && npm run harness && npm test && npm run build` 전부 순차 통과:

```
| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 13.02s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 2.63s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 2.95s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 1.59s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 4.03s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 12.05s | `npm run build` |
| 7 | brand | ✅ PASS | 0.62s | `npm run check:brand` |
| 8 | test | ✅ PASS | 36.81s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.06s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.32s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.12s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

Test Files  139 passed (139)
     Tests  681 passed (681)
  Duration  35.94s
```

## 4. 미수행 및 범위 밖 항목
- 미수행 항목: 없음 (계획된 모든 작업 완수)
- 범위 밖이라 미수정: 법적 표기(LegalPage 등 실제 사업자 표기), 랜딩 컴포넌트, index.html/routeHeads(PL-LP6 몫)
