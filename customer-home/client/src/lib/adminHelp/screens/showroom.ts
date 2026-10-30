import type { ScreenHelp } from "../types";

export const SHOWROOM_HELP: Record<string, ScreenHelp> = {
  "/products": {
    route: "/products",
    summary: "고객 사이트(스토어)에 나오는 제품(이름·사진·가격표)을 등록·수정하는 곳입니다.",
    tasks: [
      { text: "고객 사이트 분류 탭(대분류→소분류)과 카드로 보고 카드나 하단 수정 버튼을 눌러 수정", minRole: "manager" },
      { text: "새 제품 등록 및 수정을 통해 기본·색상·상세·가격표·프로모션 정보를 입력하고 저장합니다.", minRole: "manager" },
      { text: "상세 정보 탭에서 상세 설명 이미지·스펙표를 고칩니다(새 고객 사이트 제품 상세에 나갑니다).", minRole: "manager" },
      { text: "새 제품은 기본 비공개이며 체크 후 저장해야 고객 사이트에 공개됩니다.", minRole: "manager" },
      { text: "가격표 입력 시 최저 월 요금이 자동 산정되며 기본 렌탈료 칸이 잠깁니다.", minRole: "manager" },
      { text: "제품 영구 삭제 및 R2 이미지 점검을 실행합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "이미 등록된 제품의 가격(월 요금·가격표·약정별 요금·프로모션)은 대표만 바꿀 수 있습니다. 새 제품은 팀장도 가격을 넣어 등록할 수 있습니다.", minRole: "manager" },
      { text: "공개 상태 저장은 즉시 노출되며 되돌리기 버튼이 없으니 숨기려면 공개를 끄세요.", minRole: "manager" },
      { text: "동시 수정 시 덮어쓰지 않고 충돌 경고가 표시됩니다.", minRole: "manager" },
      { text: "자주 묻는 것: 가격표 예약일이 미래면 당일 0시부터 자동 적용됩니다.", minRole: "manager" },
      { text: "옛 쇼룸(고객 사이트엔 안 보임) 대표 자리 상품 7개는 고객 스토어에 나오지 않고, 실제 상품으로 연결돼 있습니다 — 내용은 연결된 실제 상품에서 고치세요", minRole: "manager" },
      { text: "분류 없음 탭의 제품은 고객 사이트 어느 분류에도 안 나옵니다. 분류는 사이트 관리에서 바꿉니다", minRole: "manager" },
      { text: "카드 모양은 고객 화면 기준이고 숨김 제품은 흐리게 보입니다", minRole: "manager" },
    ],
    sourceFiles: [
      "client/src/components/admin/AdminProductCardGrid.tsx",
      "client/src/components/admin/AdminProductCategoryTabs.tsx",
      "client/src/pages/AdminProductCatalog.tsx",
    ],
    sourceHash: "6175a6382bfb",
    reviewedAt: "2026-10-21",
  },
  "/store-site": {
    route: "/store-site",
    summary: "고객 사이트의 메뉴 카테고리·배너·혜택을 바꾸고 리뷰를 관리하는 곳입니다.",
    tasks: [
      { text: "메뉴 카테고리를 추가하고 순서 및 노출 여부를 조정합니다.", minRole: "manager" },
      { text: "배너를 등록하고 게시 기간 및 연결 주소를 설정합니다.", minRole: "manager" },
      { text: "고객 리뷰를 미리 확인하고 부적절한 리뷰를 삭제합니다.", minRole: "manager" },
      { text: "고객 사이트 홈 편집 — 고객 홈을 그대로 보면서 섹션 순서·켜기를 바꾸고 게시", minRole: "president" },
    ],
    cautions: [
      { text: "주소 이름(slug)은 만든 뒤 바꿀 수 없습니다 — 검색엔진 주소가 유지되도록.", minRole: "manager" },
      { text: "임시 리뷰는 고객 사이트에 나가지 않습니다.", minRole: "manager" },
      { text: "칸을 지워도 제품은 지워지지 않습니다.", minRole: "manager" },
      { text: "배너 게시 기간은 한국 시간 기준입니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminStoreSite.tsx"],
    sourceHash: "c796cea4fc45",
    reviewedAt: "2026-10-20",
  },
};
