# 🌍 [작업 예약] 언어별 독립 서브패스(/ko, /en, /vi, /zh, /ja, /ru) & 글로벌 SEO 마케팅 쇼룸 구축 플랜

> `status:` **대체됨 → `../PLAN_MULTILINGUAL_V2.md`** (2026-09-01)
>
> **목표(§1)는 유효하나 방법(§2-2 `SeoHead.tsx`)이 틀렸다.** React 컴포넌트로 메타 태그를
> 클라이언트 주입하는 방식으로는 이 문서가 내건 목표를 달성할 수 없다 —
> **Facebook·카카오톡·Zalo·WeChat 스크래퍼는 자바스크립트를 실행하지 않고 원본 HTML만 읽는다.**
> 네이버·바이두·얀덱스도 JS 렌더링이 약하다.
>
> V2 는 **빌드 타임에 언어별 정적 HTML 셸을 생성**하는 방식으로 전환했다. SSR 은 도입하지 않는다.
> 8개 언어·한국 법령 기준·언어별 URL 분리는 그대로 유지된다.

## 1. 개요 (Intent & Goal)
- **배경**: 단순 프론트엔드 자바스크립트 언어 토글은 검색 엔진(Google, Naver, Baidu, Yandex) 크롤링이 불가능하고 해외 SNS(Zalo, WeChat, Facebook) 공유 시 한국어 메타 태그가 노출되어 마케팅 효율이 저하됨.
- **목표**: 언어별 독립 서브패스 URL(`/:lang`) 라우팅과 언어별 맞춤 OpenGraph/hreflang 메타 태그를 완비하여 글로벌 검색 최상위 노출 및 해외 타겟 마케팅 극대화.

---

## 2. 작업 예약 범위 (Task Ownership)
1. `client/src/App.tsx`: `/:lang` (예: `/ko`, `/en`, `/vi`, `/zh`, `/ja`, `/ru`, `/th`, `/mn`) 및 `/:lang/r/:token` 라우트 매핑.
2. `client/src/components/common/SeoHead.tsx`: 언어별 동적 hreflang 및 OpenGraph 메타 태그 자동 주입 컴포넌트.
3. `client/src/lib/i18n/translations.ts`: 한국어, 영어, 중국어, 베트남어, 일본어, 러시아어, 태국어, 몽골어 등 8대 핵심 사전 탑재.
4. `client/src/lib/i18n/useI18n.ts`: URL 서브패스 기반 언어 동기화 및 0.1초 자동 리다이렉트.
5. `client/src/components/home/common/LanguageSelector.tsx`: 언어 선택 시 URL 서브패스 즉시 이동.

---

## 3. 검증 게이트 (Verification Gates)
- [ ] `tsc --noEmit` Strict 0-Errors
- [ ] `npm test` 단위 테스트 100% Pass
- [ ] `node scripts/harness.mjs` 100점 마스터 하네스 ALL PASS
- [ ] 브라우저에서 `/vi`, `/en`, `/ru` 접속 시 언어별 맞춤 쇼룸 및 메타 태그 정상 렌더링 검수
