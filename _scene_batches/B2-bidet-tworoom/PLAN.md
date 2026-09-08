---
intent: 투룸 비데 후보1 — 좌측 조작패널형 시트를 투룸 욕실 마스터의 변기에 얹은 제품 컷 한 장. 어제 투룸 비데는 유리 파티션이 제품을 가리고 다가구 배경을 복제해 실패
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/03_비데/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/03_비데/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/03_비데/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/03_비데/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# B2 — 투룸 비데 후보1 (한 장)

## 계약 요약
- 만드는 것: `투룸/03_비데/후보1.jpg` + `프롬프트_v3.txt`. 폴더에 다른 파일 금지. 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/_마스터/투룸_욕실.jpg`(변기는 유리 파티션 샤워 바로 옆, 뒤는 그레이지 타일) ② 제품 = `제품/코웨이 비데.png` — **투룸은 좌측 조작패널형**(시트 왼츽에 세로 패널이 팔처럼 붙은 것). 변기 왼쪽에 여유가 있어야 하므로 **패널이 유리나 벽에 닿지 않게** ③ 구도·완성도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- 마스터의 기존 변기 시트를 비데 시트로 교체. 변기 2개면 실패. **유리 파티션이 제품 앞을 가리면 실패**(어제 실패 원인) — 카메라는 파티션 바깥에서 변기를 정면 45°로. 코드 합성 금지. 프롬프트 **문장 그대로**. `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
The existing toilet keeps its ceramic bowl and tank, but its plain seat is replaced by the Coway electronic bidet seat from the reference cutout — the side-panel type: a slim white seat and lid with a small 'coway' wordmark on the lid and a vertical white control panel attached on the left side of the seat like a short arm, the panel clear of any wall or glass, the seat sitting flush on the bowl rim as one unit, with a thin power cord running to a small waterproof wall outlet beside the toilet. Only one toilet in the scene. Commercial product photograph taken from outside the shower enclosure, camera at seat height at a gentle 45-degree angle, nothing in front of the product, the toilet with the bidet seat fills more than half of the frame height and sits in the lower two-thirds, one tiled wall behind it, no ceiling, no sink, shallow depth of field, soft daylight, 9:16. Background materials only from the two-room bathroom reference: light greige stone-look wall and floor tiles, the thin black-framed edge of a glass shower partition visible at the far side of the frame without covering the toilet. Do not redraw or restyle the product, do not add a second toilet, no text other than the wordmark.
```

## 자가 점검 (보고에 표로)
변기 개수 1 / 시트 밀착 / 좌측 패널이 벽·유리에 닿지 않음 / 유리가 제품 앞을 가리지 않음 / 콘센트·전원선 / 제품+변기 세로 ≥ 50% / 세면대 없음 / 배경 그레이지 타일 + 검정 프레임 유리 가장자리 / `coway` 철자 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
