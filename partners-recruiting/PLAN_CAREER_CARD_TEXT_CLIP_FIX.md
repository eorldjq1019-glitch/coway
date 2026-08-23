# 활동 시나리오 카드(career-card) 텍스트 잘림 수정

## 배경 (근본 원인)
사용자가 소개 페이지의 "내게 맞는 활동 시작 방식" 카드 섹션에서 "차근차근"이라는
단어가 카드 오른쪽 경계에서 잘려 보인다고 지적(스크린샷 확인, `.career-story`
문단 — `client/src/pages/Home.tsx` 136번째 줄
`<p className="career-story">{scenario.story}</p>`, 텍스트 예시: "온라인 교육과
전용 도구를 통해 활동 방식과 기본 절차를 차근차근 익힐 수 있습니다.").

원인: `client/src/index.css` 19번째 줄 `body { ...; word-break: keep-all; ...}`
(한글 타이포 관례상 공백으로 구분된 단어 중간에서 줄바꿈되지 않게 하는 전역
설정)와 `.career-card { ...; overflow: hidden; ...}`(83번째 줄, 카드 모서리를
둥글게 자르기 위한 클리핑)가 겹치는 상황에서, 이번에 적용한 ChosunGu 폰트가
Noto Sans KR보다 글자당 가로폭이 넓어서 "차근차근"처럼 공백 없는 한 덩어리
단어가 카드 안쪽 너비를 넘어서게 됐다. `word-break: keep-all`은 이 단어를
중간에서 꺾지 않고 통째로 다음 줄로 넘기거나(넘길 공간이 있으면) 넘길 곳이
없으면 그대로 넘쳐흐르게 두는데, 지금은 문단 폭 자체가 넘치는 상황이라 카드의
`overflow: hidden`에 걸려 그 넘친 부분이 시각적으로 잘려 보인다.

## 작업 (`client/src/index.css`)
`.career-story` 규칙(95번째 줄
`.career-story { position: relative; z-index: 1; margin: 18px 0 0; color: #444;
font-size: 13px; font-weight: 500; line-height: 1.75; letter-spacing: -0.6px; }`)에
`overflow-wrap: break-word;`를 추가할 것:
```css
.career-story { position: relative; z-index: 1; margin: 18px 0 0; color: #444; font-size: 13px; font-weight: 500; line-height: 1.75; letter-spacing: -0.6px; overflow-wrap: break-word; }
```
(`word-break: keep-all`는 그대로 유지 — 평소엔 단어 중간에서 안 꺾이다가, 정말
그 단어 하나가 카드 폭보다 넓어서 다른 방법이 없을 때만 예외적으로 꺾이도록
하는 표준적인 조합. 전역 `body`의 `word-break: keep-all`은 절대 건드리지 말 것 —
다른 모든 페이지의 한글 줄바꿈 품질에 영향을 주므로 범위를 벗어남.)

같은 카드 안의 다른 텍스트 요소들(`.career-pre`, `.career-amount`, `.career-job`)도
같은 근본 원인(넓은 단어 + 카드 clipping)에 잠재적으로 노출돼 있으므로, 동일하게
`overflow-wrap: break-word;`를 각각 추가할 것(90~98번째 줄 근처 4개 규칙 모두):
- `.career-pre`
- `.career-amount`
- `.career-story` (위에서 이미 처리)
- `.career-job`

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 소개 페이지의 "내게 맞는 활동 시작 방식" 카드 3장 모두
  텍스트가 카드 경계 안에서 완전히 보이는지("차근차근" 포함 전체 문장이 잘리지
  않고 줄바꿈되는지) 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
