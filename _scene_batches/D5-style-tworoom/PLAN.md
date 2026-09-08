---
intent: 투룸 의류청정기 후보1 — 미러실버 단문(50×58.5×180cm)을 투룸 침실 마스터의 옷장과 창 사이 벽에 세운 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/06_의류청정기/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/06_의류청정기/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/06_의류청정기/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_침실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_생활공간.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/06_의류청정기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# D5 — 투룸 의류청정기 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/06_의류청정기/후보1.jpg` + `프롬프트_v3.txt`(아래 프롬프트를 그대로 저장). 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_침실.jpg` ② 제품 = `제품/코웨이 스타일러.png` ③ 구도 견본 = `제품/다가구/06_의류청정기/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**).
- **벽에 붙여 세운다. 미러실버 단문, 전면 디스플레이 없음(검정·양문·터치 아이콘이면 실패).** 상단이 옷장 문 상단보다 조금 낮게(180cm vs 옷장 약 230cm). 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway clothing care cabinet from the reference cutout stands upright against the wall: a slim mirror-silver single-door cabinet about 180 cm tall, as tall as a room door, and 50 cm wide, a plain reflective front with no display and no touch icons, a small horizontal label reading WIND POWER BLOWER SYSTEM near the bottom, a ventilation grille at the very bottom and small casters at the base, standing flat on the floor with a soft contact shadow, its mirror front faintly reflecting the room. Only one such cabinet in the scene, it has one door, never two, and it is never black. It stands against the beige bedroom wall between the wardrobe and the window, its top a little below the top of the wardrobe doors. Commercial product photograph, camera at the height of the middle of the product, the product fills more than half of the frame height, one wall face behind it with the window and its sheer curtain at one side only, no ceiling, no vanishing-point perspective, shallow depth of field with the room softly blurred, soft daylight through the curtain, 9:16. Background materials only from the two-room bedroom reference: its beige wall, light oak flooring, pale wood wardrobe doors, sheer curtain and window, the oak bed with white linen partially visible at one side softly blurred; at most three props. Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly coway in lowercase, no other text anywhere.
```

## 자가 점검 (보고에 표로)
캐비닛 개수 1 / 단문·미러실버·전면 아이콘 없음 / 하단 라벨·그릴·바퀴 / 상단이 옷장보다 조금 낮음 / 접지·그림자 / 제품 세로 ≥ 50% / 배경 투룸 침실 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
