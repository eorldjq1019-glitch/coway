import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { initialCatalog } from "@/lib/adminCatalog";
import { publicationText as T, toKstIso } from "@/lib/publicationText";
import { LegacyShowroomFold } from "./LegacyShowroomFold";

export function SchedulePublicationForm() {
  const utils = trpc.useUtils();
  const [sceneId, setSceneId] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [local, setLocal] = useState("");
  const orders = trpc.products.sceneOrders.useQuery({ sceneId: sceneId || undefined }, { enabled: !!sceneId, retry: false });

  useEffect(() => {
    const rows = [...(orders.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    setIds(rows.map((r) => r.productId));
  }, [orders.data, sceneId]);

  const create = trpc.adminOps.createScheduledPublication.useMutation({
    onSuccess: () => {
      utils.adminOps.scheduledPublications.invalidate();
      toast.success(T.success);
    },
    onError: (err) => toast.error(err.message || T.fail),
  });

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    setIds(next);
  };
  const nameOf = (id: string) => initialCatalog.products.find((p) => p.id === id)?.name ?? id;
  const submit = () => {
    const publishAt = toKstIso(local);
    if (!publishAt) return toast.error(T.invalidTime);
    create.mutate({ sceneId, productIds: ids, publishAt });
  };

  return (
    <section className="admin-operations-card">
      <strong style={{ fontSize: "14px", color: "var(--admin-text-main)" }}>{T.title}</strong>
      <div style={{ display: "grid", gap: "8px", marginTop: "10px", fontSize: "12px", color: "var(--admin-text-muted)" }}>
        <LegacyShowroomFold>
          <label>
            {T.scene}{" "}
            <select value={sceneId} onChange={(e) => setSceneId(e.target.value)}>
              <option value="">{T.scenePlaceholder}</option>
              {initialCatalog.scenes.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          {sceneId && (
            <div>
              <div>{T.order}</div>
              {!ids.length && <div>{T.empty}</div>}
              {ids.map((id, i) => (
                <div key={id} style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "4px" }}>
                  <span style={{ color: "var(--admin-text-main)" }}>{i + 1}. {nameOf(id)}</span>
                  <Button size="sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>{T.up}</Button>
                  <Button size="sm" variant="ghost" onClick={() => move(i, 1)} disabled={i === ids.length - 1}>{T.down}</Button>
                </div>
              ))}
            </div>
          )}
        </LegacyShowroomFold>
        <label>
          {T.publishAt}{" "}
          <input type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} />
        </label>
        <div>
          <Button size="sm" onClick={submit} disabled={!sceneId || !ids.length || create.isPending}>{T.submit}</Button>
        </div>
      </div>
    </section>
  );
}
