

export const CONFIRM_TEXT = {
  settlementClose: {
    title: "이번 달 정산을 마감할까요?",
    description: "마감하면 이 달의 건수·금액 합계가 기록됩니다. 화면에서 되돌릴 수 없습니다.",
    confirmLabel: "마감",
  },
  settlementConfirmOne: {
    title: "이 파트너의 정산을 확정할까요?",
    description: "건수·단가·세금·계좌가 지금 값으로 고정됩니다. 화면에서 되돌릴 수 없습니다.",
    confirmLabel: "확정",
  },
  settlementMarkPaid: {
    title: "지급 완료로 표시할까요?",
    description: "장부에 지급했다고 표시만 합니다. 실제 송금은 하지 않습니다. 화면에서 되돌릴 수 없습니다.",
    confirmLabel: "지급 완료로 표시",
  },
  settlementFlow: "마감 → 확정 → 지급 완료 표시(송금 아님) — 모두 대표 이상만 할 수 있습니다.",
  settlementMonthConfirmed: "월 정산이 확정되었습니다. 이제 지급 완료로 표시할 수 있습니다.",
  inboxCancel: {
    title: "취소를 확정할까요?",
    description: "고객의 취소 요청을 받아들여 이 상담을 취소 상태로 바꿉니다.",
    confirmLabel: "취소 확정",
  },
  inboxDestroy: {
    title: "개인정보를 파기할까요?",
    description: "고객의 삭제 요청에 따라 이름·연락처를 가린 값으로 바꿉니다. 되돌릴 수 없습니다.",
    confirmLabel: "파기",
  },
  devEmergencyOn: {
    title: "비상 스위치를 켤까요?",
    description: "켜면 관리자 메뉴 일부와 데이터 내보내기가 즉시 막힙니다.",
    confirmLabel: "켜기",
  },
  devEmergencyOff: {
    title: "비상 스위치를 끌까요?",
    description: "막혔던 메뉴와 내보내기가 다시 열립니다.",
    confirmLabel: "끄기",
  },
  devFlagOn: {
    title: "이 기능을 켤까요?",
    description: "바로 모든 사용자에게 적용됩니다.",
    confirmLabel: "켜기",
  },
  devFlagOff: {
    title: "이 기능을 끌까요?",
    description: "바로 모든 사용자에게 적용됩니다.",
    confirmLabel: "끄기",
  },
  campaignCsvButton: "지원자 목록 CSV (연락처 포함)",
  campaignCsv: {
    title: "지원자 연락처가 담긴 파일을 내려받을까요?",
    description: "최근 지원자 최대 250명의 이름·전화번호 원문이 들어 있습니다. 파일을 다른 곳에 올리거나 전달하지 마세요.",
    confirmLabel: "내려받기",
  },
  taxSettlementCsv: {
    title: "원천징수 명세 CSV를 내려받을까요?",
    description: "파트너 실명과 전체 계좌번호가 들어 있습니다. 내려받은 기록은 감사 로그에 남습니다.",
    confirmLabel: "내려받기",
  },
  inboxContactCsv: {
    title: "연락처 원문이 담긴 파일을 내려받을까요?",
    description: "고객 전화번호 전체가 들어 있습니다. 내려받은 기록은 감사 로그에 남습니다. 파일을 다른 곳에 올리거나 전달하지 마세요.",
    confirmLabel: "내려받기",
  },
  partnerContactCsv: {
    title: "연락처·정산 계좌번호가 담긴 파일을 내려받을까요?",
    description: "지원자 전화번호와 정산 계좌번호 전체가 들어 있습니다. 내려받은 기록은 감사 로그에 남습니다. 파일을 다른 곳에 올리거나 전달하지 마세요.",
    confirmLabel: "내려받기",
  },
  bulkApply: (n: number) => ({
    title: `${n}건의 상담을 한꺼번에 바꿀까요?`,
    description: "담당자·상태가 바로 바뀌고 되돌리려면 다시 하나씩 바꿔야 합니다.",
    confirmLabel: "적용",
  }),
  priceBulkApply: (newCells: number, changedCells: number, products: number) => ({
    title: `가격표 ${products}개 제품에 바로 반영할까요?`,
    description: `신규 ${newCells}칸·수정 ${changedCells}칸이 고객 견적에 즉시 적용됩니다. 한 번에 되돌리는 기능이 없으니, 반영 전에 위의 'CSV 다운로드'로 지금 가격표를 받아 두세요.`,
    confirmLabel: "반영",
  }),
  priceRestore: (v: number) => ({
    title: `v${v} 가격표로 되돌릴까요?`,
    description: "지금 가격표는 이력에 남고, 고객 견적에 v" + v + " 가격이 바로 적용됩니다.",
    confirmLabel: "되돌리기",
  }),
  hqCopyRaw: {
    title: "주민번호 원문까지 복사할까요?",
    description: "클립보드에 주민번호 전체가 들어갑니다. 붙여넣은 뒤 바로 지우세요. 복사한 기록은 남습니다.",
    confirmLabel: "원문 복사",
  },
  marketingCsvAll: "조건에 맞는 전체 CSV 내보내기",
  marketingCsvSelected: (n: number) => `선택한 ${n}명 CSV 내보내기`,
  cancel: "취소",
  unmappedLeft: (n: number) => `판매인코드 미등록 파트너 ${n}명이 남아 있어 월 확정을 할 수 없습니다`,
  stageTitle: "진행 단계",
  stageCurrent: "현재",
  stageChanged: "진행 단계를 바꿨습니다.",
  stageWon: {
    title: "계약 완료로 바꿀까요?",
    description: "계약 완료 건수·전환율과 장팀장렌탈 정산(추천 건) 집계에 바로 들어갑니다.",
    confirmLabel: "계약 완료로 변경",
  },
  stageLost: {
    title: "상담 종결로 바꿀까요?",
    description: "진행 중 목록에서 빠집니다. 나중에 '신규 접수'나 '상담 진행'으로 되돌릴 수 있습니다.",
    confirmLabel: "상담 종결",
  },
  stageInstalled: {
    title: "설치 완료로 바꿀까요?",
    description: "설치 완료 건으로 집계됩니다.",
    confirmLabel: "설치 완료로 변경",
  },
  productDelete: (name: string) => ({
    title: `"${name}" 제품을 삭제할까요?`,
    description: "요금제·위치 정보까지 함께 지워지고 고객 화면에서 바로 사라집니다. 되돌릴 수 없습니다. 잠시 숨기려면 수정 화면에서 노출을 끄세요.",
    confirmLabel: "영구 삭제",
  }),
  sceneCategoryDelete: (label: string) => ({
    title: `"${label}" 옛 쇼룸 장면 분류를 삭제할까요?`,
    description: "이 분류에 저장된 제품 배치가 있으면 삭제 대신 '비활성'으로 바뀝니다(고객 사이트엔 영향 없음). 배치가 없으면 완전히 지워집니다.",
    confirmLabel: "삭제",
  }),
  bulkTag: (mode: "add" | "remove", count: number, tag: string) => ({
    title: mode === "add" ? `제품 ${count}개에 "${tag}" 태그를 붙일까요?` : `제품 ${count}개에서 "${tag}" 태그를 뗄까요?`,
    description: "선택한 제품에 바로 적용되고, 되돌리려면 같은 제품을 골라 반대로 다시 적용해야 합니다.",
    confirmLabel: mode === "add" ? "태그 붙이기" : "태그 떼기",
  }),
  tagLoadFail: "태그·제품 목록을 불러오지 못했습니다. 새로고침 후 다시 시도하세요.",
} as const;

export interface PartnerSettlementRow {
  partnerId: string; name: string; code: string; contracts: number;
  referrals: number;
  gross: number; net: number; unmapped?: boolean;
  confirmedAt?: string | Date | null;
  paidAt?: string | Date | null;
  rewardStatus?: "approved" | "confirmed" | "paid";
  lostStageCount?: number;
}

export type PendingSettlementAction =
  | null
  | { kind: "close" }
  | { kind: "confirmOne"; partnerId: string }
  | { kind: "markPaid" };

export function calculateSettlementSummary(partners: PartnerSettlementRow[]) {
  const contracts = partners.reduce((s, p) => s + p.contracts, 0);
  const referrals = partners.reduce((s, p) => s + (p.referrals ?? 0), 0);
  const gross = partners.reduce((s, p) => s + p.gross, 0);
  return {
    partners: partners.length,
    contracts,
    referrals,
    gross,
    tax: partners.reduce((s, p) => s + (p.gross - p.net), 0),
    net: partners.reduce((s, p) => s + p.net, 0),
  };
}

export function getSettlementSummaryCards(t: (k: string) => string, s: ReturnType<typeof calculateSettlementSummary>) {
  return [
    { label: t("settlement.totalContracts"), val: `계약 ${s.contracts} · 소개 ${s.referrals} (${s.partners}명)`, color: "text-[var(--admin-text-main)]" },
    { label: t("settlement.grossAmount"), val: `${s.gross.toLocaleString()}원`, color: "text-[var(--admin-text-main)]" },
    { label: `${t("settlement.withholdingTax")} (3.3%)`, val: `-${s.tax.toLocaleString()}원`, color: "text-[var(--admin-danger-text)]" },
    { label: t("settlement.netAmount"), val: `${s.net.toLocaleString()}원`, color: "text-[var(--admin-success-text)] font-bold" },
  ];
}

export function getSettlementDialogProps(action: PendingSettlementAction) {
  if (!action) return null;
  if (action.kind === "close") return { ...CONFIRM_TEXT.settlementClose, danger: true };
  if (action.kind === "confirmOne") return { ...CONFIRM_TEXT.settlementConfirmOne, danger: false };
  return { ...CONFIRM_TEXT.settlementMarkPaid, danger: true };
}

export function normalizePartners(rawData: any[]): PartnerSettlementRow[] {
  const mapped = rawData.map((p: any) => ({
    partnerId: p.partnerId || p.id || "",
    name: p.name || "파트너",
    code: p.cowaySellerCode || p.partnerId || p.code || "-",
    contracts: p.contracts ?? 0,
    referrals: p.referrals ?? 0,
    gross: p.gross ?? p.grossAmount ?? p.estimated ?? 0,
    net: p.net ?? p.netAmount ?? p.hqAmount ?? 0,
    unmapped: p.unmapped ?? false,
    confirmedAt: p.confirmedAt ?? null,
    paidAt: p.paidAt ?? null,
    rewardStatus: (p.rewardStatus ?? (p.confirmedAt ? "confirmed" : "approved")) as "approved" | "confirmed" | "paid",
    lostStageCount: p.lostStageCount ?? 0,
  }));
  return mapped.sort((a, b) => {
    const unconfA = !a.confirmedAt;
    const unconfB = !b.confirmedAt;
    if (unconfA !== unconfB) return unconfA ? -1 : 1;
    return (a.name || "").localeCompare(b.name || "", "ko");
  });
}

