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

import { TRPCError } from "@trpc/server";

export async function listProductInventories(): Promise<ProductInventoryItem[]> {
  throw new TRPCError({
    code: "SERVICE_UNAVAILABLE",
    message: "not_implemented",
  });
}

export async function listDispatchSchedules(): Promise<DispatchScheduleItem[]> {
  throw new TRPCError({
    code: "SERVICE_UNAVAILABLE",
    message: "not_implemented",
  });
}
