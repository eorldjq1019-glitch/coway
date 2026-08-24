# 🎯 카탈로그 카테고리 탭바 & 독립 이미지 자산 갤러리 구축 계획

## 1. 개요
- 제품 관리(/admin/products) 상단에 [전체 | 정수기 | 공기청정기 | 비데 | 매트리스 | 안마의자] 원클릭 카테고리 탭 바 장착.
- 사이드바 /admin/assets 접근 시 대시보드 튕김 해결 -> 독립 미디어 갤러리(AdminAssetsGallery) 구현.
- 대시보드 상단에 오늘의 실무 퀵브리핑(상담 접수, 승인 대기) 연동.
- 200줄 규칙 및 Anti-! 엄격 준수.

## 2. Leaf 분할 및 파일 소유권 (Disjoint OWNS)
- Leaf 1: `customer-home/client/src/components/admin/AdminProductList.tsx`, `AdminProductList.css` (카테고리 탭바 & 카운트)
- Leaf 2: `customer-home/client/src/pages/AdminAssetsGallery.tsx`, `AdminAssetsGallery.css` (독립 이미지 갤러리)
- Leaf 3: `customer-home/client/src/pages/AdminDashboard.tsx`, `App.tsx` (라우트 연결 & 대시보드 퀵브리핑)

## 3. 통합 게이트 (Root Gate)
- 전 파일 200줄 이하 엄격 준수
- 0-에러 빌드 확인 후 origin/main 푸시 및 세컨드브레인 V4 Append
