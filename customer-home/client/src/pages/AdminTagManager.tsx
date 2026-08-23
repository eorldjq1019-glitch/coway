import { useState } from "react";
import { toast } from "sonner";
import { Plus, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import "./AdminTagManager.css";

function TagsContent() {
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const utils = trpc.useUtils();
  const tags = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const create = trpc.adminOps.createTag.useMutation({ onSuccess: () => { setLabel(""); setSlug(""); utils.adminOps.tags.invalidate(); }, onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  const update = trpc.adminOps.updateTag.useMutation({ onSuccess: () => utils.adminOps.tags.invalidate(), onError: (error) => toast.error(error.message || "요청에 실패했습니다. 잠시 후 다시 시도해 주세요.") });
  return <AdminShell eyebrow="GOVERNANCE" title="태그 사전"><section className="admin-tags-page"><header className="admin-tags-header"><div><span className="admin-section-label">CONTROLLED VOCABULARY</span><h1>태그 관리</h1><p>제품 분류와 통계 분석에 사용하는 운영 태그를 중앙에서 관리합니다.</p></div><Tags size={28} /></header><section className="admin-tags-create"><div><strong>새 태그 등록</strong><small>제품과 분석 필터에서 재사용할 이름을 정의합니다.</small></div><Input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="표시 이름" aria-label="태그 표시 이름" /><Input value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="고유 키 예: family-care" aria-label="태그 고유 키" /><Button onClick={() => create.mutate({ label, slug })} disabled={!label.trim() || !slug.trim() || create.isPending}><Plus size={15} /> 등록</Button></section><section className="admin-tags-list">{tags.data?.length ? tags.data.map((tag) => <div className="admin-tag-row" key={tag.id}><span className="admin-tag-chip">{tag.label}</span><code>{tag.slug}</code><span className="admin-tag-state">{tag.active ? "활성" : "비활성"}</span><Button variant="outline" size="sm" onClick={() => update.mutate({ id: tag.id, active: tag.active ? 0 : 1 })}>{tag.active ? "비활성화" : "활성화"}</Button></div>) : <div className="admin-tags-empty">등록된 태그가 없습니다. 첫 운영 태그를 등록해 보세요.</div>}</section></section></AdminShell>;
}
export default function AdminTagManager() { return <AdminProtected><TagsContent /></AdminProtected>; }
