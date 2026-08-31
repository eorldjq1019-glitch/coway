/**
 * [COWAY I18N] 글로벌 4개국어 번역 사전 (KO, EN, ZH, VI)
 */

export type LanguageCode = "KO" | "EN" | "ZH" | "VI";

export interface TranslationDict {
  homeTour: string;
  selectHousing: string;
  dailyPriceBadge: string;
  requestConsult: string;
  cartSummary: string;
  combineDiscount: string;
  explore3d: string;
  filterHealth: string;
  autoDelivery: string;
  waterPurifier: string;
  airPurifier: string;
  bidet: string;
  massageBed: string;
  mattress: string;
  waterSoftener: string;
  styler: string;
  induction: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDict> = {
  KO: {
    homeTour: "3D 홈투어 쇼룸",
    selectHousing: "주택 평형 선택",
    dailyPriceBadge: "생수 500ml 1병 값 (1일 약 990원 💧)",
    requestConsult: "렌탈 상담 신청하기",
    cartSummary: "선택한 렌탈 패키지",
    combineDiscount: "결합 할인 혜택",
    explore3d: "3D 공간 둘러보기",
    filterHealth: "스마트 IoT 필터 수명",
    autoDelivery: "무료 자동 배송",
    waterPurifier: "정수기",
    airPurifier: "공기청정기",
    bidet: "비데",
    massageBed: "안마베드",
    mattress: "매트리스",
    waterSoftener: "연수기",
    styler: "의류청정기",
    induction: "인덕션",
  },
  EN: {
    homeTour: "3D Home Tour Showroom",
    selectHousing: "Select Housing Layout",
    dailyPriceBadge: "Value of 1 Bottle of Water (About 990 KRW/day 💧)",
    requestConsult: "Apply for Rental Consultation",
    cartSummary: "Selected Rental Package",
    combineDiscount: "Bundle Discount Benefits",
    explore3d: "Explore 3D Space",
    filterHealth: "Smart IoT Filter Health",
    autoDelivery: "Free Auto Delivery",
    waterPurifier: "Water Purifier",
    airPurifier: "Air Purifier",
    bidet: "Bidet",
    massageBed: "Massage Bed",
    mattress: "Mattress",
    waterSoftener: "Water Softener",
    styler: "Clothing Care",
    induction: "Induction",
  },
  ZH: {
    homeTour: "3D 实景家居展厅",
    selectHousing: "选择房屋户型",
    dailyPriceBadge: "1瓶矿泉水价格 (每天约990韩元 💧)",
    requestConsult: "申请租赁咨询",
    cartSummary: "已选租赁家电组合",
    combineDiscount: "家电组合立减优惠",
    explore3d: "漫游 3D 空间",
    filterHealth: "智能 IoT 滤芯寿命",
    autoDelivery: "免费自动配送",
    waterPurifier: "净水器",
    airPurifier: "空气净化器",
    bidet: "智能马桶盖",
    massageBed: "按摩床",
    mattress: "床垫",
    waterSoftener: "软水机",
    styler: "衣物护理机",
    induction: "电磁炉",
  },
  VI: {
    homeTour: "Phòng Trưng Bày 3D",
    selectHousing: "Chọn Loại Nhà",
    dailyPriceBadge: "Chỉ Bằng 1 Chai Nước (Khoảng 990 KRW/ngày 💧)",
    requestConsult: "Đăng Ký Tư Vấn Thuê",
    cartSummary: "Gói Thiết Bị Đã Chọn",
    combineDiscount: "Ưu Đãi Giảm Giá Kết Hợp",
    explore3d: "Khám Phá Không Gian 3D",
    filterHealth: "Tuổi Thọ Bộ Lọc IoT",
    autoDelivery: "Giao Hàng Tự Động Miễn Phí",
    waterPurifier: "Máy Lọc Nước",
    airPurifier: "Máy Lọc Không Khí",
    bidet: "Nắp Bồn Cầu Điện Tử",
    massageBed: "Giường Massage",
    mattress: "Đệm Ngủ",
    waterSoftener: "Máy Làm Mềm Nước",
    styler: "Tủ Chăm Sóc Quần Áo",
    induction: "Bếp Từ",
  },
};
