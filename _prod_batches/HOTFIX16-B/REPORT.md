# HOTFIX16-B 이행 보고서: 지갑 금액 시뮬레이터 덮어쓰기 정정(마운트 시 미전파 + 출처 라벨 분리)

## 1. 개요 및 구현 내역

- **문제점**:
  - 파트너스 홈 화면 마운트 직후 `IncomeSimulator`의 `useEffect`가 즉시 `onNetChange(net)`을 호출하여, 상단 `WalletCard`의 금액이 30대 시뮬레이터 기준 금액(5,221,800원)으로 덮어써짐.
  - 이로 인해 상단 지갑 카드가 "우리 집 가전 3대부터 바꾸면" / "정수기·공기청정기·비데 각 1대 기준 예시" 라벨 아래에 30대 기준 5,221,800원을 노출하는 불일치 현상 발생.
- **수정 내역** (`owns` 범위 엄수):
  1. `partners-recruiting/client/src/components/IncomeSimulator.tsx`:
     - `touchedRef` 플래그를 도입하여 초기 마운트 시에는 `onNetChange`를 호출하지 않고, 사용자가 직접 단위를 변경(`updateUnits` 실행)한 이후에만 `onNetChange`가 호출되도록 제어.
     - `rates`를 `useMemo`로 메모이제이션하고 `diff !== 0`일 때만 호출하도록 방어하여 `setDelta` 재렌더링 시 중복 호출 원천 차단.
     - 192줄로 200줄 제한 엄격 준수.
  2. `partners-recruiting/client/src/components/WalletCard.tsx`:
     - `source === "simulator"`일 때 상단 헤더 라벨을 `"내 조건으로 계산한 예시"`로, 하단 문구를 `최대 …원 (시뮬레이터 입력 기준)`으로 분리하여 시나리오 라벨·sublabel과 시뮬레이터 금액이 혼합 표기되는 상황 방지.
     - `currentAmount`가 `null`/`undefined`로 변경되면 즉시 `source`를 `"scenario"`로 자동 전환.
     - 좌우 전환(이전/다음 화살표) 클릭 시 `source`가 `"scenario"`로 복귀하며 시나리오 라벨과 `computePayout(items).net` 정상 연동.
  3. 테스트 보강:
     - `partners-recruiting/client/src/components/IncomeSimulator.test.tsx`: 마운트 시 `onNetChange` 미호출 및 `+` 버튼 클릭 시 1회 호출 검증.
     - `partners-recruiting/client/src/components/WalletCard.test.tsx`: (b) `currentAmount` 전달 시 시나리오 라벨 배제 및 `시뮬레이터 입력 기준` 노출 검증, (c) 좌우 화살표 클릭 시 시뮬레이터 해제 및 시나리오 라벨/금액 일치 검증.
     - `partners-recruiting/client/src/pages/Home.test.tsx`: 초기 마운트 시 지갑 카드에 시뮬레이터 금액이 덮어써지지 않고 시나리오 라벨과 금액이 유지되는지 검증.

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 내용 | 규칙 준수 여부 |
|---|---|---|
| `partners-recruiting/client/src/components/IncomeSimulator.tsx` | `touchedRef` 마운트 시 미전파 + `rates` useMemo + `diff !== 0` 방어 | 192줄 (<=200줄), Non-null `!` 배제 |
| `partners-recruiting/client/src/components/WalletCard.tsx` | `source === "simulator"` 출처 라벨 분리 + `currentAmount` 감시 | Non-null `!` 배제 |
| `partners-recruiting/client/src/components/IncomeSimulator.test.tsx` | (a) 마운트 시 미호출, + 클릭 시 1회 호출 테스트 추가 | 107줄 (<=200줄) |
| `partners-recruiting/client/src/components/WalletCard.test.tsx` | (b) 출처 라벨 분리 검증, (c) 좌우 전환 시나리오 일치 검증 추가 | 176줄 (<=200줄) |
| `partners-recruiting/client/src/pages/Home.test.tsx` | 초기 마운트 시나리오 보존 통합 검증 테스트 추가 | 159줄 (<=200줄) |
| `_prod_batches/HOTFIX16-B/REPORT.md` | 공식 완료 보고서 작성 | 스펙 준수 |

---

## 3. 검증 명령어 실행 결과 (Raw Outputs)

### 명령어
`cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16-B && npm test && npm run build`

### Exit Code
`exit 0`

### Raw Outputs
```
[check-artifacts]
✅ [check-artifacts] Batch HOTFIX16-B: PASS

[vitest run]
 Test Files  36 passed (36)
      Tests  135 passed (135)

[build]
vite v7.3.6 building client environment for production...
transforming...
✓ 2534 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                                 5.44 kB │ gzip:   1.84 kB
../dist/public/assets/index-Buetyhw1.css                116.78 kB │ gzip:  20.56 kB
../dist/public/assets/Home-9XvFJHR_.js                   51.87 kB │ gzip:  13.64 kB
../dist/public/assets/HeroCollage-DYktTtfR.js           150.81 kB │ gzip:  27.08 kB
../dist/public/assets/vendor-ftxwiimY.js                408.10 kB │ gzip: 130.00 kB
✓ built in 4.20s

  dist\index.js  39.8kb

Done in 14ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```

---

## 4. 처리하지 못한 항목
- 없음 (모든 요구사항 100% 구현 및 테스트 완료)

---

## 5. 작업 중 발견했으나 고치지 않은 것 (범위 밖)
- `_prod_batches/ARTIFACTS.json` 내 타 배치 설정은 플래너가 기등록한 것으로 `owns` 격리 계약에 따라 수정하지 않고 보존함.
- `Home.tsx`는 기존에 `amountSource` 제어 로직이 완벽하게 갖추어져 있어 파일 수정을 가하지 않음.
