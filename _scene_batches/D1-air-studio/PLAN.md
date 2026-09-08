---
intent: 원룸 공기청정기 후보1 — 노블2(32×32×80cm)를 원룸 생활공간 마스터의 소파 옆 바닥에 세운 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/02_공기청정기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/02_공기청정기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/02_공기청정기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_생활공간.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/02_공기청정기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# D1 — 원룸 공기청정기 후보1 (한 장)

## 계약 요약
- 만드는 것: `원룸/02_공기청정기/후보1.jpg` + `프롬프트_v3.txt`(아래 프롬프트를 그대로 저장). 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_생활공간.jpg` ② 제품 = `제품/코웨이 청정기.png` ③ 구도 견본 = `제품/다가구/02_공기청정기/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**).
- **바닥, 벽에서 30cm 띄움, 소파 옆.** 선반·상판 위 금지. 높이는 소파 등받이와 같게(허리 높이). 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway air purifier from the reference cutout stands on the floor beside the sofa armrest, pulled about 30 cm away from the wall: a white square-section tower about 80 cm tall and 32 cm wide, its top level with the sofa backrest at roughly waist height, with a finely perforated front face covering the whole front panel, a round display ring glowing soft blue on the top surface and recessed side grips, standing flat on the floor with a soft contact shadow. Only one air purifier in the scene. Commercial product photograph, camera at the height of the middle of the product, the product fills more than half of the frame height, one wall face behind it with the window and its sheer curtain at one side only, no ceiling, no vanishing-point perspective, shallow depth of field with the room softly blurred, soft daylight through the curtain, 9:16. Background materials only from the studio living-space reference: its warm off-white wall, medium-brown wood plank floor, beige fabric sofa, jute rug, sheer white curtain and window, small wooden wall shelf with plants; at most three props (sofa arm, one potted plant, curtain). Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly coway in lowercase, no other text anywhere.
```

## 자가 점검 (보고에 표로)
청정기 개수 1 / 바닥 위, 벽에서 띄움 / 높이 ≈ 소파 등받이(80cm) / 전면 타공·상단 원형 링 / 접지·그림자 / 제품 세로 ≥ 50% / 배경 원룸 생활공간 / 로고 coway / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
