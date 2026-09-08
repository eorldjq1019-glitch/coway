---
intent: 다가구 연수기 후보1 — 기존 견본(폭 과대·연결 불량으로 사장님 불통과)을 대체. 같은 프롬프트 골격, 배경은 다가구 원본 배경(대리석 샤워, 브러시드 스틸 온도조절 수전)으로 치환. 한 장. 기존 참조_완성쇼룸·배경·프롬프트는 통과 전까지 건드리지 않는다
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/04_연수기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/04_연수기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/04_연수기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/04_연수기/배경.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_욕실.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# A3 — 다가구 연수기 후보1 (한 장)

## 계약 요약
- 만드는 것: `다가구/04_연수기/후보1.jpg` + `프롬프트_v3.txt`. **기존 `참조_완성쇼룸.jpg`·`배경.jpg`·`프롬프트.txt`는 절대 수정·덮어쓰기 금지**(사장님 통과 후 클로드가 교체한다). 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/다가구/04_연수기/배경.jpg`(제품 없는 다가구 원본 — 대리석 샤워, 벽면 온도조절 수전 2개 손잡이, 슬라이드 레일에 핸드샤워, 유리 문) ② 제품 = `제품/코웨이 연수기.png` ③ 구도·크기·배관 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(**타일·색은 가져오지 마라**). 기존 다가구 연수기 견본(`참조_완성쇼룸.jpg`)은 실패작이므로 참조하지 않는다. 코드 합성 금지.
- 아래 프롬프트를 **문장 그대로** 쓴다. 완료 전 `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
Water flows from the wall-mounted shower mixer outlet through one short 15–20 cm braided hose into the inlet at the bottom of the slim wall-mounted Coway water softener installed right beside the mixer; from the softener's outlet a single shower hose runs up to the hand shower resting on the slide rail. Exactly two hoses, both taut along the wall, no loops, nothing hangs toward the floor, and the mixer itself has no other hose attached. The softener is exactly the product in the reference cutout: full-height real-mirror glass front, white lower band with a small control on the lower right, 'coway' wordmark spelled exactly, about twice the width of the shower head and roughly two-thirds of the distance from mixer to shower head in height, its control at chest-to-eye level, mounted flush on the marble with a soft contact shadow. Commercial product photograph, camera at the product's mid-height, the product fills more than half of the frame height, one marble wall with the rail and mixer only, no ceiling, no toilet, no bench, shallow depth of field, soft warm cove lighting from above, 9:16. Background materials only from the family bathroom reference: large grey-veined marble tiles, brushed-steel square thermostatic mixer plate with two round handles, brushed-steel slide rail and hand shower, a frameless glass door edge at one side. Do not redraw or restyle the product, do not add a second appliance, no diagram lines or icons, no text other than the wordmark.
```

## 자가 점검 (보고에 표로)
호스 개수 2 / 핸드샤워 호스 출발점 = 연수기 / 루프 없음 / 본체 폭 = 샤워헤드 2배 / 제품 세로 ≥ 50% / 배경이 다가구 대리석·브러시드 스틸 / 기존 견본 파일 3개 불변(파일 크기 동일) / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
