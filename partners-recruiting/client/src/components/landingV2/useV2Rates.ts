import { useMemo } from "react";
import { trpc } from "@/lib/trpc";

export interface V2Rates {
  /** 세전 단가. 관리자 단가가 없으면 null — 화면은 금액 대신 "상담 때 안내" */
  gross: (category: string) => number | null;
  /** 원천징수 뺀 실수령 */
  net: (category: string) => number | null;
  withholdingRate: number;
  asOf: string | null;
}

/** 관리자 CMS 수수료 단가(config.commission) — 하드코딩 금지 규칙(AGENTS §1-4) */
export function useV2Rates(): V2Rates {
  const { data } = trpc.public.config.useQuery();
  const commission = data?.commission;
  return useMemo(() => {
    const byCategory = commission?.byCategory ?? null;
    const perUnit = commission?.perUnitKrw ?? null;
    const withholdingRate = commission?.withholdingRate ?? 0.033;
    const gross = (cat: string): number | null => {
      const v = byCategory?.[cat] ?? perUnit;
      return typeof v === "number" && v > 0 ? v : null;
    };
    const net = (cat: string): number | null => {
      const g = gross(cat);
      return g == null ? null : Math.round(g * (1 - withholdingRate));
    };
    return { gross, net, withholdingRate, asOf: commission?.asOf ?? null };
  }, [commission]);
}

export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
export const manWon = (n: number) => `${Math.floor(n / 10000).toLocaleString("ko-KR")}만원`;
