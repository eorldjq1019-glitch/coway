---
intent: 마지막 남은 한국어 aria-label 4건을 사전으로 옮겨 접근성 다국어를 완결한다
risk: low
owns:
  - customer-home/client/src/components/home/TextSizeControl.tsx
  - customer-home/client/src/pages/CustomerPortal.tsx
  - customer-home/client/src/locales/**
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - 앞 PLAN에서 "고객용 한글 aria-label 0건"을 완료조건으로 걸었으나 owns에 이 두 파일을 넣지 않아 달성이 불가능했다. 완료조건과 owns 범위를 일치시킬 것.
open:
  - none
---

# aria-label 잔여 4건 (접근성 다국어 마무리)

앞 배치들에서 고객용 `aria-label`/`alt` 를 30건 처리했고 **4건만 남았다.**
`owns` 범위 밖이라 처리하지 못한 것들이다.

## 대상 — 정확히 4건

```
client/src/components/home/TextSizeControl.tsx:7   aria-label="글자 크기 조절..."   (role="group")
client/src/components/home/TextSizeControl.tsx:8   aria-label=... (축소 버튼)
client/src/components/home/TextSizeControl.tsx:12  aria-label=... (확대 버튼)
client/src/pages/CustomerPortal.tsx:101            aria-label="변경할 상담 희망 시간"
```

## 작업 방식 — 앞 배치와 동일

1. `a11y.*` 네임스페이스 키로 `ko.json` 에 추가.
   **이미 44개가 들어가 있다.** 기존 명명 규칙(`a11y.<영역>.<동작>`)을 따르라.
   예: `a11y.textSize.group` / `a11y.textSize.decrease` / `a11y.textSize.increase` /
   `a11y.portal.preferredTime`
2. 호출부를 `aria-label={t("a11y.xxx")}` 로 교체
3. **8개 언어 전부 채운다.** `ko` 만 넣으면 폴백으로 한국어가 나가 목적이 사라진다

### 번역 규칙

- **간결한 동작 설명**으로. 마케팅 문구가 아니다.
  `"글자 크기 확대"` → `"Increase text size"` (O) / 장식적 표현 (X)
- 브랜드명·단위·플레이스홀더 보존은 앞 배치와 동일
- `alt=""`(장식 이미지)는 그대로 두라

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 기존 `a11y.*` 44개 키의 값 수정. 완료됐다.
- **하지 마라**: 두 파일의 동작 로직(글자 크기 증감, 시간 변경) 변경. **문구만** 건드린다.
- **하지 마라**: `useI18n.ts`, `LanguageSelector.tsx`, `resolveProductText.ts` 수정.
  방금 검증했다.
- **하지 마라**: `legal.*` 값 수정.
- **하지 마라**: `server/**` 수정.
- **하지 마라**: `git push`. 커밋까지만 한다.

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **🔴 고객용 한글 `aria-label`/`alt` 0건**:
   ```bash
   grep -rnP '(aria-label|alt)="[^"]*[가-힣][^"]*"' client/src/components/home client/src/components/common client/src/pages/Home.tsx client/src/pages/CustomerPortal.tsx
   ```
   → **출력 없음.** 이번엔 두 파일이 `owns` 안에 있으므로 달성 가능하다.

4. **8개 언어 정합**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   console.log(L,'누락',Object.keys(ko).filter(k=>!(k in d)).length,'한글',Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length);}"
   ```
   → 모든 언어 **누락 0 / 한글 0**

5. **`a11y.*` 키 수**: 44 → **48개** 근처여야 한다.

6. `node scripts/check-i18n.mjs` → 코드→사전 누락 **0**

7. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
