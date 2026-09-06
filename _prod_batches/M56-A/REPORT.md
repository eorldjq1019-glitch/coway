# M56-A 작업 보고서: partners env fail-closed + 런북 정합

- 커밋 해시: `32e3476`

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **`partners-recruiting/server/_core/env.ts` Fail-Closed 강화**:
   - 운영 환경(`isProduction`)에서 `UPSTASH_REDIS_REST_URL` 및 `UPSTASH_REDIS_REST_TOKEN` 누락 시 즉시 예외를 발생(`throw new Error("[CONFIG] ...")`)하도록 전환하고 기존 `fail-open` warn 분기를 삭제.
   - 파트너스 서버에서 참조되지 않는 `cookieSecret: process.env.JWT_SECRET ?? ""` 필드 완전 제거.
2. **`partners-recruiting/server/_core/env.test.ts` 테스트 전환 및 케이스 보강**:
   - 기존 fail-open 테스트 케이스를 뒤집어, 운영 환경에서 Upstash 누락 시 throw, Upstash 존재 시 통과(JWT_SECRET 없이도 통과), 개발 환경에서는 throw하지 않음을 검증. 총 케이스 수 5 -> 7개로 증가.
3. **런북 및 운영 문서 단일화/정합성 확보**:
   - 루트 `docs/operations-runbook.md` §3.2에 `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`을 "누락 시 부팅 실패"로 명시하고, `JWT_SECRET`은 파트너스 불필요로 명시.
   - `customer-home/docs/operations-runbook.md`를 `customer-home/docs/product-operations-manual.md`로 파일명 변경하고 루트 런북 상단에 링크 연결.
   - `partners-recruiting/OPERATIONS.md`에 동일하게 필수 환경변수 표기 갱신.

### 이유 (Reason)
- 파트너스 서비스의 분산 락 및 분산 레이트 리밋이 운영 환경에서 Upstash 누락 시 메모리 레이트 리밋으로 조용히 풀리는(fail-open) 보안 결함을 차단하고, 루트 런북의 Fail-Closed 명시와 코드 구현을 일치시키기 위함.
- 동일한 이름을 가진 두 개의 런북 파일(`customer-home/docs/operations-runbook.md` vs `docs/operations-runbook.md`)로 인한 혼선을 방지하고 명확한 역할 분리 달성.

### 제약 (Constraint)
- 200줄 원칙 준수 (모든 수정 파일 200줄 이하).
- Vitest 케이스 수 감소 금지 (기존 132개 -> 134개로 증가).
- second-brain 디렉터리 접근 금지.
- 원격 push 금지.

### 다음 확인 (Next Action)
- M56-B (데드코드·중복 라우트·JSON-LD 정정) 진행.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

- `partners-recruiting/server/_core/env.ts` (수정: cookieSecret 제거, Upstash fail-closed 예외 적용)
- `partners-recruiting/server/_core/env.test.ts` (이동 및 수정: server/env.test.ts -> server/_core/env.test.ts, 테스트 케이스 뒤집음)
- `docs/operations-runbook.md` (수정: 제품 운영 매뉴얼 링크 추가, 파트너스 환경변수 사양 정합)
- `customer-home/docs/operations-runbook.md` -> `customer-home/docs/product-operations-manual.md` (파일명 변경, 내용 유지)
- `partners-recruiting/OPERATIONS.md` (수정: 필수 환경변수 목록 갱신)
- `_prod_batches/M56-A/REPORT.md` (신규)

---

## 3. 지시된 Grep 결과 원문

### `grep -rn cookieSecret partners-recruiting/server` (0건)
```
Exit code: 1 (0 matches)
```

---

## 4. Vitest 케이스 수 전후 비교

- **배치 전**: 36 test files, 132 passed
- **배치 후**: 36 test files, 134 passed (+2 tests)

---

## 5. Verify 명령 실행 결과

명령:
`cd customer-home && node scripts/check-artifacts.mjs M56-A && cd ../partners-recruiting && npm test && npm run build`
(Windows 환경: npm.cmd 실행)
Exit code: 0

마지막 20줄 원문:
```
../dist/public/assets/Home-BWZMZEma.js                43.58 kB │ gzip:  11.43 kB
../dist/public/assets/vendor-data-D3VRx-oE.js         98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroCollage-NQ6XGEXq.js        150.80 kB │ gzip:  27.07 kB
../dist/public/assets/vendor-ftxwiimY.js             408.10 kB │ gzip: 130.00 kB
✓ built in 4.84s

  dist\index.js  39.4kb

Done in 13ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```
