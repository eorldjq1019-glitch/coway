---
intent: PL-LP3 — 사장님 10-30 세컨드잡 홈을 새 랜딩으로 교체 + "개인정보처리방침 같은 거 누르면 다 잘 나오게". 원본 랜딩 푸터(DoodleCrewFooter, 1492줄 한 파일)를 200줄 이하 파일들로 쪼개 이식하고, 링크·사업자 정보를 실제 값에 연결한 LandingFooter 를 만든다(개인정보처리방침 → /privacy, 이용약관 → /terms, 사업자 정보 → 관리자 config.businessInfo + 기본값). Home 에는 붙이지 않는다(LPW).
risk: low
owns:
  - partners-recruiting/client/src/components/landing/LandingFooter.tsx
  - partners-recruiting/client/src/components/landing/landingFooterLinks.ts
  - partners-recruiting/client/src/components/landing/doodle/**
  - partners-recruiting/client/src/styles/landing-footer.css
  - partners-recruiting/client/src/components/landing/lp3.footer.test.tsx
  - _prod_batches/REPORT_PL-LP3.md
owns_source: 클로드 확인(main f25af83). 원본 A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip(git 무시 — 레인 밖 C:/tmp/lp3_src 에 풀어 읽기만) components/ui/doodle-crew-footer.tsx(1492줄: :31-185 순수 함수 hash·clamp·layoutWord·seatPoint·lookAt·stepFloater·timeline, :185-264 타입, :266-303 PRESETS·ACCENT, :304-646 캐릭터 그림 Art, :647-689 글꼴 측정, :690-1365 컴포넌트, :1366- CSS 문자열 상수), components/site-footer.tsx(86줄 — :47-51 window.SITE_BUSINESS 읽기, :54-55 링크 열 "둘러보기"·"공식 안내"). 기존 푸터 client/src/components/SiteFooter.tsx(60줄 — config.businessInfo + shared/businessInfoDefaults.ts 의 BUSINESS_INFO_DEFAULTS 로 상호·대표자·사업자등록번호·통신판매업신고·주소·고객센터·이메일, 링크 /privacy·/terms). 고객 사이트 주소 import.meta.env.VITE_CUSTOMER_SITE_URL(Home.tsx:39 와 같은 규칙).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP3 — 랜딩 v2 푸터 이식·링크 연결

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. **모든 .ts/.tsx 200줄 이하**(line-guard 래칫 — 기준선 파일 수정 금지). 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라. 커밋 `feat(coway): PL-LP3 랜딩 v2 푸터 이식(링크·사업자 정보 연결)` + REPORT.

## 할 일 (순서대로)
1. 원본 풀기: `mkdir -p /c/tmp/lp3_src && cd /c/tmp/lp3_src && unzip -o "A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip"`.
2. 시험 먼저 — `lp3.footer.test.tsx`(trpc 목은 기존 SiteFooter.test 방식): LandingFooter 렌더 시 (a) "개인정보처리방침" 링크 href 가 정확히 "/privacy", "이용약관" 은 "/terms" (b) config.businessInfo 없으면 BUSINESS_INFO_DEFAULTS 의 상호·대표자·사업자등록번호가 보이고 "미기입"·"SITE_BUSINESS" 글자가 없다 (c) config.businessInfo.companyName 을 주면 그 값이 우선 (d) VITE_CUSTOMER_SITE_URL 이 비면 "공식대리점 안내" 링크 없음, 있으면 그 주소 (e) props `hide={{ calc: true, reviews: true }}` 면 "수입 계산"·"활동 후기" 링크 없음 (f) "둘러보기" 링크는 #what·#calc·#reviews·#faq 앵커. doodle 순수 함수(hash·clamp·layoutWord·lookAt) 결과가 원본과 같은지 원본 값 3개씩 단언. 실패 확인.
3. `doodle/` 이식: 원본 doodle-crew-footer.tsx 를 동작 그대로 쪼갠다 — `doodle/math.ts`(:31-185 순수 함수), `doodle/types.ts`(타입), `doodle/presets.ts`(PRESETS·ACCENT), 캐릭터 그림은 `doodle/art*.ts` 여러 파일(각 200줄 이하), `doodle/metrics.ts`, 컴포넌트 `doodle/DoodleCrewFooter.tsx`(+ 필요하면 하위 컴포넌트 파일). CSS 문자열 상수(:1366-)는 `<style>` 주입하지 말고 `styles/landing-footer.css` 로 옮기고 모든 선택자 앞에 `.lp ` 접두(네이티브 중첩 금지). `dangerouslySetInnerHTML` 금지. `"use client"`·window.SITE_BUSINESS·createRoot 는 버린다. 영어 문구(캐릭터 대사 등)는 원본 그대로.
4. `landingFooterLinks.ts`: 열 3개 — "둘러보기"(하는 일 #what·수입 계산 #calc·활동 후기 #reviews·자주 묻는 질문 #faq, hide 옵션 반영), "공식 안내"(공식대리점 안내 → 고객 사이트 주소(없으면 항목 제외)·개인정보처리방침 /privacy·이용약관 /terms), "사업자 정보"(SiteFooter.tsx 와 같은 규칙으로 만든 줄 목록). 순수 함수 `buildFooterColumns({ biz, customerSiteUrl, hide })`.
5. `LandingFooter.tsx`: `trpc.public.config` 로 businessInfo 를 읽어 buildFooterColumns → DoodleCrewFooter 에 넘긴다. 내부 경로(/privacy·/terms)는 wouter `Link`, 외부(고객 사이트)는 `<a target="_blank" rel="noopener noreferrer">`. 하단에 "코웨이 더좋은 공식대리점 활동자가 운영하는 안내 페이지이며, 코웨이 본사가 운영하는 페이지가 아닙니다." 한 줄(원본 noscript 문구). reduced-motion 이면 캐릭터 애니메이션 정지.
6. 단일 vitest(lp3.footer + SiteFooter.test) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 doodle/ 파일별 줄 수(전부 200 이하), 원본 대비 빠진 기능이 있으면 목록, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: Home.tsx·App.tsx·landing.css·SiteFooter.tsx 수정, line-limit-baseline.json 수정, 새 의존성, 외부 글꼴 CDN, 사업자 정보 하드코딩(기본값은 BUSINESS_INFO_DEFAULTS import 로만).
- 해도 된다: doodle/ 아래 파일 여러 개, 원본 로직 그대로 옮기기, 타입 보강.
