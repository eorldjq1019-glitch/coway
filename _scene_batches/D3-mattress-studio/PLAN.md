---
intent: 원룸 매트리스 후보1 — BEREX 슈퍼싱글(110×200) 패브릭 프레임 세트가 원룸 생활공간 마스터의 기존 침대를 대체한 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/05_매트리스/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/05_매트리스/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/05_매트리스/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_생활공간.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_침실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/05_매트리스/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# D3 — 원룸 매트리스 후보1 (한 장)

## 계약 요약
- 만드는 것: `원룸/05_매트리스/후보1.jpg` + `프롬프트_v3.txt`(아래 프롬프트를 그대로 저장). 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_생활공간.jpg` ② 제품 = `제품/코웨이 메트릭스.png` ③ 구도 견본 = `제품/다가구/05_매트리스/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**).
- **마스터의 기존 침대를 지우고 그 자리에 놓는다(침대 2개면 실패).** 프레임은 패브릭(원목이면 실패), 매트리스 옆면·BEREX 로고 노출, 이불은 윗면에만. 누끼는 45도 뷰라 헤드보드 날개가 한쪽만 보일 수 있다 — 대칭 여부로 판정하지 않는다. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single BEREX bed set from the reference cutout replaces the bed of the studio room and stands in exactly its place: a super-single mattress about 110 cm wide and 200 cm long on a low upholstered frame covered in a fine grid-weave beige fabric, fabric and not wood, whose headboard has curved wings on both sides wrapping the head end, short legs at the floor, seen from a three-quarter angle so the mattress side face with its quilting, mesh band and the BEREX logo stays fully visible; a folded light linen blanket rests only on the top surface and never hangs over the side. Only one bed in the scene, the original bed of the reference room is gone. Commercial product photograph, camera at mattress height, the bed fills more than half of the frame width with its long side running across the frame, one wall face behind with the window and sheer curtain at one side only, no ceiling, no vanishing-point perspective, shallow depth of field, soft daylight, 9:16. Background materials only from the studio living-space reference: its warm off-white wall, medium-brown wood plank floor, beige fabric sofa, jute rug, sheer white curtain and window, small wooden wall shelf with plants; at most three props (sofa arm, one potted plant, curtain). Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly BEREX, no other text anywhere.
```

## 자가 점검 (보고에 표로)
침대 개수 1(기존 침대 제거) / 프레임 패브릭 / 옆면 퀼팅·메쉬밴드·BEREX 노출 / 이불 윗면만 / 크기 슈퍼싱글 / 침대 가로 ≥ 50% / 배경 원룸 생활공간 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
