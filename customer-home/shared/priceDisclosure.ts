import { ymdKst } from "./kst.js";

export interface PriceDisclosure {
  monthlyFee: number;
  termMonths: number;
  careType: string;
  totalRental: number;
  asOf: string | null;
  promo?: { fee: number; months: number };
  registrationFee?: number;
}

export interface PriceDisclosureOptions {
  fallbackAsOf?: string | number | Date | null;
  channel?: string;
}

export function formatAsOfDate(val?: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (/^\d{4}\.\d{2}\.\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed.replace(/-/g, ".");
    const d = new Date(trimmed);
    if (Number.isNaN(d.getTime())) return null;
    return ymdKst(d).replace(/-/g, ".");
  }
  if (typeof val === "object") {
    if (val instanceof Date) {
      if (Number.isNaN(val.getTime())) return null;
      return ymdKst(val).replace(/-/g, ".");
    }
    const anyVal = val as any;
    if (typeof anyVal.toDate === "function") {
      try {
        const d = anyVal.toDate();
        if (d instanceof Date && !Number.isNaN(d.getTime())) {
          return ymdKst(d).replace(/-/g, ".");
        }
      } catch {
        return null;
      }
      return null;
    }
    if (typeof anyVal._seconds === "number" && Number.isFinite(anyVal._seconds)) {
      const d = new Date(anyVal._seconds * 1000);
      if (!Number.isNaN(d.getTime())) return ymdKst(d).replace(/-/g, ".");
      return null;
    }
    if (typeof anyVal.seconds === "number" && Number.isFinite(anyVal.seconds)) {
      const d = new Date(anyVal.seconds * 1000);
      if (!Number.isNaN(d.getTime())) return ymdKst(d).replace(/-/g, ".");
      return null;
    }
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return null;
    return ymdKst(d).replace(/-/g, ".");
  }
  return null;
}

export function formatCareTypeLabel(careType: string): string {
  if (careType === "visit" || careType === "방문" || careType === "방문관리") return "방문관리";
  if (careType === "self" || careType === "자가" || careType === "자가관리") return "자가관리";
  return careType;
}

export function formatDisclosure(
  d: PriceDisclosure,
  opts?: { compact?: boolean }
): string {
  if (opts?.compact) {
    return `${d.termMonths}개월 · 총 ${d.totalRental.toLocaleString("ko-KR")}원`;
  }
  const careLabel = formatCareTypeLabel(d.careType);
  let base = `${d.termMonths}개월·${careLabel} 기준 · 총 ${d.totalRental.toLocaleString("ko-KR")}원`;
  if (typeof d.registrationFee === "number" && d.registrationFee > 0) {
    base += ` · 등록비 ${d.registrationFee.toLocaleString("ko-KR")}원 별도`;
  }
  if (d.asOf) {
    return `${base} · ${d.asOf} 기준`;
  }
  return base;
}

interface Candidate {
  key: string;
  monthlyFee: number;
  termMonths: number;
  careType: string;
  isVisit: boolean;
}

export function getPriceDisclosure(
  priceTable?: any | null,
  opts?: PriceDisclosureOptions
): PriceDisclosure | null {
  if (!priceTable?.cells || typeof priceTable.cells !== "object") return null;
  const cells = priceTable.cells;
  const keys = Object.keys(cells);
  if (keys.length === 0) return null;

  const targetChannel = opts?.channel ?? "general";
  let best: Candidate | null = null;

  for (const key of keys) {
    const cell = cells[key];
    if (!cell) continue;
    const fee = cell.monthlyFee;
    if (typeof fee !== "number" || !Number.isFinite(fee) || fee <= 0) continue;

    const parts = key.split(":");
    let ch = "general";
    let term = 0;
    let care = "";

    if (parts.length === 3) {
      ch = parts[0];
      term = Number(parts[1]);
      care = parts[2];
      if (ch !== targetChannel) continue;
    } else if (parts.length === 2) {
      term = Number(parts[0]);
      care = parts[1];
    } else {
      continue;
    }

    if (!Number.isFinite(term) || term <= 0) continue;

    const isVisit = care === "visit" || care === "방문" || care === "방문관리";
    const candidate: Candidate = {
      key,
      monthlyFee: fee,
      termMonths: term,
      careType: care,
      isVisit,
    };

    if (!best) {
      best = candidate;
      continue;
    }

    if (candidate.monthlyFee < best.monthlyFee) {
      best = candidate;
    } else if (candidate.monthlyFee === best.monthlyFee) {
      if (candidate.termMonths > best.termMonths) {
        best = candidate;
      } else if (candidate.termMonths === best.termMonths) {
        if (candidate.isVisit && !best.isVisit) {
          best = candidate;
        }
      }
    }
  }

  if (!best) return null;

  const bestCell = cells[best.key];
  let totalRental = best.monthlyFee * best.termMonths;
  let promo: { fee: number; months: number } | undefined;

  if (
    typeof bestCell?.promoFee === "number" &&
    bestCell.promoFee >= 0 &&
    typeof bestCell?.promoMonths === "number" &&
    bestCell.promoMonths > 0
  ) {
    const pMonths = Math.min(bestCell.promoMonths, best.termMonths);
    totalRental = bestCell.promoFee * pMonths + best.monthlyFee * (best.termMonths - pMonths);
    promo = { fee: bestCell.promoFee, months: bestCell.promoMonths };
  }

  const asOf =
    formatAsOfDate(priceTable.updatedAt) ??
    formatAsOfDate(opts?.fallbackAsOf) ??
    null;

  return {
    monthlyFee: best.monthlyFee,
    termMonths: best.termMonths,
    careType: best.careType,
    totalRental,
    asOf,
    ...(promo ? { promo } : {}),
  };
}
