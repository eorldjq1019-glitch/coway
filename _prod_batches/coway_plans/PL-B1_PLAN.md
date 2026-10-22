---
intent: PL-B1 — 홈 에디터 게시 결함(마스터 플랜 v2 B1). 화면이 게시·되돌리기 요청에 expectedPublishedRevisionId 를 안 보내 첫 게시 이후 모든 게시·되돌리기가 PUBLISH_CONFLICT 로 실패하고, 점검 호출 실패를 '문제 없음'으로 보이며, 충돌 시 원문 코드("PUBLISH_CONFLICT")가 토스트로 노출된다.
risk: medium
owns:
  - customer-home/client/src/pages/AdminHomeEditor.tsx
  - customer-home/client/src/components/admin/home-editor/useHomeEditorState.ts
  - customer-home/client/src/components/admin/home-editor/useDraftAutosave.ts
  - customer-home/client/src/components/admin/home-editor/usePublishActions.ts
  - customer-home/client/src/components/admin/home-editor/IssuesPanel.tsx
  - customer-home/client/src/components/admin/home-editor/homeEditorTexts.ts
  - customer-home/client/src/components/admin/home-editor/useHomeEditorState.test.ts
  - customer-home/client/src/pages/AdminHomeEditor.publish.test.tsx
  - _prod_batches/REPORT_PL-B1.md
owns_source: 클로드 확인(10-23 서브에이전트 조사 파일:줄) — 서버 editorState 가 publishedRevisionId 반환(routers/homeLayout.ts:67-80, homeLayoutStore.ts:78-86), 훅 useHomeEditorState.ts:16 이 쿼리를 내부에서만 쓰고 반환부 :168-184 에 publishedRevisionId 없음, 화면 게시 :77-88·되돌리기 :97-104 가 expected 미전달, 점검 실패 삼킴 :50, IssuesPanel.tsx:15-16·68-71 실패 상태 없음, 문구 homeEditorTexts.ts:9-10·44·61-64, 충돌 판별 선례 useHomeEditorState.ts:71, 디바운스 저장 useHomeEditorState.ts:59-75. 서버 파일(homeLayoutStore.ts 199줄·routers/homeLayout.ts 198줄)은 수정 불필요 — owns 제외. 서버 시험(homeLayout.router.test 7번, homeLayoutStore.test :274·:297-335)은 이미 서버 동작을 덮는다. admin-qa 에 홈 에디터 시나리오 없음(통합 때 클로드가 추가). AdminHomeEditor.tsx 196줄 → 게시·되돌리기 핸들러는 새 훅 usePublishActions.ts 로 분리. locales 불필요(문구는 homeEditorTexts.ts).
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과 의존 게이트 6개만 건너뛰는 확립된 레인 모드(묶음 배포 때 클로드가 실주행 후 전체 하네스로 확인). 나머지 게이트 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 client/src/pages/AdminHomeEditor.tsx client/src/components/admin/home-editor/useHomeEditorState.ts client/src/components/admin/home-editor/useDraftAutosave.ts client/src/components/admin/home-editor/usePublishActions.ts client/src/components/admin/home-editor/IssuesPanel.tsx client/src/components/admin/home-editor/homeEditorTexts.ts
attempt: 1
open:
  - none
---

# PL-B1 — 홈 에디터 게시

## 공통 규칙
1. 재해석 금지. 서버 파일 수정 금지(owns 밖). 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
2. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에).
3. 200줄 이하 — 게시·되돌리기 핸들러는 새 파일 `usePublishActions.ts` 로.
4. 커밋은 항목 1~3 각각 독립(`fix(coway): PL-B1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·FAIL→PASS·항목별 판정).

## 결정
- 훅 `useHomeEditorState` 반환에 `publishedRevisionId: editorStateQuery.data?.publishedRevisionId ?? null` 추가(별도 상태 만들지 마라 — invalidate/refetch 로 자동 갱신).
- **자동 저장 분리 + flush**: 훅의 저장 로직(scheduleSave·타이머·ref)은 새 파일 `useDraftAutosave.ts` 로 옮긴다(useHomeEditorState.ts 185줄 — 200줄 한도). 그 안에 `pendingLayoutRef`(예약된 layout)와 `inFlightRef`(진행 중인 saveDraft Promise)를 두고 `flushSave(): Promise<string | null>` 을 훅 반환에 추가: ① 예약분이 있으면 타이머를 지우고 즉시 저장 → 응답 id 반환 ② 진행 중이면 그 Promise 를 await → id 반환 ③ 둘 다 없으면 `baseRevisionIdRef.current` 반환. **저장이 실패하면(충돌 포함) throw** 하고 게시는 중단(publish 호출 0회 — 기존 catch(:70-74)가 오류를 삼켜 옛 draft id 로 게시되는 일을 막는다). timerRef 는 실행 뒤 null 로 되돌린다.
- 게시 순서(handlePublish 안, 경고 무시 `handlePublish(true)` 포함): 점검(check) → **flushSave 1회** → `publish({ draftRevisionId: flush 결과, ignoreIssues, expectedPublishedRevisionId: publishedRevisionId })`. 되돌리기: `rollback({ revisionId, expectedPublishedRevisionId: publishedRevisionId })`. 성공 후 기존처럼 invalidate + reload.
- 충돌(`err?.data?.code === "CONFLICT"`): 원문 대신 새 문구 `publishConflict`("다른 관리자가 먼저 게시했어요. 최신 상태를 불러왔으니 확인 후 다시 게시해 주세요.") 토스트 + editorState·published invalidate + reload. 그 밖의 오류: **게시는 publishFailed, 되돌리기는 rollbackFailed**(없으면 homeEditorTexts.ts 에 추가) — `err.message` 를 토스트에 그대로 쓰지 마라.
- 점검 실패: `catch { setIssues([]) }` 를 없애고 실패 상태를 IssuesPanel 에 전달 → 새 문구 `checkFailed`("점검을 불러오지 못했어요. 다시 시도해 주세요.") + 다시 점검 버튼. IssuesPanel 의 새 prop 은 **선택 prop**(`checkFailed?: boolean`, `onRetryCheck?: () => void`) — owns 밖 HomeEditor.test.tsx:245-258 이 새 prop 없이 렌더한다(tsconfig 가 .test.tsx 를 타입검사). 실패 상태에서는 '문제 없음' 문구를 보이지 않는다.
- 시험 방식: `AdminHomeEditor.publish.test.tsx` 는 **실제 훅을 쓰고 trpc 만 목**한다. editorState.useQuery 반환은 refetch 때 바뀌는 가변 목, 파일 첫 줄 `// @vitest-environment jsdom`.

## 할 일과 시험 (실패하는 시험 먼저 — `AdminHomeEditor.publish.test.tsx` 와 `useHomeEditorState.test.ts`)
1. **expected 전달**: 게시 2회 연속 — 첫 publish 인자 expected=null, 서버가 새 id 를 돌려준 뒤 refetch 된 editorState 의 publishedRevisionId 가 두 번째 publish 인자에 들어감 / 되돌리기 인자에 현재 게시 id / 되돌리기 후 게시가 되돌리기 결과 id 를 씀.
2. **flush**: 편집 직후(디바운스 1초 전) 게시 → saveDraft 가 먼저 호출되고 그 결과 draft id 로 publish(호출 순서 단언) / 대기 중 저장이 없으면 saveDraft 추가 호출 0회 / 타이머가 이미 실행돼 saveDraft 가 아직 끝나지 않은 상태에서 게시 → saveDraft 추가 호출 0회·그 응답 id 로 publish / flush 저장이 CONFLICT 로 reject → publish 0회·충돌 상태 표시 / 경고 무시 게시(handlePublish(true))도 flush 를 거침.
3. **충돌·점검 실패 표시**: publish·rollback 이 CONFLICT 로 reject → 토스트 문구가 publishConflict, 'PUBLISH_CONFLICT' 문자열 노출 0, editorState invalidate 호출 / 다른 오류 → publishFailed 문구 / 점검 mutation reject → checkFailed 문구 표시·'문제가 없습니다' 문구 없음·다시 점검 버튼 클릭 시 재호출.

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 서버(homeLayoutStore.ts·routers/homeLayout.ts) 수정, admin-qa 수정, locales 수정, push.
- 해도 된다: 새 훅 파일 분리, 기존 클라이언트 시험에 목 보강, homeEditorTexts.ts 에 문구 2개 추가.
