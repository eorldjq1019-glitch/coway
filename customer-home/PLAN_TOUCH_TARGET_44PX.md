# 모바일 터치 타겟 44px 보정 (customer-home)

## 배경
`.minimap-trigger`/`.all-products-trigger`(30px), `.text-size-control button`(18px),
`.all-products-wishlist-toggle`(22px)가 모두 모바일 터치 타겟 최소 권장 크기
44px에 못 미침.

## 작업 (`client/src/index.css` 파일 끝에 추가)
정확히 아래 블록을 그대로 추가할 것(값을 임의로 바꾸지 말 것):
```css
@media (max-width: 700px) {
  .minimap-trigger, .all-products-trigger { width: 44px; height: 44px; }
  .text-size-control button { width: 36px; height: 36px; }
  .all-products-wishlist-toggle { width: 36px; height: 36px; }
}
```
(원형 단독 트리거 2개는 44px 정석 적용, 알약 안에 붙어있는 밀집 컨트롤
2개는 헤더 폭 제약상 36px로 절충 — 이 값 그대로 쓸 것.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
