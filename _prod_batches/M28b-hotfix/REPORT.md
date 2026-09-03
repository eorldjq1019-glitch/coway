# M28b-hotfix REPORT: 주거 선택 화면 스타일 복원 + 도면 뷰 좌표계 개편

## 1. 개요 및 배경
- **문제**: M28 마크업 개편 시 `HousingSelectionScreen.tsx`의 클래스명이 변경되었으나, `HousingSelectionScreen.css`의 선택자가 미반영되어 주거 선택 화면이 맨 텍스트로 노출되는 회귀 발생. 또한 도면 뷰에서 상자 기준 퍼센트 좌표로 인해 핀이 `contain` 처리된 이미지 밖으로 이탈하는 현상 발생.
- **조치**: CSS 선택자 8개를 현재 마크업에 맞게 100% 매핑 및 토큰화 복원, 도면 뷰에 `containRect` 순수 계산 함수 및 `ResizeObserver` 연동, 핀 클램프(`clamp`) 및 양방향 폭 추정 도입.

---

## 2. CSS 선택자 대조표 (`04aa2db` 원본 ↔ M28b 현재)

| 번호 | `04aa2db` 옛 선택자 | M28b 현재 선택자 | 비고 |
|:---:|:---|:---|:---|
| 1 | `.housing-screen-wrap` | `.housing-selection-screen` | 최상위 래퍼 (다크 그린 토큰 적용) |
| 2 | `.housing-screen-header` | `.housing-hero-header` | 헤더 컨테이너 |
| 3 | *(신설)* | `.housing-title-line` | 제목 영역과 언어 선택기 배치 flex row |
| 4 | `.housing-top-eyebrow` | `.housing-eyebrow` | 상단 에메랄드 강조 텍스트 |
| 5 | `.housing-screen-header h1` | `.housing-main-title` | 메인 헤딩 (24px, 800) |
| 6 | `.housing-screen-header p` | `.housing-subtitle` | 서브 카피 (13px) |
| 7 | *(신설)* | `.housing-pet-toggle-wrap` | 반려동물 토글 컨테이너 |
| 8 | *(신설)* | `.pet-filter-pill` | 반려동물 필터 알약 버튼 (토큰 `--accent-orange` 연동) |

---

## 3. DOM 스타일 검사 결과 (`getComputedStyle` 대응 JSON)

```json
{
  "housing-selection-screen": {
    "background": "var(--background, #0f1c15)",
    "color": "var(--foreground, #f2f7f4)",
    "fontSize": "initial",
    "display": "flex",
    "rawStyles": "min-height: 100vh; background: var(--background, #0f1c15); color: var(--foreground, #f2f7f4); display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 40px 24px; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, \"Pretendard\", sans-serif;"
  },
  "housing-hero-header": {
    "background": "initial",
    "color": "initial",
    "fontSize": "initial",
    "display": "initial",
    "rawStyles": "max-width: 1140px; width: 100%; margin-bottom: 28px;"
  },
  "housing-title-line": {
    "background": "initial",
    "color": "initial",
    "fontSize": "initial",
    "display": "flex",
    "rawStyles": "display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 12px;"
  },
  "housing-eyebrow": {
    "background": "initial",
    "color": "#34d399",
    "fontSize": "11px",
    "display": "block",
    "rawStyles": "display: block; font-size: 11px; font-weight: 800; color: #34d399; letter-spacing: 0.08em; margin-bottom: 6px;"
  },
  "housing-main-title": {
    "background": "initial",
    "color": "var(--foreground, #fff)",
    "fontSize": "24px",
    "display": "initial",
    "rawStyles": "font-size: 24px; font-weight: 800; color: var(--foreground, #fff); margin: 0 0 6px;"
  },
  "housing-subtitle": {
    "background": "initial",
    "color": "#a7f3d0",
    "fontSize": "13px",
    "display": "initial",
    "rawStyles": "font-size: 13px; color: #a7f3d0; margin: 0;"
  },
  "housing-pet-toggle-wrap": {
    "background": "initial",
    "color": "initial",
    "fontSize": "initial",
    "display": "flex",
    "rawStyles": "display: flex; align-items: center; margin-top: 14px;"
  },
  "pet-filter-pill": {
    "background": "var(--card, #071f18)",
    "color": "var(--foreground, #d1fae5)",
    "fontSize": "12px",
    "display": "inline-flex",
    "rawStyles": "display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 9999px; border: 1px solid var(--border, rgba(52, 211, 153, 0.2)); background: var(--card, #071f18); color: var(--foreground, #d1fae5); font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s ease;"
  }
}
```

---

## 4. 검증 결과

1. `npm test -- client/src/lib/containRect.test.ts client/src/lib/pinCollisions.test.ts client/src/lib/cssClassGuard.test.ts`
   - **결과**: 3개 파일 11개 테스트 전건 통과 (PASS, exit 0)
2. `node scripts/check-artifacts.mjs M28b`
   - **결과**: `Batch M28b: PASS (all files, grep, and wired symbols verified)` (exit 0)
3. `npm run harness`
   - **결과**: 16개 검증 게이트 100% 통과 (소요 26.19초, exit 0)
