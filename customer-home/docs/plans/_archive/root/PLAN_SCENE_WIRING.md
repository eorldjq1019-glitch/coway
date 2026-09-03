---
intent: 모델별 씬이 주거타입을 덮어써서 원룸·투룸 이미지가 화면에 안 나오는 것을 고친다
risk: medium
owns:
  - customer-home/client/src/components/home/1an/realsceneTypes.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 주거타입별 씬이 화면에 안 나오는 문제

## 문제 — 오늘 만든 19장이 노출되지 않는다

`ShowroomRealsceneView.tsx:46`

```ts
const primarySceneImg = (activeModel && MODEL_SPECIFIC_SCENES[activeModel.id]) || defaultScene.image;
```

- `activeModel` 은 **항상 존재한다** (`models[safeIdx] ?? models[0]`, 43행)
- `MODEL_SPECIFIC_SCENES` 는 **전부 `scene_center_*`(다가구)만** 가리킨다 (`realsceneTypes.ts:51~`)
- 따라서 `defaultScene.image`(주거타입별 씬)는 **거의 도달하지 않는다**

**결과: 사용자가 원룸이나 투룸을 골라도 화면에는 다가구 이미지가 뜬다.**
오늘 만든 `scene_studio_*` 9장과 `scene_tworoom_*` 10장이 사실상 사용되지 않는다.

## 고칠 것 — 주거타입을 먼저 보고, 없을 때만 모델별로 떨어진다

우선순위를 이렇게 바꾼다.

```
1) 주거타입 + 모델 전용 씬이 있으면 그것
2) 없으면 주거타입 + 품목 씬  (ROOM_REAL_SCENES)
3) 없으면 모델 전용 씬        (MODEL_SPECIFIC_SCENES, 다가구)
4) 없으면 다가구 품목 씬
```

**핵심은 2번이 3번보다 앞선다는 것이다.** 지금은 3번이 1순위라 문제가 생겼다.

### 구현 방향 (참고 — 더 단순한 방법이 있으면 그것을 써도 된다)

`realsceneTypes.ts` 에 주거타입을 받는 조회 함수를 하나 만들고,
`ShowroomRealsceneView.tsx:46` 이 그것을 호출하게 한다.

```ts
export function resolveSceneImage(housingTypeId?: string, applianceId?: string, modelId?: string): string
```

- `apt84`(다가구)일 때는 **지금 동작을 그대로 유지**해야 한다.
  즉 다가구에서 모델을 고르면 여전히 `MODEL_SPECIFIC_SCENES` 가 적용된다
- `studio`·`tworoom` 일 때는 **주거타입 씬이 우선**한다

## 🔴 투룸 스탠드형 정수기 연결

`scene_tworoom_purifier_stand.jpg` 파일은 **이미 존재하는데 코드가 참조하지 않는다.**

`MODEL_SPECIFIC_SCENES` 에서 `p3` 가 스탠드형 정수기다.
투룸에서 `p3` 를 고르면 `scene_tworoom_purifier_stand.jpg` 가 나오게 하라.

```
다가구 + p3 → /assets/scene_center_purifier_stand.jpg   (기존 유지)
투룸   + p3 → /assets/scene_tworoom_purifier_stand.jpg  (신규)
원룸   + p3 → 원룸에는 스탠드형이 없다. 원룸 탁상형(scene_studio_purifier.jpg)으로 떨어진다
```

원룸에는 스탠드형 파일이 없다. **만들지 말고 폴백으로 처리하라.**

## 유지해야 할 것

- **`onError` 폴백을 깨지 마라.** `getFallbackScene` 과 `handleImgError` 의
  무한 루프 방지(`dataset.fallback`)는 그대로 둔다
- **`ROOM_REAL_SCENES` 의 기존 경로 값을 바꾸지 마라.** 파일이 그 경로에 있다
- 파일 200줄 이하 유지

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `client/public/assets/**` 수정·추가·삭제. **29장 전부 검수 완료됐다**
- **하지 마라**: `제품/**` 폴더 수정
- **하지 마라**: 다가구(`apt84`) 동작 변경. **기존 동작을 유지해야 한다**
- **하지 마라**: `onError` 폴백 로직 제거
- **하지 마라**: 원룸용 `scene_studio_purifier_stand.jpg` 참조 추가. **파일이 없다**
- **하지 마라**: `locales/**`, `server/**` 수정
- **하지 마라**: `git` 명령. **커밋·푸시 금지**
- **하지 마라**: `C:/Users/cs376/second-brain/**` 수정
  → **단, `npm run check` 와 `npm run harness` 는 실행해야 한다.** 그게 `verify` 다

## 완료 조건

1. `npm run check` → **tsc 0 errors.** 출력을 붙일 것

2. `npm run harness` → **전건 PASS, Exit 0.** 출력을 붙일 것

3. **🔴 우선순위가 바뀌었음을 코드로 보일 것** — 변경된 함수 전문을 붙이고,
   주거타입 씬이 `MODEL_SPECIFIC_SCENES` 보다 앞선다는 것을 설명하라

4. **🔴 조합별 결과를 표로 적을 것** — 실제 함수를 호출해서 확인하라

   | housingTypeId | applianceId | modelId | 나오는 경로 |
   | :-- | :-- | :-- | :-- |
   | apt84 | purifier | p1 | ? |
   | apt84 | purifier | p3 | ? |
   | studio | purifier | p1 | ? |
   | studio | purifier | p3 | ? |
   | tworoom | purifier | p1 | ? |
   | tworoom | purifier | p3 | ? |
   | tworoom | softener | wf1 | ? |
   | studio | bidet | b1 | ? |

   기대값:
   - `apt84` 행들은 **기존과 동일**해야 한다
   - `studio`·`tworoom` 행은 **해당 주거타입 파일**이 나와야 한다
   - `tworoom + p3` 는 `scene_tworoom_purifier_stand.jpg` 여야 한다
   - `studio + p3` 는 `scene_studio_purifier.jpg` 로 떨어져야 한다

5. **경로 실존 확인** — 위 표에 나온 경로가 실제 파일로 존재하는지:
   ```bash
   ls customer-home/client/public/assets/ | grep -E "scene_(center|studio|tworoom)"
   ```

6. **`onError` 폴백 유지 확인** — `handleImgError` 와 `getFallbackScene` 이
   그대로 있는지, 무한 루프 방지 장치가 살아 있는지

7. `git status --short` → **`owns` 밖 파일이 없을 것. 커밋하지 마라**
