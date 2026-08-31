/**
 * [COWAY INVENTORY SCM] 지점 가전 실물 재고 및 설치 기사 출동 배차 매니저
 */

export interface ProductInventoryItem {
  productId: string;
  productName: string;
  category: string;
  totalStock: number;       // 총 보유 재고
  allocatedStock: number;   // 출고/설치 대기 수량
  availableStock: number;   // 당일 즉시 설치 가능 재고
  safeStock: number;        // 안전 재고 기준
  needsReorder: boolean;    // 본사 발주 필요 여부
}

export interface DispatchScheduleItem {
  id: string;
  customerName: string;
  customerPhone: string;
  address: string;
  productName: string;
  engineerName: string;
  dispatchTime: string;
  status: "ASSIGNED" | "EN_ROUTE" | "COMPLETED" | "CANCELLED";
}

const SAMPLE_INVENTORIES: ProductInventoryItem[] = [
  {
    productId: "coway-icon-2",
    productName: "아이콘 정수기 2 (CHP-7211N)",
    category: "WATER_PURIFIER",
    totalStock: 24,
    allocatedStock: 6,
    availableStock: 18,
    safeStock: 10,
    needsReorder: false,
  },
  {
    productId: "coway-noble-air-2",
    productName: "노블 공기청정기2 (AP-2021A)",
    category: "AIR_PURIFIER",
    totalStock: 12,
    allocatedStock: 8,
    availableStock: 4,
    safeStock: 8,
    needsReorder: true,
  },
  {
    productId: "coway-lulu-bidet",
    productName: "룰루 더블케어 비데 (BAS38-A)",
    category: "BIDET",
    totalStock: 16,
    allocatedStock: 4,
    availableStock: 12,
    safeStock: 6,
    needsReorder: false,
  },
  {
    productId: "coway-berex-bed",
    productName: "비렉스 안마베드 (MB-01)",
    category: "MASSAGE_BED",
    totalStock: 5,
    allocatedStock: 3,
    availableStock: 2,
    safeStock: 4,
    needsReorder: true,
  },
];

const SAMPLE_DISPATCHES: DispatchScheduleItem[] = [
  {
    id: "disp-101",
    customerName: "홍길동 고객님",
    customerPhone: "010-****-1234",
    address: "서울시 강남구 테헤란로 123",
    productName: "아이콘 정수기 2",
    engineerName: "김기사 엔지니어",
    dispatchTime: "오늘 14:00",
    status: "EN_ROUTE",
  },
  {
    id: "disp-102",
    customerName: "김영희 고객님",
    customerPhone: "010-****-5678",
    address: "서울시 서초구 반포대로 45",
    productName: "룰루 더블케어 비데",
    engineerName: "박기사 엔지니어",
    dispatchTime: "오늘 16:30",
    status: "ASSIGNED",
  },
  {
    id: "disp-103",
    customerName: "이철수 고객님",
    customerPhone: "010-****-9876",
    address: "서울시 송파구 올림픽로 88",
    productName: "노블 공기청정기2",
    engineerName: "최기사 엔지니어",
    dispatchTime: "오늘 11:00",
    status: "COMPLETED",
  },
];

export async function listProductInventories(): Promise<ProductInventoryItem[]> {
  return SAMPLE_INVENTORIES;
}

export async function listDispatchSchedules(): Promise<DispatchScheduleItem[]> {
  return SAMPLE_DISPATCHES;
}
