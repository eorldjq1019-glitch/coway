# UX1 작업 진행 및 검증 리포트 (PROGRESS_UX1.md)

## 1. 파일별 변경 요약

1. `customer-home/client/src/components/admin/AdminCustomerTable.tsx`
   - `ExperienceState` 도입: `query.isLoading`(로딩), `query.isError`(오류 및 재시도), `filtered.length === 0`(빈 목록) 3분기 분기 처리.
   - 표 바깥 래퍼 `overflowX: "auto"` 적용 및 table에 `minWidth: "640px"` 부여하여 375px 모바일 화면 가로 스크롤 보장.
   - 200줄 원칙 준수 (191줄).

2. `customer-home/client/src/pages/AdminAuditLogs.tsx`
   - `ExperienceState` 도입: `query.isLoading`, `query.isError`, `logs.length === 0` 3분기 처리.
   - 표 바깥 래퍼 `overflowX: "auto"` 적용 및 table에 `minWidth: "640px"` 부여.
   - 200줄 원칙 준수 (167줄).

3. `customer-home/client/src/pages/AdminMarketingConsents.tsx`
   - `ExperienceState` 도입: `listQuery.isLoading`, `listQuery.isError`, `items.length === 0` 3분기 처리.
   - 200줄 원칙 준수 (185줄).

4. `customer-home/client/src/pages/AdminProductCatalog.tsx`
   - `ExperienceState` 도입: `productsQuery.isLoading`, `productsQuery.isError`, `products.length === 0` 3분기 처리하여 `AdminProductList` 렌더링 감싸기.
   - 200줄 원칙 준수 (172줄).

5. `customer-home/client/src/components/admin/AdminProductList.tsx`
   - `AdminProductCatalog.tsx`에서 3분기 분기 완료되어 불필요한 수정 배제 및 198줄 유지.

6. `customer-home/client/src/pages/AdminVisitorAnalytics.tsx`
   - `ExperienceState` 도입: `summaryQuery.isLoading`, `summaryQuery.isError`, `!data || data.totalEvents === 0` 3분기 처리.
   - 200줄 원칙 준수 (171줄).

7. `customer-home/client/src/pages/AdminDashboard.tsx`
   - `metricsQuery.isError || requestsQuery.isError` 발생 시 KPI 카드 그리드 상단에 오류 `ExperienceState` 표시 ("다시 시도" 시 두 쿼리 모두 refetch).
   - 200줄 원칙 준수 (168줄).

8. `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx`
   - 표 바깥 래퍼 `overflowX: "auto"` 적용 및 table에 `minWidth: "760px"`(8개 열) 부여하여 가로 스크롤 지원.
   - 200줄 원칙 준수 (172줄).

9. `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx`
   - 제품 사진 원 렌더 조건: `repImg && imageUrl(repImg.thumb)`으로 강화하여 빈 이미지 주소 방어.
   - `<img>` 태그에 `onError` 핸들러 추가하여 이미지 로드 실패 시 원 배지 자동 은닉.
   - `chip-sqm` 텍스트 앞의 장식용 이모지 `📖 ` 제거.
   - 200줄 원칙 준수 (167줄).

10. `customer-home/client/src/components/home/1an/HousingSelectionScreen.css`
    - `.chip-type-tag`에 `white-space: nowrap;` 추가하여 좁은 화면에서 "프리미엄 올케어" 배지가 2줄로 줄바꿈되는 현상 방지.
    - 200줄 원칙 준수 (183줄).

11. `partners-recruiting/client/index.html`
    - `<title>` 및 `og:title`을 `코웨이 더좋은 공식대리점 | 세컨드잡 활동 신청`으로 정정 (고객용 "상담 신청"과 분리).
    - 런타임 동적 `document.title` 수정 코드 없음 확인.
    - 200줄 원칙 준수 (104줄).

---

## 2. 파일별 줄 수 (200줄 엄격 준수)

| 파일 경로 | 줄 수 | 200줄 준수 여부 |
|---|---|---|
| `customer-home/client/src/components/admin/AdminCustomerTable.tsx` | 191 | PASS |
| `customer-home/client/src/pages/AdminAuditLogs.tsx` | 167 | PASS |
| `customer-home/client/src/pages/AdminMarketingConsents.tsx` | 185 | PASS |
| `customer-home/client/src/pages/AdminProductCatalog.tsx` | 172 | PASS |
| `customer-home/client/src/components/admin/AdminProductList.tsx` | 198 | PASS |
| `customer-home/client/src/pages/AdminVisitorAnalytics.tsx` | 171 | PASS |
| `customer-home/client/src/pages/AdminDashboard.tsx` | 168 | PASS |
| `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx` | 172 | PASS |
| `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx` | 167 | PASS |
| `customer-home/client/src/components/home/1an/HousingSelectionScreen.css` | 183 | PASS |
| `partners-recruiting/client/index.html` | 104 | PASS |

---

## 3. verify 끝 10줄

```text
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneUX/customer-home


 Test Files  54 passed (54)
      Tests  207 passed (207)
   Start at  17:10:59
   Duration  17.79s (transform 20.91s, setup 1.59s, import 128.41s, tests 23.36s, environment 60.09s)

customer-home: tsc --noEmit (exit 0)
customer-home: vitest run client/src/components/home client/src/components/admin client/src/pages (exit 0)
partners-recruiting: tsc --noEmit (exit 0)
```
