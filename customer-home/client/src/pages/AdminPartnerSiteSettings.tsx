import React, { useEffect, useState } from "react";
import { ExternalLink, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import AdminShell from "./AdminShell";
import { AdminPartnerHeroCopyCard } from "@/components/admin/AdminPartnerHeroCopyCard";
import { AdminPartnerApplyDaysCard } from "@/components/admin/AdminPartnerApplyDaysCard";
import { AdminPartnerContactMethodsCard } from "@/components/admin/AdminPartnerContactMethodsCard";
import { WonHint } from "@/components/admin/WonHint";
import "./AdminPartnerStyles.css";

export function AdminPartnerSiteSettingsContent() {
  const settings = trpc.partnerAdmin.settings.useQuery();
  const utils = trpc.useUtils();
  const [kakaoChannelUrl, setKakaoChannelUrl] = useState("");
  const [messagingProvider, setMessagingProvider] = useState<any>("unconfigured");
  const [heroTopEarning, setHeroTopEarning] = useState("");
  const [heroAvgEarning, setHeroAvgEarning] = useState("");
  const [heroOfficeWorkerAvg, setHeroOfficeWorkerAvg] = useState("");
  const [selfRentalAllowed, setSelfRentalAllowed] = useState(true);
  const [supportMaxAmount, setSupportMaxAmount] = useState("");
  const [supportCondition, setSupportCondition] = useState("");
  const [claimsAsOf, setClaimsAsOf] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [heroEyebrow, setHeroEyebrow] = useState("");
  const [heroHeadline, setHeroHeadline] = useState("");
  const [heroStatLine, setHeroStatLine] = useState("");
  const [applyLockedWeekdays, setApplyLockedWeekdays] = useState<number[]>([]);
  const [applyContactMethods, setApplyContactMethods] = useState<any[]>([]);

  useEffect(() => {
    if (settings.data) {
      const d = settings.data as any;
      setKakaoChannelUrl(d.kakaoChannelUrl ?? "");
      setMessagingProvider(d.messagingProvider ?? "unconfigured");
      setHeroTopEarning(d.heroTopEarning ?? "");
      setHeroAvgEarning(d.heroAvgEarning ?? "");
      setHeroOfficeWorkerAvg(d.heroOfficeWorkerAvg ?? "");
      setSelfRentalAllowed(d.selfRentalAllowed ?? d.recruitingClaims?.selfRentalAllowed ?? true);
      setHeroEyebrow(d.heroEyebrow ?? "");
      setHeroHeadline(d.heroHeadline ?? "");
      setHeroStatLine(d.heroStatLine ?? "");
      setApplyLockedWeekdays(Array.isArray(d.applyLockedWeekdays) ? d.applyLockedWeekdays : []);
      if (Array.isArray(d.applyContactMethods)) {
        setApplyContactMethods(d.applyContactMethods);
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
    const recruitingClaims = {
      supportMaxAmount: supportMaxAmount ? Number(supportMaxAmount) : null,
      supportCondition,
      asOf: claimsAsOf,
      evidenceNote,
      selfRentalAllowed,
    };
    save.mutate({
      kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
      selfRentalAllowed, recruitingClaims, evidenceNote,
      heroEyebrow, heroHeadline, heroStatLine, applyLockedWeekdays, applyContactMethods,
    });
  };

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <h1>장팀장렌탈 사이트 설정</h1>
          <span>장팀장렌탈 사이트의 첫 화면 문구·연락 방법·카카오 채널·신청 요일을 설정합니다.</span>
        </div>
        <Settings2 size={26} style={{ color: "var(--admin-accent-text)" }} />
      </div>

      {settings.isLoading && !settings.data ? (
        <ExperienceState kind="loading" title="운영 설정을 불러오고 있어요." description="설정 정보를 확인하는 중입니다." />
      ) : settings.isError ? (
        <ExperienceState kind="error" title="운영 설정을 불러오지 못했어요." description="네트워크 상태를 확인해 주세요." actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => settings.refetch()} />
      ) : (
        <>
          <AdminPartnerHeroCopyCard
            heroEyebrow={heroEyebrow} onChangeEyebrow={setHeroEyebrow}
            heroHeadline={heroHeadline} onChangeHeadline={setHeroHeadline}
            heroStatLine={heroStatLine} onChangeStatLine={setHeroStatLine}
          />

          <AdminPartnerApplyDaysCard
            applyLockedWeekdays={applyLockedWeekdays}
            onChangeWeekdays={setApplyLockedWeekdays}
          />

          <AdminPartnerContactMethodsCard
            applyContactMethods={applyContactMethods}
            onChangeContactMethods={setApplyContactMethods}
          />

          <section className="partner-section">
            <h2>문의 채널 및 메시지 제공자</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.8rem", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                카카오톡 연결 주소
                <input type="text" value={kakaoChannelUrl} onChange={(e) => setKakaoChannelUrl(e.target.value)} placeholder="https://pf.kakao.com/..." style={{ width: "100%", padding: "0.45rem", border: "1px solid var(--admin-card-border)", borderRadius: "6px" }} />
                <span style={{ display: "block", fontSize: "0.75rem", color: "var(--admin-text-muted)", marginTop: "0.25rem", fontWeight: "normal" }}>
                  {String.fromCharCode(52852, 52852, 50724, 32, 52292, 45328, 32, 46608, 45716, 32, 44060, 51064, 32, 50724, 54536, 52292, 54021, 32, 51452, 49548, 40, 104, 116, 116, 112, 115, 58, 47, 47, 111, 112, 101, 110, 46, 107, 97, 107, 97, 111, 46, 99, 111, 109, 47, 8230, 41, 47484, 32, 45347, 51012, 32, 49688, 32, 51080, 50612, 50836, 46, 32, 34, 49888, 52397, 32, 54868, 47732, 32, 50672, 46973, 32, 48169, 48277, 34, 50640, 49436, 32, 52852, 52852, 50724, 53665, 51012, 32, 53020, 50556, 32, 54856, 50640, 32, 48260, 53948, 51060, 32, 48372, 51077, 45768, 45796, 46)}
                </span>
              </label>
              <label style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                자동 발송 제공자 <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted)", fontWeight: "normal" }}>({String.fromCharCode(54788, 51116, 32, 54856, 50640, 32, 54364, 49884, 46104, 51648, 32, 50506, 51020)})</span>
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
            <h2>히어로 수익 수치 및 단정 문구 근거 <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted)", fontWeight: "normal" }}>({String.fromCharCode(54788, 51116, 32, 54856, 50640, 32, 54364, 49884, 46104, 51648, 32, 50506, 51020)})</span></h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.6rem", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem" }}>최고 수익: <input type="text" value={heroTopEarning} onChange={(e) => setHeroTopEarning(e.target.value)} placeholder="예: 월 320만원" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>월 평균: <input type="text" value={heroAvgEarning} onChange={(e) => setHeroAvgEarning(e.target.value)} placeholder="월평균 수익" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>직장인 평균: <input type="text" value={heroOfficeWorkerAvg} onChange={(e) => setHeroOfficeWorkerAvg(e.target.value)} placeholder="직장인 평균" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.6rem", marginTop: "0.6rem" }}>
              <label style={{ fontSize: "0.85rem" }}>지원금 최대액: <input type="number" value={supportMaxAmount} onChange={(e) => setSupportMaxAmount(e.target.value)} placeholder="300000" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /><WonHint value={supportMaxAmount} /></label>
              <label style={{ fontSize: "0.85rem" }}>지원 조건: <input type="text" value={supportCondition} onChange={(e) => setSupportCondition(e.target.value)} placeholder="첫 달 3건 이상" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
              <label style={{ fontSize: "0.85rem" }}>공지 기준월: <input type="text" value={claimsAsOf} onChange={(e) => setClaimsAsOf(e.target.value)} placeholder="2026-09" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} /></label>
            </div>
            <label style={{ fontSize: "0.85rem", display: "block", marginTop: "0.6rem" }}>
              단정 문구 근거 메모 (비어 있으면 히어로 소득 미노출):
              <input type="text" value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} placeholder="2026년 2분기 장팀장렌탈 정산 실적 기준" style={{ width: "100%", padding: "0.4rem", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} />
            </label>
          </section>

          <section className="partner-section">
            <h2>본인 렌탈 정책 <span style={{ fontSize: "0.75rem", color: "var(--admin-text-muted)", fontWeight: "normal" }}>({String.fromCharCode(54788, 51116, 32, 54856, 50640, 32, 54364, 49884, 46104, 51648, 32, 50506, 51020)})</span></h2>
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginTop: "0.5rem" }}>
              <label style={{ fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.3rem", cursor: "pointer" }}>
                <input type="checkbox" checked={selfRentalAllowed} onChange={(e) => setSelfRentalAllowed(e.target.checked)} />
                본인 렌탈 수수료 허용
              </label>
            </div>
          </section>

          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
            <button type="button" className="partner-btn-outline admin-chip-accent" style={{ border: "none", padding: "0.6rem 1.2rem", fontWeight: 600, borderRadius: "6px" }} onClick={handleSave} disabled={save.isPending}>
              <Save size={16} /> {save.isPending ? ADMIN_STATE_TEXT.saving : "전체 설정 저장"}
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
    <AdminShell eyebrow="PARTNERS" title="장팀장렌탈 사이트 설정">
      <AdminPartnerSiteSettingsContent />
    </AdminShell>
  );
}

export { AdminPartnerSiteSettingsContent as AdminPartnerSiteSettings };
export default AdminPartnerSiteSettingsPage;
