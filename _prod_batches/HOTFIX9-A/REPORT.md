# HOTFIX9-A: 상품 이미지 500 재착지 보고서

## 1. 체리픽 및 변경 사항
- `git cherry-pick 5df9418` 적용 완료 (충돌 없음).
- `shared/productImageFallback.ts`의 JSON import에 `with { type: "json" }` 추가하여 Node ESM 표준 준수 (`check-json-imports` 게이트 통과).
- `KNOWN_MANUS_STORAGE_FILES` 하드코딩 집합 삭제:
  - 서버: `customer-home/server/db/productImageFallback.server.ts`에서 `fs.existsSync(client/public/manus-storage/<key>)` 실검사 수행.
  - 클라이언트: 원격 존재 여부를 알 수 없으므로 번들에 집합을 포함하지 않고 항상 매니페스트 폴백 적용.
- `MobileProductModelSheet.tsx:96`의 `<img src={m.image}>`에 `useProductImageFallback`의 `onError` 핸들러 배선.
- 테스트: `MobileProductModelSheet.test.tsx` 신설 (onError 발생 시 매니페스트 썸네일로 교체 검증) 및 기존 fallback/storageProxy 테스트 통과.

## 2. 검증 테스트 결과
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ shared/productImageFallback.test.ts (4 tests) 7ms
 ✓ server/storageProxy.test.ts (2 tests) 32ms
 ✓ client/src/components/home/1an/MobileProductModelSheet.test.tsx (1 test) 152ms

 Test Files  3 passed (3)
      Tests  7 passed (7)
```

## 3. check-json-imports 결과
```
✅ [check-json-imports] PASS: 모든 서버/공유 JSON import에 with { type: "json" } 속성이 준수되었습니다.
```
