---
intent: 원룸 인덕션 후보4 — 후보3에서 크기는 맞았지만 천장·창·바닥까지 담긴 방 사진이 되어(제품 세로 25%) 재작업. 크기 앵커(싱크볼 폭)는 유지하고 프레임만 조여서 상판 구간만 담은 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보4.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/프롬프트_후보4.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보4.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/07_인덕션/참조_완성쇼룸.jpg"
attempt: 4
prior_failure:
  - 후보1·2는 폭이 실제의 1.5~2배(싱크 2배, 하부장 문 2칸) — 절대치수만 쓰고 비교 앵커가 약했다
  - 후보3은 "싱크볼과 같은 폭, 카메라 1.5m"로 크기는 맞았지만 천장·창·바닥까지 들어간 방 사진이 됐다(제품 세로 25%, 심도 없음) — 프레임 범위를 지정하지 않았다
open:
  - none
---

# D6d — 원룸 인덕션 후보4 (한 장)

## 계약 요약
- 만드는 것: `원룸/07_인덕션/후보4.jpg` + `프롬프트_후보4.txt`(아래 프롬프트를 그대로 저장). 같은 폴더의 다른 파일은 건드리지 않는다. 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_주방.jpg` ② 제품 = `제품/코웨이 인덕션.png` ③ 구도 견본 = `제품/원룸/07_인덕션/후보3.jpg`(**크기 비율만** — 인덕션 폭 = 싱크볼 폭. 프레임은 이보다 훨씬 조인다).
- **크기 앵커 유지 + 프레임 조임.** 인덕션 폭 = 싱크볼 폭. 프레임에는 상부장 하단~하부장 서랍 손잡이까지만(천장·창·바닥 금지). 인덕션과 싱크가 나란히 프레임 가로를 채우고 인덕션은 그중 약 40%. 로고 소문자 coway. 조리기구 1개. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify`는 1회만 실행해 결과를 그대로 첨부한다(실패해도 재생성하지 말고 보고).

## 프롬프트 (그대로 복사)
```
A single Coway free-standing induction range from the reference cutout sits on top of the white countertop directly beside the sink, side by side with it at the same distance from the camera: the range is exactly as wide as the sink bowl next to it, about 58 cm, and only a little wider than one lower cabinet door beneath it; a black ceramic-glass top about 51 cm deep with burner circle markings, a grey metal body on short legs so the whole unit rises only about 9 to 15 cm above the counter, and the brand word coway in small lowercase letters at the front bottom edge, spelled c-o-w-a-y, with no other text on the product; it stands on the counter and is not built into it, and any built-in cooktop of the reference kitchen is removed so there is exactly one cooking appliance. Its power cord runs to the wall outlet. Commercial product photograph framed tightly on the counter section only: the frame runs from the underside of the upper cabinets at the top down to the drawer handles of the lower cabinets at the bottom, with no ceiling, no window and no floor visible; the range and the sink together fill the frame width side by side, the range taking about 40 percent of the frame width and the sink with its gooseneck faucet the rest, camera slightly above countertop height looking gently down, shallow depth of field with the white square-tile backsplash softly in focus behind, soft daylight, 9:16. Background materials only from the studio kitchen reference: its light oak upper and lower cabinet fronts, white square-tile backsplash, plain white countertop, stainless sink with a gooseneck faucet; no added shelves or decorations. Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, no other text anywhere.
```

## 자가 점검 (보고에 표로)
인덕션 개수 1(매립 없음) / 상판 위 다리로 서 있음 / 폭 = 싱크볼 폭 / 프레임에 천장·창·바닥 없음 / 인덕션이 프레임 가로 약 40% / 로고 철자 coway / 추가 선반 없음 / 전원선 / 배경 원룸 주방 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
