# REPORT PL-LP5 — 탭 제목 브랜드 "장팀장렌탈"

## 1. 개요 및 배경
- 사장님 10-30 지시: 세컨드잡 사이트 브라우저 탭 제목·공유 제목의 브랜드를 "코웨이 더좋은 공식대리점" → "장팀장렌탈"로 변경 (새 랜딩 v2 기준)
- 홈 제목: "장팀장렌탈 | 가전렌탈 세컨드잡"
- 하위 경로 제목: "... | 장팀장렌탈" (앞부분 고유 제목 및 description, 사업자 정보, 법적 문서는 유지)

## 2. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/shared/routeHeads.ts`: 루트 및 하위 9개 경로 제목 브랜드 치환
- `partners-recruiting/client/index.html`: `<title>` 및 `og:title` 치환
- `partners-recruiting/server/notFoundHtml.ts`: 404 폴백 HTML `<title>` 치환
- `partners-recruiting/scripts/build-route-heads.test.mjs`: 루트 및 하위 경로 기대 문자열 치환
- `partners-recruiting/server/notFound.c3.test.ts`: 404 응답 title 기대 문자열 치환
- `partners-recruiting/server/routeHeads.c4.test.ts`: 하위 경로 브랜드 포함 단언 (`toContain("장팀장렌탈")`) 치환
- `_prod_batches/REPORT_PL-LP5.md`: 완료 보고서 생성

## 3. 검증 결과
### ① 기존 브랜드 패턴 잔여 grep
```bash
grep -rnE '\| 코웨이 더좋은 공식대리점|코웨이 더좋은 공식대리점 \|' partners-recruiting/shared partners-recruiting/client/index.html partners-recruiting/client/src partners-recruiting/server partners-recruiting/scripts
# Output: Exit code 1 (0 lines found - 완벽 제거 확인)
```

### ② 빌드 산출물 title 태그 확인
```bash
grep -o "<title>[^<]*</title>" dist/public/index.html dist/public/privacy/index.html dist/public/strength/index.html dist/public/apply/index.html
# dist/public/index.html:<title>장팀장렌탈 | 가전렌탈 세컨드잡</title>
# dist/public/privacy/index.html:<title>개인정보처리방침 | 장팀장렌탈</title>
# dist/public/strength/index.html:<title>내 일상에 더하는 네 가지 특장점 | 장팀장렌탈</title>
# dist/public/apply/index.html:<title>새로운 가능성, 가볍게 상담부터 시작하세요 | 장팀장렌탈</title>
```

### ③ verify 명령 수행 결과 (`cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`)
- `npm run check`: TypeScript 0-error 통과 (exit 0)
- `npm run harness`: 11개 전 게이트 통과 (exit 0)
  - 1. typecheck PASS (3.03s)
  - 2. fake-fallback PASS (0.69s)
  - 3. i18n PASS (0.66s)
  - 4. assets PASS (0.46s)
  - 5. prebuild-test PASS (0.82s)
  - 6. build PASS (6.11s)
  - 7. brand PASS (0.46s)
  - 8. test PASS (27.60s)
  - 9. line-guard PASS (0.04s)
  - 10. audit PASS (1.21s)
  - 11. node-engines PASS (0.10s)
- `npm test`: 전체 138 test files, 677 tests 전부 통과 (exit 0)
- `npm run build`: vite 및 서버 번들링, jsonld, route-heads 생성 100% 정상 완료 (exit 0)
