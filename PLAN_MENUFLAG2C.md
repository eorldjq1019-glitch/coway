---
intent: MENUFLAG2C — MENUFLAG2 가 관리자 QA 에 새 시나리오 flags.menuDashboard.offOn 을 넣었지만 기대 목록 expected.json 의 flag-toggles 묶음에 등록하지 않아, 시나리오 140건이 모두 통과했는데도 판정이 "extra scenario" 로 실패한다. 기대 목록에 한 줄 등록한다
risk: low
bundle: "MENUFLAG2 묶음의 마지막 보정 — QA 실주행에서만 드러난 등록 누락이라 앞 계약에 묶을 수 없었다"
owns:
  - "customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json"
tests_checked: "클로드가 11-22 레인 HEAD 3904936 에서 확인: scripts/admin-qa/assert.mjs 31줄 judge 가 expected.json groups 의 각 묶음 목록과 실제 시나리오 키를 비교해 목록에 없는 키를 extra scenario 로 실패시킨다. 관리자 QA 결과 facts-full.json 로 judge 를 돌리면 오류는 extra scenario flags.menuDashboard.offOn 한 건뿐이다. expected.json 의 flag-toggles 목록을 원문 검사하는 시험은 없다(scripts/check-admin-qa.test.mjs 24줄은 묶음 이름만 돈다)."
owns_source: "클로드가 직접 읽음: expected.json 163줄 flag-toggles 시작, 164-168줄 다섯 항목, 168줄 마지막 항목 flags.menuItem.offOn 뒤에 쉼표 없음, 169줄 닫는 대괄호. 들여쓰기는 공백 3칸, BOM 없음"
verify: cd customer-home && node -e "const e=require('./_prod_batches/ADMIN_FULL_QA_20260918/expected.json');const g=e.groups['flag-toggles'];if(g.length!==6||g[5]!=='flags.menuDashboard.offOn'||g[4]!=='flags.menuItem.offOn')process.exit(1)" && npx vitest run scripts/check-admin-qa.test.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# MENUFLAG2C — 관리자 QA 기대 목록에 첫 화면 스위치 시나리오 등록

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8, 줄바꿈은 원래 파일과 같게.

## 할 일

`customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json` 168줄

```
   "flags.menuItem.offOn"
```

을 아래 두 줄로 바꾼다(앞 줄 끝에 쉼표를 붙이고 새 항목을 같은 들여쓰기 공백 3칸으로 추가):

```
   "flags.menuItem.offOn",
   "flags.menuDashboard.offOn"
```

다른 줄은 바꾸지 않는다.

## 커밋

verify 를 포그라운드로 돌려 exit 0 을 본 뒤 owns 한 파일만 커밋한다.

git commit -m "fix: MENUFLAG2C 관리자 QA 기대 목록에 첫 화면 스위치 시나리오 등록"

## 금지

- `customer-home/scripts/admin-qa/assert.mjs:31` judge 비교 규칙을 고치는 것은 금지.
- `customer-home/scripts/admin-qa/scenarios/flag-toggles.mjs` 시나리오를 지우거나 이름을 바꾸는 것은 금지.
- expected.json 의 다른 묶음·allowedSkips·routesTotal 을 바꾸는 것은 금지.
