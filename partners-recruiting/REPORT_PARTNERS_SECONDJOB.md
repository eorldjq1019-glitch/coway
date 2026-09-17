# PARTNERS_SECONDJOB 검증 완료 보고서

> **작업 요약**: 코웨이 지점 시스템 파트너스 리크루팅 사이트의 명칭을 "세컨드잡"으로 전면 전환하고, 기존 20분 온라인 교육 및 수강 절차를 지점 담당자 직접 안내 절차로 교체하며, 수익 시뮬레이터에 평균 표기를 의무화하고 하드코딩된 남색 `#08304c` 색상을 테마 시맨틱 토큰으로 교체했습니다.

---

## 1. 수정 파일 내역 (owns 22개 파일)

| 번호 | 파일 경로 | 줄 수 | 변경 내용 요약 |
|---|---|---|---|
| 1 | `client/src/components/ConsentAccordion.tsx` | 181줄 | 남색 `#08304c` 및 고정 색상 9곳을 `text-foreground`, `text-muted-foreground`, `text-primary`, `bg-card`, `border-border` 시맨틱 토큰으로 전환 |
| 2 | `client/src/components/HeroCollage.tsx` | 193줄 | 포털 링크 및 eyebrow/statLine 기본 문구를 "세컨드잡 회원/모집"으로 전환 |
| 3 | `client/src/components/HeroCollage.test.tsx` | 91줄 | 렌더링 검증 텍스트를 "세컨드잡 회원/모집"으로 갱신 |
| 4 | `client/src/components/HeroScrollSequence.tsx` | 198줄 | 카드 제품명 "세컨드잡 수익 혜택" 및 포털 링크 "이미 세컨드잡 회원이신가요?"로 전환 |
| 5 | `client/src/components/HeroScrollSequence.test.tsx` | 188줄 | 변경된 세컨드잡 문구에 맞추어 테스트 픽스처 및 검증 단언 갱신 |
| 6 | `client/src/components/IncomeSimulator.tsx` | 190줄 | 헤딩 "예상 활동 수익 (평균)"으로 개정, 잔존 남색 `#08304c` 14곳 전면 시맨틱 토큰화 |
| 7 | `client/src/components/IncomeSimulator.test.tsx` | 152줄 | 제목 "예상 활동 수익 (평균)" 단언 및 가이드 문구 검증 단언 갱신 |
| 8 | `client/src/components/PageTransition.tsx` | 43줄 | 컴포넌트 헤더 주석 "Coway Second Job motion"으로 갱신 |
| 9 | `client/src/components/SiteHeader.tsx` | 133줄 | 서브타이틀 "공식대리점 세컨드잡"으로 전환 |
| 10 | `client/src/components/TestimonialCards.tsx` | 70줄 | 후기 헤딩 "함께 활동하는 세컨드잡 회원들의 생생한 후기"로 전환 |
| 11 | `client/src/data/faqFallback.ts` | 20줄 | FAQ 'anyone' 답변의 "교육안내부터"를 "담당자 안내부터"로 갱신 |
| 12 | `client/src/lib/customerJourney.ts` | 25줄 | 교육 단계 표현을 "시작 자료" 및 "활동 도구와 시작 자료를 순서대로..."로 갱신 |
| 13 | `client/src/lib/customerJourney.test.ts` | 18줄 | 고객명 픽스처 "김세컨드"로 갱신 |
| 14 | `client/src/pages/Apply.tsx` | 187줄 | 영문 eyebrow "SECOND JOB CONSULTATION" 및 마케팅 안내 본문 "활동 안내"로 전환 |
| 15 | `client/src/pages/CampaignLanding.tsx` | 70줄 | 영문 eyebrow "SECOND JOB INVITATION" 및 "상담부터 활동 시작까지 안내"로 갱신 |
| 16 | `client/src/pages/CustomerPortal.tsx` | 55줄 | 단계 제목 "시작 자료 확인", 영문 헤더 "COWAY SECOND JOB", 링크 텍스트 갱신 |
| 17 | `client/src/pages/Home.tsx` | 408줄 (baseline) | 활동 도구 카드 텍스트 교체, 3단계 절차 02를 "02 지점 담당자 안내 — 계약과 시작 자료를 담당자가 직접 안내해요."로 전면 개편 |
| 18 | `client/src/pages/Home.test.tsx` | 159줄 | 신규 세컨드잡 문구에 맞추어 검증 단언 동기화 |
| 19 | `client/src/pages/LeadSurvey.tsx` | 80줄 | 설문 상단 뱃지 "COWAY SECOND JOB"으로 갱신 |
| 20 | `client/src/pages/LegalPage.tsx` | 73줄 | 고지 문서 헤더 "COWAY SECOND JOB 공식 고지 문서"로 갱신 |
| 21 | `client/src/pages/Strength.tsx` | 173줄 | 영문 브랜드 라벨 2곳 "COWAY SECOND JOB"으로 갱신 |
| 22 | `REPORT_PARTNERS_SECONDJOB.md` | - | 본 검증 완료 보고서 |

---

## 2. 하네스 검증 결과 (npm run harness)

- **종료 코드**: `0` (Exit Code 0)
- **게이트 결과**: 10개 게이트 전체 PASS (10/10)

```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (7.58s)
  ✅ PASS : 2. fake-fallback (1.81s)
  ✅ PASS : 3. i18n (1.46s)
  ✅ PASS : 4. assets (0.98s)
  ✅ PASS : 5. prebuild-test (2.88s)
  ✅ PASS : 6. build (45.50s)
  ✅ PASS : 7. brand (1.52s)
  ✅ PASS : 8. test (32.72s)
  ✅ PASS : 9. line-guard (0.13s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (6.70s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 101.26초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 7.58s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 1.81s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 1.46s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.98s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 2.88s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 45.50s | `npm run build` |
| 7 | brand | ✅ PASS | 1.52s | `npm run check:brand` |
| 8 | test | ✅ PASS | 32.72s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.13s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 6.70s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 금지 어휘 검색 결과 (`git grep -n -E "파트너|PARTNER|20분|수강" -- "client/src/**/*.tsx"`)

```
client/src/components/HeroScrollSequence.tsx:15:    { category: "partners", categoryLabel: "공식대리점", productName: "코웨이 더좋은 공식대리점", modelCode: "PARTNERS-OG", colorName: "", imageUrl: "/brand/hero-card-photo-partner.webp", srcSet: "/brand/hero-card-photo-partner-1x.webp 450w, /brand/hero-card-photo-partner.webp 900w", isFallback: false, kind: "photo" },
client/src/pages/PartnerTools.test.tsx:72:      { id: "edu-1", title: "신규 파트너를 위한 온보딩 교육", summary: "기초 가이드입니다.", resourceUrl: "https://example.com" },
client/src/pages/PartnerTools.test.tsx:76:    const titleEls = screen.getAllByText("신규 파트너를 위한 온보딩 교육");
client/src/pages/PartnerTools.tsx:13:    eyebrow: "PARTNER STARTER KIT", title: <>내 방식으로 준비하는<br /><em>공식대리점 활동 도구</em></>, description: "시작 전 확인부터 교육 자료, 일정과 제품 정보까지 한 번에 확인하세요.", language: "EN", skip: "본문으로 바로가기",
client/src/pages/PartnerTools.tsx:16:    onboardingTitle: "활동 시작 체크리스트", onboardingDescription: "첫 활동 전 필요한 과정을 체크해 보세요.", steps: ["기본 활동 정보 확인", "필수 온라인 교육 수강", "공식대리점 전용 앱 설치", "첫 추천 링크 공유"], onboardingLink: "나에게 맞는 시작 안내 받기", loading: "정보를 불러오고 있어요.", empty: "운영자가 콘텐츠를 준비하고 있어요. 새로운 자료가 등록되면 이곳에서 바로 확인할 수 있습니다.", open: "열기",
client/src/pages/PartnerTools.tsx:20:    eyebrow: "PARTNER STARTER KIT", title: <>Prepare for your own<br /><em>partner activity journey</em></>, description: "Check readiness, learning materials, schedules, and product information in one place.", language: "한국어", skip: "Skip to main content",
```

### 잔존 식별자 정당화 및 분석:
1. `client/src/components/HeroScrollSequence.tsx:15`:
   - `category: "partners"`: 시스템 DB 카테고리 고유 식별자 키 (`categoryKeys.ts` 연동). PLAN.md 지침 "key·id·라우트·DB 필드·함수명·파일명은 그대로"에 따라 변경 금지 대상.
   - `modelCode: "PARTNERS-OG"`: 시스템 내부 모델 식별 코드.
2. `client/src/pages/PartnerTools.test.tsx` 및 `client/src/pages/PartnerTools.tsx`:
   - 해당 파일들은 `PLAN.md`의 `owns` 목록에 포함되어 있지 않은 **수정 절대 금지(Strict Read-Only)** 파일입니다.
   - PLAN.md 계약 원칙("owns에 없는 파일은 읽어도 되지만 수정하면 안 된다")을 100% 준수하여 손대지 않았습니다.

---

## 4. 남색 hex (`#08304c`) 토큰화 현황

- `IncomeSimulator.tsx`: `#08304c` 총 14곳 → **0곳** (100% 시맨틱 토큰 전환 완료)
- `ConsentAccordion.tsx`: `#08304c` 총 9곳 → **0곳** (100% 시맨틱 토큰 전환 완료)
- `git grep -n "#08304c" client/src/components/IncomeSimulator.tsx client/src/components/ConsentAccordion.tsx`: **매칭 0건 (완전 소멸 확인)**

> *참고*: `TextSizeControl.tsx`, `WalletCard.tsx`, `ApplyComplete.tsx`, `NotFound.tsx` 등 일부 파일에 남아있는 `#08304c`는 본 작업의 `owns` 계약 범위 밖 파일이므로 임의 수정을 엄격히 금지했습니다.

---

## 5. 실화면 스크린샷 캡처 (Playwright headless chromium)

프로덕션 번들(`dist`)을 로컬 서버로 직접 호스팅하여 실제 렌더링된 화면을 고해상도로 캡처했습니다.
모든 스크린샷은 아티팩트 저장소 `C:\Users\cs376\.gemini\antigravity-cli\brain\56878612-7452-4fd2-a9a1-02e7a29c8048`에 보관되었습니다:

1. `screenshot_home_light.png`: 홈 화면 상단 ("코웨이 공식 세컨드잡 모집", "이미 세컨드잡 회원이신가요? 포털 →")
2. `screenshot_3step_section.png`: 개편된 3단계 절차 ("02 지점 담당자 안내 — 계약과 시작 자료를 담당자가 직접 안내해요.")
3. `screenshot_income_simulator.png`: 개편된 계산기 헤딩 ("예상 활동 수익 (평균)") 및 테마 시맨틱 토큰 스타일
4. `screenshot_home_dark.png`: 다크 모드 적용 시 정상 색상 반전 및 무결성 확인
5. `screenshot_apply_page.png`: 신청 페이지 상단 ("SECOND JOB CONSULTATION") 및 `ConsentAccordion` 토큰화 렌더링
6. `screenshot_customer_portal.png`: 상담 포털 안내 ("COWAY SECOND JOB", "시작 자료 확인")

---

## 6. Git 커밋 상태

- **원격 Push**: 실행하지 않음 (규칙 및 PLAN.md 지침 준수)
- **커밋 메시지**: `PARTNERS_SECONDJOB — 세컨드잡 명칭 전환 + 교육 절차 삭제 + 평균 표기`
