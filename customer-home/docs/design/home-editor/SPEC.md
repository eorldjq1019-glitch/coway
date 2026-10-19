# SPEC — 고객 홈 편집기 · 2판 · 2026-10-19 (PRD 2판 기준)

> 2판 변경(codex REVIEW2 "수정 후 승인" 반영): ① 분류 바로가기는 지금 모양 그대로(상품 분류 이름 묶음 subCategories + 못 찾으면 검색 fallbackQuery — homeTopLogic.ts:82-103 동작 보존) ② 추천 자동 채움 개수는 지금처럼 모바일 6·PC 8(HomeRecommendSection.tsx:56) — 지정은 최대 8 ③ 공개 사본 키 "homeLayout" 를 publicRefresh 의 loaderFor 에 등록(미등록이면 unknown_key) ④ 다른 서버 인스턴스의 60초 메모리 캐시 — homeLayout 은 memoryMs 5초·게시 때 Redis·스냅샷 즉시 갱신, 고객 쿼리 staleTime 30초·창 포커스 때 재조회 → **게시 후 1분 안 반영**을 기준으로(PRD 10초 → 1분) ⑤ 게시·되돌리기 CAS 에 expectedPublishedRevisionId ⑥ 권한: 초안 = **본사**(president·super_admin·지점 없는 manager), 지점장(branch_manager)·지점 소속 manager 는 FORBIDDEN ⑦ 베스트는 storeCategories.bestProductIds 신설(없으면 지금처럼 productIds 앞 5개) — 스키마·검증 추가 ⑧ 감사 문서는 게시 tx 안에서 같이 기록(무시한 점검 코드 포함) ⑨ 배치: HED1 은 서버 없이 기본값만(화면 무변화), HED2 를 저장소·API·캐시로 나눔.

## 1. 데이터
### 1.1 설정 모양 `HomeLayout`(shared/homeLayout.ts — 타입·기본값·검증 함수 한 곳)
```
{
  version: 1,
  sections: [{ id: SectionId, visible: boolean }],      // 순서 = 배열 순서. SectionId = hero|categoryShortcuts|best|recommend|productFinder|review|video|benefit|quickConsult
  categoryShortcuts: [{ name, subCategories: string[], fallbackQuery }],   // 4~8개 — FIXED_CATEGORY_GROUPS 와 같은 모양
  recommendProductIds: string[],                         // 최대 8, 비면 지금처럼 자동(모바일 6·PC 8)
  productFinder: { needs: Record<needKey, categorySlug[]>, spaces: Record<spaceKey, categorySlug[]> },
}
```
- `DEFAULT_HOME_LAYOUT` = 지금 하드코딩 값 그대로(homeTopLogic.ts:82-89 FIXED_CATEGORY_GROUPS, productFinderLogic.ts:9-30 NEED/SPACE_CATEGORY_MAP, StoreHomeContent.tsx:16-57 순서·전부 visible).
- `normalizeHomeLayout(raw)`: 모르는 섹션 제거, 빠진 섹션은 기본 위치에 visible true 로 추가, hero 를 첫 자리로, quickConsult visible 강제 true, 칸 수 4~8 로 자르기. 고객 화면·서버 둘 다 이걸 거친다.
- 베스트 5 는 분류 문서 `storeCategories/{slug}.bestProductIds`(분류 편집과 공유) — HomeLayout 에 안 넣음.
- 영상·혜택은 지금 원천(systemConfigs homeVideo·home_benefits·banners) 그대로.

### 1.2 저장
- `homeLayoutRevisions/{autoId}` (불변): `{ layout, baseRevisionId, kind: "draft"|"published", createdBy, createdAt, note }` — 새 정석 컬렉션(Supabase 분류표·tx 원장 등록).
- `systemConfigs/homeLayout` (포인터): `{ publishedRevisionId, draftRevisionId, draftBaseRevisionId, updatedAt, updatedBy }`.
- 초안 저장 = tx: 포인터 읽기 → 요청의 baseRevisionId ≠ 포인터 draftRevisionId 면 CONFLICT → 새 draft 판본 생성 → 포인터 draftRevisionId 갱신.
- 게시 = tx(대표): draft 판본을 published 로 복사한 새 판본 생성 → publishedRevisionId 갱신 → 감사(이전·새 id, 바뀐 섹션 diff) → tx 뒤 refreshPublicKey("homeLayout").
- 되돌리기 = 게시와 같은 경로로 과거 published 판본을 다시 게시.

## 2. API (tRPC `homeLayout.*`)
| 절차 | 권한 | 입력 → 출력 |
|---|---|---|
| public `published` | 공개 | – → `{ layout, revisionId }` (cachedPublicRead "homeLayout", 없으면 DEFAULT) |
| `editorState` | manager | – → `{ draft, published, draftRevisionId, publishedRevisionId, history[20] }` |
| `saveDraft` | manager | `{ layout, baseRevisionId }` → `{ draftRevisionId }` / CONFLICT |
| `check` | manager | `{ layout }` → `{ issues: [{ sectionId, code, message }] }` |
| `publish` | president | `{ draftRevisionId, ignoreIssues?: boolean }` → `{ publishedRevisionId }` (issues 있고 ignoreIssues 아니면 PRECONDITION_FAILED) |
| `rollback` | president | `{ revisionId }` → `{ publishedRevisionId }` |

점검 코드: NO_VISIBLE_SECTION · QUICK_CONSULT_HIDDEN · SHORTCUT_CATEGORY_HIDDEN · SHORTCUT_CATEGORY_EMPTY · BEST_PRODUCT_HIDDEN · RECOMMEND_PRODUCT_HIDDEN · BANNER_EXPIRED.

## 3. 고객 화면
- StoreHomeContent 가 `homeLayout.published` 1회 → `normalizeHomeLayout` → 섹션 배열 순서로 렌더, visible false 제외. 섹션 컴포넌트는 props(`layout`)로 받음 — HomeCategoryShortcuts 는 categoryShortcuts, HomeProductFinder 는 productFinder, HomeRecommendSection 은 recommendProductIds.
- 편집기는 같은 StoreHomeContent 에 `layoutOverride`(초안)와 `editMode` 를 넘김 — editMode 면 섹션을 `EditableSection` 래퍼로 감싸 도구막대·덮개.

## 4. 편집기 화면(관리자 /store-site/home-editor)
- 상단 바: [휴대폰|PC] 전환 · 저장 상태 · [링크 시험] 토글 · [점검] · [게시](대표만 보임) · [이력].
- 본문: 선택한 폭의 프레임 안에 StoreHomeContent(editMode). 섹션 탭 → 도구막대(▲▼·눈·⚙). ⚙ → 설정 서랍(섹션별 폼). [섹션 정렬] → 목록 끌기 서랍.
- 자동 저장: 변경 후 1초 debounce saveDraft, 실패·충돌 표시, beforeunload 경고.
- 점검 결과 목록 항목 누르면 그 섹션으로 스크롤·강조.

## 4.5 배치(2판)
- HED1(서버 없음): shared/homeLayout.ts(타입·DEFAULT·normalize) + StoreHomeContent·HomeCategoryShortcuts·HomeProductFinder 가 DEFAULT 로 렌더 — 화면 무변화.
- HED2a 저장소: homeLayoutRevisions·포인터·CAS·감사(tx 안) + 분류표·원장 / HED2b API·권한(본사 전용) / HED2c 공개 읽기·캐시·loaderFor 등록·고객 화면이 published 읽기.
- HED3 편집기 화면 / HED4 흩어진 편집 모으기·bestProductIds.

## 5. 시험(배치별)
- HED1: DEFAULT 로 렌더한 375·1280 DOM 이 현재 StoreHomeContent 와 같음(스냅샷), normalize 경계값.
- HED2: CAS 충돌·권한(매니저 게시 → FORBIDDEN)·게시 후 refreshPublicKey 1회·되돌리기·감사 diff·점검 코드 7종.
- HED3: 편집 모드에서 섹션 안 버튼 클릭 무반응·링크 시험 켜면 동작, 순서 ▲▼, 자동 저장 debounce, 375 에서 도구막대 44px.
- 각 배치 verify 에 하네스는 클로드가 깨끗한 레인에서 실행.
