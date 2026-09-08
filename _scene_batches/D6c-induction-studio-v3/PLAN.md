---
intent: 원룸 인덕션 후보3 — 후보1·2가 모두 실제(58cm)보다 1.5~2배 크게 그려져 3차 재작업. 상치형 인덕션을 원룸 주방 마스터의 흰 상판 위 싱크 옆에 올린 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보3.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/프롬프트_후보3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보3.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/07_인덕션/참조_완성쇼룸.jpg"
attempt: 3
prior_failure:
  - 후보1은 폭이 싱크의 2배, 로고 comay, 없던 선반 추가 — 폭 앵커·로고 철자·소품 금지를 안 썼다
  - 후보2는 로고·선반은 고쳐졌지만 폭이 여전히 하부장 문 2칸(약 90cm)이고 프레임 폭의 75%를 차지했다 — "싱크 1.3배"라는 앵커가 약했고 카메라가 너무 가까웠다
open:
  - none
---

# D6c — 원룸 인덕션 후보3 (한 장)

## 계약 요약
- 만드는 것: `원룸/07_인덕션/후보3.jpg` + `프롬프트_후보3.txt`(아래 프롬프트를 그대로 저장). 같은 폴더의 다른 파일은 건드리지 않는다. 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_주방.jpg` ② 제품 = `제품/코웨이 인덕션.png` ③ 구도 견본 = `제품/다가구/07_인덕션/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**. 다가구는 매립형이지만 원룸은 상치형이다).
- **크기가 핵심이다.** 인덕션 폭 = 싱크볼 폭과 같음 = 하부장 문 하나보다 조금 넓음. 프레임 가로의 1/3 정도만 차지. 카메라를 뒤로 물려 싱크와 인덕션이 나란히 같은 깊이로 보이게. 로고 소문자 coway. 조리기구 1개. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify`는 1회만 실행해 결과를 그대로 첨부한다(실패해도 재생성하지 말고 보고).

## 프롬프트 (그대로 복사)
```
A single Coway free-standing induction range from the reference cutout sits on top of the white countertop directly beside the sink, side by side with it at the same distance from the camera: the range is exactly as wide as the sink bowl next to it, about 58 cm, and only a little wider than one lower cabinet door beneath it, so the range takes up only about one third of the frame width; a black ceramic-glass top about 51 cm deep with burner circle markings, a grey metal body on short legs so the whole unit rises only about 9 to 15 cm above the counter, and the brand word coway in small lowercase letters at the front bottom edge, spelled c-o-w-a-y, with no other text on the product; it stands on the counter and is not built into it, and any built-in cooktop of the reference kitchen is removed so there is exactly one cooking appliance. Its power cord runs to the wall outlet. Commercial product photograph taken from about one and a half meters back, camera slightly above countertop height looking gently down, the sink and the range both fully visible side by side in the frame, the white square-tile backsplash and oak upper cabinets behind them, no added shelves or decorations on the backsplash, no ceiling, no vanishing-point perspective, shallow depth of field, soft daylight, 9:16. Background materials only from the studio kitchen reference: its light oak upper and lower cabinet fronts, white square-tile backsplash, plain white countertop, stainless sink with a gooseneck faucet. Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, no other text anywhere.
```

## 자가 점검 (보고에 표로)
인덕션 개수 1(매립 없음) / 상판 위 다리로 서 있음 / 폭 = 싱크볼 폭, 프레임 가로 1/3 / 싱크와 나란히 같은 깊이 / 로고 철자 coway / 추가 선반 없음 / 전원선 / 배경 원룸 주방 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
