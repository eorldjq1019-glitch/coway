# 상담 신청 폼 진짜 근본 원인 수정 + 전체 동의 체크박스 추가

## 배경 (진짜 근본 원인 — 드디어 확인됨)
`client/src/components/home/ConsultDialog.tsx` 110번째 줄
`<form onSubmit={onSubmitConsultation}>`에 **`className="consult-form"`이
누락**돼 있었다. `client/src/index.css`에 `.consult-form` 관련 스타일이
전부 정의돼 있었지만(간격, 라벨 스타일, 입력창 테두리/배경/포커스 등),
실제 DOM의 `<form>` 요소엔 이 클래스가 한 번도 적용된 적이 없어서 전부
죽은 CSS였다. 그래서 폼이 브라우저 기본 스타일(라벨 인라인 흐름,
줄바꿈)로만 렌더링돼 사용자가 스크린샷으로 보여준 것처럼 라벨/입력이
이상하게 겹치고 흘러 보였다. 이전에 세 번이나 "zoom 버그"로 오진단했던
것은 전부 틀렸다 — CSS는 처음부터 옳았고 단지 클래스가 안 붙어 있었을
뿐이다.

## 작업

### 1. `client/src/components/home/ConsultDialog.tsx` 수정 (핵심 수정)
110번째 줄
```tsx
<form onSubmit={onSubmitConsultation}>
```
을
```tsx
<form className="consult-form" onSubmit={onSubmitConsultation}>
```
로 수정.

### 2. "전체 동의" 체크박스 추가
141~160번째 줄의 기존 두 `<label className="consent-line">` 블록
바로 앞에 새 전체 동의 체크박스를 추가:
```tsx
<label className="consent-line consent-all">
  <input
    type="checkbox"
    checked={consentAgreed && marketingConsent}
    onChange={(e) => {
      onConsentAgreedChange(e.target.checked);
      onMarketingConsentChange(e.target.checked);
    }}
  />
  <span>전체 동의</span>
</label>
```
그 다음에 오는 기존 두 `<label className="consent-line">`(개인정보
수집·이용 동의, 마케팅 수신 동의)는 그대로 유지 — 각각 독립적으로도
토글 가능해야 하므로 로직 변경 없음(체크박스 각각의 `onChange`는 기존
그대로). 두 번째 라벨의 `style={{ marginTop: "4px" }}`는 제거해도 됨(아래
CSS에서 `.consent-line` 자체에 간격을 주므로) — 제거할 것.

### 3. `client/src/index.css`에 "전체 동의" 스타일 추가
`.consent-line` 규칙 근처에 추가:
```css
.consult-form .consent-line { margin-top: 4px; }
.consent-all { padding-bottom: 9px; margin-bottom: 5px !important; border-bottom: 1px solid #e4d8c9; font-weight: 700; color: #45382e; }
.consent-all input { width: 15px !important; height: 15px !important; }
```
(`.consult-form .consent-line { margin-top: 4px; }`로 모든 동의 줄 사이
간격을 일괄 적용하고, 개별 라벨에 남아있던 인라인 `style` 대신 CSS로
통일 — 기존 `.consent-line` 규칙 자체(폰트 크기, 색상 등)는 건드리지
말고 이 규칙만 추가.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 상담 신청 다이얼로그를 열어서: (1) "이름"/"연락처"/
  "추천인 코드" 입력창이 각각 한 줄씩 세로로 정상 배치되고 테두리/배경이
  또렷하게 보이는지, (2) "전체 동의" 체크박스를 누르면 아래 두 체크박스가
  동시에 체크/해제되는지, (3) 아래 두 체크박스를 개별적으로 토글해도
  정상 작동하는지(둘 다 체크됐을 때만 "전체 동의"도 체크 표시되는지),
  (4) 상담 요청 버튼이 여전히 "개인정보 수집 동의" 체크 시에만 활성화되는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
