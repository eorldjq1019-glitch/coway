# 관리자 모바일 반응형 고도화 — 2단계: 개별 페이지 콘텐츠 보완

## 배경 (감사 결과)
`client/src/pages/AdminProductCatalog.css`(실제 DB 연동 제품 관리 화면)는
미디어쿼리가 **0개**다. `.form-row-2`/`.form-row-3`/`.form-row-4`(127~143번째
줄 근처)가 각각 고정 2/3/4열 그리드라서, `.product-form-grid`(76~80번째
줄, `repeat(auto-fit, minmax(320px, 1fr))`)가 한 섹션을 320px까지 좁혔을 때
그 안에서 3~4개 입력 필드가 한 줄에 욱여넣어져 사실상 못 쓰는 크기가 된다.
`.admin-catalog-hero`(7~16번째 줄, 제목+설명+액션 버튼 flex row)도
`flex-wrap`이 없어 좁은 화면에서 가로로 넘칠 수 있다. (참고:
`.product-table-wrapper { overflow-x: auto; }`은 이미 있어서 표 자체는 가로
스크롤로 봐줄 만함 — 표는 손대지 않을 것.)

나머지 17개 `Admin*.css` 파일은 대부분 미디어쿼리가 1~2개뿐이라 커버리지가
얕다. 참고로 `client/src/pages/AdminShell.tsx`/`AdminShell.css`(공통
레이아웃 셸)의 모바일 대응은 **별도 작업(PLAN_ADMIN_MOBILE_SHELL.md)에서
동시에 진행 중**이므로 이 작업에서는 건드리지 말 것 — git 충돌 방지를 위해
`AdminShell.tsx`/`AdminShell.css` 두 파일은 이 작업에서 절대 수정하지 말 것.

## 작업

### `client/src/pages/AdminProductCatalog.css` (구체적으로 명시)
파일 끝에 아래 블록 추가:
```css
@media (max-width: 700px) {
  .admin-catalog-hero { flex-direction: column; align-items: stretch; }
  .admin-catalog-hero-actions { flex-wrap: wrap; }
  .form-row-2, .form-row-3, .form-row-4 { grid-template-columns: 1fr; }
  .product-form-header { flex-direction: column; align-items: flex-start; gap: 8px; }
}
```

### 나머지 17개 `Admin*.css` 파일 (`AdminAuditLog.css`, `AdminAuth.css`,
`AdminBulkEditPanel.css`, `AdminCustomers.css`, `AdminDashboard.css`,
`AdminEnterpriseCenter.css`, `AdminGrowthStudio.css`, `AdminImageEditor.css`,
`AdminOperationsMonitor.css`, `AdminPartnerCampaigns.css`,
`AdminPartnerContent.css`, `AdminPartnerLeads.css`, `AdminPartnerStyles.css`,
`AdminReferralPerformance.css`, `AdminSceneEditor.css`, `AdminTagManager.css`,
`AdminUserApproval.css`) — 파일마다 구체적 레이아웃이 다르므로, 각 파일에
대해 아래 **기계적 점검 절차**를 순서대로 적용할 것:

1. `grid-template-columns: repeat(N, ...)` 또는 `1fr 1fr` 같은 **고정
   다열(2열 이상) 그리드**를 쓰는 규칙을 전부 찾는다.
2. 그 규칙이 이미 `@media (max-width: ...)` 안에서 1열로 오버라이드되고
   있는지 확인한다. 이미 있으면 손대지 않는다.
3. 오버라이드가 없으면, 해당 파일 끝에 `@media (max-width: 700px) { .그-셀렉터 { grid-template-columns: 1fr; } }`
   형태로 추가한다(여러 개면 같은 미디어쿼리 블록 안에 셀렉터를 모아서 한
   번에).
4. `justify-content: space-between`이 걸린 **flex row 헤더/툴바** 규칙 중
   `flex-wrap`이 없는 것을 찾아서, 같은 700px 미디어쿼리 블록에
   `.그-셀렉터 { flex-wrap: wrap; }`을 추가한다(내용이 넘칠 위험이 있는
   것만 — 이미 좁아도 되는 요소는 건드리지 않는다).
5. `<table>` 요소를 감싸는 wrapper가 있는데 `overflow-x: auto`(또는
   `overflow: auto`)가 없으면 추가한다. 이미 있으면 손대지 않는다.
6. 클릭 가능한 버튼/아이콘 버튼 중 명시적으로 `width`/`height`가 44px
   미만으로 고정된 것이 700px 미디어쿼리 안에 있다면 44px로 올린다(데스크톱
   기본값은 건드리지 않음 — 모바일 미디어쿼리 안에서만).

**중요**: 이미 반응형 처리가 잘 되어 있어 보이는 규칙(예: `AdminSceneEditor.css`는
이미 7개의 미디어쿼리로 상당히 촘촘하게 대응돼 있음 — 확인 후 문제 없으면
그대로 둘 것)은 억지로 손대지 말 것. 목표는 "고정 다열 그리드가 좁은
화면에서 안 눌리게" + "표는 스크롤되게" + "버튼이 터치하기 충분히 크게" 세
가지이지, 디자인을 새로 만드는 게 아니다.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 브라우저 창을 700px 이하로 줄여서 `/admin/products`에서
  제품 등록 폼이 1열로 정리되는지, 나머지 관리자 페이지 몇 곳을 훑어서
  (`/admin`, `/admin/customers`, `/admin/growth` 등) 명백히 눌리거나
  넘치는 요소가 없는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
