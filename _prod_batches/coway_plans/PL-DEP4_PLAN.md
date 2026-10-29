---
intent: PL-DEP4 — 10-29 customer-home 하네스 audit 게이트 실패(main 11b55d3, 레인 ds4r1029 둘 다). 새 권고 GHSA-gg6h-894w-4m9c(re2js 2.2.0~2.8.6, lookbehind 매칭 2차 시간 DoS)가 high. re2js 는 firebase@12.18.0 › @firebase/firestore@4.17.1 › re2js@2.8.6 간접 의존성, npm 최신 2.9.1. package.json `overrides` 로 re2js 를 2.9.1 이상으로 고정한다.
risk: low
owns:
  - customer-home/package.json
  - customer-home/package-lock.json
  - _prod_batches/REPORT_PL-DEP4.md
owns_source: 클로드 확인(main 11b55d3) — customer-home `npm audit` high 는 re2js 1건(나머지 @vitest/mocker·postcss-selector-parser·qs 는 moderate). `npm ls re2js` → firebase@12.18.0 › @firebase/firestore@4.17.1 › re2js@2.8.6. `npm view re2js version` → 2.9.1. package.json:116 에 이미 "overrides" 객체(@grpc/grpc-js·undici·zod). partners-recruiting 은 high 0건이고 re2js 없음(손대지 않는다).
verify: cd customer-home && npm audit --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
prior_failure:
  - (DEP3 교훈) 하네스 audit 게이트는 개발 의존성까지 본다 — `--omit=dev` 로만 확인하고 끝내지 마라
open:
  - none
---

# PL-DEP4 — re2js 보안 권고 해소

이 폴더(코웨이 main 작업 트리)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령 포그라운드. 작업 트리에 다른 세션의 미커밋 파일이 있다 — 건드리지 마라(add 는 owns 파일만 경로로 지정). 커밋 `fix(coway): PL-DEP4 re2js 2.9.1 이상(GHSA-gg6h-894w-4m9c)` + REPORT(verify 끝 40줄, `npm ls re2js` 결과, package.json diff).

## 할 일
1. customer-home/package.json 의 기존 `"overrides"` 객체에 `"re2js": "^2.9.1"` 한 줄을 추가한다(기존 항목 그대로, 키 알파벳 순서 유지).
2. customer-home 에서 `npm install`(옵션 없이) → `npm ls re2js` 에 2.9.1 이상만 있는지 확인. 이 계약은 의존성 계약이라 customer-home 에서만 `npm install` 을 허용한다.
3. verify 포그라운드 끝까지 실행. 실패하면 원문을 REPORT 에 적고 멈춤(소스 고치지 마라). 통과하면 owns 파일만 커밋.

## 하지 마라 / 해도 된다
- 하지 마라: `npm audit fix`·`--force`, firebase 버전 변경, 소스 코드 수정, overrides 외 package.json 변경, moderate 권고 처리, audit-baseline.json 수정, partners-recruiting 수정.
- 해도 된다: `npm install` 이 잠금 파일의 다른 간접 의존성 줄을 함께 바꾸는 것(REPORT 에 요약).
