# REPORT PL-B6a

## 판정
1. 읽기 전용 getLegalDoc: 완료 (set 제거, 기본 문서 메모리 반환)
2. 원자 개정(expectedVersion, runTransaction, 이력 복구, 트랜잭션 내 감사, tx-ledger 1항목): 완료
3. 서버 검증(공백·자리표시자·달력 날짜·시행일 역행) + 정규식 `/\{\{[^{}]*\}\}/`: 완료
4. QA 시나리오 destructive-catalogUi.mjs: 수정 없음 (화면이 expectedVersion 을 보냄, version 없으면 `?? 1`)

legalDefaults*.ts 의 `{{` 는 전부 `{{COMPANY_NAME}}` 류 자리표시자 용도뿐(privacy 72-74행, terms 70행). 다른 용도 없음.

## verify: `HARNESS_SKIP_FACTS=1 npm run harness` → exit 1 (63게이트 중 60 통과 / 3 실패, 실패 원인 2종 — 둘 다 owns 밖)
- `scripts/db/classify-collections.test.mjs`: legal_docs·history(하위)가 simple→proper 로 이동(runTransaction 도입 탓, proper 66→68). `scripts/db/collections.expected.json` 갱신 필요 (owns 밖).
- check-admin-help: `/legal` 이 AdminLegalDocs.tsx 변경으로 stale. `node scripts/admin-help-hash.mjs /legal` 결과로 sourceHash·reviewedAt 갱신 필요 (해당 파일 owns 밖).
- 위 두 파일 외 나머지 시험 925개 파일 통과. owns 시험 9개 파일 43건 통과, tsc 0 에러.

## 못 한 항목
- 위 두 파일 갱신 → 계약 밖이라 멈춤. 갱신 후 하네스 재실행 필요.

## 범위 밖 발견
- 없음. (sceneAssets.generated.json·.seen_done 은 커밋 제외)
