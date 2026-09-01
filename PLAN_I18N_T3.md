---
intent: 중국어·일본어 사전을 채운다
risk: medium
owns:
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/locales/ja.json
verify: cd customer-home && npm run check
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 T3 — 중국어(zh) · 일본어(ja) 번역

> ⚠️ **다른 작업이 같은 레포에서 병렬로 실행 중이다.**
> **`git add` / `git commit` / `git push` 를 실행하지 마라.** 파일 수정만 하고 끝낸다.
> 커밋은 사람이 양쪽을 검증한 뒤 한 번에 한다. 지금 커밋하면 인덱스가 충돌한다.
> **`npm run harness` 도 실행하지 마라** (동시 실행 시 빌드 산출물이 충돌한다).
> `npm run check` (tsc) 까지만 돌린다.

`ko.json` 은 건드리지 않고 `zh.json` / `ja.json` 의 **값만** 채운다.

## 현재 상태

```
zh: 23키 (legal 6 포함) / ja: 23키 (legal 6 포함) / ko: 429키
```

약 406개 키를 새로 채운다.

- **`legal.*` 6개는 이미 번역돼 있다. 절대 건드리지 마라.** 법률 검토 대상이라 별도 작성됐다.

---

## 번역 규칙

### 그대로 두어야 하는 것

- **`{fee}` `{term}` `{count}` `{price}` `{amount}` `{width}` 플레이스홀더** —
  이름·개수·중괄호를 **정확히** 보존하라. 하나라도 빠지면 가격이 화면에 안 나온다.
- **브랜드·모델명**: `코웨이` → `Coway`, `아이콘 정수기2` → `Icon 2` 계열로 원형 유지
- **단위**: `m²`, `%`, `cm` / **이모지**: 💧 📖 등 위치까지 그대로

### 통화

렌탈료는 **한국 원화**다. 위안·엔으로 환산하지 마라. `원` → **`KRW`** 로 표기한다.
**환율 계산 절대 금지.**

### 언어별 주의

- **중국어(zh)**: **간체자(简体)** 로 통일하라. 번체와 섞지 마라.
  타겟은 중국 본토가 아니라 **말레이시아·싱가포르 화교권**이므로, 대륙 특유 표현보다
  중립적이고 표준적인 어휘를 쓴다.
- **일본어(ja)**: 정중체(です・ます)로 통일하라. 광고 문구라도 반말체를 쓰지 마라.
  한국식 한자어를 그대로 옮기지 마라 — 예: `정수기` → `浄水器`(O), `情水器`(X).
  `렌탈` → `レンタル`, `의무사용기간` → `契約期間` 등 일본에서 통용되는 표현으로.

### 문체

마케팅 카피다. 직역하지 말고 현지에서 자연스러운 광고 문구로 옮겨라.
단, **숫자·조건·기간은 정확히 보존한다.**

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ko.json` 및 `en/ms/id/th/vi.json` 수정. 이번엔 `zh`/`ja` 둘뿐이다.
- **하지 마라**: `legal.*` 6개 값 수정.
- **하지 마라**: 컴포넌트(`.tsx`)·서버 코드 수정. JSON 두 개만 건드린다.
- **하지 마라**: `git` 명령 일체, `npm run harness`, `npm run build`.
  → **단, `npm run check` (tsc --noEmit) 는 해도 된다.** 그게 verify 다.
- **하지 마라**: `baseline.json` 수정. 하네스 래칫은 사람이 조정한다.

---

## 완료 조건

1. `npm run check` → tsc 0 errors

2. **키 집합 일치**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   console.log(L,'누락',Object.keys(ko).filter(k=>!(k in d)).length,'/ 초과',Object.keys(d).filter(k=>!(k in ko)).length);}"
   ```
   → 둘 다 **0**

3. **🔴 플레이스홀더 보존**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['zh','ja']){const d=require('./client/src/locales/'+L+'.json');const bad=[];
   for(const k of Object.keys(d)){const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');const b=(String(d[k]).match(/\{\w+\}/g)||[]).sort().join(',');if(a!==b)bad.push(k);}
   console.log(L,'불일치:',bad.length,bad.slice(0,8).join(', '));}"
   ```
   → **0**

4. **한글 잔존 0**:
   ```bash
   node -e "for(const L of ['zh','ja']){const d=require('./client/src/locales/'+L+'.json');console.log(L,'한글잔존',Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length);}"
   ```
   → **0**

5. **`legal.*` 불변**:
   ```bash
   node -e "for(const L of ['zh','ja']){const d=require('./client/src/locales/'+L+'.json');console.log(L,'legal',Object.keys(d).filter(k=>k.startsWith('legal.')).length,/\{term\}/.test(d['legal.penalty.notice'])?'✅':'❌');}"
   ```
   → 각 6개, `{term}` 보존

6. **일본어 정중체 확인**: `ja.json` 값 중 `です`/`ます`/`ください` 로 끝나는 문장 수를 세어 보고하라.
   문장형 값 대비 지나치게 적으면 반말체가 섞인 것이다.

7. 번역 샘플 10개를 `ko / zh / ja` 3열로 보고에 붙일 것.
