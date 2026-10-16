import { getVaultConfig } from "./leadVault.js";

export async function purgeLeadBackupCopies(cId: string): Promise<string[]> {
  const failed: string[] = [], encId = encodeURIComponent(cId), nowIso = new Date().toISOString(), cfg = await getVaultConfig();
  if (cfg) {
    const authHeaders = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
    try {
      const pRes = await fetch(`${cfg.url}/rest/v1/lead_vault?id=eq.${encId}`, {
        method: "PATCH", headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ payload_enc: "", phone_hash: null, source_path: "tombstone", deleted_at: nowIso }),
      });
      if (!pRes.ok) failed.push("lead_vault");
      else {
        const list = await pRes.json().catch(() => []);
        if (Array.isArray(list) && list.length === 0) {
          const postRes = await fetch(`${cfg.url}/rest/v1/lead_vault`, {
            method: "POST", headers: { ...authHeaders, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ id: cId, payload_enc: "", phone_hash: null, source_path: "tombstone", deleted_at: nowIso }),
          });
          if (!postRes.ok) failed.push("lead_vault");
        }
      }
    } catch (_e) { failed.push("lead_vault"); }
    for (const [tbl, q] of [["consultation_leads", `id=eq.${encId}`], ["failover_leads", `or=(id.eq.${encId},consultation_id.eq.${encId})`]] as const) {
      try {
        const dRes = await fetch(`${cfg.url}/rest/v1/${tbl}?${q}`, { method: "DELETE", headers: authHeaders });
        if (!dRes.ok) failed.push(tbl);
      } catch (_e) { failed.push(tbl); }
    }
  } else if (process.env["VERCEL_ENV"] === "production") {
    failed.push("supabase:not_configured");
  }
  try {
    const { firestore } = await import("../_core/firestore.js");
    await firestore.collection("degradedLeads").doc(cId).delete();
    const snap = await firestore.collection("degradedLeads").where("consultationId", "==", cId).limit(20).get();
    if (!snap.empty) {
      const batch = firestore.batch();
      for (const d of snap.docs) batch.delete(d.ref);
      await batch.commit();
    }
  } catch (_e) { failed.push("degradedLeads"); }
  return failed;
}
