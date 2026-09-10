# REPORT_MOUNT — 관리자 이미지 스튜디오 마운트 테스트 작업 보고

---

## 1. 개요 및 목적
- B1 배치가 추가한 `studioCompose.ts`(순수 계산 함수 9건) 외에, **관리자 이미지 스튜디오 컴포넌트(`AdminImageStudioModal.tsx`, `AdminProductFormBasic.tsx`)가 실제로 브라우저 환경에서 예외 없이 마운트되고 동작하는지 증명하는 마운트 테스트 8건**을 신규 작성.
- 프로덕션 코드(`*.ts`, `*.tsx`) 변경 0건(엄격한 소스 무변경), `owns` 소유권 엄격 준수.
- 하네스 34개 전 게이트 PASS (exit code 0).

---

## 2. 수정한 파일 목록 (owns 대조)

| 파일 경로 | 작업 내용 | 라인 수 (<= 200) |
|-----------|-----------|------------------|
| `customer-home/client/src/components/admin/studio/AdminImageStudioModal.test.tsx` | 신규 마운트 테스트 (렌더, 캔버스 존재, 누끼 실패/성공) | 138줄 |
| `customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx` | 신규 마운트 테스트 (기본 폼 렌더, 스튜디오 버튼, 원본 보존/갱신 양방향) | 122줄 |
| `customer-home/_prod_batches/REPORT_MOUNT.md` | 본 작업 완료 검증 보고서 | 본 문서 |

---

## 3. 추가한 테스트 케이스 목록

### 1) `AdminImageStudioModal.test.tsx` (4개 테스트 / 5개 검증 항목)
1. `1 & 2. isOpen=true 시 예외 없이 렌더되고 studio-live-canvas 캔버스가 존재한다`
2. `3. isOpen=false 시 내용이 렌더되지 않고 studio-live-canvas 캔버스가 존재하지 않는다`
3. `4. AI 누끼 실패 시 UI에 오류 문구가 렌더되고 toast.error가 호출된다`
4. `5. AI 누끼 성공 시 오류 문구 없이 버튼 텍스트가 갱신되고 toast.success가 호출된다`

### 2) `AdminProductFormBasic.test.tsx` (4개 테스트)
1. `1. 예외 없이 정상 렌더된다`
2. `2. 'AI 공간 합성 스튜디오 열기' 버튼이 존재한다`
3. `3. 원본 보존 — 같은 formData.id로 이미지만 변경 시 모달의 productImage 원본이 유지된다`
4. `4. 원본 갱신 — formData.id 변경 시 모달의 productImage가 새 제품의 이미지로 갱신된다`

---

## 4. 완료 조건 1~6 실제 출력 및 증빙

### [완료 조건 1] 테스트가 실제로 돌았는가 (Vitest 실행 결과)
명령어:
```bash
npx vitest run client/src/components/admin/studio/AdminImageStudioModal.test.tsx client/src/components/admin/AdminProductFormBasic.test.tsx --reporter=verbose
```
출력 원문:
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/studio/AdminImageStudioModal.test.tsx > AdminImageStudioModal Component > 1 & 2. isOpen=true 시 예외 없이 렌더되고 studio-live-canvas 캔버스가 존재한다
 ✓ client/src/components/admin/studio/AdminImageStudioModal.test.tsx > AdminImageStudioModal Component > 3. isOpen=false 시 내용이 렌더되지 않고 studio-live-canvas 캔버스가 존재하지 않는다
 ✓ client/src/components/admin/studio/AdminImageStudioModal.test.tsx > AdminImageStudioModal Component > 4. AI 누끼 실패 시 UI에 오류 문구가 렌더되고 toast.error가 호출된다
 ✓ client/src/components/admin/studio/AdminImageStudioModal.test.tsx > AdminImageStudioModal Component > 5. AI 누끼 성공 시 오류 문구 없이 버튼 텍스트가 갱신되고 toast.success가 호출된다
 ✓ client/src/components/admin/AdminProductFormBasic.test.tsx > AdminProductFormBasic Component > 1. 예외 없이 정상 렌더된다
 ✓ client/src/components/admin/AdminProductFormBasic.test.tsx > AdminProductFormBasic Component > 2. 'AI 공간 합성 스튜디오 열기' 버튼이 존재한다
 ✓ client/src/components/admin/AdminProductFormBasic.test.tsx > AdminProductFormBasic Component > 3. 원본 보존 — 같은 formData.id로 이미지만 변경 시 모달의 productImage 원본이 유지된다
 ✓ client/src/components/admin/AdminProductFormBasic.test.tsx > AdminProductFormBasic Component > 4. 원본 갱신 — formData.id 변경 시 모달의 productImage가 새 제품의 이미지로 갱신된다

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  16:22:21
   Duration  3.17s (transform 244ms, setup 34ms, collect 1.13s, tests 495ms, environment 3.04s, prepare 516ms)
```

---

### [완료 조건 2] 소스 무변경 검증 (`git diff --stat`)
명령어:
```bash
git diff --stat customer-home
```
출력 원문:
```
(empty - customer-home 내 기존 파일 변경 0건)
```
- `.test.`가 아닌 `.ts`/`.tsx` 파일 수정: **0건 (완전 무변경)**

---

### [완료 조건 3] 양방향 동일 선택자 단언 인용

#### 1) `AdminImageStudioModal.test.tsx` (§1 2번 & 3번)
- 동일 선택자: `container.querySelector(".studio-live-canvas")`
- 2번 (렌더 참 - 존재 단언):
```ts
const canvasElement = container.querySelector(".studio-live-canvas");
expect(canvasElement).not.toBeNull();
```
- 3번 (렌더 거짓 - 부재 단언):
```ts
const canvasElement = container.querySelector(".studio-live-canvas");
expect(canvasElement).toBeNull();
```

#### 2) `AdminProductFormBasic.test.tsx` (§2 3번 & 4번)
- 동일 선택자: `container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image")`
- 3번 (동일 id 이미지 변경 시 - 원본 보존 단언):
```ts
expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
  .toBe("https://cdn.coway.com/icon_original.png");
```
- 4번 (신규 id 전환 시 - 원본 갱신 단언):
```ts
expect(container.querySelector("[data-testid='mock-studio-modal']")?.getAttribute("data-product-image"))
  .toBe("https://cdn.coway.com/air_original.png");
```

---

### [완료 조건 4] 누끼 실패·성공 양쪽 목 반환값과 단언 인용

#### 1) 누끼 실패 케이스
- 목 반환값:
```ts
mockMutateAsync.mockResolvedValueOnce({
  original: { url: "https://storage.test/orig.png" },
  processed: null,
  processingError: "AI 배경 분리에 실패했습니다.",
});
```
- 단언:
```ts
await waitFor(() => {
  expect(mockToast.error).toHaveBeenCalledWith("AI 배경 분리에 실패했습니다.");
});
expect(screen.getByText("AI 배경 분리에 실패했습니다.")).toBeDefined();
```

#### 2) 누끼 성공 케이스
- 목 반환값:
```ts
mockMutateAsync.mockResolvedValueOnce({
  original: { url: "https://storage.test/orig.png" },
  processed: { url: "https://storage.test/cutout.png" },
  processingError: null,
});
```
- 단언:
```ts
await waitFor(() => {
  expect(mockToast.success).toHaveBeenCalledWith("AI 누끼 추출이 완료되었습니다.");
});
expect(screen.queryByText("AI 배경 분리에 실패했습니다.")).toBeNull();
expect(screen.getByText("✅ AI 누끼 적용됨")).toBeDefined();
```

---

### [완료 조건 5] 원본 보존 양방향 목 기록 prop 값 검증
`recordedModalProps` 배열을 통해 모달로 내려간 `productImage` prop 이력을 추적 및 검증:
- **3번 케이스 (동일 ID, 합성 결과 덮어쓰기 시)**:
  - 초기 formData (`id: "prod-icon-1"`): 모달 전달 prop = `"https://cdn.coway.com/icon_original.png"`
  - 합성 결과 반영 formData (`id: "prod-icon-1"`, `image: ".../composed_scene_result.jpg"`):
    - 모달 전달 prop = `"https://cdn.coway.com/icon_original.png"` (원본 유지 확인!)
  - 단언:
    ```ts
    expect(recordedModalProps[recordedModalProps.length - 1].productImage)
      .toBe("https://cdn.coway.com/icon_original.png");
    ```
- **4번 케이스 (다른 ID로 전환 시)**:
  - 신규 제품 formData (`id: "prod-air-2"`, `image: ".../air_original.png"`):
    - 모달 전달 prop = `"https://cdn.coway.com/air_original.png"` (새 제품 원본으로 갱신 확인!)
  - 단언:
    ```ts
    expect(recordedModalProps[recordedModalProps.length - 1].productImage)
      .toBe("https://cdn.coway.com/air_original.png");
    ```

---

### [완료 조건 6] 파일 줄 수 (200줄 상한 준수)
```
customer-home/client/src/components/admin/studio/AdminImageStudioModal.test.tsx: 138줄 (<= 200)
customer-home/client/src/components/admin/AdminProductFormBasic.test.tsx:        122줄 (<= 200)
```

---

## 5. 하네스 전체 검증 결과 (`npm run harness`)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 162), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12184개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 34개 게이트 중 34개 통과 / 0개 실패 (소요 시간: 69.20초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- **Exit code**: 0
- **통과 게이트 수**: 34 / 34 (100% Pass)

---

## 6. §3 사실 기재: `AdminAuth.tsx:176` 및 `VITE_FIREBASE_*` 부재 사실
- **사실 확인**:
  1. `client/src/pages/AdminAuth.tsx:176`에서는 Firebase auth 인스턴스가 `null`일 때 `auth.onAuthStateChanged(...)`를 호출하여 런타임에 즉시 `TypeError: Cannot read properties of null (reading 'onAuthStateChanged')` 예외를 던집니다.
  2. 로컬 개발 환경의 `.env` 및 `.env.local`에 `VITE_FIREBASE_*` 관련 7개 환경변수가 전부 존재하지 않습니다.
  3. 이로 인해 로컬 브라우저에서 `/admin/*` 라우트로 접근 시 `AdminProtected` 마운트 즉시 흰 화면(White Screen)과 원시 예외가 발생하며, 스크린샷 캡처를 통한 시각적 확인이 불가능합니다.
  4. 따라서 본 배치에서 작성한 컴포넌트 단위 마운트 테스트가 관리자 UI의 렌더 무결성을 보장하는 유일하고 결정적인 안전장치입니다.
  5. 해당 파일(`AdminAuth.tsx`) 및 env 파일은 본 배치의 `owns` 밖이므로 일체 수정하지 않고 사실로만 기록합니다.

---

## 7. 처리하지 못한 항목
- **없음**. (계획서 상의 요구사항, 8개 마운트 테스트 케이스 작성, 양방향 동일 선택자 감시, 소스 무변경, 하네스 34개 게이트 통과 완료)
