import { useEffect, useState } from "react";
import { ExternalLink, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import "./AdminPartnerStyles.css";

type MessagingProvider = "unconfigured" | "solapi" | "aligo" | "twilio" | "webhook";

export function AdminPartnerSiteSettingsContent() {
  const settings = trpc.partnerAdmin.settings.useQuery();
  const utils = trpc.useUtils();

  const [kakaoChannelUrl, setKakaoChannelUrl] = useState("");
  const [messagingProvider, setMessagingProvider] = useState<MessagingProvider>("unconfigured");
  const [heroTopEarning, setHeroTopEarning] = useState("");
  const [heroAvgEarning, setHeroAvgEarning] = useState("");
  const [heroOfficeWorkerAvg, setHeroOfficeWorkerAvg] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [commissionPerUnit, setCommissionPerUnit] = useState("");
  const [commissionAsOf, setCommissionAsOf] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    if (settings.data) {
      setKakaoChannelUrl(settings.data.kakaoChannelUrl ?? "");
      setMessagingProvider((settings.data.messagingProvider as MessagingProvider) ?? "unconfigured");
      setHeroTopEarning(settings.data.heroTopEarning ?? "");
      setHeroAvgEarning(settings.data.heroAvgEarning ?? "");
      setHeroOfficeWorkerAvg(settings.data.heroOfficeWorkerAvg ?? "");
      setEvidenceNote((settings.data as any).evidenceNote ?? "");
      const comm = (settings.data as any).commission;
      if (comm) {
        setCommissionPerUnit(comm.perUnitKrw != null ? String(comm.perUnitKrw) : "");
        setCommissionAsOf(comm.asOf || new Date().toISOString().slice(0, 7));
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
    const commission = commissionPerUnit
      ? { perUnitKrw: Number(commissionPerUnit), withholdingRate: 0.033, asOf: commissionAsOf || new Date().toISOString().slice(0, 7) }
      : null;
    save.mutate({
      kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
      evidenceNote, commission,
    });
  };

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <p>CHANNEL SETTINGS</p>
          <h1>파트너스 사이트 설정</h1>
          <span>공개 파트너스 페이지의 상담 채널, 메시지 제공자, 히어로 수익 수치를 설정합니다.</span>
        </div>
        <Settings2 size={26} style={{ color: "#8a644c" }} />
      </div>

      {settings.isLoading && !settings.data ? (
        <ExperienceState kind="loading" title="운영 설정을 불러오고 있어요." description="상담 채널과 메시지 제공자 정보를 확인하는 중입니다." />
      ) : settings.isError ? (
        <ExperienceState kind="error" title="운영 설정을 불러오지 못했어요." description="네트워크 상태를 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => settings.refetch()} />
      ) : (
        <>
          <section className="partner-section">
            <div className="partner-section-heading">
              <div>
                <h2>상담 채널 및 메시지 제공자</h2>
                <p>외부 메시지 채널 연결 전까지는 발송 큐가 준비 상태로 안전하게 보관됩니다.</p>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                카카오 채널 URL
                <input type="text" value={kakaoChannelUrl} onChange={(e) => setKakaoChannelUrl(e.target.value)} placeholder="https://pf.kakao.com/..." style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                자동 발송 제공자
                <select value={messagingProvider} onChange={(e) => setMessagingProvider(e.target.value as MessagingProvider)} style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px", background: "#fff" }}>
                  <option value="unconfigured">연결 전 (발송 준비만)</option>
                  <option value="solapi">Solapi</option>
                  <option value="aligo">알리고</option>
                  <option value="twilio">Twilio</option>
                  <option value="webhook">자체 웹훅</option>
                </select>
              </label>
              <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", marginTop: "0.5rem" }}>
                <button type="button" className="partner-btn-outline" style={{ background: "#8a644c", color: "#fff", border: "none", padding: "0.55rem 1rem", fontWeight: 600 }} onClick={handleSave} disabled={save.isPending}>
                  <Save size={16} /> {save.isPending ? "저장 중..." : "채널 설정 저장"}
                </button>
                {kakaoChannelUrl ? (
                  <a href={kakaoChannelUrl} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.85rem", color: "#8a644c" }}>
                    <ExternalLink size={14} /> 채널 링크 확인
                  </a>
                ) : null}
              </div>
            </div>
          </section>

          <section className="partner-section">
            <div className="partner-section-heading">
              <div>
                <h2>히어로 수익 수치 설정</h2>
                <p>파트너스 메인 상단 히어로 영역에 노출되는 대표 수익 문구를 관리합니다.</p>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                최고 수익 (예: 249,694)
                <input type="text" value={heroTopEarning} onChange={(e) => setHeroTopEarning(e.target.value)} placeholder="예: 249,694" style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                월 평균 수익 (예: 18,819)
                <input type="text" value={heroAvgEarning} onChange={(e) => setHeroAvgEarning(e.target.value)} placeholder="예: 18,819" style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                직장인 평균 (예: 95만원)
                <input type="text" value={heroOfficeWorkerAvg} onChange={(e) => setHeroOfficeWorkerAvg(e.target.value)} placeholder="예: 95만원" style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
              </label>
              <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem" }}>
                <button type="button" className="partner-btn-outline" style={{ background: "#8a644c", color: "#fff", border: "none", padding: "0.55rem 1rem", fontWeight: 600 }} onClick={handleSave} disabled={save.isPending}>
                  <Save size={16} /> {save.isPending ? "저장 중..." : "수익 문구 저장"}
                </button>
              </div>
            </div>
          </section>

          <section className="partner-section">
            <div className="partner-section-heading">
              <div>
                <h2>수수료 (commission) 및 기준월 (asOf) 설정</h2>
                <p>수입 예시 계산 단가와 표시광고법 근거 자료(evidenceNote)를 관리합니다.</p>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                  기본 단가 (원/대)
                  <input type="number" value={commissionPerUnit} onChange={(e) => setCommissionPerUnit(e.target.value)} placeholder="예: 50000" style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                  기준월 (asOf)
                  <input type="month" value={commissionAsOf} onChange={(e) => setCommissionAsOf(e.target.value)} style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
                </label>
              </div>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.4rem", fontSize: "0.9rem", fontWeight: 500 }}>
                소득 단정 문구 근거 (evidenceNote)
                <input type="text" value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} placeholder="예: 2026년 실적 기준 (비어있으면 최고/평균 수익 숨김)" style={{ padding: "0.5rem 0.75rem", border: "1px solid #d8d0c7", borderRadius: "6px" }} />
              </label>
              <button type="button" className="partner-btn-outline" style={{ background: "#8a644c", color: "#fff", border: "none", padding: "0.55rem 1rem", fontWeight: 600, width: "fit-content" }} onClick={handleSave} disabled={save.isPending}>
                <Save size={16} /> {save.isPending ? "저장 중..." : "수수료 및 근거 저장"}
              </button>
            </div>
          </section>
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

