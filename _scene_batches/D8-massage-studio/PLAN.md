---
intent: 원룸 안마의자 후보1 — BEREX 공간절약형(시그니처의 약 절반 부피)을 원룸 생활공간 마스터의 창가 바닥에 벽에서 띄워 놓은 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/08_안마의자/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/08_안마의자/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/08_안마의자/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_생활공간.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/08_안마의자/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# D8 — 원룸 안마의자 후보1 (한 장)

## 계약 요약
- 만드는 것: `원룸/08_안마의자/후보1.jpg` + `프롬프트_v3.txt`(아래 프롬프트를 그대로 저장). 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_생활공간.jpg` ② 제품 = `제품/코웨이 안마의자.png` ③ 구도 견본 = `제품/다가구/08_안마의자/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**. 다가구는 대형이지만 원룸은 공간절약형이다).
- **공간절약형(시그니처 81×167×123cm의 절반 부피, 등받이 상단 ≈ 소파 등받이). 바닥, 벽에서 40cm 띄움.** 대형으로 그리면 실패. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single BEREX compact massage chair from the reference cutout stands on the floor near the window, pulled about 40 cm away from the wall to leave room for reclining: a space-saving model about half the bulk of a full-size massage chair, its backrest top about the same height as the sofa backrest and its footprint no larger than a single armchair, with grey backrest and armrests, a sand-beige outer shell, a forward-projecting leg massage unit and a black base, standing flat on the floor with a soft contact shadow. Only one massage chair in the scene. Commercial product photograph, camera at the height of the middle of the product, the product fills more than half of the frame height, one wall face behind it with the window and its sheer curtain at one side only, no ceiling, no vanishing-point perspective, shallow depth of field with the room softly blurred, soft daylight through the curtain, 9:16. Background materials only from the studio living-space reference: its warm off-white wall, medium-brown wood plank floor, beige fabric sofa, jute rug, sheer white curtain and window, small wooden wall shelf with plants; at most three props (sofa arm, one potted plant, curtain). Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly BEREX, no other text anywhere.
```

## 자가 점검 (보고에 표로)
안마의자 개수 1 / 바닥, 벽에서 띄움 / 크기 ≈ 1인 안락의자(등받이 ≈ 소파 등받이) / 회색+베이지 투톤·검정 베이스·다리 마사지부 / 접지·그림자 / 제품 세로 ≥ 50% / 배경 원룸 생활공간 / 로고 BEREX / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
