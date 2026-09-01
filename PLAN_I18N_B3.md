---
intent: 상담·견적 다이얼로그 카피를 추출하고 법적 문구를 별도 네임스페이스로 격리한다
risk: medium
owns:
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/components/home/ConsultDialog.tsx
  - customer-home/client/src/components/home/PlanSummaryDialog.tsx
  - customer-home/client/src/components/home/ConsultSentView.tsx
  - customer-home/client/src/components/home/BookingDialog.tsx
  - customer-home/client/src/components/home/PlanShareDialog.tsx
  - customer-home/client/src/components/home/1an/**
  - customer-home/client/src/components/home/types.ts
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - B2에서 "그 외 누락 0건"으로 보고했으나 실제로는 title= 툴팁 3건과 템플릿 리터럴 1건이 남아 있었다. 분류표에 없는 항목을 "없음"으로 단정하지 말고 실제로 세어서 나열할 것.
open:
  - none
---

# 다국어 B3 — 다이얼로그 + 법적 문구 격리

> **번역하지 마라.** `ko.json` 으로 키를 옮기는 것이 전부다.
> `en/ms/th/id/vi/zh/ja.json` 은 **한 글자도 건드리지 마라.**

---

## 1. 대상

| 파일 | 한글 줄 |
| :-- | :-- |
| `ConsultDialog.tsx` | 22 |
| `PlanSummaryDialog.tsx` | 17 |
| `ConsultSentView.tsx` | 15 |
| `BookingDialog.tsx` | 14 |
| `PlanShareDialog.tsx` | 12 |

**B2 잔여 4건도 이번에 처리한다:**
- `title=` 툴팁 3건 (`"모델 교체"`, `"장바구니 비우기"`, `"탭하여 이 모델로 쇼룸 보기"`)
- 템플릿 리터럴 1건: `` `${currentProduct.rentalPlans[term].toLocaleString()}원~` `` → 패턴 B 보간

---

## 2. 🔴 법적 문구는 `legal.*` 네임스페이스로 분리한다

`ConsultDialog.tsx` 에 **법적 효력이 있는 문구**가 있다.

```
[필수] 상담 접수 및 본인 확인을 위한 개인정보 수집·이용에 동의합니다.
[선택] 맞춤 결합 할인 및 월별 제휴 프로모션 안내 수신에 동의합니다.
```

`PlanSummaryDialog.tsx` 의 위약금 시뮬레이터도 **공정위 기준 고지**다.

**이런 문구는 일반 UI 카피와 섞지 마라.** 오역이 곧 동의 효력·고지 의무 문제가 된다.

- 키 네임스페이스를 **`legal.*`** 로 분리한다:
  `legal.consent.required`, `legal.consent.marketing`, `legal.penalty.notice` 등
- 일반 UI 는 기존대로 `dialog.*` / `showroom.*` 을 쓴다.

**왜 분리하나**: 번역 단계에서 `legal.*` 만 골라 **법률 검토 대상으로 따로 뺄 수 있어야** 한다.
평면 키에 섞여 있으면 2,000개 중에서 골라낼 수가 없다.

### 준거법 고지 키를 지금 만들어 둔다

`ko.json` 에 아래 키를 **신규 추가**하라 (화면 연결은 이번에 하지 않아도 된다):

```
"legal.governingLaw": "본 계약은 대한민국 법령에 따릅니다. 번역본과 한국어본의 내용이 다를 경우 한국어본이 우선합니다."
```

번역본과 원문이 어긋날 때 한국어가 우선한다는 조항이 없으면 **오역이 그대로 계약 리스크**가 된다.
키만 만들어 두고 실제 노출 위치는 다음 배치에서 정한다.

---

## 3. 처리 패턴 (B2 와 동일)

- **패턴 A** — `id` 있는 데이터 배열: 카피 필드 제거 후 `t(\`ns.\${id}.field\`)` 로 조립
- **패턴 B** — 값 삽입 문자열: `t("key", { fee })` + 사전에 `{fee}` 자리
- **패턴 C** — enum 처럼 비교에 쓰이는 한국어 값: **값 변경 금지**, 표시만 사전 매핑

---

## 4. 제외 대상 — 이번에도 이월

- **`aria-label` / `alt`**: B5 로 이월. 누락이 아니라 의도된 연기다.
- **JSX 주석**, **`console.log`**, **관리자 화면**(`components/admin/**`, `pages/Admin*`)
- **`defaultProducts` 등 DB 폴백 시드 데이터**: 제품 카피는 DB + `nameI18n` 오버라이드 설계를
  따른다. 사전으로 빼면 이중 관리가 된다. B2 에서 내린 결론을 유지한다.

> **`title=` 속성은 제외 대상이 아니다.** 사용자에게 툴팁으로 보인다. 반드시 추출하라.
> B2 PLAN 이 `aria-label`/`alt` 만 적어서 빠졌다.

---

## 5. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ko.json` 외 언어 파일 수정.
- **하지 마라**: `legal.*` 문구의 **표현을 다듬는 것.** 한 글자도 바꾸지 말고 그대로 옮겨라.
  현재 문구가 법률 검토를 거쳤을 수 있다.
  → **단, 앞뒤 공백 제거와 `[필수]`/`[선택]` 표기 유지는 해도 된다.**
- **하지 마라**: 패턴 C 데이터 값 변경. 비교가 깨진다.
- **하지 마라**: 기존 키 개명·재구성. 마지막 배치 일이다.
- **하지 마라**: `server/_core/trpc.ts`, `pages/AdminAuth.tsx` 수정. 보안 코드다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 6. 완료 조건

1. `cd customer-home && npm run check` → tsc 0 errors
2. `cd customer-home && npm run harness` → **14개 게이트 전건 PASS, Exit 0**
3. `ko.json` 키 수 보고 (현재 345 → 몇 개인가)

4. **🔴 잔여 한글 전수 나열** — B2 에서 "0건"이라 단정했다가 4건이 남았다.
   대상 5개 파일 + `1an/` + `types.ts` 에 남은 한글 중,
   아래 4분류에 **해당하지 않는 줄을 전부 그대로 출력**하라.
   ```
   JSX 주석 / aria-label·alt / 패턴C 데이터값 / t() 호출
   ```
   **0건이라고 쓰지 말고, 분류에 안 걸린 줄을 실제로 출력하라.**
   출력이 비면 그때 0건이다. 남은 게 있으면 왜 남겼는지 한 줄씩 적어라.

5. **`title=` 잔여 확인**:
   ```bash
   grep -rhoP 'title="[가-힣][^"]*"' client/src/components/home/
   ```
   → **출력이 없어야 한다.** 남아 있으면 실패다.

6. **`legal.*` 키 목록 출력**:
   ```bash
   node -e "const k=require('./client/src/locales/ko.json');Object.keys(k).filter(x=>x.startsWith('legal.')).forEach(x=>console.log(x,'=',k[x]))"
   ```
   동의 문구 2건 + `legal.governingLaw` 가 보여야 한다.

7. `check-i18n` 미번역 키 수 보고 (현재 2,289). **늘어나야 정상**이다.
8. `git status --short` → `owns` 밖 파일이 없을 것.
