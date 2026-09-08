---
intent: 파트너스 프로덕션(coway-124d)이 f58ab1a 이후 새 빌드를 서빙하지 않는다(클로드 실측: 번들 해시 index-CBKpeAeQ.js 불변, 시안 블루 구 UI). 원인 추정 — `scripts/copy-shared.mjs`가 `../customer-home/shared/productImageManifest.json`을 못 찾으면 exit 1인데 Vercel은 Root Directory(partners-recruiting) 밖 파일을 빌드 컨텍스트에 포함하지 않아 prebuild가 실패한다. 커밋된 사본이 이미 `partners-recruiting/shared/`에 있으므로 원본 부재 시 사본을 쓰고 통과해야 한다
risk: low
owns:
  - partners-recruiting/scripts/copy-shared.mjs
  - partners-recruiting/scripts/copy-fonts.mjs
  - partners-recruiting/scripts/build-jsonld.mjs
  - partners-recruiting/scripts/prebuild.test.mjs
  - partners-recruiting/package.json
  - partners-recruiting/OPERATIONS.md
  - _prod_batches/HOTFIX6/**
verify: cd partners-recruiting && npm run check && npm run build && npm test && cd ../customer-home && node scripts/check-artifacts.mjs HOTFIX6
attempt: 1
prior_failure:
  - PE2b가 prebuild에 저장소 상위 디렉터리 의존을 넣었고, 로컬(상위 존재)에서는 통과해 Vercel 루트 디렉터리 빌드 실패를 아무도 못 봤다
open:
  - none
---

# HOTFIX6 — 파트너스 prebuild가 Vercel 루트 디렉터리 빌드에서 실패하지 않게 (단일 커밋 `HOTFIX6: partners prebuild 상위 디렉터리 의존 제거`)

## 할 일
1. `copy-shared.mjs`: 원본(`../customer-home/shared/productImageManifest.json`)이 있으면 복사, **없으면 커밋된 사본이 존재하는지 확인하고 경고만 출력 후 exit 0**. 사본도 없을 때만 exit 1.
2. `copy-fonts.mjs`·`build-jsonld.mjs`도 저장소 상위 경로 참조가 있으면 같은 규칙으로(각 스크립트의 입력이 `partners-recruiting/` 안에서 해결되는지 확인). `build-jsonld.mjs`는 소스 `client/index.html`을 덮어쓰지 말고 `dist/public/index.html`에 주입(FIX5 검수 D-4) — 빌드 순서상 `vite build` 뒤에 돌도록 `build` 스크립트 끝으로 이동(prebuild에서 제거).
3. 테스트 `scripts/prebuild.test.mjs`: 임시 디렉터리에 `partners-recruiting`만 복사(상위 없음)한 상태에서 `node scripts/copy-shared.mjs` exit 0 + 사본 존재; 사본까지 지우면 exit 1. `npm test`에 포함.
4. `OPERATIONS.md`에 "Vercel 빌드는 Root Directory 밖을 보지 못한다 — prebuild는 폴더 안에서 자급해야 한다" 규칙 1줄.
