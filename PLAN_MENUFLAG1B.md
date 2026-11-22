---
intent: MENUFLAG1B — FLAGBULK1(72086e8)이 기능 스위치 화면에 묶음 전체 스위치를 넣으며 관리자 TSX 한글 리터럴이 2073→2081 로 8개 늘어 check-i18n 래칫이 FAIL 한다. 관리자 화면 다국어는 전체 개발 뒤 일괄(check-i18n.mjs 의 10-16 주석)이라 앞선 관리자 기능들과 같은 방식으로 기준선을 실측값으로 올린다
risk: low
design: none
bundle: "기준선 한 줄뿐이고, 노트북 하네스 실측 결과(2081)를 본 뒤에야 값이 정해져 앞 계약에 묶을 수 없었다"
owns:
  - "customer-home/scripts/harness/baseline.json"
tests_checked: "클로드가 11-22 확인: 노트북 remote-verify 7e5f332 하네스에서 check-i18n 이 '관리자 TSX 한글 (2081) > 2073' 로 FAIL. 커밋별 실측 f2ef9fd 통과·72086e8 2081·8733277 2081 — 늘어난 8개는 FLAGBULK1 의 DevFlagGroupSection.tsx·AdminDeveloperConsole.tsx·DevFeatureCard.tsx. scripts/check-i18n.mjs:129-136 이 baseline.json 의 maxAdminTsxKoreanLiterals 를 읽는다. 이 값에 묶인 단위 시험은 없다(scripts/check-i18n.test.mjs 는 가짜 기준선을 만든다). 선례: 2eee844(2064→2073)·7b8bc9a(2057→2064)·c5fd497(2052→2057)"
owns_source: "클로드가 11-22 레인 HEAD 7e5f332 에서 직접 읽음: customer-home/scripts/harness/baseline.json:5 `  \"maxAdminTsxKoreanLiterals\": 2073,`"
verify: node customer-home/scripts/check-i18n.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# MENUFLAG1B 관리자 TSX 한글 기준선

작업 폴더: 레인 루트 `A:/lanes/coway-menuflag1`. BOM 없는 UTF-8. 한 자리만 바꾼다.

## 할 일

1. `customer-home/scripts/harness/baseline.json:5` 줄 `  "maxAdminTsxKoreanLiterals": 2073,` 을 `  "maxAdminTsxKoreanLiterals": 2081,` 로 바꾼다. 다른 줄은 그대로.
2. verify 실행 후 커밋(이 줄 그대로):
git commit -m "chore(harness): 관리자 TSX 한글 기준선 2073→2081 (FLAGBULK1 묶음 스위치 문구)"

## 허용
- 위 파일 5번 줄의 숫자 2073 을 2081 로 바꾸는 것.

## 금지
- 다른 기준선 값(maxCustomerTsxKoreanLiterals 등) 변경, 다른 파일 수정, 2081 이 아닌 값. 기준 자리: `customer-home/scripts/harness/baseline.json:5`.
