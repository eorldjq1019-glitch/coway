---
intent: 말레이어·인도네시아어 사전을 채운다 (해외 매출 1위·최고성장 시장)
risk: medium
owns:
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/id.json
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 T1 — 말레이어(ms) · 인도네시아어(id) 번역

이번엔 **번역이 목적이다.** 앞선 B0~B4 와 반대로, `ko.json` 은 건드리지 않고
`ms.json` 과 `id.json` 의 **값만** 채운다.

## 왜 이 두 언어가 먼저인가

- **말레이시아**: 2025년 해외법인 매출 **1조 4,095억** — 해외 압도적 1위
- **인도네시아**: 302억이지만 **+74.8% 최고 성장률**, 서비스 법인 설립 추진 중
- 두 언어는 어휘·구조가 가까워 함께 작업할 때 일관성을 잡기 쉽다

---

## 1. 작업 내용

`ko.json` 의 **430개 키 전부**에 대해 `ms.json` / `id.json` 의 값을 채운다.

- **키는 절대 바꾸지 마라.** 키 집합이 `ko.json` 과 정확히 같아야 한다.
- **값만 번역한다.**

### ⛔ `legal.*` 6개 키는 제외한다

```
legal.governingLaw / legal.consent.required / legal.consent.marketing
legal.penalty.notice / legal.penalty.noticeMaturity / legal.cardDiscountNotice
```

**이 6개는 번역하지 마라. 키 자체를 `ms.json`/`id.json` 에 넣지 마라.**
개인정보 동의·위약금 고지는 법적 효력이 있어 별도로 처리한다.
누락 상태로 두면 폴백이 한국어를 노출하는데, 그게 의도된 안전 동작이다.

---

## 2. 번역 규칙

### 그대로 두어야 하는 것

- **`{fee}` `{term}` `{count}` `{price}` `{width}` 같은 플레이스홀더** —
  **개수·이름·중괄호를 정확히 보존하라.** 하나라도 빠지면 가격이 화면에 안 나온다.
- **브랜드·고유명사**: `코웨이` → `Coway`, `아이콘 정수기2` 같은 제품 모델명은 원형 유지
- **단위 기호**: `m²`, `%`, `cm`
- **이모지**: 💧 📖 등 위치까지 그대로
- **`[필수]` `[선택]` 대괄호 표기** — 해당 키가 남아 있다면 형식 유지

### 통화 표기

렌탈료는 **한국 원화(KRW)** 다. 링깃·루피아로 환산하지 마라.
`원` → ms/id 모두 **`KRW`** 로 표기한다. 예: `"월 {fee}원~"` → `"KRW {fee}/bulan~"`
(`bulan` = 월, ms/id 공통). **환율 계산이나 통화 변경은 절대 하지 마라.**

### 문체

마케팅 카피다. 직역하지 말고 **현지에서 자연스러운 광고 문구**로 옮겨라.
단, 숫자·조건·기간은 **정확히** 보존한다. "월 3만원"을 "저렴한 가격"으로 뭉개지 마라.

### ms 와 id 를 기계적으로 복사하지 마라

두 언어는 비슷하지만 다르다. 어휘 차이를 반영하라.
예: 냉장고류·가전 표현, `anda`(ms/id 공통) vs `awak`, `boleh` vs `bisa`,
`percuma`(ms) vs `gratis`(id). **두 파일이 100% 동일하면 실패로 본다.**

---

## 3. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ko.json` 및 `en/th/vi/zh/ja.json` 수정. 이번엔 `ms`/`id` 둘뿐이다.
- **하지 마라**: 키 추가·삭제·개명.
  → **단, `ko.json` 에 있는데 `ms/id` 에 없는 키를 추가하는 것은 해도 된다.** 그게 이번 작업이다.
- **하지 마라**: `legal.*` 6개 번역 또는 추가.
- **하지 마라**: 컴포넌트(`.tsx`) 수정. 이번엔 JSON 만 건드린다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 4. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **키 집합 일치 확인** (`legal.*` 6개 제외):
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   const want=Object.keys(ko).filter(k=>!k.startsWith('legal.'));
   for(const L of ['ms','id']){
     const d=require('./client/src/locales/'+L+'.json');
     const miss=want.filter(k=>!(k in d));
     const extra=Object.keys(d).filter(k=>!(k in ko));
     const leg=Object.keys(d).filter(k=>k.startsWith('legal.'));
     console.log(L,'누락',miss.length,'/ 초과',extra.length,'/ legal 혼입',leg.length);
   }"
   ```
   → **세 숫자 모두 0** 이어야 한다.

4. **🔴 플레이스홀더 보존 검증 — 가장 중요**
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['ms','id']){
     const d=require('./client/src/locales/'+L+'.json');
     const bad=[];
     for(const k of Object.keys(d)){
       const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');
       const b=(String(d[k]).match(/\{\w+\}/g)||[]).sort().join(',');
       if(a!==b) bad.push(k+' ko['+a+'] vs '+L+'['+b+']');
     }
     console.log(L,'플레이스홀더 불일치:',bad.length); bad.slice(0,10).forEach(x=>console.log('   ',x));
   }"
   ```
   → **0 이어야 한다.** 하나라도 나오면 실패다.

5. **한글 잔존 0 확인**:
   ```bash
   node -e "for(const L of ['ms','id']){const d=require('./client/src/locales/'+L+'.json');const k=Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v)));console.log(L,'한글 잔존',k.length,k.slice(0,5).map(x=>x[0]));}"
   ```
   → **0 이어야 한다** (번역 누락분이 한국어로 남아 있으면 안 된다).

6. **ms ≠ id 확인**:
   ```bash
   node -e "const a=require('./client/src/locales/ms.json'),b=require('./client/src/locales/id.json');const same=Object.keys(a).filter(k=>a[k]===b[k]);console.log('동일 값:',same.length,'/',Object.keys(a).length);"
   ```
   → 고유명사·숫자 때문에 일부 동일한 것은 정상이지만,
   **동일 비율이 80% 를 넘으면 기계 복사로 보고 실패**로 처리한다.

7. `check-i18n` 미번역 키 수 보고 (현재 2,884 → 크게 줄어야 정상)
8. 번역 샘플 10개를 `ko / ms / id` 3열로 보고에 붙일 것.
