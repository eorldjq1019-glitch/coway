# 고객 포털 페이지 고도화 — 선택 제품 표시 + 일정 변경 실패 처리 + 비주얼 정리

## 배경
`client/src/pages/CustomerPortal.tsx`(상담 신청 후 고객이 다시 들어와
확인하는 페이지)를 살펴본 결과 세 가지 개선점을 발견:
1. `item.planJson.productIds.length}개 제품 · 월 ...원`처럼 **개수와
   금액만 보이고 실제 어떤 제품을 선택했는지 이름/사진이 전혀 안 보임.**
   `planJson`엔 `productIds`(문자열 배열)만 있고 제품 상세 정보가 없어서,
   전체 제품 카탈로그(`trpc.products.published`)를 따로 불러와 ID로
   매칭해야 함.
2. 22번째 줄 `reschedule = trpc.consultations.portal.reschedule.useMutation({
   onSuccess: ... })`에 **`onError`가 없어서** 일정 변경이 실패해도(과거
   시간 선택, 요청 제한 등) 사용자에게 아무 피드백이 없음.
3. 페이지 전체가 텍스트 위주라 나머지 앱의 제품 카드 비주얼 톤과 안 맞음
   — 이번 작업의 1번으로 제품 카드를 추가하면 자연히 어느 정도 해결됨.

## 작업 (`client/src/pages/CustomerPortal.tsx`)

### 1. 제품 카탈로그 조회 + 선택 제품 매칭
`request` 쿼리 선언 다음에 추가:
```ts
const productsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000 });
```
`item = request.data;` 다음(현재 25번째 줄 근처)에 추가:
```ts
const selectedProducts = (productsQuery.data ?? []).filter((product) => item.planJson.productIds.includes(product.id));
```

### 2. JSX에 선택 제품 목록 추가
현재 `<div className="portal-grid">...</div>` 다음, `<div
className="portal-reschedule">` 이전에 삽입:
```tsx
{selectedProducts.length > 0 && (
  <div className="portal-product-list">
    <span className="portal-product-list-label">선택하신 제품</span>
    <div className="portal-product-grid">
      {selectedProducts.map((product) => (
        <div key={product.id} className="portal-product-card">
          <img src={product.image} alt="" loading="lazy" />
          <span>
            <small>{product.category}</small>
            <b>{product.name}</b>
          </span>
        </div>
      ))}
    </div>
  </div>
)}
```

### 3. 일정 변경 실패 시 에러 메시지 표시
`const [message, setMessage] = useState("");` 다음에
`const [errorMessage, setErrorMessage] = useState("");`를 추가.
`reschedule` 선언(22번째 줄)을 아래로 교체:
```ts
const reschedule = trpc.consultations.portal.reschedule.useMutation({
  onSuccess: () => { setMessage("상담 희망 시간을 변경했습니다. 담당자가 확인 후 안내드립니다."); setErrorMessage(""); request.refetch(); },
  onError: (error) => { setErrorMessage(error.message || "일정 변경 요청에 실패했습니다. 잠시 후 다시 시도해 주세요."); setMessage(""); },
});
```
JSX에서 `{message && <div className="portal-success">...}` 다음에 추가:
```tsx
{errorMessage && <div className="portal-error-message"><X size={15} /> {errorMessage}</div>}
```
(`lucide-react` import 목록에 `X`가 없으면 추가 — 기존
`CalendarClock, CheckCircle2, ClipboardList, Clock3, MessageCircle,
PackageCheck` 목록 뒤에 이어서.)

## 작업 (`client/src/pages/CustomerPortal.css`)
파일 끝(현재 미디어쿼리 다음)에 추가:
```css
.portal-product-list { margin-top: 16px; padding-top: 16px; border-top: 1px solid #e6dbd0; }
.portal-product-list-label { display: block; margin-bottom: 8px; color: #9a8170; font-size: 9px; font-weight: 700; letter-spacing: .06em; }
.portal-product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; }
.portal-product-card { display: grid; gap: 4px; padding: 8px; border: 1px solid #e5d9cd; background: rgba(255,255,255,.5); }
.portal-product-card img { width: 100%; height: 64px; object-fit: contain; background: #f1e6d8; }
.portal-product-card small { font-size: 8px; color: #9a8170; }
.portal-product-card b { font-size: 10px; }
.portal-error-message { display: flex; align-items: center; gap: 6px; margin-top: 12px; padding: 9px; background: #f8e6e0; color: #9c4034; font-size: 10px; }
```
(`.portal-success`와 동일한 톤·크기로 맞춘 실패 버전 — 색만 기존
`.admin-toast-error` 계열의 빨간 톤(`#9c4034`/`#f8e6e0`)으로.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 유효한 포털 링크로 접속했을 때 선택한 제품이
  이미지+이름으로 보이는지, (2) 과거 시간으로 일정 변경을 시도했을 때(또는
  네트워크 탭에서 강제로 실패시켜서) 빨간 에러 메시지가 뜨는지, (3) 정상
  변경 시 기존처럼 초록 성공 메시지가 뜨는지, (4) 모바일 폭에서도 제품
  그리드가 안 깨지는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
