---
intent: 쇼룸 이미지 자동 1차 게이트 — 결과물의 배경이 해당 주거타입 마스터에서 왔는지(다가구 견본 복제 아닌지)와 규격(768×1376)을 기계로 판정하는 스크립트. 이미지 생성 전에 먼저 만든다
risk: low
owns:
  - C:/Users/cs376/안티그래비티/코웨이/scripts/scene-base-check.py
verify: cd "C:/Users/cs376/안티그래비티/코웨이" && python scripts/scene-base-check.py --self-test
attempt: 1
prior_failure:
  - none
open:
  - none
---

# A0 — 배경 출처·규격 게이트 (`scripts/scene-base-check.py`)

## 왜
어제 투룸 5장이 **다가구 견본의 배경을 통째로 복제**했는데 검수를 통과했다(`제품사양서.md` 0-A). 사장님 지시: 원룸·투룸·다가구 사진은 **베이스가 달라야 한다.** 사람이 보기 전에 기계가 먼저 "이 배경이 어느 마스터에서 왔나"를 재게 한다.

## 계약 요약
`owns` 1개. Python 표준 라이브러리 + **Pillow(설치돼 있음, 11.3)**만. 다른 파일·이미지 수정 금지. 완료 전 `verify` exit 0·출력 첨부. 되묻지 않는다.

## 동작
```
python scripts/scene-base-check.py <결과.jpg> --master <마스터.jpg> --foreign <견본.jpg> [--foreign <견본2.jpg> ...] [--json]
```
1. **규격**: 결과가 768×1376이 아니면 FAIL(`규격 불일치 WxH`).
2. **배경 유사도**: 세 이미지를 같은 크기(예: 64×114)로 축소해 (a) 평균 해시(aHash, 64bit) 해밍 거리, (b) HSV 색 히스토그램 상관계수(각 채널 32빈), (c) 하단 40% 영역(바닥·벽 하부 — 제품이 덜 가리는 곳)만 잘라 (b)를 다시 계산. 결과↔마스터 vs 결과↔각 foreign을 비교.
3. **판정**: (a)(b)(c) 셋 중 **둘 이상**에서 마스터가 모든 foreign보다 가까우면 PASS, 아니면 FAIL(`배경이 <foreign 이름>에 더 가까움`). 수치를 표로 출력(`--json`이면 JSON).
4. exit 0/1. 파일 없음·열기 실패는 exit 2.

## `--self-test`
임시 이미지로 판정 함수 검증(실제 프로젝트 이미지 사용 금지):
- 마스터 자기 자신 → PASS / foreign 자기 자신을 결과로 → FAIL / 마스터에 작은 사각형(제품 자리) 덧그린 합성물 → PASS / 크기 700×700 → 규격 FAIL.
- 히스토그램·aHash 함수의 결정성(같은 입력 두 번 = 같은 값).

## 보고 형식
생성 파일 / verify 출력·exit code / 못 한 항목
