---
intent: 화면에 키 문자열이 그대로 노출되는 144건을 없애고, 이를 잡지 못한 게이트를 먼저 고친다
risk: high
owns:
  - customer-home/scripts/check-i18n.mjs
  - customer-home/scripts/harness/baseline.json
  - customer-home/client/src/locales/**
  - customer-home/client/src/components/**
  - customer-home/client/src/pages/CustomerPortal.tsx
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - MY-DB의 check_i18n.js를 이식할 때 "소스 코드를 스캔해 사용된 키와 사전 키를 대조" 하는 절반이 빠지고 로케일 파일끼리만 비교하도록 구현됐다. 그 결과 실제 144건 누락을 5건으로 보고했다.
  - 컴포넌트를 t() 로 전환하면서 i18next 관례인 defaultValue 인자를 썼으나 이 프로젝트의 t() 는 defaultValue 를 보지 않는다. 잔여 한글이 줄어든 것만 확인하고 키 존재 여부를 확인하지 않았다.
open:
  - none
---

# 누락 키 144건 해소 + 게이트 수정

> **⛔ 순서를 지켜라. 게이트를 먼저 고치고, 그게 144건을 실제로 잡는 것을 확인한 뒤 내용을 고친다.**
> 반대로 하면 게이트가 진짜 작동하는지 영원히 알 수 없다.

---

## 문제

`t("portal.headerTitle", { defaultValue: "상담·설치 준비 현황" })` 형태의 호출이 144건 있다.

```ts
// useI18n.ts:73-86  현재
const val = currentDict[key];
if (val !== undefined && val !== "") return interpolate(val, vars);
const koVal = koDict[key];
if (koVal !== undefined && koVal !== "") return interpolate(koVal, vars);
return key;                    // ← defaultValue 를 보지 않는다
```

**`defaultValue` 는 이 프로젝트의 `t()` 에 없는 개념이다.** `vars` 로 흘러가 무시되고,
키가 사전에 없으므로 **화면에 `portal.headerTitle` 문자열이 그대로 렌더된다. 한국어 포함 전 언어에서.**

영향: `OtherHomeModals`(33) `CustomerPortal`(20) `EstimateReceiptWidget`(10) `HomeTourStage`(10)
`HousingSelectionScreen`(9) `PlannerBar`(8) `ProductDetailPanel`(8) 등 25개 파일.

---

## 1단계 — `check-i18n.mjs` 를 제대로 고친다 (먼저 한다)

현재 `check-i18n.mjs` 는 `client/src/locales` 만 읽는다. **소스 코드를 스캔하지 않는다.**
그래서 144건을 5건으로 보고했다.

**추가할 검사**: `client/src` 전체의 `.ts`/`.tsx` 를 재귀 스캔해
`t("...")` / `t('...')` / `` t(`...`) `` 호출의 키를 수집하고, **`ko.json` 에 없는 키를 집계**한다.

- 템플릿 리터럴에 `${}` 가 들어간 동적 키(예: `` t(`product.category.${x}`) ``)는 **제외**한다.
  정적으로 판정할 수 없다. 제외했다는 사실을 출력에 명시하라.
- `locales/` 폴더는 스캔 대상에서 뺀다.
- 기존 검사(언어 파일 간 키 대조)는 **그대로 유지**한다. 두 수치를 따로 출력하라:
  ```
  [check-i18n] 코드→사전 누락 : N건 (고유 키 M개)   ← 신규
  [check-i18n] 언어별 미번역   : N건               ← 기존
  ```
- 래칫은 **두 수치 각각**에 대해 건다. `baseline.json` 에 `maxMissingCodeKeys` 를 추가한다.

### 🔴 1단계 완료 조건 — 게이트가 실제로 잡는 것을 증명하라

내용을 고치기 **전에** 게이트를 돌려라.

```bash
node scripts/check-i18n.mjs
```
→ **코드→사전 누락이 100건 이상으로 보고돼야 한다.** (내 측정: 호출 144건 / 고유 키 91개)
→ 0 이나 5 로 나오면 스캔이 여전히 잘못된 것이므로 **거기서 멈추고 보고하라.**

**이 출력을 보고에 반드시 붙일 것.** 이게 게이트가 진짜 작동한다는 유일한 증거다.

---

## 2단계 — 누락 키를 사전으로 옮긴다

1단계 게이트가 잡아낸 키를 전부 처리한다.

- 각 호출부의 `defaultValue` 에 있는 **한국어 문자열을 `ko.json` 의 해당 키 값으로** 옮긴다.
- 호출부에서 **`defaultValue` 인자를 제거**한다.
  이 프로젝트의 `t()` 에 없는 개념이라 남겨두면 다음 사람이 또 믿는다.
  → **단, 보간용 `vars`(`{fee}` 등)는 그대로 둬라.** `defaultValue` 만 뺀다.
- 이미 `ko.json` 에 있는 키를 중복 추가하지 마라.

### 나머지 7개 언어도 채운다

`ko.json` 에만 넣으면 폴백으로 **외국어 화면에 한국어가 91곳 뜬다.** 번역 단계를 방금 끝냈는데
그 상태로 두면 안 된다. `en/ms/id/th/vi/zh/ja` 전부 채워라.

번역 규칙은 앞 배치와 동일하다:
- **`{fee}` `{term}` `{count}` 등 플레이스홀더 이름·개수·중괄호 정확히 보존**
- `코웨이` → `Coway`, 모델명 원형 유지 / `m²` `%` `cm` / 이모지 위치 유지
- **통화: `원` → `KRW`. 환율 환산 금지**
- 중국어는 간체, 일본어는 정중체(문장에 한해), 베트남어는 성조 부호 정확히

### 죽은 키 정리

`dialog.sent.readyDescPrefix` 는 **어떤 컴포넌트도 쓰지 않는데** `ko` 는 빈 문자열이고
`th`/`vi` 만 내용을 지어냈다(`"Kính gửi quý khách "`). **8개 언어 전부에서 삭제하라.**

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `useI18n.ts` 에 `defaultValue` 지원을 추가하는 것.
  키를 사전에 넣는 게 정석이다. `defaultValue` 를 지원하면 사전에 없는 키가 계속 생긴다.
  → **단, `t()` 의 폴백 순서(현재언어 → ko → 키문자열)는 그대로 둬라.** 검증됐다.
- **하지 마라**: 게이트 임계값을 올려 통과시키는 것. 최종 목표는 **코드→사전 누락 0** 이다.
- **하지 마라**: `server/**` 수정. 병렬 작업이 건드렸던 영역이고 이번 범위 밖이다.
- **하지 마라**: `legal.*` 6개 값 수정.
- **하지 마라**: `git` 명령 일체. 커밋은 사람이 검증 후 한다.
- **하지 마라**: `npm run build`.
  → **단, `npm run check` 와 `npm run harness` 는 해도 된다.** 병렬 작업이 끝났다.

---

## 완료 조건

1. **1단계 증명** — 내용 수정 전 `node scripts/check-i18n.mjs` 출력.
   코드→사전 누락이 **100건 이상**으로 보고돼야 한다. 출력 전문을 붙일 것.

2. `npm run check` → tsc 0 errors
3. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

4. **최종 코드→사전 누락 0 확인**:
   ```bash
   node scripts/check-i18n.mjs
   ```
   → 코드→사전 누락 **0건**. 출력을 붙일 것.

5. **`defaultValue` 잔존 0**:
   ```bash
   grep -rn "defaultValue" client/src/components client/src/pages | wc -l
   ```
   → **0**

6. **8개 언어 키 집합 일치 + 플레이스홀더 보존**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   const miss=Object.keys(ko).filter(k=>!(k in d)).length, extra=Object.keys(d).filter(k=>!(k in ko)).length;
   const bad=Object.keys(d).filter(k=>{const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');const b=(String(d[k]).match(/\{\w+\}/g)||[]).sort().join(',');return a!==b;});
   const kor=Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length;
   console.log(L,'누락',miss,'초과',extra,'플레이스홀더불일치',bad.length,'한글잔존',kor);}"
   ```
   → 모든 언어 **전부 0**

7. **죽은 키 삭제 확인**:
   ```bash
   node -e "for(const L of ['ko','en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');if('dialog.sent.readyDescPrefix' in d)console.log(L,'❌ 잔존');}console.log('확인 완료');"
   ```
   → 잔존 출력 없음

8. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
