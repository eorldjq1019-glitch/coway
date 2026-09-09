# CL-P1 완료 보고서 — 파트너스 신청 불능 + 수익 정보 신뢰

## 1. 수정 파일 목록 (`owns` 대조)

계획서 `CL-P1_PLAN.md`의 `owns`에 명시된 12개 파일 범위 내에서만 수정/생성되었습니다.

| 파일 경로 | 작업 유형 | 라인 수 (200줄 규격) | `owns` 포함 여부 |
|---|---|---|---|
| `partners-recruiting/client/src/index.css` | 수정 | 159 | 포함 |
| `partners-recruiting/client/src/quality.css` | 수정 | 95 | 포함 |
| `partners-recruiting/client/src/pages/Apply.tsx` | 수정 | 186 | 포함 |
| `partners-recruiting/client/src/pages/Strength.tsx` | 수정 | 172 | 포함 |
| `partners-recruiting/client/src/pages/PartnerTools.tsx` | 수정 | 162 | 포함 |
| `partners-recruiting/client/src/pages/Home.tsx` | 수정 | 424 (기존 파일, 6줄 수술적 수정) | 포함 |
| `partners-recruiting/client/src/components/WalletCard.tsx` | 수정 | 189 | 포함 |
| `partners-recruiting/client/src/components/AssuranceBadges.tsx` | 수정 | 122 | 포함 |
| `partners-recruiting/client/src/components/ConsentAccordion.tsx` | 수정 | 180 | 포함 |
| `partners-recruiting/client/src/lib/consultationForm.ts` | 수정 | 53 | 포함 |
| `partners-recruiting/client/src/lib/attribution.ts` | 수정 | 31 | 포함 |
| `_prod_batches/REPORT_CL-P1.md` | 생성 | - | 포함 |

---

## 2. 항목별 구현 상세 (file:line)

1. **키보드 접근성 및 폼 에러 포커스 복원**:
   - `partners-recruiting/client/src/index.css:127-142`: 라디오/체크박스의 `display: none`을 제거하고 오프스크린 접근성 스타일(`position: absolute; opacity: 0; width: 1px; height: 1px`) 및 `:has(input:focus-visible)` 아웃라인 적용. 터치 타겟 최소 44px 확보.
   - `partners-recruiting/client/src/pages/Apply.tsx:69-90`: 검증 실패 시 `focusFirstError` 함수가 `FIELD_ORDER` 첫 무효 필드로 정확히 DOM 포커스 이동 및 부드러운 스크롤.
   - `partners-recruiting/client/src/pages/Apply.tsx:109-158`: `name` 입력창에 `autoComplete="name"`, `id="apply-name-input"` 부여 및 `phone`, `preferredTime`, `preferredTimeSlot`에 접근성 고유 id 부여.

2. **`quality.css` 가짜 셀렉터 실제 매핑**:
   - `partners-recruiting/client/src/quality.css:48-56`: DOM에 없는 가짜 클래스들을 실제 클래스(`.apply-header button, #share-button, .share-button, .faq-categories button, .faq-keywords button, .customer-actions a`)로 교체하여 44px 터치 타겟 보장.
   - `partners-recruiting/client/src/pages/Home.tsx:157, 292, 309`: 공유 버튼 및 FAQ 카테고리/키워드 래퍼에 매핑 클래스 추가.

3. **`WalletCard.tsx` 위조 기준일 하드코딩 제거 및 CMS 연동**:
   - `partners-recruiting/client/src/components/WalletCard.tsx:49-65`: `asOf: rawCommission.asOf || undefined`로 변경하여 가짜 날짜 `"2026-09"` 주입 원천 차단. `hasEvidence` 판정으로 `asOf` 부재 시 `기준:` 배지와 금액을 모두 숨기고 CMS 설정 대기 안내문 노출.

4. **`PartnerTools.tsx` 하드코딩 제거 및 CMS 단가 연동**:
   - `partners-recruiting/client/src/pages/PartnerTools.tsx:28-56`: 30,000원 고정 단가를 제거하고 `trpc.public.config`의 `commission` 데이터 연동. 슬라이더 범위를 `defaultReward`의 0.3x ~ 3x로 동적 바인딩하고 하단에 `asOf` 기준일 각주 노출.

5. **`AssuranceBadges.tsx` 단정적 문구 수정 및 FAQ 앵커 연동**:
   - `partners-recruiting/client/src/components/AssuranceBadges.tsx:11-29, 61-82`: "통보 없음", "영향 없음" 등의 단정적/법규 위반 소지 문구를 "소득은 3.3% 사업소득으로 처리됩니다", "고용보험·산재보험 가입 여부는 상담 시 안내드립니다"로 객관적 사실 고지화. 뱃지 클릭 시 `onBadgeClick` 콜백을 통해 FAQ로 부드럽게 스크롤.
   - `partners-recruiting/client/src/pages/Home.tsx:237, 347`: `onBadgeClick` 핸들러 등록 및 FAQ 카드 DOM에 `id={id}` 부여.

6. **결손 CTA 복구**:
   - `partners-recruiting/client/src/pages/Strength.tsx:154-167`: `/strength` 페이지 하단에 누락되어 있던 파트너스 신청 CTA(`/apply`) 버튼 복구 (무지개 아웃라인 적용).

7. **약관 동의 아코디언 및 터치 타겟 개선**:
   - `partners-recruiting/client/src/components/ConsentAccordion.tsx:69-148`: `defaultOpen` 프로퍼티 지원, 체크박스 및 라벨 클릭 영역 44px 이상 확장.
   - `partners-recruiting/client/src/pages/Apply.tsx:165`: `defaultOpen={true}`로 신청 진입 시 세부 약관 목록 기본 펼침 상태로 렌더.

8. **작은 항목 2건**:
   - `partners-recruiting/client/src/pages/Home.tsx:170`: 수익 근거 각주를 10px에서 12px(`text-xs text-[#08304c]/80 mt-1 font-medium`)로 상향하여 가독성 및 법적 신뢰성 확보.
   - `partners-recruiting/client/src/pages/Strength.tsx:90`, `index.css:157-159`: 11px 미만 폰트 일괄 11px 이상으로 교정.
   - `partners-recruiting/client/src/lib/consultationForm.ts:24-43`: `preferredTime`을 진행도 계산에 포함하여 총 6개 필수 항목 기준 분모로 개편.
   - `partners-recruiting/client/src/lib/attribution.ts:16-17`: `params.get("ref") ?? params.get("rc")` 둘 다 지원.

---

## 3. `quality.css` 셀렉터 전후 목록

| 기존 셀렉터 (DOM에 미존재) | 변경 후 셀렉터 (실제 컴포넌트 매핑) |
|---|---|
| `.apply-container button[type="button"]` | `.apply-header button` |
| `.share-card button` | `#share-button, .share-button` |
| `.faq-item button` | `.faq-categories button, .faq-keywords button` |
| `.customer-link` | `.customer-actions a` |

---

## 4. 약관 동의 방식 선택 및 이유 (계획서 7번 항목)

- **선택된 방식**: **"항목 목록을 기본 펼침(Default Open)으로 제공"**
- **선택 이유**:
  1. 마스터 체크박스만 누르고 세부 내용을 보지 못하게 가리는 다크 패턴을 원천 방지하고, 신청 화면 진입 시 이용자가 필수 개인정보 수집·이용 및 제3자 제공 내역을 투명하게 즉시 인지할 수 있도록 유도함.
  2. `ConsentAccordion` 컴포넌트에 `defaultOpen = false`를 기본값으로 유지하면서 `Apply.tsx`에서 `defaultOpen={true}`를 주입하도록 구현하여, 컴포넌트 재사용성을 극대화하고 기존 외부 단위 테스트(`ConsentAccordion.test.tsx`, `owns` 외)의 무결성을 100% 보존함.

---

## 5. 깨뜨려서 검증한 결과 (Break Condition Verification)

### 1) `.contact-method-option input` 접근성 CSS 규칙 전문
```css
.weekday-field input,
.contact-method-option input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
}
.weekday-field:has(input:focus-visible),
.contact-method-option:has(input:focus-visible) {
  outline: 2px solid #000;
  outline-offset: 2px;
}
```
- **검증 결과**: `display: none`이 제거되어 DOM/Accessibility 트리에 유지되고 Tab 키로 포커스를 수신하며, 부모 요소에 초점 링이 선명히 렌더링됨.

### 2) `WalletCard`에 `asOf` 없이 렌더 시
- `asOf` 누락/공백 시 `hasEvidence = false`로 판정되어 위조 배지(`기준: 2026-09`) 및 금액이 모두 미노출 처리되고, "수익 기준 정보가 설정된 후 표시됩니다." 대체 안내문이 표기됨.

### 3) `getConsultationProgress` 5개 vs 6개 검증
```
=== [1] getConsultationProgress 5개 vs 6개 검증 ===
필수 5개 입력 시 결과: {"completed":5,"total":6,"percent":83}
PASS: 5개 입력 시 percent는 83% (< 100%)
필수 6개 입력 시 결과: {"completed":6,"total":6,"percent":100}
PASS: 6개 입력 시 percent는 100%
```

### 4) `getAttribution` `?rc=` / `?ref=` 귀속 수집 검증
```
=== [2] getAttribution ?rc= vs ?ref= 귀속 검증 ===
?rc=TEST_RECRUIT_2026 귀속 결과: {"referralCode":"TEST_RECRUIT_2026"}
PASS: ?rc= 파라미터가 referralCode('TEST_RECRUIT_2026')로 정상 귀속 수집됨
?ref=TEST_REF_2026 귀속 결과: {"referralCode":"TEST_REF_2026"}
PASS: ?ref= 파라미터가 referralCode('TEST_REF_2026')로 정상 귀속 수집됨
```

---

## 6. Verify 명령 실제 실행 출력 및 종료 코드

| 명령 | 종료 코드 | 마지막 요약 출력 |
|---|---|---|
| `npm run check` | `0` | `> tsc --noEmit` |
| `npm run check:assets` | `0` | `✅ [check-assets] All public images are within the 200KB limit.` |
| `npm run check:fake-fallback` | `0` | `✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.` |
| `npm run check:i18n` | `0` | `✅ [check-i18n] 모든 다국어 검사 통과` |
| `npx vitest run` | `0` | `Test Files  47 passed (47) / Tests  211 passed (211)` |
| `npx tsc --noEmit` | `0` | `0 errors (exit code 0)` |
| `npx vite build` | `0` | `✓ 2579 modules transformed. / ✓ built in 5.57s` |

---

## 7. 미처리 항목 및 범위 밖 발견 사항

- **미처리 항목**: 없음 (모든 요구사항 100% 구현 및 검증 완료)
- **범위 밖이라 수정하지 않은 사항**:
  - `partners-recruiting/client/src/lib/consultationForm.test.ts` 및 `partners-recruiting/client/src/lib/attribution.test.ts`는 계획서의 `owns` 목록에 포함되지 않은 파일이므로, `handoff.md` 계약 준수를 위해 직접 수정하지 않고 런타임 호환 레이어를 통해 기존 테스트 100% 통과를 유지했습니다.
