---
intent: 투룸 제습기 후보2 — 후보1이 소파 등받이보다 큰 25L급으로 그려져 재작업. 노블 12L급 소형(무릎 높이 약 50cm)을 투룸 거실주방 마스터의 거실 창가 바닥에 놓은 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/09_제습기/후보2.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/09_제습기/프롬프트_후보2.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/09_제습기/후보2.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_침실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/09_제습기/참조_완성쇼룸.jpg"
attempt: 2
prior_failure:
  - 후보1은 제습기가 소파 등받이보다 커 보였다(25L급 크기). 크기 앵커가 "소파 좌면 높이" 한 줄뿐이었고 카메라 가까이 놓여 원근으로 더 커졌다 → 팔걸이보다 낮게·소파와 같은 깊이에 놓기를 명시
open:
  - none
---

# D11b — 투룸 제습기 후보2 (한 장)

## 계약 요약
- 만드는 것: `투룸/09_제습기/후보2.jpg` + `프롬프트_후보2.txt`(아래 프롬프트를 그대로 저장). 같은 폴더의 `후보1.jpg`·`프롬프트_v3.txt`는 건드리지 않는다. 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_거실주방.jpg`(거실 쪽) ② 제품 = `제품/코웨이 제습기.png` ③ 구도 견본 = `제품/다가구/09_제습기/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**).
- **12L급 소형. 소파 팔걸이보다 낮고 좌면 높이 정도(약 50cm). 소파와 같은 깊이에 놓아 크기가 바로 비교되게. 카메라 쪽으로 당겨 놓지 않는다.** 코드 합성 금지. 프롬프트 **문장 그대로**. `verify`는 1회만 실행해 결과를 그대로 첨부한다(실패해도 재생성하지 말고 보고).

## 프롬프트 (그대로 복사)
```
A single small Coway dehumidifier from the reference cutout stands on the light oak floor right beside the sofa, at the same distance from the camera as the sofa so their sizes compare directly, about 20 cm away from the wall: a compact white boxy body only about 50 cm tall and 30 cm wide, clearly lower than the sofa armrest and about the height of the sofa seat cushion, roughly the size of a large backpack, with a control panel set on top of the body, a thin blue light line just under the panel, a grey grille at the upper back, a vertical water-tank grip recess at the lower front and small wheels at the base, standing flat on the floor with a soft contact shadow. Only one dehumidifier in the scene. Commercial product photograph, camera at the height of the middle of the product, the product fills about half of the frame height, one wall face behind it with the window and its sheer curtain at one side only, no ceiling, no vanishing-point perspective, shallow depth of field with the room softly blurred, soft daylight through the curtain, 9:16. Background materials only from the two-room living/kitchen reference, living side: its light oak floor, cream wall, beige sofa with a mustard throw, round wooden coffee table, potted plants at the window with a sheer curtain; at most three props (sofa arm, one potted plant, curtain). Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly coway in lowercase, no other text anywhere.
```

## 자가 점검 (보고에 표로)
제습기 개수 1 / 바닥 / 높이가 소파 팔걸이보다 낮음(≈ 좌면, 약 50cm) / 소파와 같은 깊이 / 상단 조작패널·청색 라인·하단 물통 홈·바퀴 / 접지·그림자 / 배경 투룸 거실 / 로고 coway / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
