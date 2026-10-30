# REPORT PL-UI1: 관리자 전면 개편(장팀장렌탈 v2 디자인 토큰 + Liquid Glass 셸)

- **작업 일시**: 2026-10-31
- **차수**: 3차 (토큰·글라스·셸 7개 파일 + 시험 2종 집중)
- **범위**: CSS 전용 (TSX/로직 무변경, 문의 누락 위험 원천 배제)

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/client/src/pages/adminTokens.css`: v2 디자인 시스템 토큰 적용(accent #4154FF, bg #F7F8FB 등) 및 adminGlass.css import
- `customer-home/client/src/pages/adminGlass.css` (신규): Apple Liquid Glass 규칙 (사이드바, 상단 바, 대화상자/시트 4곳 한정, 밑색 알파 >= 0.86, saturate(180%), @supports not 및 prefers-reduced-transparency 폴백 완비)
- `customer-home/client/src/pages/AdminShell.css`: 셸/다크 테마 토큰 및 사이드바/상단 바 글라스 스타일 연동, Pretendard 글꼴 패밀리
- `customer-home/client/src/pages/adminDarkControls.css`: 대화상자 backdrop-filter: none 강제를 고대비 Liquid Glass 규칙으로 개편
- `customer-home/client/src/pages/AdminButtons.css`: 버튼 최소 높이 40px(모바일 44px), 반경 12px, hover/active 색상 및 focus-visible 링 고대비 보정
- `customer-home/client/src/pages/AdminPartnerStyles.css`: 하드코딩 색상을 관리자 토큰으로 전환, 카드 반경 16px 및 그림자 토큰 적용
- `customer-home/client/src/components/admin/AdminNavAccordion.css`: 사이드바 아코디언 폰트/보더/토큰 연동
- `customer-home/client/src/pages/ui1.glassTheme.test.ts` (신규): 토큰 정합성, 글라스 속성, 알파 >= 0.86, 비허용 영역 배제, 파이프라인 탭 보존 검증

## 2. 파일별 바꾼 줄 수
- `customer-home/client/src/pages/adminTokens.css`: +42 / -10
- `customer-home/client/src/pages/adminGlass.css`: +102 (신규)
- `customer-home/client/src/pages/AdminShell.css`: +16 / -16
- `customer-home/client/src/pages/adminDarkControls.css`: +20 / -18
- `customer-home/client/src/pages/AdminButtons.css`: +27 / -6
- `customer-home/client/src/pages/AdminPartnerStyles.css`: +24 / -23
- `customer-home/client/src/components/admin/AdminNavAccordion.css`: +6 / -6
- `customer-home/client/src/pages/ui1.glassTheme.test.ts`: +78 (신규)

## 3. verify 실제 출력과 exit code
단독 대상 vitest 실행:
`npx vitest run client/src/pages/ui1.glassTheme.test.ts client/src/pages/adminTokens.test.ts client/src/pages/adminTokenAliases.test.ts client/src/lib/colorLiteralGuard.test.ts client/src/lib/cssClassGuard.test.ts client/src/lib/minFontGuard.test.ts --testTimeout=20000`

```text
 RUN  v5.0.5 C:/tmp/ui1b1031

 Test Files  6 passed (6)
      Tests  20 passed (20)
   Start at  03:21:05
   Duration  1.45s (tests 64%, import 16%, transform 14%, worker 6%)
```
- **Exit Code**: 0 (PASS)

## 4. 처리하지 못한 항목
- 없음 (3차 범위 지침 100% 충족)

## 5. 범위 밖이라 안 고친 발견 사항
- 개별 세부 관리자 페이지(AdminProductCatalog.css 등)의 나머지 인라인 하드코딩 색상은 3차 지침에 따라 다음 차수로 이관.
