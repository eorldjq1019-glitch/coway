---
intent: 원룸 인덕션 후보2 — 후보1이 싱크 폭의 2배로 과대하고 로고 철자가 불명확해 재작업. 상치형(58×51cm, 다리 포함 9~15cm)을 원룸 주방 마스터의 흰 상판 위 싱크 옆에 올린 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보2.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/프롬프트_후보2.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/07_인덕션/후보2.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/07_인덕션/참조_완성쇼룸.jpg"
attempt: 2
prior_failure:
  - 후보1은 인덕션 폭이 싱크의 2배로 그려졌고(실제 58cm ≈ 싱크의 1.3배), 로고가 comay처럼 보였고, 마스터에 없는 선반이 백스플래시에 추가됐다 — 폭 앵커·로고 철자·소품 추가 금지를 프롬프트에 안 썼다
open:
  - none
---

# D6b — 원룸 인덕션 후보2 (한 장)

## 계약 요약
- 만드는 것: `원룸/07_인덕션/후보2.jpg` + `프롬프트_후보2.txt`(아래 프롬프트를 그대로 저장). 같은 폴더의 `후보1.jpg`·`프롬프트_v3.txt`는 건드리지 않는다. 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_주방.jpg` ② 제품 = `제품/코웨이 인덕션.png` ③ 구도 견본 = `제품/다가구/07_인덕션/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**. 다가구는 매립형이지만 원룸은 상치형이다).
- **상판 위에 다리로 세운 상치형(매립이면 실패). 폭은 싱크의 1.3배·하부장 문 하나 폭(2배면 실패). 로고 소문자 coway 철자 정확히. 마스터에 없는 선반·소품 추가 금지. 조리기구 1개.** 코드 합성 금지. 프롬프트 **문장 그대로**. `verify`는 1회만 실행해 결과를 그대로 첨부한다(실패해도 재생성하지 말고 보고).

## 프롬프트 (그대로 복사)
```
A single Coway free-standing induction range from the reference cutout sits on top of the white countertop next to the sink, at the same distance from the camera as the sink so their sizes compare directly: a black ceramic-glass top about 58 cm wide and 51 cm deep, only about 1.3 times the width of the sink bowl and about as wide as one lower cabinet door beneath it, with burner circle markings, a grey metal body on short legs so the whole unit rises only about 9 to 15 cm above the counter, and the brand word coway in small lowercase letters at the front bottom edge, spelled c-o-w-a-y, with no other text on the product; it stands on the counter and is not built into it, and any built-in cooktop of the reference kitchen is removed so there is exactly one cooking appliance. Its power cord runs to the wall outlet. Commercial product photograph, camera slightly above countertop height looking gently down at the range, the range fills about half of the frame width, the white square-tile backsplash and oak upper cabinets behind it, no added shelves or decorations on the backsplash, no ceiling, no vanishing-point perspective, shallow depth of field, soft daylight, 9:16. Background materials only from the studio kitchen reference: its light oak upper and lower cabinet fronts, white square-tile backsplash, plain white countertop, stainless sink with a gooseneck faucet. Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, no other text anywhere.
```

## 자가 점검 (보고에 표로)
인덕션 개수 1(매립 없음) / 상판 위 다리로 서 있음 / 폭 ≈ 싱크 1.3배·하부장 문 하나 / 로고 철자 coway(확대 확인) / 백스플래시에 추가 선반 없음 / 검정 상판·회색 바디 / 전원선 / 배경 원룸 주방(오크·백타일·흰 상판) / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
