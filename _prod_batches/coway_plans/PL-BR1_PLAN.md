---
intent: PL-BR1 — 사장님 10-31 "공식대리점, 대리점, 공식 이런 거 다 빼라(코웨이는 나와도 됨, 본사 요청)" + "카카오 광고 내일부터라 빨리". **광고 손님이 보는 화면과 지원자에게 가는 문자만** 바꾼다: 새 홈 랜딩 글자·문의 시트 동의 문구·신청 화면·신청 완료·처리방침/약관 화면·탭 제목/검색 설명·지원자 문자 3종. 새 홈에서 안 쓰는 옛 부품·고객 사이트·관리자는 범위 밖.
risk: medium
owns:
  - partners-recruiting/shared/landingTextFields.json
  - customer-home/shared/landingTextFields.json
  - partners-recruiting/client/src/components/landing/LandingFooter.tsx
  - partners-recruiting/client/src/components/landing/landingFooterLinks.ts
  - partners-recruiting/client/src/components/landing/lp2.content.test.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx
  - partners-recruiting/client/src/components/landing/lp3.footer.test.tsx
  - partners-recruiting/client/src/components/landing/inquiryPayload.ts
  - partners-recruiting/shared/privacyConsent.ts
  - partners-recruiting/shared/privacyConsent.test.ts
  - partners-recruiting/client/src/lib/privacyConsent.ts
  - partners-recruiting/client/src/lib/privacyConsent.test.ts
  - partners-recruiting/server/consentVersion.schema.test.ts
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Apply.consent.test.tsx
  - partners-recruiting/client/src/lib/consultationCompletion.ts
  - partners-recruiting/client/src/lib/customerJourney.ts
  - partners-recruiting/client/src/lib/share.ts
  - partners-recruiting/client/src/pages/LegalPage.tsx
  - partners-recruiting/client/src/components/SiteFooter.tsx
  - partners-recruiting/client/src/components/SiteFooter.test.tsx
  - partners-recruiting/client/src/components/SiteHeader.tsx
  - partners-recruiting/client/src/components/SiteHeader.test.tsx
  - partners-recruiting/client/src/data/faqFallback.ts
  - partners-recruiting/client/index.html
  - partners-recruiting/shared/routeHeads.ts
  - partners-recruiting/scripts/build-route-heads.test.mjs
  - partners-recruiting/server/db/messaging.ts
  - _prod_batches/REPORT_PL-BR1.md
owns_source: 클로드 확인 — `git grep -nE "공식|대리점" -- client/src shared server client/index.html` (partners-recruiting, 시험·md 제외 72줄) 중 광고 손님 동선(홈 랜딩·문의 시트·/apply·/apply/complete·/privacy·/terms·탭 제목·검색 설명·지원자 문자)에 해당하는 파일만 골랐다. 랜딩 글자 기본값 shared/landingTextFields.json(:48·86·107·128·208·407·526·543·574·580·581·595 — 9건+"공식" 3건), 푸터 LandingFooter.tsx:50 blurb·landingFooterLinks.ts:37 "공식대리점 안내"·:64 "공식 안내", 동의 문구 shared/privacyConsent.ts:8·14 + :4 PRIVACY_CONSENT_VERSION "2026-09-13"(서버 partnersSchemas.ts:25 가 같은 버전만 받는다 — 문구를 바꾸면 버전을 올려야 동의 증적이 맞다), Apply.tsx:147, consultationCompletion.ts:15, customerJourney.ts:23, share.ts:3, LegalPage.tsx:24·31·40·41·46·63, SiteFooter.tsx:54, SiteHeader.tsx:81 "공식대리점이란", faqFallback.ts(1건), index.html:26·64·72·102·103, routeHeads.ts:23·29·34·39·49, messaging.ts:21-23 문자 3종("[코웨이 더좋은 …]"). 시험이 이 문자열을 단언하는 파일은 위 owns 의 *.test.* (git grep -l 로 확인). customer-home/shared/landingTextFields.json 은 PL-LT2 가 다른 레인에서 만드는 정본 사본 — 이 레인에는 아직 없다(아래 5번).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-BR1 — 광고 동선에서 "공식·대리점" 빼기

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 빌드가 다시 만든 productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 커밋 `fix(coway): PL-BR1 광고 동선 문구에서 공식·대리점 제거(장팀장렌탈)` + REPORT.

## 바꾸는 규칙 (확정)
- "코웨이 더좋은 공식대리점"(기관·운영 주체 뜻) → `장팀장렌탈`
- "공식대리점"(활동·가입 뜻: 공식대리점 활동/가입/안내) → `세컨드잡`(예: "세컨드잡 활동", "세컨드잡 가입", "세컨드잡 안내")
- "공식 안내" → `안내`, "공식 신청서" → `상담 신청서`, "공식 상담 신청서" → `상담 신청서`, "공식 혜택" → `혜택`, "공식 고지 문서" → `고지 문서`, "공식 {title} 전문" → `{title} 전문`, "출처: 공식대리점 안내 FAQ" → `출처: 세컨드잡 안내 FAQ`, 그 외 "공식"·"대리점" 은 빼고 문장이 자연스럽게.
- "코웨이" 는 남겨도 된다. **사업자 정보의 법인명(주식회사 코웨이더좋은대리점, shared/businessInfoDefaults.ts)은 바꾸지 마라**(법적 표기 — 사장님이 개인사업자로 바꿀 때 따로).
- 문자 3종: 머리말 `[코웨이 더좋은 …]` → `[장팀장렌탈]`, 본문 안 공식·대리점도 위 규칙.
- 동의 문구(privacyConsent.ts)를 바꾸므로 `PRIVACY_CONSENT_VERSION` → `"2026-10-31"`. 이 버전을 단언하는 시험은 기대값만 교체.

## 할 일
1. 위 owns 파일에서 규칙대로 교체. 시험(owns 의 *.test.*)은 **기대 문자열만** 새 문구로(단언 삭제 금지).
2. 확인 grep — 아래가 0줄이어야 한다(법인명 줄은 businessInfoDefaults.ts 라 대상 밖):
   `git grep -nE "공식|대리점" -- partners-recruiting/shared/landingTextFields.json partners-recruiting/client/src/components/landing partners-recruiting/client/src/pages/Apply.tsx partners-recruiting/client/src/pages/LegalPage.tsx partners-recruiting/client/src/lib/consultationCompletion.ts partners-recruiting/client/src/lib/customerJourney.ts partners-recruiting/client/src/lib/share.ts partners-recruiting/client/src/components/SiteFooter.tsx partners-recruiting/client/src/components/SiteHeader.tsx partners-recruiting/client/src/data/faqFallback.ts partners-recruiting/shared/privacyConsent.ts partners-recruiting/shared/routeHeads.ts partners-recruiting/client/index.html partners-recruiting/server/db/messaging.ts ':!*.test.*'`
3. 빌드 산출 확인: `npm run build` 뒤 `grep -cE "공식|대리점" dist/public/index.html dist/public/apply/index.html dist/public/privacy/index.html` 이 법인명 외 0(결과를 REPORT 에).
4. landingTextFields.json 을 바꿨으므로 **`customer-home/shared/landingTextFields.json` 을 새로 만들어 partners 정본과 바이트 동일하게 복사**(cp — 이 레인에는 그 파일이 없다, PL-LT2 와의 합류는 클로드가 한다).
5. verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 파일별 바꾼 줄 수, 2·3번 결과, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: owns 밖 파일(새 홈에서 안 쓰는 옛 부품·/strength·/tools 화면 본문·관리자·고객 사이트) 수정, 법인명 변경, 디자인·구조 변경, 시험 단언 삭제.
- 해도 된다: 위 규칙의 문구 교체, 동의 버전 올림, 시험 기대값 교체.
