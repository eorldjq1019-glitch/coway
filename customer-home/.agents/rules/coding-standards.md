---
trigger: always_on
---

# 코딩 & 품질 규칙

1. **Karpathy 4대 원칙**: Think First, Simplicity First, Surgical Changes, Goal-Driven.
2. **200줄 단일 책임 원칙**: 모든 신규/수정 파일 200줄 이하 엄격 유지 (초과 시 Custom Hook, 하위 컴포넌트, 유틸 분리).
3. **TypeScript Strict Mode 100%**: `tsc --noEmit` 실행 시 0 에러 유지.
4. **Anti-! 규칙**: `!` (Non-null Assertion) 연산자 사용 전면 금지 -> 옵셔널 체이닝/널 병합 활용.
5. **i18n 다국어 자동 적용**: 신규 UI 컴포넌트 생성 시 다국어 키 체계 즉시 적용.
6. **메모리 누수 방지**: 룸투어 인터랙션, 드래그/리사이즈 이벤트 리스너의 `useEffect` cleanup 함수 필수 작성.
