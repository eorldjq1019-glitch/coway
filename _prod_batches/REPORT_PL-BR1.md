# PL-BR1 작업 보고 (광고 동선 문구에서 공식·대리점 제거)

## 1. 개요
- **목적**: 사장님 10-31 긴급 요청("공식대리점, 대리점, 공식 이런 거 다 빼라, 본사 요청" + "카카오 광고 내일부터라 빨리")에 따라 광고 손님이 보는 화면(홈 랜딩, 문의 시트, /apply, /apply/complete, /privacy, /terms, 탭 제목/검색 설명)과 지원자 대상 문자 3종에서 "공식", "대리점" 문구를 제거/교체.
- **수정 규칙**:
  - `코웨이 더좋은 공식대리점` → `장팀장렌탈`
  - `공식대리점` (활동/가입 등) → `세컨드잡`
  - `공식 안내` → `안내`, `공식 신청서`/`공식 상담 신청서` → `상담 신청서`, `출처: 공식대리점 안내 FAQ` → `출처: 세컨드잡 안내 FAQ`
  - 지원자 문자 3종: 머리말 `[코웨이 더좋은 공식대리점]` → `[장팀장렌탈]`
  - 개인정보 동의 버전 `PRIVACY_CONSENT_VERSION`: `"2026-09-13"` → `"2026-10-31"` 갱신 및 해시 동기화
  - `customer-home/shared/landingTextFields.json` 정본 동기화 사본 생성

---

## 2. 수정한 파일 목록 및 파일별 바꾼 줄 수
`owns` 범위 내 파일만 수정하였으며 밖의 파일은 일체 수정하지 않았습니다.

| 파일 경로 | 변경 내역 |
|---|---|
| `partners-recruiting/shared/landingTextFields.json` | 12개 항목 치환 (+12 / -12) |
| `customer-home/shared/landingTextFields.json` | 신규 생성 (partners 정본 바이트 동일 복사) |
| `partners-recruiting/shared/privacyConsent.ts` | 버전 2026-10-31 갱신 및 수집목적/마케팅 문구 치환 (+3 / -3) |
| `partners-recruiting/shared/privacyConsent.test.ts` | SHA-256 기대 해시값 갱신 (+2 / -2) |
| `partners-recruiting/shared/routeHeads.ts` | tools, apply, privacy, terms, customer 메타 치환 (+5 / -5) |
| `partners-recruiting/client/index.html` | static shell, JSON-LD, FAQ JSON-LD 치환 (+5 / -5) |
| `partners-recruiting/client/src/components/SiteFooter.tsx` | 기본 카피라이트 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/components/SiteHeader.tsx` | 탭 라벨 '세컨드잡이란' 치환 (+1 / -1) |
| `partners-recruiting/client/src/components/SiteHeader.test.tsx` | 단언 라벨 '세컨드잡이란' 기대값 치환 (+2 / -2) |
| `partners-recruiting/client/src/components/landing/LandingFooter.tsx` | blurb 운영 주체 '장팀장렌탈' 치환 (+1 / -1) |
| `partners-recruiting/client/src/components/landing/landingFooterLinks.ts` | 고객 쇼룸 안내, 안내 섹션 치환 (+2 / -2) |
| `partners-recruiting/client/src/components/landing/lp2.content.test.tsx` | 주석 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/components/landing/lp3.footer.test.tsx` | 링크 기대 라벨 치환 (+2 / -2) |
| `partners-recruiting/client/src/data/faqFallback.ts` | 산재/고용보험 FAQ 답변 치환 (+1 / -1) |
| `partners-recruiting/client/src/lib/consultationCompletion.ts` | 완료 안내 전화 가이드 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/lib/customerJourney.ts` | 배정 안내 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/lib/share.ts` | 공유 고지 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/pages/Apply.tsx` | 리드 문구 치환 (+1 / -1) |
| `partners-recruiting/client/src/pages/LegalPage.tsx` | 홈 링크, 고지 문서, 이용약관/개인정보 안내문 치환 (+6 / -6) |
| `partners-recruiting/scripts/build-route-heads.test.mjs` | mock JSON-LD 치환 (+1 / -1) |
| `partners-recruiting/server/db/messaging.ts` | 문자 3종 머리말 치환 (+3 / -3) |

---

## 3. 확인 grep 결과 (할 일 2번 & 3번)
### (1) 소스 코드 grep (할 일 2번)
```bash
git grep -nE "공식|대리점" -- partners-recruiting/shared/landingTextFields.json partners-recruiting/client/src/components/landing partners-recruiting/client/src/pages/Apply.tsx partners-recruiting/client/src/pages/LegalPage.tsx partners-recruiting/client/src/lib/consultationCompletion.ts partners-recruiting/client/src/lib/customerJourney.ts partners-recruiting/client/src/lib/share.ts partners-recruiting/client/src/components/SiteFooter.tsx partners-recruiting/client/src/components/SiteHeader.tsx partners-recruiting/client/src/data/faqFallback.ts partners-recruiting/shared/privacyConsent.ts partners-recruiting/shared/routeHeads.ts partners-recruiting/client/index.html partners-recruiting/server/db/messaging.ts ':!*.test.*'
# Exit Code: 1 (0줄 매칭, 완전 제거 확인)
```

### (2) 빌드 산출물 grep (할 일 3번)
```javascript
dist/public/index.html: 0건
dist/public/apply/index.html: 0건
dist/public/privacy/index.html: 0건
```

### (3) 한글 깨짐 (??) 검사
- `node` 스크립트를 통한 UTF-8 `git diff` 파싱 결과 새로 생긴 `??` 문자열 0건 확인.

---

## 4. verify 실행 결과 (끝 20줄)
명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`
종료 코드: `0`

```text
✓ built in 4.66s

  server-dist\index.js  102.5kb

Done in 18ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
(모든 단위 테스트 143 test files / 694 tests 통과, 하네스 11개 게이트 100% 통과)
