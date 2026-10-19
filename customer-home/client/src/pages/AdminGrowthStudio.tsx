import { useState } from "react";
import { toast } from "sonner";
import { FlaskConical, Layers3, Plus, Sparkles, Tag, Check, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import AdminShell from "./AdminShell";
import "./AdminGrowthStudio.css";
import { GROWTH_TEXT } from "@/lib/growthText";

export default function AdminGrowthStudio() {
  const [active, setActive] = useState<"promotion" | "compatibility">("promotion");
  const promotions = trpc.adminOps.promotionRules.useQuery(undefined, { retry: false });
  const rules = trpc.adminOps.adminCompatibilityRules.useQuery(undefined, { retry: false });
  const funnel = trpc.adminOps.conversionFunnel.useQuery({ period: "week" }, { retry: false });

  return (
    <AdminShell eyebrow="GROWTH CONTROL" title="성장 운영 스튜디오">
      <main className="growth-page">
        <header className="growth-hero">
          <div>
            <h1>패키지 프로모션 & 결합 혜택 운영</h1>
            <p>정수기·공기청정기 동시 렌탈 묶음 혜택과 결합 추천 룰을 설정합니다.</p>
          </div>
          <Sparkles size={28} color="var(--admin-accent-text)" />
        </header>

        <section className="growth-funnel">
          <div><span>실시간 전환 퍼널</span><small>탐색부터 계약까지 4단계 실시간 추적</small></div>
          <ol>
            <li><span>제품 상세 조회</span><b>{funnel.data?.markerClicks ?? 0}</b></li>
            <li><span>플랜 저장</span><b>{funnel.data?.savedPlans ?? 0}</b></li>
            <li><span>상담 접수</span><b>{funnel.data?.consultations ?? 0}</b></li>
            <li><span>계약 체결</span><b>{funnel.data?.won ?? 0}</b></li>
          </ol>
        </section>

        <nav className="growth-tabs">
          <button className={active === "promotion" ? "is-active" : ""} onClick={() => setActive("promotion")}><Tag size={15} /> 묶음 프로모션</button>
          <button className={active === "compatibility" ? "is-active" : ""} onClick={() => setActive("compatibility")}><Layers3 size={15} /> 결합 추천 룰</button>
        </nav>

        {active === "promotion" && <PromotionPanel data={promotions.data ?? []} onRefetch={() => promotions.refetch()} />}
        {active === "compatibility" && <CompatibilityPanel data={rules.data ?? []} onRefetch={() => rules.refetch()} />}
      </main>
    </AdminShell>
  );
}

function PromotionPanel({ data, onRefetch }: { data: any[]; onRefetch: () => void }) {
  const [name, setName] = useState("");
  const [benefit, setBenefit] = useState("동시 렌탈 시 월 10% 추가 할인");
  const [selected, setSelected] = useState<string[]>([]);
  const allProducts = trpc.products.adminList.useQuery(undefined, { retry: false }).data ?? [];
  const setProducts = trpc.growthRules.setPromotionProducts.useMutation({ onSuccess: () => onRefetch() });
  const setStatus = trpc.growthRules.setPromotionStatus.useMutation({
    onSuccess: () => onRefetch(),
    onError: (err) => toast.error(err.message || "변경 실패."),
  });
  const create = trpc.adminOps.createPromotionRule.useMutation({
    onSuccess: async (res) => {
      if (selected.length > 0) await setProducts.mutateAsync({ id: res.id, productIds: selected }).catch(() => toast.error("대상 제품 저장 실패."));
      setName(""); setSelected([]); onRefetch(); toast.success("프로모션 룰이 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "등록 실패."),
  });

  return (
    <section className="growth-grid">
      <form className="growth-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate({ name: name.trim(), conditionsJson: { minProductCount: 2 }, benefitJson: { message: benefit, type: "benefit_message" } }); }}>
        <div><strong>새 묶음 프로모션 등록</strong><small>{GROWTH_TEXT.promoDesc}</small></div>
        <label>프로모션명<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 우리집 케어 번들 10% 할인" /></label>
        <label>고객 혜택 안내 문구<Input value={benefit} onChange={(e) => setBenefit(e.target.value)} /></label>
        <div style={{ margin: "8px 0" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-muted)" }}>{GROWTH_TEXT.promoProducts} ({selected.length}개)</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
            {allProducts.map((p) => {
              const on = selected.includes(p.id);
              return (
                <button type="button" key={p.id} onClick={() => setSelected((prev) => on ? prev.filter((x) => x !== p.id) : [...prev, p.id])} style={{ padding: "4px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, border: on ? "1px solid var(--admin-accent-text)" : "1px solid var(--admin-card-border)", background: on ? "var(--admin-accent-text)" : "var(--admin-card)", color: on ? "#fff" : "var(--admin-text-main)", cursor: "pointer" }}>{p.name}</button>
              );
            })}
          </div>
        </div>
        <Button type="submit" disabled={create.isPending}><Plus size={14} className="mr-1" /> 프로모션 생성</Button>
      </form>
      <div className="growth-list">
        {data.map((item) => (
          <article key={item.id}>
            <div><Tag size={15} /><span><b>{item.name}</b><small>{item.benefitJson?.message || "혜택 적용 중"}</small></span></div>
            <span>
              <em className={`status-${item.status}`}>{GROWTH_TEXT.status[item.status] ?? item.status}</em>
              <Button type="button" size="sm" variant="outline" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: item.id, status: item.status === "active" ? "paused" : "active" })}>{item.status === "active" ? GROWTH_TEXT.turnOff : GROWTH_TEXT.turnOn}</Button>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}

function CompatibilityPanel({ data, onRefetch }: { data: any[]; onRefetch: () => void }) {
  const [name, setName] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [message, setMessage] = useState("함께 설치하면 공간 케어 효과가 극대화됩니다.");
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const allProducts = productsQuery.data ?? [];
  const nameOf = (id: string) => allProducts.find((p) => p.id === id)?.name ?? id;
  const toggle = trpc.growthRules.setCompatibilityActive.useMutation({
    onSuccess: () => onRefetch(),
    onError: (err) => toast.error(err.message || "변경 실패."),
  });

  const create = trpc.adminOps.createCompatibilityRule.useMutation({
    onSuccess: () => { setName(""); setSelectedProductIds([]); onRefetch(); toast.success("결합 추천 룰이 생성되었습니다."); },
    onError: (err) => toast.error(err.message || "생성 실패."),
  });

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  };

  return (
    <section className="growth-grid">
      <form className="growth-form" onSubmit={(e) => { e.preventDefault(); if (name.trim() && selectedProductIds.length >= 2) create.mutate({ name: name.trim(), ruleType: "recommended", productIds: selectedProductIds, message: message.trim() }); }}>
        <div><strong>새 결합 추천 룰 (마우스로 제품 선택)</strong><small>함께 추천할 제품을 클릭하여 선택하세요.</small></div>
        <label>규칙명<Input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 주방 & 거실 풀케어 패키지" /></label>
        <div style={{ margin: "8px 0" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-muted)" }}>결합 대상 제품 선택 ({selectedProductIds.length}개 선택됨)</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
            {allProducts.map((p) => {
              const isSelected = selectedProductIds.includes(p.id);
              return (
                <button type="button" key={p.id} onClick={() => toggleProduct(p.id)} style={{ padding: "4px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, border: isSelected ? "1px solid var(--admin-accent-text)" : "1px solid var(--admin-card-border)", background: isSelected ? "var(--admin-accent-text)" : "var(--admin-card)", color: isSelected ? "#fff" : "var(--admin-text-main)", cursor: "pointer" }}>
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
        <label>추천 안내 문구<Input value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <Button type="submit" disabled={create.isPending || selectedProductIds.length < 2}><Plus size={14} className="mr-1" /> 결합 룰 추가</Button>
      </form>
      <div className="growth-list">
        {data.map((item) => (
          <article key={item.id}>
            <div><Layers3 size={15} /><span><b>{item.name}</b><small>{item.productIds?.map(nameOf).join(" + ")}</small><small>{item.message}</small></span></div>
            <Button type="button" size="sm" variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: item.id, active: !item.active })}>{item.active ? GROWTH_TEXT.turnOff : GROWTH_TEXT.turnOn}</Button>
          </article>
        ))}
      </div>
    </section>
  );
}
