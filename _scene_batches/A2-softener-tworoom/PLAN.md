---
intent: 투룸 연수기 후보1 — 원룸 통과작(후보3)과 같은 프롬프트 골격, 배경 문장만 투룸 욕실 마스터(유리 파티션 샤워, 라이트 그레이지 타일)로 치환. 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/04_연수기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/04_연수기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/04_연수기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/04_연수기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# A2 — 투룸 연수기 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/04_연수기/후보1.jpg` + `프롬프트_v3.txt`(입력 3개 경로·도구·최종 문장). 폴더의 다른 파일 생성 금지. 5분 안에 한 장.
- 이미지 편집 생성 도구에 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_욕실.jpg` ② 제품 = `제품/코웨이 연수기.png` ③ 구도·완성도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(**원룸 통과작 — 앵글·크기·배관 참고용. 타일·색은 절대 가져오지 마라**). 코드 합성 금지.
- 아래 프롬프트를 **문장 그대로** 쓴다. 고치거나 줄이지 마라. 완료 전 `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
Water flows from the wall-mounted shower mixer outlet through one short 15–20 cm braided hose into the inlet at the bottom of the slim wall-mounted Coway water softener installed right beside the mixer; from the softener's outlet a single shower hose runs up to the hand shower resting on the slide rail. Exactly two hoses, both taut along the wall, no loops, nothing hangs toward the floor, and the mixer itself has no other hose attached. The softener is exactly the product in the reference cutout: full-height real-mirror glass front, white lower band with a small control on the lower right, 'coway' wordmark spelled exactly, about twice the width of the shower head and roughly two-thirds of the distance from mixer to shower head in height, its control at chest-to-eye level, mounted flush on the tile with a soft contact shadow. Commercial product photograph, camera at the product's mid-height, the product fills more than half of the frame height, one tiled wall with the rail and mixer only, no ceiling, no toilet, no window, no sink, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room bathroom reference: light greige stone-look tiles of the shower area, a thin black-framed glass partition edge visible at one side, chrome slide rail and chrome mixer. Do not redraw or restyle the product, do not add a second appliance, no diagram lines or icons, no text other than the wordmark.
```

## 자가 점검 (보고에 표로)
호스 개수 2 / 핸드샤워 호스 출발점 = 연수기 / 루프 없음 / 본체-수전 거리 / 제품 세로 비율 ≥ 50% / 변기·창·세면대 없음 / 배경이 투룸 욕실(그레이지 타일 + 검정 프레임 유리) / `coway` 철자 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
