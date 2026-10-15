import type { ScreenHelp } from "../types";

export const SHOWROOM_HELP: Record<string, ScreenHelp> = {
  "/products": {
    route: "/products",
    summary: "고객 쇼룸에 나오는 제품(이름·사진·가격표)을 등록·수정하는 곳입니다.",
    tasks: [
      { text: "검색, 분류, 공간, 공개 여부 필터로 제품 목록을 조회합니다.", minRole: "manager" },
      { text: "새 제품 등록 및 수정을 통해 5개 탭 정보를 입력하고 저장합니다.", minRole: "manager" },
      { text: "상세 정보 탭에서 상세 설명 이미지·스펙표를 고칩니다(새 고객 사이트 제품 상세에 나갑니다).", minRole: "manager" },
      { text: "새 제품은 기본 비공개이며 체크 후 저장해야 쇼룸에 공개됩니다.", minRole: "manager" },
      { text: "가격표 입력 시 최저 월 요금이 자동 산정되며 기본 렌탈료 칸이 잠깁니다.", minRole: "manager" },
      { text: "제품 영구 삭제, R2 이미지 점검 및 R2 전량 동기화를 실행합니다.", minRole: "president" },
    ],
    cautions: [
      { text: "공개 상태 저장은 즉시 노출되며 되돌리기 버튼이 없으니 숨기려면 공개를 끄세요.", minRole: "manager" },
      { text: "동시 수정 시 덮어쓰지 않고 충돌 경고가 표시됩니다.", minRole: "manager" },
      { text: "자주 묻는 것: 가격표 예약일이 미래면 당일 0시부터 자동 적용됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminProductCatalog.tsx"],
    sourceHash: "2c0acc08d8c6",
    reviewedAt: "2026-10-15",
  },
  "/scenes": {
    route: "/scenes",
    summary: "쇼룸 방 그림 위에 제품 사진의 위치와 크기를 맞추는 곳입니다.",
    tasks: [
      { text: "주거 형태와 카테고리를 선택해 방과 제품 배치를 편집합니다.", minRole: "manager" },
      { text: "화면 드래그 또는 슬라이더로 제품 위치와 크기 배율을 조정합니다.", minRole: "manager" },
      { text: "앵커 저장(카테고리 전체)으로 방·카테고리 기본 배치를 즉시 반영합니다.", minRole: "manager" },
      { text: "단일 제품 크기 배율만 저장하거나 되돌리기로 미저장 수정을 취소합니다.", minRole: "manager" },
      { text: "카테고리 추가, 수정, 삭제로 목록을 관리합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "저장 전 비공개 미리보기가 없으며 저장 즉시 고객 쇼룸에 반영됩니다.", minRole: "manager" },
      { text: "배치가 있는 카테고리는 삭제 시 비활성화되고 배치가 없으면 완전 삭제됩니다.", minRole: "manager" },
      { text: "자주 묻는 것: 배경없음 표시는 배경 그림이 없어 기본 주방 배경이 대신 나옴을 뜻합니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminSceneEditor.tsx"],
    sourceHash: "71c5c46f589f",
    reviewedAt: "2026-10-14",
  },
  "/assets": {
    route: "/assets",
    summary: "이미지를 올려 보관하고 제품 사진은 배경을 지우는 도구입니다.",
    tasks: [
      { text: "유형(제품/장면)과 대상 ID를 입력합니다(ID가 없으면 업로드 불가).", minRole: "manager" },
      { text: "배경 제거 체크 후 3MB 이하 이미지(JPG/PNG/WEBP)를 업로드합니다.", minRole: "manager" },
      { text: "배경 제거 성공 시 접미사가 붙은 배경 투명 이미지가 함께 생성됩니다.", minRole: "manager" },
      { text: "파일명과 ID로 검색하고 유형별로 최근 업로드 목록을 확인합니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "파일명은 영문·숫자·기호만 지원되며 한글이나 공백이 있으면 거절됩니다.", minRole: "manager" },
      { text: "배경 제거는 외부 AI를 활용하므로 비용이 발생할 수 있으며 직접 삭제는 지원하지 않습니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminAssetsGallery.tsx"],
    sourceHash: "8565392ab84c",
    reviewedAt: "2026-10-14",
  },
  "/tags": {
    route: "/tags",
    summary: "제품 분류와 쇼룸 필터에 쓰는 표준 태그를 관리하는 곳입니다.",
    tasks: [
      { text: "표시 이름과 영문 고유 키(예: pet-care)를 입력해 새 태그를 등록합니다.", minRole: "manager" },
      { text: "태그별 적용 제품 수를 확인하고 활성화/비활성화 상태를 전환합니다.", minRole: "manager" },
      { text: "비활성 태그는 제품 편집 및 일괄 부여 선택 목록에서 제외됩니다.", minRole: "manager" },
    ],
    cautions: [
      { text: "삭제나 이름 수정 버튼이 없으며 한 번 생성된 고유 키는 변경할 수 없습니다.", minRole: "manager" },
      { text: "제품 목록 조회가 실패할 경우 적용 수 대신 실패로 표시됩니다.", minRole: "manager" },
    ],
    sourceFiles: ["client/src/pages/AdminTagManager.tsx"],
    sourceHash: "662610337093",
    reviewedAt: "2026-10-14",
  },
};
