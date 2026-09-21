import { useEffect, useState } from "react";
import { ExternalLink, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import "./AdminPartnerStyles.css";

const CATEGORIES = [
  "정수기", "공기청정기", "비데", "연수기", "매트리스",
  "의류청정기", "전기레인지", "안마의자", "가습기", "제습기",
  "에어컨", "음식물처리기", "원바디", "안마베드", "침대프레임",
];

export function AdminPartnerSiteSettingsContent() {
  const settings = trpc.partnerAdmin.settings.useQuery();
  const utils = trpc.useUtils();
  const [kakaoChannelUrl, setKakaoChannelUrl] = useState("");
  const [messagingProvider, setMessagingProvider] = useState<any>("unconfigured");
  const [heroTopEarning, setHeroTopEarning] = useState("");
  const [heroAvgEarning, setHeroAvgEarning] = useState("");
  const [heroOfficeWorkerAvg, setHeroOfficeWorkerAvg] = useState("");
  const [commissionPerUnit, setCommissionPerUnit] = useState("");
  const [commissionAsOf, setCommissionAsOf] = useState(new Date().toISOString().slice(0, 7));
  const [byCategory, setByCategory] = useState<Record<string, string>>({});
  const [selfRentalAllowed, setSelfRentalAllowed] = useState(true);
  const [supportMaxAmount, setSupportMaxAmount] = useState("");
  const [supportCondition, setSupportCondition] = useState("");
  const [claimsAsOf, setClaimsAsOf] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");

  useEffect(() => {
    if (settings.data) {
      const d = settings.data as any;
      setKakaoChannelUrl(d.kakaoChannelUrl ?? "");
      setMessagingProvider(d.messagingProvider ?? "unconfigured");
      setHeroTopEarning(d.heroTopEarning ?? "");
      setHeroAvgEarning(d.heroAvgEarning ?? "");
      setHeroOfficeWorkerAvg(d.heroOfficeWorkerAvg ?? "");
      setSelfRentalAllowed(d.selfRentalAllowed ?? d.recruitingClaims?.selfRentalAllowed ?? true);
      if (d.commission) {
        setCommissionPerUnit(d.commission.perUnitKrw != null ? String(d.commission.perUnitKrw) : "");
        setCommissionAsOf(d.commission.asOf || new Date().toISOString().slice(0, 7));
        const m: Record<string, string> = {};
        for (const [k, v] of Object.entries(d.commission.byCategory || {})) m[k] = String(v);
        setByCategory(m);
      }
      if (d.recruitingClaims) {
        setSupportMaxAmount(d.recruitingClaims.supportMaxAmount != null ? String(d.recruitingClaims.supportMaxAmount) : "");
        setSupportCondition(d.recruitingClaims.supportCondition ?? "");
        setClaimsAsOf(d.recruitingClaims.asOf ?? "");
        setEvidenceNote(d.recruitingClaims.evidenceNote ?? "");
      }
    }
  }, [settings.data]);

  const save = trpc.partnerAdmin.updateSettings.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.settings.invalidate();
      toast.success("운영 설정을 저장했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSave = () => {
    const catMap: Record<string, number> = {};
    for (const [k, v] of Object.entries(byCategory)) {
      if (v.trim() && !isNaN(Number(v))) catMap[k] = Number(v);
    }
    const commission = {
      perUnitKrw: commissionPerUnit ? Number(commissionPerUnit) : null,
      byCategory: catMap,
      withholdingRate: 0.033,
      asOf: commissionAsOf || new Date().toISOString().slice(0, 7),
    };
    const recruitingClaims = {
      supportMaxAmount: supportMaxAmount ? Number(supportMaxAmount) : null,
      supportCondition,
      asOf: claimsAsOf,
      evidenceNote,
      selfRentalAllowed,
    };
    save.mutate({
      kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
      selfRentalAllowed, commission, recruitingClaims, evidenceNote,
    });
  };

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <p>CHANNEL SETTINGS</p>
          <h1>파트너스 사이트 설정</h1>
          <span>공개 파트너스 페이지의 채널, 히어로 수익 수치 및 수수료 정책을 설정합니다.</span>
        </div>
        <Settings2 size={26} style={{ color: "var(--admin-accent-text)" }} />
      </div>

      {settings.isLoading && !settings.data ? (
        <ExperienceState kind="loading" title="운영 설정을 불러오고 있어요." description="설정 정보를 확인하는 중입니다." />
      ) : settings.isError ? (
        <ExperienceState kind="error" title="운영 설정을 불러오지 못했어요." description="네트워크 상태를 확인해 주세요." actionLabel="다시 시도" onAction={() => settings.refetch()} />
      ) : (
        <>
          <section className="partner-section">
            <h2>상담 채널 및 메시지 제공자</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                카카오 채널 URL
                <input type="text" value={kakaoChannelUrl} onChange={(e) => setKakaoChannelUrl(e.target.value)} placeholder="https://pf.kakao.com/..." style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px" }} />
              </label>
              <label style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                자동 발송 제공자
                <select value={messagingProvider} onChange={(e) => setMessagingProvider(e.target.value)} style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}>
                  <option value="unconfigured">연결 전 (발송 준비만)</option>
                  <option value="solapi">Solapi</option>
                  <option value="aligo">알리고</option>
                  <option value="twilio">Twilio</option>
                  <option value="webhook">자체 웹훅</option>
                </select>
              </label>
            </div>
          </section>

          <section className="partner-section">
            <h2>히어로 수익 수치 및 단정 문구 근거 (recruitingClaims)</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.6rem", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem" }}>최고 수익: <input type="text" value={heroTopEarning} onChange={(e) => setHeroTopEarning(e.target.value)} placeholder="https://pf.kakao.com/..." style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>월 평균: <input type="text" value={heroAvgEarning} onChange={(e) => setHeroAvgEarning(e.target.value)} placeholder="월평균 수익" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>직장인 평균: <input type="text" value={heroOfficeWorkerAvg} onChange={(e) => setHeroOfficeWorkerAvg(e.target.value)} placeholder="직장인 평균" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.6rem", marginTop: "0.6rem" }}>
              <label style={{ fontSize: "0.85rem" }}>지원금 최대액: <input type="number" value={supportMaxAmount} onChange={(e) => setSupportMaxAmount(e.target.value)} placeholder="300000" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>지원 조건: <input type="text" value={supportCondition} onChange={(e) => setSupportCondition(e.target.value)} placeholder="첫 달 3건 이상" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>공지 기준월: <input type="text" value={claimsAsOf} onChange={(e) => setClaimsAsOf(e.target.value)} placeholder="2026-09" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
            </div>
            <label style={{ fontSize: "0.85rem", display: "block", marginTop: "0.6rem" }}>
              단정 문구 근거 (evidenceNote - 비어있으면 히어로 소득 미노출):
              <input type="text" value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} placeholder="2026년 2분기 파트너스 정산 실적 기준" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} />
            </label>
          </section>

          <section className="partner-section">
            <h2>수수료 단가 및 정책 (commission)</h2>
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem" }}>기본 단가(원): <input type="number" value={commissionPerUnit} onChange={(e) => setCommissionPerUnit(e.target.value)} placeholder="180000" style={{ padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>기준월: <input type="month" value={commissionAsOf} onChange={(e) => setCommissionAsOf(e.target.value)} style={{ padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <span style={{ fontSize: "0.85rem", color: "var(--admin-text-muted)" }}>원천징수율: <strong>3.3%</strong> (고정)</span>
              <label style={{ fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.3rem", cursor: "pointer" }}>
                <input type="checkbox" checked={selfRentalAllowed} onChange={(e) => setSelfRentalAllowed(e.target.checked)} />
                selfRentalAllowed (본인 렌탈 수수료 허용)
              </label>
            </div>
            <div style={{ marginTop: "0.8rem" }}>
              <p style={{ fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.4rem", color: "var(--admin-text-main)" }}>제품군별 단가 15종 (byCategory, 빈칸=기본 단가):</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "0.4rem" }}>
                {CATEGORIES.map((cat) => (
                  <div key={cat} style={{ fontSize: "0.75rem", border: "1px solid var(--admin-card-border)", padding: "0.3rem", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}>
                    <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cat}</div>
                    <input type="number" value={byCategory[cat] ?? ""} onChange={(e) => setByCategory({ ...byCategory, [cat]: e.target.value })} placeholder="기본" style={{ width: "100%", padding: "0.2rem 0.3rem", fontSize: "0.75rem", border: "1px solid var(--admin-card-border)", borderRadius: "2px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} />
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button type="button" className="partner-btn-outline" style={{ background: "var(--admin-accent-text)", color: "#fff", border: "none", padding: "0.6rem 1.2rem", fontWeight: 600, borderRadius: "6px" }} onClick={handleSave} disabled={save.isPending}>
              <Save size={16} /> {save.isPending ? "저장 중..." : "전체 설정 저장"}
            </button>
            {kakaoChannelUrl && (
              <a href={kakaoChannelUrl} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.85rem", color: "var(--admin-accent-text)" }}>
                <ExternalLink size={14} /> 채널 확인
              </a>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function AdminPartnerSiteSettingsPage() {
  return (
    <AdminShell eyebrow="PARTNERS" title="파트너스 사이트 설정">
      <AdminPartnerSiteSettingsContent />
    </AdminShell>
  );
}

export { AdminPartnerSiteSettingsContent as AdminPartnerSiteSettings };
export default AdminPartnerSiteSettingsPage;
