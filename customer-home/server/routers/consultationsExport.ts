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

function kstDateTime(val: any): string {
  if (!val) return "";
  const d = toKstDate(val);
  if (isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${ymdKst(d)} ${time}`;
}


function parseTime(val: any): number | null {
  if (!val) return null;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.getTime();
}

async function fetchConsultations(
  field?: "status" | "leadStage",
  val?: string,
  from?: string,
  to?: string
) {
  let q: any = firestore.collection(CONSULTATIONS);
  if (field && val) {
    q = q.where(field, "==", val);
  }
  if (from) {
    const fromDate = from.length <= 10 ? kstDayStart(from) : new Date(from);
    if (!isNaN(fromDate.getTime())) {
      q = q.where("createdAt", ">=", Timestamp.fromDate(fromDate));
    }
  }
  if (to) {
    const toTime = (to.length <= 10 ? kstDayEnd(to) : new Date(to)).getTime();
    if (!isNaN(toTime)) {
      q = q.where("createdAt", "<=", Timestamp.fromDate(new Date(toTime)));
    }
  }
  return await q.orderBy("createdAt", "desc").limit(1001).get();
}

export const consultationsExportRouter = router({
  exportCsv: presidentProcedure
    .use(flagGuard("excel_data_export"))
    .input(
      z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        status: z.string().optional(),
        source: z.string().optional(),
        includeContact: z.boolean().default(false),
        reason: z.string().min(5, "내보내기 사유를 5자 이상 입력하세요").max(200),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await assertRateLimit(`consultations:export_csv:${actorId}`, {
        maxRequests: 10,
        windowMs: 60 * 60 * 1000,
      });

      const hasDateFilter = Boolean(input.from || input.to);
      let docs: any[] = [];

      if (input.status && input.status !== "all") {
        const [statusSnap, stageSnap] = await Promise.all([
          fetchConsultations("status", input.status, input.from, input.to),
          fetchConsultations("leadStage", input.status, input.from, input.to),
        ]);
        const map = new Map<string, any>();
        statusSnap.docs.forEach((d: any) => map.set(d.id, { id: d.id, ...d.data() }));
        stageSnap.docs.forEach((d: any) => map.set(d.id, { id: d.id, ...d.data() }));
        docs = Array.from(map.values()).sort((a, b) => (parseTime(b.createdAt) ?? 0) - (parseTime(a.createdAt) ?? 0));
      } else {
        const snap = await fetchConsultations(undefined, undefined, input.from, input.to);
        docs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      }

      if (hasDateFilter) {
        docs = docs.filter((d) => parseTime(d.createdAt) !== null);
      }
      const isPartnerOnly = input.source === "partner";
      docs = docs.filter((d) => !d.isPurged && (isPartnerOnly ? isPartnerApplication(d) : !isPartnerApplication(d)));

      const totalMatched = docs.length;
      const truncated = totalMatched > 1000;
      if (truncated) {
        docs = docs.slice(0, 1000);
      }

      // UTF-8 BOM (\uFEFF) + Header (주민등록번호 열은 절대 포함하지 않음)
      const header = isPartnerOnly
        ? "\uFEFF접수일,고객명,연락처,지역,상태,담당,승인상태,발급추천코드,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일"
        : "\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일";

      const rows = docs.map((doc) => {
        const createdAt = doc.createdAt ? ymdKst(doc.createdAt) : "";
        const rawName = doc.name || doc.customerName || "";
        const name = (typeof rawName === "string" && rawName.startsWith("enc:v1:")) ? (decryptLeadField(rawName, false) || "") : rawName;
        const rawPhone = doc.phone || "";
        const decPhone = (typeof rawPhone === "string" && rawPhone.startsWith("enc:v1:")) ? (decryptLeadField(rawPhone, false) || "") : rawPhone;
        const phone = input.includeContact ? (decPhone || "") : maskPhoneNumber(decPhone || "");
        const region = doc.region || doc.city || "";
        const status = doc.leadStage || doc.status || "";
        const assignee = doc.assigneeName || doc.assignedToName || doc.agentName || "";
        const approvalKo = doc.partnerApprovalStatus === "approved" ? "승인 완료" : doc.partnerApprovalStatus === "rejected" ? "거절" : doc.partnerApprovalStatus === "pending" ? "승인 대기" : (doc.partnerApprovalStatus || "");
        const issuedCode = doc.issuedReferralCode || doc.referralCode || "";
        const contractNumber = doc.contractNumber || "";
        const hqDate = (doc.submittedToHqAt || doc.hqTransferredAt) ? ymdKst(doc.submittedToHqAt || doc.hqTransferredAt) : "";
        const installDate = (doc.installedAt || doc.installationDate || doc.installScheduledAt) ? ymdKst(doc.installedAt || doc.installationDate || doc.installScheduledAt) : "";
        const settlement = Number(doc.settlementAmount ?? doc.planJson?.monthlyTotal ?? doc.monthlyTotal ?? 0);
        const marketingConsent = doc.marketingConsentAt ? "Y" : "N";
        const nightConsent = doc.nightConsentAt ? "Y" : "N";
        const consentDate = doc.marketingConsentAt ? kstDateTime(doc.marketingConsentAt) : (doc.consentAt ? kstDateTime(doc.consentAt) : "");

        const cols = [
          escapeCsv(createdAt),
          escapeCsv(name),
          escapeCsv(phone),
          escapeCsv(region),
          escapeCsv(status),
          escapeCsv(assignee),
        ];
        if (isPartnerOnly) {
          cols.push(escapeCsv(approvalKo), escapeCsv(issuedCode));
        }
        cols.push(
          escapeCsv(contractNumber),
          escapeCsv(hqDate),
          escapeCsv(installDate),
          escapeCsv(settlement),
          escapeCsv(marketingConsent),
          escapeCsv(nightConsent),
          escapeCsv(consentDate)
        );
        return cols.join(",");
      });

      const csvContent = [header, ...rows].join("\n");
      const fileName = isPartnerOnly ? `세컨드잡지원_${ymdKst()}.csv` : `상담기록_${ymdKst()}.csv`;

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultations.export_csv",
        entityType: "consultation",
        entityId: null,
        afterJson: {
          rowCount: rows.length,
          totalMatched,
          truncated,
          reason: input.reason,
          filters: { from: input.from, to: input.to, status: input.status },
          includeContact: input.includeContact,
          exportedAt: new Date().toISOString(),
        },
      });

      return {
        csv: csvContent,
        csvContent,
        fileName,
        rowCount: rows.length,
        truncated,
        totalMatched,
      };
    }),
});
