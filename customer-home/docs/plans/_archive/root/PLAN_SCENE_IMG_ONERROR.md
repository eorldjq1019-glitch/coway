---
intent: 씬 이미지 파일이 없거나 깨져도 다가구 이미지로 떨어지게 해 화면이 안 깨지게 한다
risk: medium
owns:
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/realsceneTypes.ts
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 씬 이미지 로드 실패 폴백 (`onError`)

> ⚠️ **다른 작업이 병렬 실행 중이다** (원룸·투룸 품목 이미지 생성).
> **`client/public/assets/**` 와 `제품/**` 은 절대 건드리지 마라.**
> **`git` 명령 금지.** `npm run check` / `npm run harness` 는 해도 된다.

## 문제 — 지금 푸시하면 프로덕션이 깨진다

`realsceneTypes.ts` 는 주거타입별 경로를 선언한다.

```ts
studio:  { purifier: { image: "/assets/scene_studio_purifier.jpg" }, ... },
tworoom: { purifier: { image: "/assets/scene_tworoom_purifier.jpg" }, ... },
```

`getRealScene()` 의 폴백 체인은 **맵에 항목이 없을 때**만 동작한다.
항목은 선언돼 있고 **실제 파일이 없으면** 체인이 타지 않고 브라우저가 404 를 받아
**깨진 이미지가 그대로 노출된다.**

현재 `scene_studio_*` / `scene_tworoom_*` 18개 파일은 **git 에 추적되지 않는다.**
지금 코드를 배포하면 원룸·투룸 선택 시 전부 깨진다.

## 고칠 것 — `<img onError>` 로 런타임 폴백

씬 이미지를 렌더하는 `<img>` 에 `onError` 핸들러를 붙인다.

```
로드 실패 → 같은 품목의 apt84 경로로 교체 → 그것도 실패하면 scene_center_purifier.jpg
```

- **무한 루프를 막아라.** 폴백 경로에서 또 실패하면 다시 폴백하지 않도록
  이미 폴백했는지 표시(예: `data-fallback` 속성 또는 state)를 두고, **두 번째 실패에서는 멈춘다.**
- 폴백 경로는 `ROOM_REAL_SCENES.apt84[applianceId]?.image` 에서 얻는다.
  **경로를 문자열로 하드코딩하지 마라.** 맵을 조회하라.
- 이미지가 배경으로 렌더되고 있다면(`background-image`) `onError` 가 안 먹는다.
  그 경우 `<img>` 로 바꾸지 말고 **어떻게 렌더되는지 보고**하라. 임의로 구조를 바꾸지 마라.

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `client/public/assets/**` 파일 추가·삭제·수정. 병렬 작업 영역이다.
- **하지 마라**: `ROOM_REAL_SCENES` 의 경로 값 변경. 파생 작업이 그 경로로 파일을 만든다.
  → **단, `getRealScene` 에 폴백 경로를 얻는 헬퍼를 추가하는 것은 해도 된다.**
- **하지 마라**: `MODEL_SPECIFIC_SCENES` 우선순위 변경.
- **하지 마라**: `locales/**`, `server/**` 수정.
- **하지 마라**: `git` 명령.

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **폴백 동작을 코드로 보일 것** — `onError` 핸들러 전문을 붙이고,
   **두 번째 실패에서 멈추는 장치**가 무엇인지 설명하라.

4. **무한 루프 없음 증명**: 존재하지 않는 경로를 apt84 폴백으로 줬을 때
   `onError` 가 반복 호출되지 않는지 단위 테스트 또는 로직 설명으로 보일 것.

5. **렌더 방식 확인**: 씬 이미지가 `<img>` 인지 `background-image` 인지 명시할 것.

6. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
