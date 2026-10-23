import { useState, useMemo } from "react";
import { Network, PlusCircle, Edit2, Check, X, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import { BRANCH_TIERS, TIER_LABELS, toBranch, buildBranchTree, isValidParent, unitDisplayName, type Branch, type BranchTier, type BranchTreeNode } from "@shared/branchTypes";
import "./AdminBranchManager.css";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { STAFF_TEXT } from "@/lib/staffText";
const EMPTY_STYLE = { textAlign: "center", padding: "24px", color: "var(--admin-text-muted)", fontSize: "var(--admin-fs-xs)" } as const;

function flattenTree(nodes: BranchTreeNode[], depth = 0): Array<{ branch: Branch; depth: number }> {
  const result: Array<{ branch: Branch; depth: number }> = [];
  for (const n of nodes) {
    result.push({ branch: n, depth: Math.min(depth, 2) });
    if (n.children?.length) result.push(...flattenTree(n.children, depth + 1));
  }
  return result;
}

export function AdminBranchManager() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [tier, setTier] = useState<BranchTier>("branch");
  const [parentId, setParentId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editParentId, setEditParentId] = useState("");

  const unitsQuery = trpc.adminOps.organizationUnits.useQuery();
  const rawUnits = unitsQuery.data ?? [];
  const branches = useMemo(() => rawUnits.map((u) => toBranch(u)), [rawUnits]);
  const flatTree = useMemo(() => flattenTree(buildBranchTree(branches)), [branches]);

  const utils = trpc.useUtils();

  const createMutation = trpc.adminOps.createOrganizationUnit.useMutation({
    onSuccess: () => {
      toast.success("조직이 등록되었습니다.");
      setName(""); setCode(""); setParentId("");
      utils.adminOps.organizationUnits.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.adminOps.updateOrganizationUnit.useMutation({
    onSuccess: () => {
      toast.success("수정되었습니다.");
      setEditingId(null);
      utils.adminOps.organizationUnits.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.adminOps.deleteOrganizationUnit.useMutation({
    onSuccess: () => {
      toast.success("조직이 삭제되었습니다.");
      utils.adminOps.organizationUnits.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleDelete = (b: Branch) => {
    if (!window.confirm(`"${b.name}" 조직을 삭제합니다. 되돌릴 수 없습니다.`)) return;
    deleteMutation.mutate({ id: b.id });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return toast.error("이름과 코드를 입력하세요.");
    createMutation.mutate({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      unitType: tier === "agency" ? "partner" : tier,
      parentId: parentId || null,
    });
  };

  const startEdit = (b: Branch) => {
    setEditingId(b.id);
    setEditName(b.name);
    setEditCode(b.code || "");
    setEditParentId(b.parentId ?? "");
  };

  const saveEdit = (b: Branch) => {
    const nextParent = editParentId || null;
    if (!isValidParent(branches, b.id, nextParent)) {
      return toast.error("상위 조직을 순환 참조할 수 없습니다.");
    }
    const trimmedCode = editCode.trim().toUpperCase();
    if (trimmedCode.length < 2 || trimmedCode.length > 24) {
      return toast.error("고유 코드는 2~24자여야 합니다.");
    }
    updateMutation.mutate({ id: b.id, name: editName.trim(), code: trimmedCode, parentId: nextParent });
  };

  return (
    <AdminShell eyebrow="ORGANIZATION" title="지점·조직도 관리">
      <div className="branch-manager-screen">
        <div className="branch-manager-grid">
          <div className="branch-card">
            <div className="branch-card-header">
              <PlusCircle size={16} color="var(--admin-accent)" />
              <h2>신규 조직 등록</h2>
            </div>
            <form className="branch-form" onSubmit={handleAdd}>
              <div className="branch-input-group">
                <label>조직 계층</label>
                <select value={tier} onChange={(e) => setTier(e.target.value as BranchTier)}>
                  {BRANCH_TIERS.map((t) => <option key={t} value={t}>{TIER_LABELS[t]}</option>)}
                </select>
              </div>
              <div className="branch-input-group">
                <label>조직명 *</label>
                <input placeholder="예: 강남지점" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              </div>
              <div className="branch-input-group">
                <label>고유 코드 (2~24자) *</label>
                <input placeholder="예: BR_GN" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={24} />
              </div>
              <div className="branch-input-group">
                <label>상위 조직 (선택)</label>
                <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">(최상위 / 없음)</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>[{TIER_LABELS[b.tier]}] {unitDisplayName(b)}</option>)}
                </select>
              </div>
              <button type="submit" className="branch-btn-primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? "등록 중..." : "조직 등록"}
              </button>
            </form>
          </div>

          <div className="branch-card">
            <div className="branch-card-header" style={{ justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Network size={16} color="var(--admin-accent-text)" />
                <h2>조직 계층 구조</h2>
                <span>({branches.length}개 조직)</span>
              </div>
              <button className="branch-btn-subtle" onClick={() => unitsQuery.refetch()}><RefreshCw size={12} /></button>
            </div>
            <div className="branch-tree-list">
              {flatTree.map(({ branch: b, depth }) => (
                <div key={b.id} className={`branch-tree-node depth-${depth}`}>
                  <div className="branch-node-header">
                    <div className="branch-node-left">
                      <span className="branch-tier-pill">{TIER_LABELS[b.tier]}</span>
                      <span className="branch-node-title">{unitDisplayName(b)}</span>
                      <span className="branch-node-code">[{b.code}]</span>
                    </div>
                    <div className="branch-node-right">
                      <button
                        className={`branch-status-badge ${b.active ? "active" : "inactive"}`}
                        onClick={() => updateMutation.mutate({ id: b.id, active: !b.active })}
                      >
                        {b.active ? "활성" : "비활성"}
                      </button>
                      <button className="branch-btn-subtle" onClick={() => startEdit(b)} title="수정"><Edit2 size={12} /></button>
                      {b.tier !== "headquarters" && (
                        <button className="branch-btn-subtle" onClick={() => handleDelete(b)} disabled={deleteMutation.isPending} title="삭제"><Trash2 size={12} /></button>
                      )}
                    </div>
                  </div>
                  {editingId === b.id && (
                    <div className="branch-edit-box">
                      <div className="branch-edit-row">
                        <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="조직명" />
                        <input value={editCode} onChange={(e) => setEditCode(e.target.value.toUpperCase())} placeholder="CODE" maxLength={24} style={{ width: "95px" }} />
                        <select value={editParentId} onChange={(e) => setEditParentId(e.target.value)}>
                          <option value="">(최상위 / 없음)</option>
                          {branches.filter((p) => isValidParent(branches, b.id, p.id)).map((p) => (
                            <option key={p.id} value={p.id}>[{TIER_LABELS[p.tier]}] {unitDisplayName(p)}</option>
                          ))}
                        </select>
                        <button className="branch-btn-primary" onClick={() => saveEdit(b)} disabled={updateMutation.isPending}><Check size={12} /></button>
                        <button className="branch-btn-subtle" onClick={() => setEditingId(null)} disabled={updateMutation.isPending}><X size={12} /></button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {unitsQuery.isLoading && <div style={EMPTY_STYLE}>{STAFF_TEXT.loading}</div>}
              {unitsQuery.isError && <div style={EMPTY_STYLE}>{ADMIN_STATE_TEXT.loadFailTitle} <button className="branch-btn-subtle" onClick={() => unitsQuery.refetch()}>{ADMIN_STATE_TEXT.retry}</button></div>}
              {!unitsQuery.isLoading && !unitsQuery.isError && !flatTree.length && (
                <div style={EMPTY_STYLE}>
                  등록된 조직이 없습니다. 왼쪽에서 새 조직을 추가하세요.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export default AdminBranchManager;
