# M48 배치 검증 보고서 (Server Architecture & Query Optimization)

- **일시**: 2026-09-05
- **상태**: PASS (모든 검증 게이트 통과)

## 1. 수행 내역 요약
1. **리전 및 런타임 리소스 설정 (`customer-home/vercel.json`)**:
   - `"regions": ["icn1"]` (서울 리전 강제 배치로 Firestore 간 왕복 지연 최소화)
   - `functions`: `api/**/*.ts` 및 `api/cron/aggregate-daily.ts`에 `maxDuration: 30`, `memory: 1024` 명시.
2. **카탈로그 서버 캐시 (`server/db/catalogCache.ts`, `server/db/catalog.ts`)**:
   - Redis(Upstash) 분산 캐시 (`catalog:v{version}`, TTL 300초) + 로컬 인메모리 1차 캐시 (TTL 60초) 이중화.
   - `catalogMutations.ts`의 상품 추가/수정/순서변경/삭제 시 `invalidateCatalogCache()`를 통한 원자적 무효화.
   - `server/catalogCache.test.ts`를 통해 캐시 적중 및 무효화 검증.
3. **공개 읽기 엔드포인트 CDN 캐시 헤더 (`server/_core/app.ts`)**:
   - `products.published`, `systemConfigs.public`, `legal.get`, `featureFlags.publicFlags`, `pricingRules.get` 등 공개 쿼리에 `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` 헤더 주입.
   - 비공개/인증 프로시저는 `Cache-Control: no-store` 적용.
   - `server/cacheHeaders.test.ts`로 3개 시나리오 100% 검증.
4. **클라이언트 QueryClient 캐싱 기본값 정비 (`client/src/main.tsx`)**:
   - `staleTime: 60_000`, `gcTime: 300_000`, `refetchOnWindowFocus: false`, `retry: 1` 기본값 적용.
   - 즉각적인 상태 갱신이 필요한 리드 인박스 등은 개별 쿼리에서 `staleTime: 0` 명시.
5. **일일 집계 사전계산 (`server/db/dailyAggregation.ts`, `server/_core/cronRoutes.ts`)**:
   - 풀스캔을 방지하기 위한 `dailyStats/{yyyy-mm-dd}` 스키마 및 집계 로직 구축.
   - `/api/cron/aggregate-daily` 엔드포인트 및 `server/dailyAggregation.test.ts` (3건 통과).
6. **비용 가드: 비제한 쿼리 방지 게이트 (`scripts/harness/check-unbounded-queries.mjs`)**:
   - `server/**` 전역의 Firestore `.get()` 호출 전 `.limit()`, `.count()`, `.doc()` 누락 여부 정적 분석.
   - 허용 목록(`allowUnbounded.json`) 외 비제한 쿼리 발생 시 즉시 차단.
   - 검증 하네스 제21게이트로 등록 및 PASS.

## 2. 검증 결과
- `node customer-home/scripts/check-artifacts.mjs M48`: **PASS**
- `customer-home`: `node scripts/harness/check-unbounded-queries.mjs`: **PASS**
- `customer-home`: `npm run check` (`tsc --noEmit`): **PASS (0 errors)**
- `customer-home`: `npx vitest run`: **143 passed, 3 skipped (554 passed, 0 failed)**
- `customer-home`: `npm run build`: **PASS**
- `customer-home`: `npm run harness`: **총 21개 게이트 중 21개 통과 (0개 실패)**
