---
intent: 원룸 비데 후보1 — 리모컨형 시트(좁은 욕실 규격)를 원룸 욕실 마스터의 변기에 얹은 제품 컷 한 장. 어제 "완성"은 욕실 전경 사진·다가구식 배경이어서 재작업
risk: medium
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/03_비데/후보1.jpg
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/03_비데/프롬프트_v3.txt
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/03_비데/후보1.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/원룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/_마스터/투룸_욕실.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/03_비데/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# B1 — 원룸 비데 후보1 (한 장)

## 계약 요약
- 만드는 것: `원룸/03_비데/후보1.jpg` + `프롬프트_v3.txt`(입력 3개 경로·도구·최종 문장). 폴더에 다른 파일 금지. 5분 안에 한 장.
- 참조 이미지 3장: ① 배경 = `제품/_마스터/원룸_욕실.jpg`(변기는 오른쪽 벽 앞, 그 위에 작은 창) ② 제품 = `제품/코웨이 비데.png` — 이 누끼에는 **좌측 조작패널형과 리모컨형 2종**이 함께 있다. **원룸은 리모컨형(시트에 팔이 없는 것)** 을 쓴다(사양서 §3: 좁은 욕실은 리모컨형, 사이드 패널을 벽에 붙이지 마라) ③ 구도·완성도 견본 = `제품/원룸/04_연수기/참조_완성쇼룸.jpg`(앵글·심도·톤만).
- 마스터의 **기존 변기 시트를 비데 시트로 교체**한다. 변기가 2개면 실패(0-0). 코드 합성 금지. 아래 프롬프트를 **문장 그대로**. 완료 전 `verify` exit 0·출력 첨부.

## 프롬프트 (그대로 복사)
```
The existing toilet keeps its ceramic bowl and tank, but its plain seat is replaced by the Coway electronic bidet seat from the reference cutout — the remote-control type with no side control arm: a slim white seat and lid with a small 'coway' wordmark on the lid, sitting flush on the bowl rim as one unit, with a thin power cord running to a small waterproof wall outlet beside the toilet. Only one toilet in the scene. Commercial product photograph, camera at seat height looking slightly down, the toilet with the bidet seat fills more than half of the frame height and sits in the lower two-thirds, one tiled wall behind it, no ceiling, no sink, no shower rail, shallow depth of field, soft daylight, 9:16. Background materials only from the studio bathroom reference: warm beige textured wall tiles, matching beige floor tiles, a small frosted window high on the wall behind the toilet. Do not redraw or restyle the product, do not add a second toilet, no text other than the wordmark.
```

## 자가 점검 (보고에 표로)
변기 개수 1 / 시트가 림 위에 밀착(떠 있지 않음) / 리모컨형(팔 없음) / 콘센트·전원선 / 제품+변기 세로 ≥ 50% / 세면대·레일 없음 / 배경 베이지 타일 + 작은 창 / `coway` 철자 / 768×1376.

## 보고
생성 파일 2개 / 도구·입력 / verify 출력·exit code / 자가 점검 표
