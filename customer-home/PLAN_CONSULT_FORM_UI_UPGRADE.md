# 상담 신청 폼(.consult-form) UI 개선 — 흐릿한 입력창을 또렷하게, 간격 개선

## 배경
사용자 지적: `ConsultDialog`의 상담 신청 폼("이름"/"연락처"/"추천인 코드"
입력) UI가 별로다 — 스크린샷 확인 결과 원인은 zoom 버그가 아니라(이전
세 라운드의 진단은 틀렸음, 이번엔 순수 디자인 품질 문제) 아래와 같은
디자인 완성도 문제:
- 입력창 테두리가 `1px solid #d8cebf`(연한 베이지)라 배경과 거의 구분이
  안 돼서 입력창인지 텍스트인지 헷갈림
- 배경도 `rgba(255,255,255,.52)`로 반투명이라 붕 떠 보임
- 라벨 폰트가 10px로 작고 입력창과 라벨 사이/필드 사이 간격(`gap: 6px`/
  `gap: 11px`)이 좁아서 전체적으로 빽빽해 보임
- 포커스 시 아무 시각적 피드백이 없음(다이얼로그 전체엔
  `button:focus-visible, input:focus-visible { outline: 2px solid
  #d46f3a; outline-offset: 3px; }`가 있긴 하지만 얇은 outline만으로는
  약함)

## 작업 (`client/src/index.css`, `.consult-form` 관련 규칙을 찾아서 교체)

기존:
```css
.consult-form { display: grid; gap: 11px; }.consult-form label:not(.consent-line) { display: grid; gap: 6px; color: #5c5145; font-size: 10px; font-weight: 700; }.consult-form input:not([type="checkbox"]) { width: 100%; border: 1px solid #d8cebf; border-radius: 0; padding: 11px; background: rgba(255,255,255,.52); color: #30291f; font-size: 12px; font-weight: 400; }.consult-form input::placeholder { color: #a49a8c; }
```

아래로 교체:
```css
.consult-form { display: grid; gap: 16px; }
.consult-form label:not(.consent-line) { display: grid; gap: 7px; color: #5c5145; font-size: 11px; font-weight: 700; letter-spacing: .02em; }
.consult-form input:not([type="checkbox"]) { width: 100%; border: 1.5px solid #cbbba8; border-radius: 0; padding: 13px 14px; background: #fffdfa; color: #30291f; font-size: 13px; font-weight: 400; transition: border-color .16s ease, box-shadow .16s ease; }
.consult-form input:not([type="checkbox"]):hover { border-color: #b6a189; }
.consult-form input:not([type="checkbox"]):focus { outline: none; border-color: #d46f3a; box-shadow: 0 0 0 3px rgba(212,111,58,.14); }
.consult-form input::placeholder { color: #b3a696; }
```

(핵심 변경: 테두리 `#d8cebf`→`#cbbba8`로 진하게+`1.5px`로 두껍게, 배경
반투명→`#fffdfa`(거의 불투명 아이보리)로 또렷하게, `padding`
`11px`→`13px 14px`로 여유, 필드 간 `gap` `11px`→`16px`, 라벨 폰트
`10px`→`11px`, 포커스 시 브랜드 오렌지 테두리+은은한 그림자 링으로 명확한
피드백. `border-radius: 0`은 이 앱 전체의 각진 디자인 언어와 일관되게
유지 — 둥글게 바꾸지 말 것.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 상담 신청 다이얼로그를 열어서 입력창 테두리가 또렷하게
  보이는지, 클릭(포커스) 시 오렌지 테두리+그림자가 나타나는지, 필드 사이
  간격이 여유 있어 보이는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
