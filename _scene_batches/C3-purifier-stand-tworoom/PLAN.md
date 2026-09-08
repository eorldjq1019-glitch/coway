---
intent: 투룸 스탠드형 정수기 후보1 — 코웨이 정수기.png(스탠드형, 26×49×128cm)를 투룸 거실주방 마스터의 카운터 옆 바닥에 세운 제품 컷 한 장. 다가구 purifier가 스탠드형을 상판 위에 올린 오류를 여기서 반복하지 않는다
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01b_정수기스탠드/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/01_정수기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# C3 — 투룸 스탠드형 정수기 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/01b_정수기스탠드/후보1.jpg` + `프롬프트_v3.txt`. 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_거실주방.jpg` ② 제품 = **`제품/코웨이 정수기.png`**(스탠드형: 상단 취출부 + 하단 수납장 몸통 + 다리) ③ 구도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- **바닥에 세운다. 상판 위에 올리면 실패**(다가구 오류). 마스터에 다른 정수기가 있으면 지운다. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway floor-standing water purifier from the reference cutout stands on the floor at the end of the kitchen counter run, next to the cabinet side panel: a slim white vertical cabinet about 128 cm tall and 26 cm wide — reaching roughly a standing adult's chest and about the same height as the countertop plus a small margin above it — with a dispensing area near the top showing a small display and two buttons, a plain storage-cabinet body below, and short legs at the base, standing flat on the floor with a soft contact shadow, its power cord running to a wall outlet. It stands on the floor, never on the countertop. Only one water purifier in the scene. Commercial product photograph, camera at the height of the purifier's middle, the product fills more than half of the frame height, the end of the counter and the cabinet side beside it with the wall behind, no ceiling, no dining table, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room kitchen reference: its cabinet fronts, countertop edge, floor and wall finish, with the open living area softly blurred at one side. Do not redraw or restyle the product, do not add a second purifier, no text.
```

## 자가 점검 (보고에 표로)
정수기 개수 1 / 바닥 위(상판 아님) / 높이가 상판보다 조금 위(가슴 높이) / 폭 슬림 26cm 감 / 접지·그림자·전원선 / 제품 세로 ≥ 50% / 배경 투룸 주방 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
