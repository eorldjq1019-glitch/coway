# PLAN: 모바일 터치 타겟 44px 감사 및 보정 (customer-home + partners-recruiting)

## 배경
오늘 세션에서 새로 만든 아이콘 버튼들이 터치 타겟 최소 권장 크기(44×44px,
`ui-ux-pro-max` 스킬 가이드라인)에 못 미치는 것으로 확인됨:
- customer-home: `.minimap-trigger`/`.all-products-trigger`(30px),
  `.text-size-control button`(18px), `.all-products-wishlist-toggle`(22px)
- partners-recruiting: `.text-size-control button`(16px), `.share-button`(28px 높이)

두 프로젝트가 완전히 분리된 코드베이스라 파일 소유권(OWNS)이 자연스럽게
겹치지 않는다 — Leaf 2개를 완전 병렬로 동시 디스패치한다.

## Leaf 분할 (Depth 2, Tier 1 — 순수 CSS 조정)

| Leaf | Scope | OWNS | 비고 |
|---|---|---|---|
| leaf-1.1 | customer-home 터치 타겟 보정 | `customer-home/client/src/index.css` | 모바일(`max-width:700px`) 전용 오버라이드 |
| leaf-1.2 | partners-recruiting 터치 타겟 보정 | `partners-recruiting/client/src/index.css` | 동일 원칙, 별도 파일 |

Needs: 둘 다 없음(선행 의존성 없음) — 즉시 READY, 동시 런칭.

## 절충 원칙
원형 트리거 버튼(`.minimap-trigger`, `.all-products-trigger`)처럼 주변에
여백이 충분한 단독 아이콘 버튼은 정석대로 44px까지 올린다. `.text-size-control`처럼
"가 -/+" 두 버튼이 좁은 알약(pill) 안에 붙어 있는 밀집 컨트롤은 44px씩
적용하면 헤더 폭을 과도하게 차지하므로 36px로 절충(완전한 44px보다는
작지만 기존 16~18px보다는 훨씬 개선됨) — 이 판단은 Leaf 작업자가 임의로
더 낮추지 말고 이 문서의 값을 그대로 따를 것.

## Root 통합 검증
두 Leaf가 모두 VERIFIED되면, 각 프로젝트에서 `npx tsc --noEmit`과
`npm run build`를 1회씩 실행해서 회귀가 없는지 확인(GATES.md 참고).
