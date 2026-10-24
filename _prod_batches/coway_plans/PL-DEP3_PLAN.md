---
intent: PL-DEP3 — 10-24 정오 main(84b48d7, origin/main 합류 직후) 세컨드잡 앱 하네스 audit 게이트 실패. 새 권고 GHSA-238p-pmpm-9mq7(katex 0.11.0~0.18.1, 프로토타입 오염으로 신뢰 제한 우회)가 high 로 올라왔다. katex 는 streamdown@1.6.11 → katex@0.16.47 경유 간접 의존성이고 `npm audit fix` 는 --force(streamdown 메이저 변경)만 제시한다. streamdown 은 그대로 두고 package.json `overrides` 로 katex 를 0.18.11 이상으로 고정한다.
risk: low
owns:
  - customer-home/package.json
  - customer-home/package-lock.json
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - _prod_batches/REPORT_PL-DEP3.md
owns_source: 클로드 확인(main 84b48d7) — partners-recruiting `npm audit --omit=dev --audit-level=high` → katex 0.11.0 - 0.18.1 GHSA-238p-pmpm-9mq7, "fix available via `npm audit fix --force` / Will install streamdown@2.7.1, which is a breaking change". `npm ls katex` → streamdown@1.6.11 › katex@0.16.47(mermaid·rehype-katex·micromark-extension-math 모두 deduped). npm 에 katex 0.18.11 존재. package.json:124 에 이미 "overrides" 객체가 있다. customer-home 은 audit 0건(손대지 않는다).
verify: cd customer-home && npm audit --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm audit --audit-level=high && npm run check && npm run harness && npm test && npm run build
attempt: 2
prior_failure:
  - 1차는 katex 만 고쳐 npm audit --omit=dev 는 0건이 됐지만, 하네스 audit 게이트는 개발 의존성까지 보므로 jsdom@30.0.1 → undici 8.11.2(GHSA-4qv8-2p9j-2685 등 high)로 실패했다 — 계약이 개발 의존성 권고를 확인하지 않았다
open:
  - none
---

# PL-DEP3 — katex·undici 보안 권고 해소

## 2차 이어서 하기
작업 트리에 1차 변경(partners package.json overrides 의 katex 줄, 잠금 파일, REPORT)이 남아 있다. 되돌리지 말고 이어서 한다.
- 두 앱 모두 `npm audit`(개발 의존성 포함) high 1건: undici 8.0.0 - 8.12.1(jsdom@30.0.1 이 undici ^8.9.0 을 요구, 잠금 파일은 partners 8.11.2·customer 8.10.2). npm 에 undici 8.12.3 존재.
- 두 앱 package.json `overrides` 에 `"undici": "^8.12.3"` 한 줄씩 추가(기존 항목 그대로) → 각 앱에서 `npm install`(옵션 없이) → `npm ls undici` 가 8.12.3 이상인지 확인. moderate 권고(vitest·postcss-selector-parser)는 이번 범위 밖, 건드리지 마라.
- verify 전부 통과하면 커밋 하나(제목 아래)로 두 앱 변경과 REPORT 를 함께 커밋.

(아래는 1차 원문)

이 폴더(코웨이 main 작업 트리)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령 포그라운드. 커밋 `fix(coway): PL-DEP3 katex 0.18.11·undici 8.12.3 이상(GHSA-238p-pmpm-9mq7·undici high)` + REPORT(verify 원문 끝 40줄, `npm ls katex` 결과, package.json diff).

## 할 일
1. partners-recruiting/package.json 의 기존 `"overrides"` 객체에 `"katex": "^0.18.11"` 한 줄을 추가한다(기존 항목은 그대로).
2. partners-recruiting 에서 `npm install`(옵션 없이) → `npm ls katex` 에 0.18.11 이상만 있는지 확인. 이 계약은 의존성 계약이므로 두 앱(customer-home·partners-recruiting)에서만 `npm install` 을 허용한다.
3. verify 실행. 실패하면 원문을 REPORT 에 적고 멈춤(소스 고치지 마라).

## 하지 마라 / 해도 된다
- 하지 마라: `npm audit fix --force`, streamdown·mermaid 버전 변경, 소스 코드 수정, overrides 외 package.json 변경, vitest·jsdom 버전 변경, audit-baseline.json 수정.
- 해도 된다: `npm install` 이 잠금 파일의 다른 간접 의존성 줄을 함께 바꾸는 것(그 변경은 REPORT 에 요약).
