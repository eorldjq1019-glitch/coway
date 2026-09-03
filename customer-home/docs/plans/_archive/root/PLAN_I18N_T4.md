---
intent: 영어 사전을 채워 번역 단계를 완료한다
risk: medium
owns:
  - customer-home/client/src/locales/en.json
verify: cd customer-home && npm run check
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 T4 — 영어(en) 번역 (번역 단계 마지막)

> ⚠️ **다른 작업이 같은 레포에서 병렬 실행 중이다.**
> **`git` 명령 일체 금지. `npm run harness` / `npm run build` 도 금지.**
> `npm run check` (tsc) 까지만 돌린다. 커밋은 사람이 양쪽 검증 후 한 번에 한다.
> **`server/**` 는 절대 건드리지 마라.** 병렬 작업이 쓰고 있다.

`ko.json` 은 건드리지 않고 `en.json` 의 **값만** 채운다.

## 현재 상태

```
en: 23키 (legal 6 포함) / ko: 429키 → 약 406개 키를 새로 채운다
```

`check-i18n` 미번역 410개가 전부 영어다. **이걸 끝내면 8개 언어가 완성된다.**

- **`legal.*` 6개는 이미 번역돼 있다. 절대 건드리지 마라.**
- 기존 17개 키의 영어 값(`3D Home Tour Showroom` 등)은 초기 작업분이다.
  **어색하면 다듬어도 되지만, 키는 그대로 두고 값만 고쳐라.**

---

## 영어의 특수성 — 다른 언어보다 중요하다

영어는 **말레이시아·싱가포르에서 사실상 공용어**이고, 미국 법인(해외 매출 2위)의 언어이며,
다른 언어권 사용자가 자국어가 어색할 때 **폴백으로 선택하는 언어**다.
가장 많이 노출되므로 품질 기준을 높게 잡아라.

### 문체

- **미국식 영어** 로 통일한다 (`color`, `center`, `-ize`).
- 마케팅 카피는 간결한 명령형·명사구를 쓴다. 한국어 문장 구조를 그대로 옮기지 마라.
  예: `상담 신청하기` → `Request a Consultation` (O) / `Do consultation application` (X)
- 라벨은 **Title Case**, 문장은 sentence case 로 일관되게.
- 과장 광고 표현을 만들지 마라. `최적화` 를 `Perfect` 로 부풀리지 말 것.

### 그대로 두어야 하는 것

- **`{fee}` `{term}` `{count}` `{price}` `{amount}` `{width}` `{category}` 플레이스홀더** —
  이름·개수·중괄호를 **정확히** 보존하라. 하나라도 빠지면 가격이 화면에 안 나온다.
- **브랜드·모델명**: `Coway`, `Icon 2` 등 원형 유지
- **단위**: `m²`, `%`, `cm` / **이모지**: 위치까지 그대로

### 통화

렌탈료는 **한국 원화**다. 달러로 환산하지 마라. `원` → **`KRW`** 로 표기한다.
숫자 표기는 영어권 관례(`300,000`)를 따른다. **환율 계산 절대 금지.**

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ko.json` 및 `ms/id/th/vi/zh/ja.json` 수정. 이번엔 `en` 하나뿐이다.
- **하지 마라**: `legal.*` 6개 값 수정.
- **하지 마라**: 키 추가·삭제·개명.
  → **단, `ko.json` 에 있는데 `en` 에 없는 키를 추가하는 것은 해도 된다.** 그게 이번 작업이다.
  → **단, 기존 17개 키의 영어 값을 자연스럽게 다듬는 것은 해도 된다.**
- **하지 마라**: 컴포넌트·서버 코드 수정. JSON 하나만 건드린다.
- **하지 마라**: `git` 명령, `npm run harness`, `npm run build`.

---

## 완료 조건

1. `npm run check` → tsc 0 errors

2. **키 집합 일치**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json'), en=require('./client/src/locales/en.json');
   console.log('누락',Object.keys(ko).filter(k=>!(k in en)).length,'/ 초과',Object.keys(en).filter(k=>!(k in ko)).length);"
   ```
   → 둘 다 **0**

3. **🔴 플레이스홀더 보존**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json'), en=require('./client/src/locales/en.json');
   const bad=Object.keys(en).filter(k=>{const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');const b=(String(en[k]).match(/\{\w+\}/g)||[]).sort().join(',');return a!==b;});
   console.log('불일치:',bad.length,bad.slice(0,8).join(', '));"
   ```
   → **0**

4. **한글 잔존 0**:
   ```bash
   node -e "const en=require('./client/src/locales/en.json');console.log('한글잔존',Object.entries(en).filter(([,v])=>/[가-힣]/.test(String(v))).length);"
   ```
   → **0**

5. **`legal.*` 불변**:
   ```bash
   node -e "const en=require('./client/src/locales/en.json');console.log('legal',Object.keys(en).filter(k=>k.startsWith('legal.')).length,/\{term\}/.test(en['legal.penalty.notice'])?'{term}✅':'{term}❌');"
   ```
   → 6개, `{term}` 보존

6. **비영문 문자 혼입 0** (다른 언어 값이 잘못 섞이지 않았는지):
   ```bash
   node -e "const en=require('./client/src/locales/en.json');const bad=Object.entries(en).filter(([,v])=>/[ก-๙぀-ヿ一-鿿]/.test(String(v)));console.log('태국어/일본어/한자 혼입:',bad.length,bad.slice(0,5).map(x=>x[0]));"
   ```
   → **0**

7. 번역 샘플 12개를 `ko / en` 2열로 보고에 붙일 것.
