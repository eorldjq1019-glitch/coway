---
intent: 투룸 스탠드형 정수기 후보2 — 후보1이 로고를 ceway로 찍고 상단 취출부를 누끼와 다르게 그려서 재작업. 코웨이 정수기.png(스탠드형, 26×49×128cm)를 투룸 거실주방 마스터의 카운터 끝 바닥에 세운 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/후보2.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/프롬프트_후보2.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/후보2.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/01_정수기/참조_완성쇼룸.jpg"
attempt: 2
prior_failure:
  - 후보1은 로고가 ceway로 찍히고 상단 취출부(디스플레이·버튼 배치)가 누끼와 달랐다 — 프롬프트에 로고 철자와 "누끼 패널 배치 그대로"를 약하게 썼기 때문
open:
  - none
---

# C3b — 투룸 스탠드형 정수기 후보2 (한 장)

## 계약 요약
- 만드는 것: `투룸/01b_정수기스탠드/후보2.jpg` + `프롬프트_후보2.txt`(아래 프롬프트를 그대로 저장). 같은 폴더의 `후보1.jpg`·`프롬프트_v3.txt`는 건드리지 않는다. 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_거실주방.jpg` ② 제품 = **`제품/코웨이 정수기.png`**(스탠드형: 상단 취출부 + 하단 수납장 몸통 + 다리) ③ 구도 견본 = `제품/투룸/01_정수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- **바닥에 세운다. 상판 위에 올리면 실패. 로고는 소문자 coway 철자 정확히(ceway·cowoy·cowry 실패).** 상단 패널의 디스플레이·버튼 배치는 누끼 그대로. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway floor-standing water purifier from the reference cutout stands on the floor at the end of the kitchen counter run, next to the cabinet side panel: a slim white vertical cabinet about 128 cm tall and 26 cm wide, reaching roughly the chest of a standing adult and a little higher than the countertop, with the dispensing section near the top laid out exactly as in the cutout, a plain storage-cabinet body below and short legs at the base, standing flat on the floor with a soft contact shadow, its power cord running to a wall outlet. The only marking on the product is the brand word coway in small lowercase letters on the upper front, spelled c-o-w-a-y, and there is no other text, number or symbol anywhere on it. It stands on the floor, never on the countertop. Only one water purifier in the scene. Commercial product photograph, camera at the height of the middle of the purifier, the product fills more than half of the frame height, the end of the counter and the cabinet side beside it with the wall behind, no ceiling, no dining table, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room kitchen reference: its oak cabinet fronts, marble countertop edge, light oak floor and cream wall, with the open living area softly blurred at one side. Do not redraw or restyle the product, copy its shape, panel layout, colors and proportions from the cutout exactly, do not add a second purifier.
```

## 자가 점검 (보고에 표로)
정수기 개수 1 / 바닥 위(상판 아님) / 높이가 상판보다 조금 위(가슴 높이) / 폭 슬림 26cm 감 / 로고 철자 coway(확대해서 확인) / 상단 패널 배치 누끼 일치 / 접지·그림자·전원선 / 제품 세로 ≥ 50% / 배경 투룸 주방 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
