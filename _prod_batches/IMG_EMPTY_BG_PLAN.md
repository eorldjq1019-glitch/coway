---
intent: 쇼룸 배경 6장(카드용 slide3_*·도면용 plan_*, 원룸·투룸·84A)에서 그려진 가전·라벨만 지운 "빈 방" 버전을 만든다 — M51 슬롯 배치의 배경. 코드 수정 없음, 이미지 산출물만
risk: low
owns:
  - _prod_batches/IMG-EMPTY-BG/**
verify: node -e "const fs=require('fs');const d='_prod_batches/IMG-EMPTY-BG/out';const need=['slide3_studio','slide3_tworoom','slide3_84a','plan_studio','plan_tworoom','plan_84a'];const miss=need.filter(n=>!fs.existsSync(d+'/'+n+'_empty.jpg'));console.log(miss.length?'MISSING '+miss.join(','):'ALL 6 PRESENT');process.exit(0)"
attempt: 1
prior_failure:
  - 클로드가 OpenCV 인페인팅(Telea/NS)·주변 바닥 패치 이동으로 시도했으나 마루 결이 뭉개지거나 침대·조명이 끌려와 실패했다. 픽셀 보간이 아니라 생성형 인페인팅이 필요하다
open:
  - none
---

# IMG — 빈 방 배경 6장 제작 (코드 커밋 없음)

## 규칙
- **코드·자산 파일 수정 금지.** `client/public/assets/` 원본은 읽기만 한다. 결과는 `_prod_batches/IMG-EMPTY-BG/out/`에만 쓴다(클로드가 검수 후 자산 폴더로 옮긴다). git 커밋·push 금지. 세컨드브레인 접근 금지.
- 사용 가능한 이미지 생성/편집 도구(Antigravity 내장 이미지 도구, 또는 이 저장소의 `customer-home/server/_core/imageGeneration.ts`가 쓰는 제공자)를 쓴다. 도구가 전혀 없으면 `out/NO_TOOL.md`에 확인한 도구 목록과 이유를 적고 종료한다 — 픽셀 인페인팅(OpenCV 등)으로 대체하지 마라(이미 실패한 방법).

## 입력 → 출력
| 입력(`customer-home/client/public/assets/`) | 지울 것 | 출력(`out/`) |
|---|---|---|
| `slide3_studio.jpg` 1280×714 | 화분 옆 흰색 공기청정기 1대(좌표 대략 x 390~490, y 400~575) | `slide3_studio_empty.jpg` |
| `slide3_tworoom.jpg` 1280×714 | 거실 소파 옆 흰색 공기청정기 1대 | `slide3_tworoom_empty.jpg` |
| `slide3_84a.jpg` 1280×714 | 코웨이 가전 6종(정수기·주방수전·인덕션·공기청정기·비데 등), 상단 영문 라벨 6줄과 지시선, 좌하단 도면 삽입, "84A ㎡ (approx…)" 텍스트, 치수선 | `slide3_84a_empty.jpg` |
| `plan_studio.jpg` / `plan_tworoom.jpg` / `plan_84a.jpg` | 각 도면 위 가전 아이콘·라벨(있는 것만) | `plan_*_empty.jpg` |

## 품질 기준(하나라도 어기면 그 장은 재시도, 최대 3회)
1. 크기 정확히 원본과 동일(1280×714 등), JPEG 품질 90 이상.
2. **가구·벽·창·바닥 배치가 원본과 동일** — 지운 영역 밖 픽셀은 바뀌지 않아야 한다(마스크 편집/인페인팅 방식, 전체 재생성 금지). 검증: 원본과 결과의 지운 영역 밖 절대차 평균이 8/255 이하(스크립트로 계산해 REPORT에 숫자 기재).
3. 지운 자리는 주변 바닥·벽이 자연스럽게 이어진다(마루 결 방향 유지). 새 물건·사람·글자 생성 0.
4. 84A는 라벨·지시선·도면 삽입을 지운 뒤 그 자리가 배경 흰색으로 깨끗해야 한다.

## REPORT (`_prod_batches/IMG-EMPTY-BG/REPORT.md`)
장별: 사용 도구·프롬프트/마스크 요약, 시도 횟수, 기준 2의 수치, 원본↔결과 나란히 비교 이미지 파일명(`out/compare_<name>.png`, 좌 원본 / 우 결과). 실패한 장은 "미제작" + 이유.
