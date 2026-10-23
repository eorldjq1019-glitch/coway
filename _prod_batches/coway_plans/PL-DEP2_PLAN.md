---
intent: PL-DEP2 — 10-24 오전 하네스 '의존성 보안 감사(npm audit high 0건)'가 다시 양쪽 앱에서 실패. 새 권고 GHSA-27r3-jxmh-p828(body-parser <1.20.9, 압축 본문 뒤 꼬리 바이트로 서비스 거부). express@4.22.3 → body-parser@1.20.8. `npm audit fix`(비파괴, --force 아님)로 잠금 파일의 body-parser 를 1.20.9 이상으로 올린다.
risk: low
owns:
  - customer-home/package-lock.json
  - customer-home/package.json
  - partners-recruiting/package-lock.json
  - partners-recruiting/package.json
  - _prod_batches/REPORT_PL-DEP2.md
owns_source: 클로드 확인(main 69f4aa7 이후) — 두 앱 `npm audit --omit=dev` high 1건 body-parser <1.20.9(node_modules/body-parser, `npm ls body-parser` → express@4.22.3 › body-parser@1.20.8), "fix available via `npm audit fix`"(파괴적 아님). npm 에 body-parser 1.20.9 존재.
verify: cd customer-home && npm audit --omit=dev --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm audit --omit=dev --audit-level=high && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-DEP2 — body-parser 보안 권고 해소(두 앱)

이 폴더(코웨이 main 작업 트리)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령 포그라운드. 커밋 `fix(coway): PL-DEP2 body-parser 1.20.9 이상(GHSA-27r3-jxmh-p828)` + REPORT(verify 원문 끝 40줄, 두 앱 `npm ls body-parser` 결과, package.json 이 바뀌었으면 그 diff).

## 할 일
1. customer-home 에서 `npm audit fix`(옵션 없이) → `npm ls body-parser` 에 1.20.9 이상만 있는지 확인. `npm audit fix` 가 package.json 의 다른 의존성 범위를 바꿨으면 그 변경은 되돌리고(잠금 파일 변경만 남기고) 대신 package.json `overrides` 에 `"body-parser": "^1.20.9"` 를 넣고 `npm install` 로 맞춘다.
2. partners-recruiting 도 같은 방식.
3. verify 실행. 실패하면 원문을 REPORT 에 적고 멈춤(소스 고치지 마라).

## 하지 마라
- `npm audit fix --force`, express 메이저 변경, 소스 코드 수정, 위 두 앱 밖 수정.
