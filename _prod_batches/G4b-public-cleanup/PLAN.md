---
intent: 공개 폴더의 디버그 수집기·중복 이미지 폴더를 정리하고 dev 전용 Manus 주입 미들웨어를 제거한다 (G4 2/3)
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/__manus__/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/manus-storage/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/products/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite.config.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/_prod_batches_reports/G4b-cleanup.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npx tsc --noEmit && test ! -d client/public/__manus__ && test -s _prod_batches_reports/G4b-cleanup.md
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G4b — 공개 폴더 정리 (5분 안에)

## 사실
- `client/public/__manus__/debug-collector.js`(26KB) — `vite.config.ts:78-101`의 dev 미들웨어가 `/__manus__/debug-collector.js` 스크립트를 index.html에 주입. 프로덕션에서는 주입 안 하지만 파일은 정적 배포됨.
- `client/public/manus-storage/`(4.9MB)와 `client/public/products/`(2.6MB)에 같은 이미지가 다른 이름으로 중복(예: `product-mattress-real.png` = `coway_mattress.png` = `코웨이 메트릭스.png`, 각 219,939B). 서버 `registerStorageProxy`가 `/manus-storage/*`를 프록시한다.

## 할 일
1. `vite.config.ts`의 Manus 디버그 수집기 주입 미들웨어(78-101행 부근) 제거 → `client/public/__manus__/` `git rm -r`. 다른 참조가 있으면(`grep -rn "__manus__" client server shared`) 보고 후 제거.
2. `client/src`, `server`, `shared`, `client/index.html`에서 `/manus-storage/`·`/products/` 문자열 참조를 grep해 **참조되는 파일 목록**을 만든다. 참조되지 않는 파일은 `git rm`. 같은 바이트의 파일이 두 폴더에 있으면 참조되는 쪽만 남긴다(`md5`로 비교). 서버 프록시가 R2 키로 `/manus-storage/<key>`를 서빙하는 경로는 정적 파일과 무관하니 정적 파일 삭제 판단은 **정적 참조 grep** 기준으로만.
3. 결과를 `customer-home/_prod_batches_reports/G4b-cleanup.md`에 표로(파일 | 삭제/유지 | 근거).

## 하지 말 것
- 참조되는 파일 삭제 금지. 이미지 변환·리사이즈 금지(G8). `vite.config.ts`의 다른 설정 변경 금지. **200줄 초과 금지**.

## 보고
삭제 파일 수·남긴 파일 수 / 표 파일 경로 / tsc 출력
