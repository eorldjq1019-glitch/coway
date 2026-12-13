/**
 * 구글시트 업로드(유입 인원 일괄 추가) — Firestore 읽기·쓰기만 담당.
 * 권한·지점 판정은 procedures/leadImport.ts 에서 끝낸 뒤 호출한다.
 */
import { firestore } from "../_core/firestore.js";
import { consultationDoc, activitiesOf } from "./collections.js";
import { encryptLeadField } from "./leadCrypto.js";
import { LEAD_IMPORT_SOURCE_LABELS, type LeadImportRow, type LeadImportSource } from "../../shared/leadImport.js";

export const LEAD_IMPORTS = "leadImports" as const;
const IN_CHUNK = 30; // Firestore "in" 연산자 최대 원소 수
const WRITE_CHUNK = 200; // 리드 1건 = 쓰기 2개(상담 문서 + 활동) → 배치 500 한도 안

export const leadImportDoc = (requestId: string) => firestore.collection(LEAD_IMPORTS).doc(requestId);

/** 이미 등록된 연락처 해시(지점 무관). 다른 지점 건은 개수만 알리고 내용은 돌려주지 않는다. */
export async function findExistingPhoneHashes(hashes: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  const unique = Array.from(new Set(hashes));
  for (let i = 0; i < unique.length; i += IN_CHUNK) {
    const chunk = unique.slice(i, i + IN_CHUNK);
    const snap = await firestore.collection("consultationRequests").where("phoneHash", "in", chunk).limit(IN_CHUNK * 10).get();
    for (const d of snap.docs) {
      const h = d.data()?.phoneHash;
      if (typeof h === "string") found.add(h);
    }
  }
  return found;
}

export type ImportWriteContext = {
  source: LeadImportSource;
  requestId: string;
  branchId: string | null;
  actorId: string;
  actorName: string;
  now: Date;
  slaDueAt: Date;
};

function activityNote(row: LeadImportRow, source: LeadImportSource): string {
  const parts = [`[구글시트 업로드 · ${LEAD_IMPORT_SOURCE_LABELS[source]}] 시트 ${row.rowNo}행`];
  if (row.receivedAt) parts.push(`유입 일시 ${row.receivedAt}`);
  if (row.campaign) parts.push(`광고 ${row.campaign}`);
  if (row.product) parts.push(`관심 제품 ${row.product}`);
  if (row.region) parts.push(`지역 ${row.region}`);
  if (row.note) parts.push(`내용: ${row.note}`);
  return parts.join(" / ").slice(0, 2400);
}

/** 새 리드를 200건씩 배치로 쓴다. 돌려주는 값은 만든 문서 id 목록. */
export async function writeImportedLeads(rows: Array<LeadImportRow & { phoneHash: string }>, ctx: ImportWriteContext): Promise<string[]> {
  const { Timestamp } = await import("firebase-admin/firestore");
  const created: string[] = [];
  for (let i = 0; i < rows.length; i += WRITE_CHUNK) {
    const batch = firestore.batch();
    for (const row of rows.slice(i, i + WRITE_CHUNK)) {
      const docId = `sheet-${crypto.randomUUID()}`;
      batch.create(consultationDoc(docId), {
        name: encryptLeadField(row.name),
        customerName: encryptLeadField(row.name),
        phone: encryptLeadField(row.phone),
        phoneHash: row.phoneHash,
        referralCode: null,
        referralTrack: null,
        status: "new",
        leadStage: "new",
        priority: "normal",
        slaDueAt: Timestamp.fromDate(ctx.slaDueAt),
        source: ctx.source,
        inboundChannel: ctx.source,
        origin: "sheet_import",
        utmSource: ctx.source === "meta_sheet" ? "meta" : "kakao",
        utmCampaign: row.campaign ?? null,
        branchId: ctx.branchId,
        assigneeId: null,
        assigneeName: null,
        preferredAt: ctx.now,
        planJson: { productId: null, productName: row.product ?? `${LEAD_IMPORT_SOURCE_LABELS[ctx.source]} 유입`, monthlyTotal: 0 },
        importBatchId: ctx.requestId,
        sheetRowNo: row.rowNo,
        sheetReceivedAt: row.receivedAt ? Timestamp.fromDate(new Date(row.receivedAt)) : null,
        idempotencyKey: docId,
        createdAt: Timestamp.fromDate(ctx.now),
        updatedAt: Timestamp.fromDate(ctx.now),
      });
      batch.create(activitiesOf(docId).doc("created"), {
        consultationId: docId,
        type: "created",
        actorId: ctx.actorId,
        actorName: ctx.actorName,
        note: activityNote(row, ctx.source),
        createdAt: Timestamp.fromDate(ctx.now),
      });
      created.push(docId);
    }
    await batch.commit();
  }
  return created;
}
