# M31 REPORT: 법적 문서 껍데기: 실제 페이지 · 사업자 정보 · 동의 링크

## 1. 개요 및 구현 배경
- **개인정보처리방침 & 이용약관**: 개인정보보호법 및 전자상거래법 규격을 준수하기 위해 `/privacy`, `/terms` 고객 전용 페이지(`LegalPage.tsx`)를 신설하고, 서드파티 라이브러리 없이 50줄의 안전한 `miniMarkdown.ts`(HTML Escape 보안 적용)로 마크다운을 렌더링.
- **사이트 푸터 (`SiteFooter.tsx`)**: `Home.tsx`와 `CustomerPortal.tsx` 하단에 상호(코웨이 공식 판매 파트너), 대표자명, 사업자번호, 통신판매업신고번호, 고객센터 전화번호 및 약관 링크를 배치하고, 모바일 375px에서 깔끔하게 스택되도록 구현.
- **고객 동의 링크 연동**: `ConsultDialog.tsx`에 개인정보 수집·이용 동의 옆 `[전문 보기]`(`/privacy` 새 탭) 링크 장착.
- **관리자 개정 시스템 (`AdminLegalDocs.tsx`)**: `/admin/legal`에서 실시간 마크다운 편집, 미리보기, 시행일자 입력 및 개정 시 기존 버전을 `legal_docs/{docId}/history`에 WORM 규격으로 불변 아카이빙.
- **파트너스 사이트 연동**: `Apply.tsx` 하단에 `VITE_CUSTOMER_SITE_URL` 기반 약관 링크 연동.
- **다국어 실번역**: 8개 언어(`ko, en, ja, zh, vi, th, ms, id`)에 `legal.consent.age` 및 `footer.*` 실번역 탑재.

---

## 2. 검증 결과

1. `npm test -- server/legal.test.ts client/src/lib/miniMarkdown.test.ts`
   - **결과**: 2개 파일 8개 테스트 전건 통과 (PASS, exit 0)
   - public 조회, president 수정, 비인가자 차단, 버전 불변 백업 및 HTML escape 태그 주입 차단 검증 완료.
2. `node scripts/check-artifacts.mjs M31`
   - **결과**: `Batch M31: PASS (all files, grep, and wired symbols verified)` (exit 0)
3. `npm run build`
   - **결과**: Vite + esbuild 서버 번들링 0-에러 완료 (exit 0)
4. `npm run harness`
   - **결과**: 16개 검증 게이트 100% 통과 (exit 0)
