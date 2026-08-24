# 🎯 카탈로그 3대 보완점(제휴카드 할인/배포 가드/태그 카운트) 구현 계획

## 1. 구현 항목
1. 제품 등록/수정에 제휴카드 결합 할인(cardDiscountAmount) 및 실구매가 연동.
2. 장면 편집기 게시(Publish) 버튼에 사장님/팀장 권한 가드(minRole="manager") 장착.
3. 태그 사전에 현재 사용 중인 제품 개수 카운트 뱃지 노출.
4. 200줄 규칙 준수 및 origin/main 푸시, 세컨드브레인 V4 Append.

## 2. 파일 소유권 (Disjoint OWNS)
- `customer-home/client/src/components/admin/AdminProductForm.tsx`
- `customer-home/client/src/components/admin/AdminProductList.tsx`
- `customer-home/client/src/components/admin/AdminSceneEditorHeader.tsx`
- `customer-home/client/src/pages/AdminTagManager.tsx`

## 3. 검증
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 푸시 및 V4 동기화
