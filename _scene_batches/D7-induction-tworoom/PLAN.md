---
intent: 투룸 인덕션 후보1 — 상치형(58×51cm, 다리 포함 9~15cm)을 투룸 거실주방 마스터의 대리석 상판 위 싱크 옆에 올린 제품 컷 한 장
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/07_인덕션/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/07_인덕션/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/07_인덕션/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_거실주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_주방.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/07_인덕션/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# D7 — 투룸 인덕션 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/07_인덕션/후보1.jpg` + `프롬프트_v3.txt`(아래 프롬프트를 그대로 저장). 5분 안에 한 장. 768×1376(9:16).
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_거실주방.jpg`(주방 쪽) ② 제품 = `제품/코웨이 인덕션.png` ③ 구도 견본 = `제품/다가구/07_인덕션/참조_완성쇼룸.jpg`(앵글·심도·톤만 참고, **배경·가구·마감재는 절대 가져오지 않는다**. 다가구는 매립형이지만 투룸은 상치형이다).
- **상판 위에 다리로 세운 상치형(매립이면 실패). 마스터에 매립 인덕션이 있으면 지운다(조리기구 2개면 실패).** 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
A single Coway free-standing induction range from the reference cutout sits on top of the countertop next to the sink: a black ceramic-glass top about 58 cm wide and 51 cm deep with burner circle markings, a grey metal body on short legs so the whole unit rises only about 9 to 15 cm above the counter, a small coway logo at the front bottom edge; it stands on the counter and is not built into it, and any built-in cooktop of the reference kitchen is removed so there is exactly one cooking appliance. Its power cord runs to the wall outlet. Commercial product photograph, camera slightly above countertop height looking gently down at the range, the range fills more than half of the frame width, the backsplash and upper cabinets behind it, no ceiling, no vanishing-point perspective, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room living/kitchen reference, kitchen side: its white-grey marble countertop and backsplash, oak cabinet fronts, stainless sink with a gooseneck faucet, the living area softly blurred at one side. Do not redraw or restyle the product, keep its exact color, shape and proportions from the cutout, the logo reads exactly coway in lowercase, no other text anywhere.
```

## 자가 점검 (보고에 표로)
인덕션 개수 1(매립 제거) / 상판 위 다리로 서 있음 / 폭 ≈ 58cm / 검정 상판·회색 바디·하단 coway / 전원선 / 제품 가로 ≥ 50% / 배경 투룸 주방(대리석·오크) / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
