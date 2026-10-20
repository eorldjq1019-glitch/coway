import type { ScreenHelp } from "../types";

export const SHOWROOM_HELP: Record<string, ScreenHelp> = {
  "/products": {
    route: "/products",
    summary: "고객 사이트(스토어)에 나오는 제품(이름·사진·가격표)을 등록·수정하는 곳입니다.",
    tasks: [
      { text: "검색, 분류, 공간, 공개 여부 필터로 제품 목록을 조회합니다.", minRole: "manager" },
      { text: "새 제품 등록 및 수정을 통해 기본·색상·상세·가격표·프로모션 정보를 입력하고 저장합니다.", minRole: "manager" },
      { text: "상세 정보 탭에서 상세 설명 이미지·스펙표를 고칩니다(새 고객 사이트 제품 상세에 나갑니다).", minRole: "manager" },
      { text: "새 제품은 기본 비공개이며 체크 후 저장해야 고객 사이트에 공개됩니다.", minRole: "manager" },
      { text: "가격표 입력 시 최저 월 요금이 자동 산정되며 기본 렌탈료 칸이 잠깁니다.", minRole: "manager" },
      { text: "제품 영구 삭제 및 R2 이미지 점검을 실행합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "공개 상태 저장은 즉시 노출되며 되돌리기 버튼이 없으니 숨기려면 공개를 끄세요.", minRole: "manager" },
      { text: "동시 수정 시 덮어쓰지 않고 충돌 경고가 표시됩니다.", minRole: "manager" },
      { text: "자주 묻는 것: 가격표 예약일이 미래면 당일 0시부터 자동 적용됩니다.", minRole: "manager" },
      { text: "옛 쇼룸(고객 사이트엔 안 보임) 대표 자리 상품 7개는 고객 스토어에 나오지 않고, 실제 상품으로 연결돼 있습니다 — 내용은 연결된 실제 상품에서 고치세요", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminProductCatalog.tsx"],
    sourceHash: "989d513ce1e0",
    reviewedAt: "2026-10-19",
  },
  "/store-site": {
    route: "/store-site",
    summary: "고객 사이트의 메뉴 카테고리·배너·혜택을 바꾸고 리뷰를 관리하는 곳입니다.",
    tasks: [
      { text: "메뉴 카테고리를 추가하고 순서 및 노출 여부를 조정합니다.", minRole: "manager" },
      { text: "배너를 등록하고 게시 기간 및 연결 주소를 설정합니다.", minRole: "manager" },
      { text: "고객 리뷰를 미리 확인하고 부적절한 리뷰를 삭제합니다.", minRole: "manager" },
      { text: "홈 화면 편집 — 고객 홈을 그대로 보면서 섹션 순서·켜기를 바꾸고 게시", minRole: "president" },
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
  "/assets": {
    route: "/assets",
    summary: "이미지를 올려 보관하고 제품 사진은 배경을 지우는 도구입니다.",
    tasks: [
      { text: "유형(제품/옛 쇼룸)과 대상 ID를 입력합니다(ID가 없으면 업로드 불가).", minRole: "manager" },
      { text: "배경 제거 체크 후 3MB 이하 이미지(JPG/PNG/WEBP)를 업로드합니다.", minRole: "manager" },
      { text: "배경 제거 성공 시 접미사가 붙은 배경 투명 이미지가 함께 생성됩니다.", minRole: "manager" },
      { text: "파일명과 ID로 검색하고 유형별로 최근 업로드 목록을 확인합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "파일명은 영문·숫자·기호만 지원되며 한글이나 공백이 있으면 거절됩니다.", minRole: "manager" },
      { text: "배경 제거는 외부 AI를 활용하므로 비용이 발생할 수 있으며 직접 삭제는 지원하지 않습니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminAssetsGallery.tsx"],
    sourceHash: "715d74fc8c2f",
    reviewedAt: "2026-10-19",
  },
  "/tags": {
    route: "/tags",
    summary: "제품 분류와 관리용 표준 태그를 관리하는 곳입니다. 현재 고객 스토어는 태그를 쓰지 않음(관리용).",
    tasks: [
      { text: "표시 이름과 영문 고유 키(예: pet-care)를 입력해 새 태그를 등록합니다.", minRole: "manager" },
      { text: "태그별 적용 제품 수를 확인하고 활성화/비활성화 상태를 전환합니다.", minRole: "manager" },
      { text: "비활성 태그는 제품 편집 및 일괄 부여 선택 목록에서 제외됩니다.", minRole: "manager" },
      { text: "제품에 일괄 적용 탭에서 제품을 다중 선택해 태그를 부여하거나 해제합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "삭제나 이름 수정 버튼이 없으며 한 번 생성된 고유 키는 변경할 수 없습니다.", minRole: "manager" },
      { text: "제품 목록 조회가 실패할 경우 적용 수 대신 실패로 표시됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminTagManager.tsx"],
    sourceHash: "ed4f70cf889b",
    reviewedAt: "2026-10-20",
  },
};
