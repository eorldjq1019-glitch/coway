---
intent: 투룸 탁상형 정수기 후보1 — 새 누끼(탁상형 정수기.png)로 투룸 거실주방 마스터의 상판 위 제품 컷 한 장. 스탠드형은 C3에서 별도
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01_정수기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01_정수기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/01_정수기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/01_정수기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# C2 — 투룸 탁상형 정수기 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/01_정수기/후보1.jpg` + `프롬프트_v3.txt`. 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_거실주방.jpg`(ㄱ자 또는 작은 아일랜드 주방, 거실과 이어짐) ② 제품 = **`제품/탁상형 정수기.png`** ③ 구도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- 마스터에 다른 정수기가 있으면 지운다(0-0). 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway countertop water purifier from the reference cutout stands on the kitchen countertop on the free stretch of counter beside the sink: pure white body with a stepped silhouette — the upper head projects forward over a recessed lower body so there is a cup space under the short dispensing spout — a front panel with the 'coway' wordmark, a small LED clock reading 12:30, a Wi-Fi icon, a row of six touch icons and a hexagonal button below, a vertical vent grille on the right side of the lower body, and a slim drip tray at the base. It is about 45 cm tall and 20 cm wide — a little taller than a water bottle and clearly smaller than a microwave — sitting flat on the counter with a soft contact shadow, its power cord running to a wall outlet. Only one water purifier in the scene. Commercial product photograph, camera at the height of the purifier's middle, the product fills more than half of the frame height, the counter edge and backsplash behind with the lower part of the upper cabinets, no ceiling, no dining table, no sofa, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room kitchen reference: its countertop, backsplash and cabinet fronts, with a hint of the open living area softly blurred at one side. Do not redraw or restyle the product, do not add a second purifier, no text other than the wordmark and the clock digits.
```

## 자가 점검 (보고에 표로)
정수기 개수 1 / 계단 실루엣·컵 공간 / LED 12:30·아이콘 / 상판 접지·그림자·전원선 / 크기 / 제품 세로 ≥ 50% / 배경 투룸 주방(원룸 일자 주방과 다름) / `coway` 철자 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
