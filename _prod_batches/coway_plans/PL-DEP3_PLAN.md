---
intent: PL-DEP3 — 10-24 정오 main(84b48d7, origin/main 합류 직후) 세컨드잡 앱 하네스 audit 게이트 실패. 새 권고 GHSA-238p-pmpm-9mq7(katex 0.11.0~0.18.1, 프로토타입 오염으로 신뢰 제한 우회)가 high 로 올라왔다. katex 는 streamdown@1.6.11 → katex@0.16.47 경유 간접 의존성이고 `npm audit fix` 는 --force(streamdown 메이저 변경)만 제시한다. streamdown 은 그대로 두고 package.json `overrides` 로 katex 를 0.18.11 이상으로 고정한다.
risk: low
owns:
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - _prod_batches/REPORT_PL-DEP3.md
owns_source: 클로드 확인(main 84b48d7) — partners-recruiting `npm audit --omit=dev --audit-level=high` → katex 0.11.0 - 0.18.1 GHSA-238p-pmpm-9mq7, "fix available via `npm audit fix --force` / Will install streamdown@2.7.1, which is a breaking change". `npm ls katex` → streamdown@1.6.11 › katex@0.16.47(mermaid·rehype-katex·micromark-extension-math 모두 deduped). npm 에 katex 0.18.11 존재. package.json:124 에 이미 "overrides" 객체가 있다. customer-home 은 audit 0건(손대지 않는다).
verify: cd partners-recruiting && npm audit --omit=dev --audit-level=high && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-DEP3 — katex 보안 권고 해소(세컨드잡 앱)

이 폴더(코웨이 main 작업 트리)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령 포그라운드. 커밋 `fix(coway): PL-DEP3 katex 0.18.11 이상(GHSA-238p-pmpm-9mq7)` + REPORT(verify 원문 끝 40줄, `npm ls katex` 결과, package.json diff).

## 할 일
1. partners-recruiting/package.json 의 기존 `"overrides"` 객체에 `"katex": "^0.18.11"` 한 줄을 추가한다(기존 항목은 그대로).
2. partners-recruiting 에서 `npm install`(옵션 없이) → `npm ls katex` 에 0.18.11 이상만 있는지 확인. 이 계약은 의존성 계약이므로 이 앱에서만 `npm install` 을 허용한다.
3. verify 실행. 실패하면 원문을 REPORT 에 적고 멈춤(소스 고치지 마라).

## 하지 마라 / 해도 된다
- 하지 마라: `npm audit fix --force`, streamdown·mermaid 버전 변경, 소스 코드 수정, customer-home 수정.
- 해도 된다: `npm install` 이 잠금 파일의 다른 간접 의존성 줄을 함께 바꾸는 것(그 변경은 REPORT 에 요약).
