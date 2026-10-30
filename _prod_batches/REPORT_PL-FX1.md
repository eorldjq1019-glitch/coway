# REPORT: PL-FX1

## 1. 개요
- intent: PL-FX1 — 세컨드잡 /privacy·/terms 다크 모드 대비 개선(라이트 고정) 및 관리자 알림창 안 읽은 알림 대비 개선.
- risk: low
- attempt: 1

## 2. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/client/src/pages/LegalPage.tsx`
- `partners-recruiting/client/src/pages/legalMarkdown.tsx`
- `partners-recruiting/client/src/styles/landing.css`
- `partners-recruiting/client/src/components/landing/fx1.legalLight.test.tsx` (신규)
- `customer-home/client/src/components/admin/NotificationBell.tsx`
- `customer-home/client/src/components/admin/fx1.notificationContrast.test.tsx` (신규)
- `_prod_batches/REPORT_PL-FX1.md` (신규)

## 3. 핵심 변경 내역
1. **세컨드잡 처리방침 및 약관 화면 라이트 고정**:
   - `LegalPage.tsx`: Tailwind 다크/테마 의존 클래스(`bg-background`, `text-foreground`, `bg-card/80`, `border-border`, `text-muted-foreground`) 제거. 루트 래퍼에 `lp-legal` 추가, 카드에 `lp-legal-card`, 보조 문구에 `lp-legal-sub` 클래스 적용.
   - `legalMarkdown.tsx`: 본문 문단 `<p>`의 `text-foreground/80` 클래스를 `legal-md-p`로 교체.
   - `landing.css`: `.lp.lp-legal` 및 `html.dark .lp.lp-legal` 규칙을 추가하여 배경 `var(--white)`, 본문 및 제목 `var(--neutral-main)`, 보조 문구 `var(--neutral-sub)`, 테두리선 `var(--neutral-weak2)`으로 강제 고정하여 다크 모드에서도 라이트 테마 유지.
2. **관리자 알림창 안 읽은 알림 대비 개선**:
   - `NotificationBell.tsx`: 안 읽은 알림 행의 배경을 `var(--admin-accent-glow)`에서 고대비 `var(--admin-info-soft)`로 변경하고, 좌측에 `borderLeft: "3px solid var(--admin-accent)"` 악센트 바 추가.
3. **단위 테스트 추가 및 검증**:
   - `fx1.legalLight.test.tsx`: 다크 모드 활성화 상태에서 테마 클래스 부재, `lp-legal` 적용 및 CSS 토큰 무결성 검증 (8 passed).
   - `fx1.notificationContrast.test.tsx`: 안 읽은 알림의 `admin-info-soft` 배경 및 `admin-accent` 좌측 테두리 적용 검증 (1 passed).

## 4. 검증 결과 (Exit 0)
- `partners-recruiting`:
  `npx vitest run client/src/components/landing/fx1.legalLight.test.tsx client/src/components/landing/br2a.legalKakaoDays.test.tsx --testTimeout=20000`
  -> 2 test files passed, 8 tests passed (Exit code 0).
- `customer-home`:
  `npx vitest run client/src/components/admin/fx1.notificationContrast.test.tsx --testTimeout=20000`
  -> 1 test file passed, 1 test passed (Exit code 0).
- git diff 한글 깨짐(`??`) 여부 확인: 이상 없음.

## 5. 미완료 / 범위 밖 발견 사항
- 없음.
