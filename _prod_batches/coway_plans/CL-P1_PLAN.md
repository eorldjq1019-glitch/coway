---
intent: 파트너스 신청이 키보드로는 아예 불가능하고 수익 수치에 가짜 근거가 붙어 있다 — 신청 불능과 법규 위반 소지를 고친다
risk: high
owns:
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/quality.css
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Strength.tsx
  - partners-recruiting/client/src/pages/PartnerTools.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/AssuranceBadges.tsx
  - partners-recruiting/client/src/components/ConsentAccordion.tsx
  - partners-recruiting/client/src/lib/consultationForm.ts
  - partners-recruiting/client/src/lib/attribution.ts
  - _prod_batches/REPORT_CL-P1.md
verify: cd partners-recruiting && npm run check && npm run check:fake-fallback && npm run check:i18n && npx vitest run
attempt: 1
open:
  - none
---

# CL-P1 — 파트너스 신청 불능 + 수익 정보 신뢰

**risk: high. 신청 퍼널과 수익 표시(공정위·방문판매법)를 다룬다.**

> **verify 주의**: 이 앱에는 `npm run harness` 가 **없다.**
> `npm run test` 전체 체인은 쓰지 마라 — 그 안의 `check:assets` 가 **이 배치와 무관하게 이미 실패한다**
> (`client/public/brand/wallet-front.webp` 327.7KB > 200KB, 커밋 `b12f311` 때부터).
> 그래서 verify 는 아래 4개 조합이다:
> `npm run check`(= `tsc --noEmit`) → `check:fake-fallback` → `check:i18n` → `npx vitest run`
> **`vitest` 만 돌리고 통과했다고 하지 마라 — 타입 에러를 못 잡아 전에 실제로 4건이 통과했다.**
> **`check:assets` 의 임계값을 바꾸거나 그 이미지를 건드리지 마라.** 사장님 자산이고 범위 밖이다.

---

## 1. 필수 항목을 키보드로 선택할 수 없다 — 신청 자체가 불가능하다 (최우선)

`client/src/index.css` :
```css
.weekday-field input { display: none; }
.contact-method-option input { display: none; }
```
`display:none` 인 라디오/체크박스는 **포커스를 받지 못한다.**
`선호 연락 방법` 은 **필수 항목**이다(`Apply.tsx` 의 검증 대상).
→ 키보드·스크린리더 사용자는 필수 항목을 고를 수 없어 **신청을 끝낼 수 없다.**

**고치는 법**
```css
.weekday-field input, .contact-method-option input {
  position: absolute;
  opacity: 0;
  width: 1px; height: 1px;
  margin: 0;
  pointer-events: none;
}
```
그리고 **포커스가 보여야 한다**:
`.weekday-field input:focus-visible + …` 또는 `:has()` 로 라벨에 아웃라인을 준다.
`:has()` 지원 여부가 걱정되면 라벨을 감싸는 방식으로 처리해라.
**`display:none` 을 `visibility:hidden` 으로 바꾸지 마라 — 그것도 포커스를 못 받는다.**

같은 파일에서 터치 타겟도 같이 고친다:
- `.weekday-field label { width:36px; height:36px }` → **`min-width:44px; min-height:44px`**
  그리고 `.weekday-field div` 에 `flex-wrap: wrap` 추가.
  (320px 에서 7×36 + 6×6 = 288px 가 필요한데 가용 폭이 266px 라 지금도 넘친다.)

`client/src/quality.css` 의 44px 규칙이 **존재하지 않는 클래스**를 겨냥하고 있다
(`.share-button`, `.faq-categories button`, `.faq-keywords button`, `.tools-entry`, `.consult-bar`
— TSX 어디에도 없다. Home 은 `id="share-button"` 을 쓴다).
→ **셀렉터를 실제 DOM 에 맞게 고치거나, 안 쓰는 규칙은 지워라.**
어느 쪽이든 **REPORT 에 "고치기 전/후에 실제로 매칭되는 셀렉터 목록"을 적어라.**

## 2. 없는 근거 시점을 만들어 화면에 찍는다

`components/WalletCard.tsx` :
```ts
asOf: rawCommission.asOf || "2026-09",
```
CMS 에 기준 시점이 없어도 화면에는 `기준: 2026-09` 가 찍힌다.
`AGENTS.md` 의 "수익 수치는 기준 시점 각주 필수" 규칙을 **형식만 충족하고 내용은 위조**한다.

**고치는 법**
- `|| "2026-09"` **삭제**. `asOf` 가 없으면 `null` 로 둔다.
- `asOf` 가 없으면 **`기준:` 배지 자체를 렌더하지 않는다.**
- 그리고 **근거 시점이 없으면 금액도 보여주지 마라.** 이 앱은 이미 `Home.tsx` 에서
  `showEarnings = hasEvidence && …` 로 그렇게 하고 있다(잘 만든 부분이다).
  `WalletCard` 도 같은 원칙을 따르게 한다.

## 3. 수익 수치 하드코딩 (AGENTS.md 정면 위반)

`pages/PartnerTools.tsx` :
```ts
const [referenceReward, setReferenceReward] = useState(30000);   // 건당 참고 금액 3만원
```
슬라이더 범위 1만~10만원도 하드코딩. CMS 연동 없음, 기준 시점 각주 없음.

**고치는 법**
- `trpc.public.config` 의 `commission.perUnitKrw` 를 기본값으로 쓴다
  (`IncomeSimulator.tsx` 가 이미 그렇게 한다. **그 파일을 읽고 같은 방식으로 해라.**)
- 슬라이더 범위도 CMS 값 기준으로 계산한다(예: 기본값의 0.3배~3배).
- 계산 결과 옆에 **`asOf` 각주**를 붙인다.
- **CMS 에 단가가 없으면 계산기를 숨겨라.** `IncomeSimulator` 가 하는 대체 화면 방식을 따른다.
- `IncomeSimulator.tsx` 는 `owns` 밖이다. **읽기만 하고 고치지 마라.**

## 4. 같은 페이지에서 서로 부딪히는 두 문장

`components/AssuranceBadges.tsx` — `"회사 통보 없음 (3.3% 사업소득)"`, `"4대보험 영향 없음"` (단정형, 근거 없음)
`data/faqFallback.ts` — `"특수형태근로종사자로서 산재보험과 고용보험에 의무가입"`

고용보험 이중취득은 통보 경로가 될 수 있다. **단정형이 더 눈에 띄는 위치(카드 제목)에 있다.**
방문판매법상 중요사항 오인 소지다.

**고치는 법**
- 카드 문구를 **사실 서술**로 바꾼다: `"소득은 3.3% 사업소득으로 처리됩니다"`,
  `"고용보험·산재보험 가입 여부는 상담 시 안내드립니다"`.
- 단정 표현(`영향 없음`, `통보 없음`)을 **전부 제거**한다.
- **`data/faqFallback.ts` 는 `owns` 밖이다. 고치지 마라.** 배지 쪽을 FAQ 에 맞춘다.
- 같은 파일에서 `getElementById(badge.targetFaqId)` 로 스크롤하는데
  **그 id 가 Home 의 FAQ DOM 에 없다.** 배지를 눌러도 답변이 안 열린다.
  → `Home.tsx` 의 FAQ 카드 래퍼에 `id={...}` 를 부여하고 클릭 시 해당 항목이 열리게 한다.
  (`Home.tsx` 는 `owns` 안이다.)

## 5. 제출 실패 시 왜 안 되는지 알 수 없다

`pages/Apply.tsx` 는 제출 시 `setErrors` 만 하고 **첫 오류로 스크롤·포커스를 옮기지 않는다.**
375px 에서 제출 버튼은 대략 y≈1,250px, 이름 오류는 y≈480px — **화면 밖이다.**
보이는 건 토스트 한 줄뿐이라 이유를 모른 채 이탈한다.

**고치는 법**
- 검증 실패 시 `errors` 의 **첫 키에 해당하는 입력에 `focus()`** 한다
  (`scrollIntoView({ block: "center" })` 포함).
- 필드 순서는 화면 순서와 같아야 한다. **객체 키 순서에 의존하지 말고 명시적 배열**로 정해라.

같은 파일에서:
- 이름 입력에 `autoComplete="name"` 추가(연락처는 이미 `tel` 이 있다).
- `lib/consultationForm.ts` 의 진행도 분모가 5인데 **화면 필수는 6개**다.
  `preferredTime`(선호 연락 방법)을 포함시켜 실제 필수와 일치시켜라.
  **이 함수에 vitest 를 남겨라** — 필수 6개를 다 채우면 100%, 5개면 100% 미만.

## 6. `/strength` 에 신청 CTA 가 없다

`pages/Strength.tsx` 하단에 홈 복귀 링크만 있다.
특장점 4개를 다 읽어 **설득이 가장 끝난 지점에 출구가 없다.**

**고치는 법**: 하단에 `/apply` 로 가는 주요 CTA 버튼을 추가한다.
`pages/PartnerTools.tsx` 의 기존 `/apply` 링크 패턴을 그대로 재사용해라. 새 디자인을 만들지 마라.

## 7. 동의 아코디언 — 최소 저항 경로가 마케팅 동의다

`components/ConsentAccordion.tsx` — 항목 목록이 접힌 채 시작하고(`listOpen` 기본 false),
항상 보이는 유일한 컨트롤인 "약관 전체 동의" 마스터가 **선택 항목(마케팅)까지 함께 켠다.**

**고치는 법**
- 항목 목록을 **기본 펼침**으로 바꾼다. 또는
- 마스터를 **"필수 항목만 동의"** 로 바꾸고, 전체 동의는 별도 버튼으로 분리한다.
- **둘 중 하나만 해라.** 어느 쪽을 골랐는지 REPORT 에 이유와 함께 적어라.
- 체크박스 터치 타겟 `w-4 h-4`(16px) → 라벨 전체를 44px 이상 클릭 영역으로.

## 8. 작은 것 2개

- `Home.tsx` — 수익 근거 각주가 `text-[10px] text-gray-500` 인데 바로 위 숫자는 12px 볼드다.
  **법정 성격의 근거를 사실상 못 읽게 눌러 놨다.** → 각주를 **12px 이상**으로,
  색은 본문 대비를 유지하는 값으로.
  같은 파일의 11px 미만 폰트도 전부 11px 이상으로. `Strength.tsx`, `index.css` 도 같다.
- `lib/attribution.ts` — `AGENTS.md` 는 `?rc=` 를 규정하는데 코드는 `?ref=` 만 읽는다.
  → `params.get("ref") ?? params.get("rc")` 로 둘 다 받는다. **vitest 로 두 경우를 검사해라.**

---

## 절대 하지 마라

- **`server/` 를 고치지 마라.** 이 배치는 클라이언트만이다.
- `IncomeSimulator.tsx`, `data/faqFallback.ts`, `components/HeroScrollSequence.tsx`,
  `shared/commissionTable.ts` 는 `owns` 밖이다. 읽기만 해라.
- **수익 금액을 코드에 새로 적지 마라.** 전부 CMS 값이다. 기본값도 넣지 마라.
- 히어로 스크롤 시퀀스·모션·성능은 **다음 배치 담당이다.** 손대지 마라.
- 디자인 전면 개편 금지. **접근성·정확성에 필요한 최소 변경만.**
- 200줄 상한.

## 완료 조건

1. verify 4개 명령 **전부 exit 0** (`npm run check` 가 곧 `tsc --noEmit` 이다)
2. **깨뜨려서 검증하고 실제 결과를 REPORT 에 붙여라:**
   - `.contact-method-option input` 이 더 이상 `display:none` 이 아니고 포커스를 받는가
     (해당 CSS 규칙 전문을 붙여라)
   - `WalletCard` 에 `asOf` 없이 렌더하면 `기준:` 배지와 금액이 **둘 다 안 나오는가**
   - `getConsultationProgress` 가 필수 5개일 때 100% 가 **아닌가** (vitest 출력)
   - `?rc=CODE` 로 들어와도 귀속이 잡히는가 (vitest 출력)
3. **반드시 `git add -A && git commit` 까지 할 것.**
4. `_prod_batches/REPORT_CL-P1.md`(저장소 루트의 `_prod_batches/`) 에 항목별 수정 file:line,
   `quality.css` 셀렉터 전후 목록, 7번에서 고른 방식과 이유,
   verify 4개 명령의 실제 출력, 미처리 항목.
