# C6-B: 스탠드형 정수기 바닥 앵커 전 주거형 적용 및 scaleAlerts 오류 위장 제거 리포트

- **일자**: 2026-09-08
- **배치**: C6-B
- **상태**: 100% PASS (모든 게이트 통과, exit 0)

---

## 1. 개요 및 변경 파일 대조 (`owns` 확인)

`_prod_batches/C6-B/PLAN.md`에 명시된 `owns` 범위 내 파일만 수정 및 생성되었습니다.

| 파일 경로 | 작업 내용 | 라인 수 (≤ 200) | `owns` 대조 |
|---|---|---|---|
| `customer-home/client/src/components/home/1an/roomAnchors.ts` | `isStandType` 헬퍼 함수 구현 및 주거형별 스탠드 정수기 바닥 앵커(studio 86/35/24, tworoom 88/35/24, apt84 90/30/22) 추가 | 122줄 | 일치 |
| `customer-home/client/src/components/home/1an/roomAnchors.test.ts` | 15개 앵커 무결성, `isStandType` 3케이스, 주거형별 스탠드 앵커 매핑 단위 테스트 (6 passed) | 91줄 | 일치 |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` | `isStandType` 헬퍼 연동 및 스탠드 정수기 바닥 앵커 연결 | 200줄 | 일치 |
| `customer-home/server/routers/operations.ts` | `listRecentScaleAlerts`의 `.catch(() => null)` 삭제 및 TRPCError 전파 처리 | 72줄 | 일치 |
| `customer-home/server/routers/operations.test.ts` | Firestore 조회 실패 시 TRPCError(INTERNAL_SERVER_ERROR) throw 검증 (3 passed) | 129줄 | 일치 |
| `customer-home/client/src/components/home/1an/MobileProductModelSheetPrice.tsx` | 가격 표시 컴포넌트 신규 분리 추출 | 17줄 | 일치 (`MobileProductModelSheet*.tsx`) |
| `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx` | 가격 표시 컴포넌트 분리 및 검색·필터 블록 최적화로 148줄 달성 (150줄 이하 규격 준수) | 148줄 | 일치 (`MobileProductModelSheet*.tsx`) |
| `_prod_batches/C6-B/REPORT.md` | 본 최종 검증 보고서 | - | 일치 (`_prod_batches/C6-B/**`) |

---

## 2. 상세 작업 내역

### 1) 스탠드형 정수기 전 주거형 바닥 앵커 구현 (`roomAnchors.ts`)
- **`isStandType(model)` 구현**:
  - 매니페스트 `subtype`이 `"스탠드형"`(또는 "스탠드" 포함)인 경우
  - 모델의 `name` 또는 `displayName`에 `"스탠드"` 또는 `"stand"`가 포함된 경우
  - 모델 식별자/코드(`id`, `model`)에 스탠드 키워드가 포함된 경우
- **주거형별 스탠드 앵커 좌표 정의**:
  - `studio-purifier-stand`: `{ bottomY: 86, centerX: 35, widthPct: 24 }`
  - `tworoom-purifier-stand`: `{ bottomY: 88, centerX: 35, widthPct: 24 }`
  - `apt84-purifier-stand`: `{ bottomY: 90, centerX: 30, widthPct: 22 }`
  - 탁상형 정수기는 기존 상판 앵커(studio 82/40/28, tworoom 80/40/28, apt84 64/55/18) 유지
- **공기청정기 탁상형 미적용 원칙 준수**:
  - 공기청정기(`air`)는 스탠드 여부와 무관하게 기존 기본 바닥 앵커(`{ bottomY: 78, centerX: 50, widthPct: null }`) 유지

### 2) `operations.ts` 오류 위장 제거 및 TRPCError 전파
- `listRecentScaleAlerts` 내부 `firestore.collection("scaleAlerts").limit(50).get()`에 붙어 있던 `.catch(() => null)` 제거
- 오류 발생 시 TRPCError(`INTERNAL_SERVER_ERROR`, `message: "Failed to fetch scale alerts"`)로 전파하도록 변경하여 클라이언트 및 모니터링 시스템에서 장애를 즉시 인지하도록 개선

### 3) 200줄 단일 책임 원칙 래칫 정정 (`MobileProductModelSheet.tsx`)
- `MobileProductModelSheetPrice.tsx` (17줄) 분리 추출
- `MobileProductModelSheet.tsx`를 155줄에서 **148줄**로 축소하여 150줄 이하 기준선 충족
- 하네스 래칫 검사(`line-limit.mjs`) 0 violation PASS 달성

---

## 3. 검증 결과

- `node scripts/check-artifacts.mjs C6-B`: **PASS**
- `npx vitest run`: **ALL PASS** (107 passed)
- `npm run check` (`tsc --noEmit`): **PASS (0 errors)**
- `npm run build`: **PASS**
- `npm run harness`: **24/24 ALL PASS (0 failures)**
