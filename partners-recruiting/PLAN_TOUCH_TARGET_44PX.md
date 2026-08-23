# 모바일 터치 타겟 44px 보정 (partners-recruiting)

## 배경
`.text-size-control button`(16px), `.share-button`(28px 높이)가 모바일 터치
타겟 최소 권장 크기 44px에 못 미침.

## 작업 (`client/src/index.css` 파일 끝에 추가)
정확히 아래 블록을 그대로 추가할 것(값을 임의로 바꾸지 말 것):
```css
@media (max-width: 700px) {
  .text-size-control button { width: 36px; height: 36px; }
  .share-button { min-height: 44px; }
}
```

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
