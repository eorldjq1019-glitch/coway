---
intent: 원룸 의류청정기 폴더를 3개 구성(배경·프롬프트·참조_완성쇼룸)으로 완성 — 통과작 참조_완성쇼룸.jpg와 정확히 같은 프레임에서 의류청정기만 제거한 배경.jpg 한 장 생성
risk: low
owns:
  - C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/06_의류청정기/배경.jpg
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/06_의류청정기/배경.jpg" --master "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/원룸/06_의류청정기/참조_완성쇼룸.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/투룸/06_의류청정기/참조_완성쇼룸.jpg" --foreign "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/다가구/06_의류청정기/참조_완성쇼룸.jpg"
attempt: 1
prior_failure:
  - none
open:
  - none
---

# E16 — 원룸 의류청정기 `배경.jpg` (한 장, 이미지 편집)

## 계약 요약
- 만드는 것: `원룸/06_의류청정기/배경.jpg` **한 장만**. 같은 폴더의 `참조_완성쇼룸.jpg`·`프롬프트.txt`는 읽기만(수정·덮어쓰기·이름변경 금지).
- 이미지 편집 도구에 `원룸/06_의류청정기/참조_완성쇼룸.jpg`를 **유일한 입력 이미지**로 넣는다. 코드 합성·지우개 후처리 금지. 5분 안에 한 장.
- 아래 프롬프트를 **문장 그대로** 쓴다. 고치지 마라.
- `verify`는 1회만 실행해 결과를 그대로 첨부한다(실패해도 재생성하지 말고 보고).

## 프롬프트 (그대로 복사)
```
Edit this photograph only as follows: remove the Coway clothing care cabinet completely and restore the off-white wall and the wood plank floor behind it as continuous surfaces with no marks or shadows left. Keep everything else exactly identical: camera position, framing, beige sofa, wooden wall shelf with plants, potted plant, sheer curtain and window, jute rug, lighting, colors, depth of field, 9:16 aspect ratio, 768x1376. No new objects, no text.
```

## 자가 점검 (보고에 표로)
의류청정기 흔적 0 / 벽·바닥 연속 / 소파·선반·화분·커튼·러그 위치가 참조_완성쇼룸과 동일 / 새 물체·글자 없음 / 768×1376.

## 보고
생성 파일 / 도구·입력 / verify 출력·exit code / 자가 점검 표
