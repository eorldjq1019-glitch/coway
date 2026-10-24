import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { flagGuard } from "../_core/flagGuard.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { assertRateLimit } from "../rateLimit.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { decryptLeadField } from "../db/leadCrypto.js";
import { ymdKst, toKstDate } from "../../shared/kst.js";
import { kstDayStart, kstDayEnd } from "../../shared/kstRange.js";
import { escapeCsv } from "../../shared/csvEscape.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { getDecryptedBankAccountsForExport } from "../db/partnerBankAccounts.js";
import { partnerStageOf, PARTNER_STAGE_LABELS, partnerLeadStatusLabel } from "../../shared/partnerStage.js";

const PRIORITY_LABELS: Record<string, string> = { low: "낮음", normal: "보통", high: "높음", urgent: "긴급" };
const parseTime = (val: any) => (!val ? null : val instanceof Date ? val.getTime() : typeof val.toDate === "function" ? val.toDate().getTime() : !isNaN(new Date(val).getTime()) ? new Date(val).getTime() : null);
import { PARTNER_CONTRACT_STATUS_LABELS, type PartnerContractStatus } from "../../shared/partnerContract.js";

const kstDateTime = (val: any) => { const d = toKstDate(val); return isNaN(d.getTime()) ? "" : `${ymdKst(d)} ${d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" })}`; };

async function fetchConsultations(field?: "status" | "leadStage", val?: string, from?: string, to?: string) {
  let q: any = firestore.collection(CONSULTATIONS);
  if (field && val) q = q.where(field, "==", val);
  if (from) { const f = from.length <= 10 ? kstDayStart(from) : new Date(from); if (!isNaN(f.getTime())) q = q.where("createdAt", ">=", Timestamp.fromDate(f)); }
  if (to) { const t = (to.length <= 10 ? kstDayEnd(to) : new Date(to)).getTime(); if (!isNaN(t)) q = q.where("createdAt", "<=", Timestamp.fromDate(new Date(t))); }
  return await q.orderBy("createdAt", "desc").limit(1001).get();
}

async function fetchPartnerDocs(from?: string, to?: string, status?: string) {
  const [inSnap, allSnap] = await Promise.all([
    firestore.collection(CONSULTATIONS).where("source", "in", ["partner", "partner_application"]).limit(1001).get(),
    firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(1001).get(),
  ]);
  const map = new Map<string, any>();
  inSnap.docs.forEach((d: any) => map.set(d.id, { id: d.id, ...d.data() }));
  allSnap.docs.forEach((d: any) => { const data = d.data(); if (isPartnerApplication(data)) map.set(d.id, { id: d.id, ...data }); });
  let docs = Array.from(map.values()).filter((d) => !d.isPurged && isPartnerApplication(d));
  if (from || to) {
    const fTime = from ? (from.length <= 10 ? kstDayStart(from) : new Date(from)).getTime() : null;
    const tTime = to ? (to.length <= 10 ? kstDayEnd(to) : new Date(to)).getTime() : null;
    docs = docs.filter((d) => { const t = parseTime(d.createdAt); return t !== null && (fTime === null || t >= fTime) && (tTime === null || t <= tTime); });
  }
  if (status && status !== "all") docs = docs.filter((d) => partnerStageOf(d) === status);
  return docs.sort((a, b) => (parseTime(b.createdAt) ?? 0) - (parseTime(a.createdAt) ?? 0));
}

export const consultationsExportRouter = router({
  exportCsv: presidentProcedure
    .use(flagGuard("excel_data_export"))
    .input(z.object({
      from: z.string().optional(), to: z.string().optional(), status: z.string().optional(),
      source: z.string().optional(), includeContact: z.boolean().default(false),
      reason: z.string().min(5, "내보내기 사유를 5자 이상 입력하세요").max(200),
    }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await assertRateLimit(`consultations:export_csv:${actorId}`, { maxRequests: 10, windowMs: 60 * 60 * 1000 });
      const isPartnerOnly = input.source === "partner";
      let docs: any[] = [];
      if (isPartnerOnly) {
        docs = await fetchPartnerDocs(input.from, input.to, input.status);
      } else {
        if (input.status && input.status !== "all") {
          const [sSnap, stSnap] = await Promise.all([fetchConsultations("status", input.status, input.from, input.to), fetchConsultations("leadStage", input.status, input.from, input.to)]);
          const map = new Map<string, any>();
          sSnap.docs.forEach((d: any) => map.set(d.id, { id: d.id, ...d.data() }));
          stSnap.docs.forEach((d: any) => map.set(d.id, { id: d.id, ...d.data() }));
          docs = Array.from(map.values()).sort((a, b) => (parseTime(b.createdAt) ?? 0) - (parseTime(a.createdAt) ?? 0));
        } else {
          docs = (await fetchConsultations(undefined, undefined, input.from, input.to)).docs.map((d: any) => ({ id: d.id, ...d.data() }));
        }
        if (input.from || input.to) docs = docs.filter((d) => parseTime(d.createdAt) !== null);
        docs = docs.filter((d) => !d.isPurged && !isPartnerApplication(d));
      }
      const totalMatched = docs.length, truncated = totalMatched > 1000;
      if (truncated) docs = docs.slice(0, 1000);

      const header = isPartnerOnly
        ? "\uFEFF신청일,지원자명,연락처,희망지역,지원 상태,진행 상태,담당,승인상태,유입 추천코드,발급 추천코드,정산계좌,예금주,우선순위,진행 결과,마케팅동의,동의일,계약 상태,서명일"
        : "\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일";

      let bankMap = new Map<string, any>(), maskedDocMap = new Map<string, any>();
      if (isPartnerOnly) {
        const approvedIds = docs.filter((d) => d.partnerApprovalStatus === "approved").map((d) => d.id);
        if (input.includeContact) bankMap = await getDecryptedBankAccountsForExport(approvedIds);
        else if (approvedIds.length > 0) {
          for (let i = 0; i < approvedIds.length; i += 10) {
            await Promise.all(approvedIds.slice(i, i + 10).map(async (id) => {
              const snap = await firestore.collection("partnerBankAccounts").doc(id).get();
              if (snap.exists) { const data = snap.data(); maskedDocMap.set(id, { bankName: data?.bankName || "", maskedAccount: data?.maskedAccount || (data?.last4 ? `***-${data.last4}` : ""), accountHolder: data?.accountHolder || "" }); }
            }));
          }
        }
      }

      const rows = docs.map((doc) => {
        const createdAt = doc.createdAt ? ymdKst(doc.createdAt) : "";
        const rawName = doc.name || doc.customerName || "", name = (typeof rawName === "string" && rawName.startsWith("enc:v1:")) ? (decryptLeadField(rawName, false) || "") : rawName;
        const rawPhone = doc.phone || "", decPhone = (typeof rawPhone === "string" && rawPhone.startsWith("enc:v1:")) ? (decryptLeadField(rawPhone, false) || "") : rawPhone;
        const phone = input.includeContact ? (decPhone || "") : maskPhoneNumber(decPhone || ""), region = doc.region || doc.city || "", assignee = doc.assigneeName || doc.assignedToName || doc.agentName || "";
        const marketingConsent = doc.marketingConsentAt ? "Y" : "N", consentDate = doc.marketingConsentAt ? kstDateTime(doc.marketingConsentAt) : doc.consentAt ? kstDateTime(doc.consentAt) : "";

        if (isPartnerOnly) {
          const supportStage = PARTNER_STAGE_LABELS[partnerStageOf(doc)] ?? "", progressStatus = partnerLeadStatusLabel(doc.status);
          const approvalKo = doc.partnerApprovalStatus === "approved" ? "승인 완료" : doc.partnerApprovalStatus === "rejected" ? "거절" : doc.partnerApprovalStatus === "pending" ? "승인 대기" : (doc.partnerApprovalStatus || "");
          let bankCell = "", holderCell = "";
          if (doc.partnerApprovalStatus === "approved") {
            const b = input.includeContact ? bankMap.get(doc.id) : maskedDocMap.get(doc.id);
            if (b) { bankCell = `${b.bankName} ${input.includeContact ? b.accountNumber : b.maskedAccount}`; holderCell = b.accountHolder || ""; }
          }
          const c = doc.contract;
          const contractStatusKey: PartnerContractStatus = (c && typeof c === "object" && c.status) ? c.status : "none";
          const contractStatusLabel = PARTNER_CONTRACT_STATUS_LABELS[contractStatusKey] || contractStatusKey;
          const signedDate = (c && typeof c === "object" && c.signedAt) ? kstDateTime(c.signedAt) : "";
          return [escapeCsv(createdAt), escapeCsv(name), escapeCsv(phone), escapeCsv(region), escapeCsv(supportStage), escapeCsv(progressStatus), escapeCsv(assignee), escapeCsv(approvalKo), escapeCsv(doc.referralCode || ""), escapeCsv(doc.issuedReferralCode || ""), escapeCsv(bankCell), escapeCsv(holderCell), escapeCsv(PRIORITY_LABELS[doc.priority] ?? doc.priority ?? ""), escapeCsv(doc.resultType || ""), escapeCsv(marketingConsent), escapeCsv(consentDate), escapeCsv(contractStatusLabel), escapeCsv(signedDate)].join(",");
        }
        return [escapeCsv(createdAt), escapeCsv(name), escapeCsv(phone), escapeCsv(region), escapeCsv(doc.leadStage || doc.status || ""), escapeCsv(assignee), escapeCsv(doc.contractNumber || ""), escapeCsv((doc.submittedToHqAt || doc.hqTransferredAt) ? ymdKst(doc.submittedToHqAt || doc.hqTransferredAt) : ""), escapeCsv((doc.installedAt || doc.installationDate || doc.installScheduledAt) ? ymdKst(doc.installedAt || doc.installationDate || doc.installScheduledAt) : ""), escapeCsv(Number(doc.settlementAmount ?? doc.planJson?.monthlyTotal ?? doc.monthlyTotal ?? 0)), escapeCsv(marketingConsent), escapeCsv(doc.nightConsentAt ? "Y" : "N"), escapeCsv(consentDate)].join(",");
      });

      const csvContent = [header, ...rows].join("\n");
      await createAuditLog({
        actorId, actorEmail: ctx.user?.email ?? null, action: "consultations.export_csv", entityType: "consultation", entityId: null,
        afterJson: { rowCount: rows.length, totalMatched, truncated, reason: input.reason, filters: { from: input.from, to: input.to, status: input.status, source: input.source }, includeContact: input.includeContact, includesBankAccount: isPartnerOnly && input.includeContact && bankMap.size > 0, exportedAt: new Date().toISOString() },
      });
      return { csv: csvContent, csvContent, fileName: isPartnerOnly ? `세컨드잡지원_${ymdKst()}.csv` : `상담기록_${ymdKst()}.csv`, rowCount: rows.length, truncated, totalMatched };
    }),
});
