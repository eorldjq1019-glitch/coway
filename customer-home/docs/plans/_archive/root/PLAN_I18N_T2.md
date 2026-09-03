---
intent: 태국어·베트남어 사전을 채운다
risk: medium
owns:
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 T2 — 태국어(th) · 베트남어(vi) 번역

`ko.json` 은 건드리지 않고 `th.json` / `vi.json` 의 **값만** 채운다.

## 현재 상태 (실측)

```
th: 총 23키 / 번역됨 6 / 한국어 잔존 17 / legal 6
vi: 총 23키 / 번역됨 23 / 한국어 잔존 0  / legal 6
ko: 429키
```

- **`legal.*` 6개는 이미 번역돼 있다. 절대 건드리지 마라.** 법률 검토 대상이라 별도로 작성됐다.
- `th.json` 의 **한국어 잔존 17개**는 구조 단계에서 폴백 확인용으로 복사한 것이다. 이번에 번역한다.
- 나머지 약 400개 키를 새로 채운다.

---

## 번역 규칙 (T1 과 동일)

### 그대로 두어야 하는 것

- **`{fee}` `{term}` `{count}` `{price}` `{width}` 플레이스홀더** —
  **이름·개수·중괄호를 정확히 보존하라.** 하나라도 빠지면 가격이 화면에 안 나온다.
- **브랜드·모델명**: `코웨이` → `Coway`, `아이콘 정수기2` 등 제품명은 원형 유지
- **단위**: `m²`, `%`, `cm`
- **이모지**: 💧 📖 등 위치까지 그대로

### 통화

렌탈료는 **한국 원화**다. 바트·동으로 환산하지 마라. `원` → **`KRW`** 로 표기한다.
**환율 계산 절대 금지.**

### 언어별 주의

- **태국어(th)**: 띄어쓰기가 없는 언어다. 단어 사이에 공백을 억지로 넣지 마라.
  숫자는 아라비아 숫자(0-9)를 쓴다 — 태국 숫자(๐๑๒)로 바꾸지 마라. 상거래 표기가 아라비아 숫자다.
- **베트남어(vi)**: 성조 부호(dấu)를 정확히 표기하라. `Việt` 를 `Viet` 로 쓰지 마라.
  **UTF-8 로 저장하고 문자가 깨지지 않았는지 확인하라.**

### 문체

마케팅 카피다. 직역하지 말고 현지에서 자연스러운 광고 문구로 옮겨라.
단, **숫자·조건·기간은 정확히 보존한다.** "월 3만원"을 "저렴한 가격"으로 뭉개지 마라.

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ko.json` 및 `en/ms/id/zh/ja.json` 수정. 이번엔 `th`/`vi` 둘뿐이다.
- **하지 마라**: `legal.*` 6개 값 수정. 이미 완료됐다.
- **하지 마라**: 키 추가·삭제·개명.
  → **단, `ko.json` 에 있는데 `th/vi` 에 없는 키를 추가하는 것은 해도 된다.** 그게 이번 작업이다.
- **하지 마라**: 컴포넌트(`.tsx`) 수정. JSON 만 건드린다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **키 집합 일치**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['th','vi']){const d=require('./client/src/locales/'+L+'.json');
   console.log(L,'누락',Object.keys(ko).filter(k=>!(k in d)).length,'/ 초과',Object.keys(d).filter(k=>!(k in ko)).length);}"
   ```
   → 둘 다 **0**

4. **🔴 플레이스홀더 보존 — 가장 중요**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['th','vi']){const d=require('./client/src/locales/'+L+'.json');const bad=[];
   for(const k of Object.keys(d)){const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');const b=(String(d[k]).match(/\{\w+\}/g)||[]).sort().join(',');if(a!==b)bad.push(k+' ko['+a+'] vs '+L+'['+b+']');}
   console.log(L,'불일치:',bad.length);bad.slice(0,8).forEach(x=>console.log('   ',x));}"
   ```
   → **0** 이어야 한다.

5. **한글 잔존 0**:
   ```bash
   node -e "for(const L of ['th','vi']){const d=require('./client/src/locales/'+L+'.json');const k=Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v)));console.log(L,'한글 잔존',k.length,k.slice(0,5).map(x=>x[0]));}"
   ```
   → **0** (구조 단계의 th 한국어 17개도 이번에 사라져야 한다)

6. **`legal.*` 불변 확인**:
   ```bash
   node -e "for(const L of ['th','vi']){const d=require('./client/src/locales/'+L+'.json');console.log(L,'legal',Object.keys(d).filter(k=>k.startsWith('legal.')).length, /\{term\}/.test(d['legal.penalty.notice'])?'{term}✅':'{term}❌');}"
   ```
   → 각 6개, `{term}` 보존

7. **베트남어 성조 부호 확인**:
   ```bash
   node -e "const v=require('./client/src/locales/vi.json');const n=Object.values(v).filter(x=>/[àáảãạăâđêôơư]/i.test(String(x))).length;console.log('성조 포함 값:',n,'/',Object.keys(v).length);"
   ```
   → 상당수가 성조를 포함해야 정상. 0에 가까우면 성조를 뗀 것이므로 실패다.

8. `check-i18n` 미번역 키 수 보고 (현재 2,030 → 크게 줄어야 정상)
9. 번역 샘플 10개를 `ko / th / vi` 3열로 보고에 붙일 것.
