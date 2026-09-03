---
intent: 59㎡ 투룸의 방 개수를 실제 구조에 맞게 2개로 정정한다
risk: medium
owns:
  - customer-home/client/src/locales/**
  - customer-home/client/public/assets/plan_tworoom.jpg
  - customer-home/client/public/assets/slide3_tworoom.jpg
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - 투룸 appliancesSummary 가 "매트리스, 거실 공청기, 정수기, 인덕션, 비데 6종" 인데 나열은 5개뿐이다. 6번째 품목이 무엇인지 사람이 정해야 한다. 임의로 채우지 말고 보고하라.
---

# 투룸 방 개수 정정 (방 1 → 방 2)

## 왜 고치는가 — 조사 근거

**면적·형태는 맞고 방 개수만 틀렸다.** 국토부·통계청 데이터로 확인했다.

| 지표 | 값 | 출처 |
| :-- | :-- | :-- |
| 신혼부부 1인당 주거면적 | 26.9㎡ → **2인 환산 약 54㎡** | 주거실태조사 |
| 신혼희망타운 공급 기준 | **전용 60㎡ 이하** | 정책 기준 |
| 신혼부부 선호 면적 | **60㎡ 안팎 86%** | 선호도 조사 |
| 신혼부부 아파트 거주 비율 | **75.1%** | 주거실태조사 |
| 청년 1인가구 1인당 주거면적 | 31.1㎡ | 2024 주거실태조사 |

→ **59㎡ 유지**, **아파트·발코니 유지**, **원룸 35㎡ 유지.** 데이터가 전부 지지한다.

**단 하나가 틀렸다.** 전용 59㎡(24평형) 아파트에 **방이 1개인 구조는 실제로 거의 없다.**
59타입은 방 2~3개가 표준이다. 현재 사전과 평면도가 둘 다 방 1개로 돼 있다.

## 1. 사전 정정 — `specSummary` 한 키, 8개 언어

```
현재: "방 1 · 거실 1 · 욕실 1 (59m²)"
정정: "방 2 · 거실 1 · 욕실 1 (59m²)"
```

키: `showroom.housing.tworoom.specSummary`

- **8개 언어(`ko en ms id th vi zh ja`) 전부** 고친다. 한 곳만 고치면 언어마다 다른 집이 된다.
- **면적 숫자 `59m²` 는 건드리지 마라.** 검증된 값이다.
- `sqmBadge`("투룸 3D 평면도 (59m²)"), `feature1`, `feature2`, `title`, `badge` 는 **그대로 둔다.**
  `feature2`("거실과 침실 분리형 케어 패키지")는 방 2개에서도 성립한다.
- **원룸(`studio`)·다가구(`apt84`) 키는 한 글자도 건드리지 마라.**

각 언어에서 "방/room/bilik/kamar/ห้อง/phòng/房/部屋" 에 해당하는 표현의 숫자만 1→2 로 바꾼다.
**문장 구조를 다시 쓰지 마라.** 숫자만 바꾼다.

## 2. 평면도 재생성 — `plan_tworoom.jpg`

현재 평면도는 **침실 1개 + 거실 + ㄱ자 주방 + 욕실 + 발코니**이고 이미지 안에 `59 sq.m.` 가 그려져 있다.

**방을 2개로** 바꾼다. 나머지는 최대한 유지한다.

- **안방**(더블베드 + 붙박이장) + **작은방**(싱글베드 또는 서재/아기방) 2개
- 거실 + ㄱ자 주방(인덕션·싱크·냉장고) + 욕실 1개 + 발코니 **유지**
- `59 sq.m.` 표기 **유지**
- **아이소메트릭 컷어웨이 스타일·비율·선 굵기·색감을 현재 평면도와 동일하게** 유지하라.
  원룸 평면도(`plan_studio.jpg`)와 나란히 놓았을 때 같은 시리즈로 보여야 한다.
  **작업 전에 `plan_studio.jpg` 와 `plan_tworoom.jpg` 를 둘 다 열어 스타일을 확인하라.**

## 3. 선택 카드 — `slide3_tworoom.jpg`

먼저 **열어서 방 구조가 드러나는지 확인**하라.

- 구조가 보이면(방 개수가 읽히면) → 방 2개로 재생성. 스타일은 `slide3_studio.jpg` 와 통일.
- 구조가 안 보이면(외관·분위기 컷이면) → **건드리지 마라.** 고칠 이유가 없다.

어느 쪽인지 판단 근거를 보고에 적어라.

## 4. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `59m²` 숫자 변경. 조사로 검증된 값이다.
- **하지 마라**: 원룸(`studio`)·다가구(`apt84`) 관련 키·이미지 수정.
- **하지 마라**: `appliancesSummary` 의 "6종" 을 임의로 5종으로 바꾸거나 6번째 품목을 지어내는 것.
  `open` 항목이다. **보고만 하라.**
- **하지 마라**: `제품/**`, `scene_*.jpg`, `_마스터/**` 수정. 다음 단계 대상이다.
- **하지 마라**: 코드(`client/src/**` 중 `locales` 외), `server/**` 수정.
- **하지 마라**: `git push`. 커밋까지만 한다.

## 5. 완료 조건

1. **8개 언어 정정 확인**:
   ```bash
   node -e "
   for(const L of ['ko','en','ms','id','th','vi','zh','ja']){
     const d=require('./client/src/locales/'+L+'.json');
     console.log(L, '|', d['showroom.housing.tworoom.specSummary']);
   }"
   ```
   → 8개 전부 **방이 2개**로 표기돼 있고 **`59m²` 가 그대로** 있어야 한다. 출력을 붙일 것.

2. **원룸·다가구 불변 확인**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   ['studio','apt84'].forEach(h=>console.log(h, ko['showroom.housing.'+h+'.specSummary']));"
   ```
   → 변경 전과 동일해야 한다.

3. **8개 언어 정합 유지**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   console.log(L,'누락',Object.keys(ko).filter(k=>!(k in d)).length,'한글',Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length);}"
   ```
   → 모든 언어 **누락 0 / 한글 0**

4. `npm run check` → tsc 0 errors
5. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

6. **평면도 규격**: `plan_tworoom.jpg` 의 해상도·비율을 재생성 전후로 비교해 보고할 것.
   기존과 크게 다르면 실패다.

7. **`slide3_tworoom.jpg` 판단 근거**를 적을 것 (재생성했는지, 안 했으면 왜).

8. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**

> **그림 품질은 판정하지 마라.** 규격과 사실만 보고하라. 검수는 사람이 한다.
