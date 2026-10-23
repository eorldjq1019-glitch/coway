---
intent: PL-DEP1 — 10-24 하네스 '의존성 보안 감사(npm audit high 0건)'가 양쪽 앱에서 실패. 원인은 새 권고 GHSA-mrhx-c7xc-m3w5(zod <4.6.6, 큰 컬렉션 검증 시 메모리 고갈). 직접 의존성 zod 와 @vercel/cli-config 안의 중첩 zod 둘 다 해당. `npm audit fix --force` 는 @vercel/functions 를 3.6.1 로 내리는 파괴적 변경이라 쓰지 않고, zod 를 4.6.6 이상으로 올리고 overrides 로 중첩 zod 까지 맞춘다.
risk: medium
owns:
  - customer-home/package.json
  - customer-home/package-lock.json
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - _prod_batches/REPORT_PL-DEP1.md
owns_source: 클로드 확인(main f0d8278) — customer-home/package.json:84 `"zod": "^4.1.12"`, :116-118 overrides 에 `@grpc/grpc-js` 만, 설치본 zod 4.4.3 + node_modules/@vercel/cli-config/node_modules/zod(취약); partners-recruiting/package.json:94 `"zod": "^4.1.12"`, :124 overrides 있음, npm audit high 4건(zod). customer-home/.npmrc `node-linker=hoisted`. npm 에 zod 4.6.6·4.6.7 존재.
verify: cd customer-home && npm audit --omit=dev --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm audit --omit=dev --audit-level=high && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-DEP1 — zod 보안 권고 해소(두 앱)

이 폴더(코웨이 main 작업 트리)에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지. 모든 명령 포그라운드. 커밋 `fix(coway): PL-DEP1 zod 4.6.6 이상으로 올림(GHSA-mrhx-c7xc-m3w5)` + REPORT(verify 원문 끝 40줄, 두 앱 `npm ls zod` 결과).

## 할 일
1. customer-home: package.json 의 `"zod"` 를 `"^4.6.6"` 으로, `overrides` 에 `"zod": "^4.6.6"` 추가(기존 `@grpc/grpc-js` 유지). `npm install` → `npm ls zod` 에 4.6.6 미만이 없어야 한다.
2. partners-recruiting: 같은 방식(기존 overrides 항목 유지).
3. verify 실행. 실패하면 원문을 REPORT 에 적고 멈춤(다른 파일 고치지 마라).

## 하지 마라 / 해도 된다
- 하지 마라: `npm audit fix --force`, @vercel/functions·@vercel/* 버전 변경, 소스 코드 수정, 다른 패키지 업그레이드.
- 해도 된다: 이 폴더에서 `npm install`(레인이 아니라 main 이라 허용).
