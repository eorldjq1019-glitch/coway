---
intent: 원룸 탁상형 정수기 후보1 — 새 누끼(탁상형 정수기.png)로 원룸 주방 상판 위 제품 컷 한 장. 마스터의 기존 정수기가 있으면 교체(2개 금지)
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/01_정수기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/01_정수기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/01_정수기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/01_정수기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# C1 — 원룸 탁상형 정수기 후보1 (한 장)

## 계약 요약
- 만드는 것: `원룸/01_정수기/후보1.jpg` + `프롬프트_v3.txt`. 폴더에 다른 파일 금지. 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_주방.jpg`(벽면 일자형 주방, 싱크대·2구 인덕션·상부장) ② 제품 = **`제품/탁상형 정수기.png`**(스탠드형 `코웨이 정수기.png`가 아니다) ③ 구도·완성도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- 마스터 상판에 **다른 정수기가 있으면 지우고** 이 제품 하나만(0-0). 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway countertop water purifier from the reference cutout stands on the kitchen countertop beside the sink, on the free stretch of counter: pure white body with a stepped silhouette — the upper head projects forward over a recessed lower body so there is a cup space under the short dispensing spout — a front panel with the 'coway' wordmark, a small LED clock reading 12:30, a Wi-Fi icon, a row of six touch icons and a hexagonal button below, a vertical vent grille on the right side of the lower body, and a slim drip tray at the base. It is about 45 cm tall and 20 cm wide — a little taller than a water bottle and clearly smaller than a microwave — sitting flat on the counter with a soft contact shadow, its power cord running to a wall outlet. Only one water purifier in the scene. Commercial product photograph, camera at the height of the purifier's middle, the product fills more than half of the frame height, one kitchen wall section with the counter edge, the lower part of the upper cabinets and the tiled or painted backsplash behind, no ceiling, no window, no dining table, shallow depth of field, soft daylight, 9:16. Background materials only from the studio kitchen reference: the compact straight-run kitchen's countertop, backsplash and light wood or white cabinet fronts. Do not redraw or restyle the product, do not add a second purifier, no text other than the wordmark and the clock digits.
```

## 자가 점검 (보고에 표로)
정수기 개수 1 / 계단 실루엣·컵 공간 / LED 12:30·아이콘·육각 버튼 / 상판 접지·그림자·전원선 / 크기(물병보다 조금 큼) / 제품 세로 ≥ 50% / 배경 원룸 일자 주방 / `coway` 철자 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
