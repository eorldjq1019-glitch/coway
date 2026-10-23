---
intent: PL-UI1 — 사장님 10-23 운영 화면 스크린샷 3장. ① 관리자 '홈 화면 편집'(/store-site/home-editor) 이 "문제가 발생했습니다"로 열리지 않음 — 콘솔 `Error: useStoreUi must be used within StoreUiProvider at useConsultKey … StoreHomeContent`(고객 홈 섹션 HomeQuickConsult 가 StoreUiContext 를 쓰게 바뀌었는데 편집기 미리보기는 StoreUiProvider 밖에서 StoreHomeContent 를 그림) ② '새 배너 등록' 창의 항목 이름(배너 구분·제목·부제목·이미지 주소·연결 링크·시작/종료 일시·게시 여부)이 어두운 화면에서 거의 안 보임 — 창이 body 로 포털되는데 `admin-dialog` 클래스가 없어 :root 의 밝은 화면용 글자색(#111)을 받음. 같은 누락 창 4개 ③ 제품 편집 '추천 주거 형태'·'AI 배경 자동 제거' 체크박스가 글자 위에 따로 떠 있음 — `.form-section label { flex-direction: column }` 이 체크박스 줄에도 걸림.
risk: low
owns:
  - customer-home/client/src/pages/AdminHomeEditor.tsx
  - customer-home/client/src/pages/AdminHomeEditor.ui1.test.tsx
  - customer-home/client/src/components/admin/store-site/BannerEditDialog.tsx
  - customer-home/client/src/components/admin/growth/RuleEditDialog.tsx
  - customer-home/client/src/components/admin/CatalogSeedButton.tsx
  - customer-home/client/src/components/admin/AdminProductImagePicker.tsx
  - customer-home/client/src/components/admin/adminDialog.ui1.test.tsx
  - customer-home/client/src/pages/AdminProductCatalog.css
  - customer-home/client/src/components/admin/AdminProductFormBasic.tsx
  - customer-home/client/src/components/admin/AdminProductImageUpload.tsx
  - _prod_batches/REPORT_PL-UI1.md
owns_source: 클로드 확인(main 5250607) — client/src/pages/AdminHomeEditor.tsx(159줄) :5 `import { StoreHomeContent } from "@/store/StoreHomeContent"`, :111 `<StoreHomeContent layout={editor.layout} showHidden wrapSection={wrapSection} />`(StoreUiProvider 없음) / client/src/store/StoreUiContext.tsx:40 `StoreUiProvider`, :113-117 useStoreUi 가 Provider 밖이면 throw / 고객 쪽은 client/src/store/StoreLayout.tsx:54 에서 감쌈 / 기존 시험 client/src/pages/AdminHomeEditor.publish.test.tsx:173 `render(<AdminHomeEditorContent />)`(StoreUiProvider 없이 통과 중 — 시험 목이 섹션을 가렸을 수 있음) / 창: admin-dialog 클래스 없는 DialogContent — store-site/BannerEditDialog.tsx:40, growth/RuleEditDialog.tsx:107, CatalogSeedButton.tsx:73, AdminProductImagePicker.tsx:73(기존 시험 client/src/components/admin/adminDialog.test.tsx:59-61 이 다른 창의 admin-dialog 를 검사하는 방식) / 토큰: client/src/pages/adminTokens.css:1-6 :root 밝은 값, client/src/pages/adminDarkControls.css:10-16 `.admin-dialog` 밝은 값·:55-62 `html.admin-dark .admin-dialog` 어두운 값 / 체크박스: client/src/pages/AdminProductCatalog.css:145-151 `.form-section label { display:flex; flex-direction:column; … }`, AdminProductFormBasic.tsx:84-91(주거 형태 label 3개, inline style 에 flexDirection 없음), AdminProductImageUpload.tsx:104-111 `.product-ai-bg-toggle`(AdminProductCatalog.css:245-252 inline-flex, 방향 미지정).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-UI1 — 홈 편집기 오류·안 보이는 창 글자·체크박스 줄

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로. **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-UI1-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **홈 편집기**(시험 먼저 AdminHomeEditor.ui1.test.tsx): 고객 홈 섹션을 목으로 가리지 말고 실제 StoreHomeContent + HomeQuickConsult 가 켜진 기본 레이아웃으로 AdminHomeEditor 미리보기를 렌더했을 때 throw 하지 않음(지금은 실패해야 한다). 고침: AdminHomeEditor.tsx 미리보기 `<main>` 안을 `<StoreUiProvider>` 로 감싼다(StoreLayout.tsx:54 와 같은 Provider, 다른 상태·로직 추가 금지).
2. **창 글자색**(시험 먼저 adminDialog.ui1.test.tsx — 네 창 각각 열었을 때 `.admin-dialog` 요소가 있음): 위 4개 DialogContent className 에 `admin-dialog` 추가(기존 클래스 유지).
3. **체크박스 줄**: AdminProductCatalog.css 에 `.form-section label:has(> input[type="checkbox"]), .form-section label.form-check { flex-direction: row; align-items: center; }` 와 `.form-section input[type="checkbox"] { width: auto; height: auto; padding: 0; }`(기존 `.form-section input` 규칙이 체크박스를 늘리지 않게) 추가. AdminProductFormBasic.tsx 주거 형태 label 3개와 AdminProductImageUpload.tsx `.product-ai-bg-toggle` label 에 `form-check` 클래스를 붙인다(`:has` 미지원 대비). 다른 입력칸 모양은 그대로.

## 하지 마라 / 해도 된다
- 하지 마라: StoreHomeContent·HomeQuickConsult·StoreUiContext 수정(고객 화면 쪽), 창 내용·동작 변경, 토큰 값 변경.
- 해도 된다: 새 시험 파일.
