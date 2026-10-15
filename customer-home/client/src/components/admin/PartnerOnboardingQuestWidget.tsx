import React, { useState } from "react";
import { Sparkles, Trophy, Gift, Share2, Settings2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { calculateNextStep } from "@/lib/partnerOnboardingQuestCalc";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { PARTNER_LEADS_TEXT } from "@/lib/partnerLeadsText";

interface QuestConfig {
  q1Reward: string;
  q2Reward: string;
  q3Reward: string;
}

export function PartnerOnboardingQuestWidget() {
  const [currentStep, setCurrentStep] = useState(1); // 1: 공유, 2: 상담, 3: 계약
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const settingsQuery = trpc.partnerAdmin.settings.useQuery();
  const updateSettingsMut = (trpc.partnerAdmin as any)?.updateSettings?.useMutation
    ? (trpc.partnerAdmin as any).updateSettings.useMutation()
    : { mutateAsync: async () => {} };
  const [saving, setSaving] = useState(false);

  const siteRewards = (settingsQuery.data as any)?.questRewards as QuestConfig | undefined;
  const [customConfig, setCustomConfig] = useState<QuestConfig | null>(null);

  const questConfig = customConfig || siteRewards;

  if (!questConfig || !questConfig.q1Reward) {
    return null;
  }

  const handleClaim = (step: number) => {
    toast.info(PARTNER_LEADS_TEXT.questInfo(step));
    if (step < 3) setCurrentStep((prev) => calculateNextStep(prev));
  };

  return (
    <div
      style={{
        background: "var(--admin-card)",
        border: "1.5px solid var(--admin-warning-soft)",
        borderRadius: "12px",
        padding: "14px 16px",
        marginBottom: "14px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Trophy size={16} color="var(--admin-warning-text)" />
          <strong style={{ fontSize: "13px", color: "var(--admin-text-main)" }}>
            신규 파트너 첫 14일 Quick-Win 3단계 도전 퀘스트
          </strong>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setIsConfigOpen(true)} style={{ height: "24px", fontSize: "10px", color: "var(--admin-text-muted)" }}>
          <Settings2 size={12} className="mr-1" /> 퀘스트 보상 설정
        </Button>
      </div>

      {/* 3단계 게이미피케이션 프로그레스 */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", fontSize: "11px" }}>
        {/* 1단계 */}
        <div style={{ background: currentStep >= 1 ? "var(--admin-warning-soft)" : "var(--admin-bg)", border: `1px solid ${currentStep >= 1 ? "#fdba74" : "var(--admin-card-border)"}`, borderRadius: "8px", padding: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "var(--admin-warning-text)", fontWeight: 800 }}>
            <Share2 size={12} /> 1단계: 카톡 3회 공유
          </div>
          <div style={{ color: "var(--admin-warning-text)", fontSize: "10px", marginTop: "2px", fontWeight: 600 }}>{questConfig.q1Reward}</div>
          <Button size="sm" onClick={() => handleClaim(1)} disabled={currentStep > 1} style={{ marginTop: "6px", height: "24px", fontSize: "10px", width: "100%", background: currentStep === 1 ? "color-mix(in srgb, var(--admin-warning-text) 14%, var(--admin-card))" : "var(--admin-text-muted)", color: currentStep === 1 ? "var(--admin-warning-text)" : "var(--admin-on-accent)", border: currentStep === 1 ? "1px solid var(--admin-warning-text)" : undefined }}>
            {currentStep > 1 ? "✓ 달성 완료" : "보상 받기"}
          </Button>
        </div>

        {/* 2단계 */}
        <div style={{ background: currentStep >= 2 ? "var(--admin-warning-soft)" : "var(--admin-bg)", border: `1px solid ${currentStep >= 2 ? "#fdba74" : "var(--admin-card-border)"}`, borderRadius: "8px", padding: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "var(--admin-warning-text)", fontWeight: 800 }}>
            <Gift size={12} /> 2단계: 첫 상담 유입
          </div>
          <div style={{ color: "var(--admin-warning-text)", fontSize: "10px", marginTop: "2px", fontWeight: 600 }}>{questConfig.q2Reward}</div>
          <Button size="sm" onClick={() => handleClaim(2)} disabled={currentStep !== 2} style={{ marginTop: "6px", height: "24px", fontSize: "10px", width: "100%", background: currentStep === 2 ? "color-mix(in srgb, var(--admin-warning-text) 14%, var(--admin-card))" : "var(--admin-text-muted)", color: currentStep === 2 ? "var(--admin-warning-text)" : "var(--admin-on-accent)", border: currentStep === 2 ? "1px solid var(--admin-warning-text)" : undefined }}>
            {currentStep > 2 ? "✓ 달성 완료" : currentStep === 2 ? "보상 받기" : "미달성"}
          </Button>
        </div>

        {/* 3단계 */}
        <div style={{ background: currentStep >= 3 ? "var(--admin-warning-soft)" : "var(--admin-bg)", border: `1px solid ${currentStep >= 3 ? "#fdba74" : "var(--admin-card-border)"}`, borderRadius: "8px", padding: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "var(--admin-warning-text)", fontWeight: 800 }}>
            <Sparkles size={12} /> 3단계: 첫 계약 완료
          </div>
          <div style={{ color: "var(--admin-warning-text)", fontSize: "10px", marginTop: "2px", fontWeight: 600 }}>{questConfig.q3Reward}</div>
          <Button size="sm" onClick={() => handleClaim(3)} disabled={currentStep !== 3} style={{ marginTop: "6px", height: "24px", fontSize: "10px", width: "100%", background: currentStep === 3 ? "color-mix(in srgb, var(--admin-warning-text) 14%, var(--admin-card))" : "var(--admin-text-muted)", color: currentStep === 3 ? "var(--admin-warning-text)" : "var(--admin-on-accent)", border: currentStep === 3 ? "1px solid var(--admin-warning-text)" : undefined }}>
            {currentStep === 3 ? "보상 받기" : "미달성"}
          </Button>
        </div>
      </div>

      {/* 사장님 전용 퀘스트 보상 설정 모달 */}
      <Dialog open={isConfigOpen} onOpenChange={setIsConfigOpen}>
        <DialogContent className="consult-dialog" style={{ maxWidth: "420px" }}>
          <DialogHeader>
            <DialogTitle style={{ fontSize: "15px", fontWeight: 800 }}>⚙️ 사장님 전용 온보딩 퀘스트 보상 설정</DialogTitle>
          </DialogHeader>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px" }}>
            <div>
              <label style={{ fontWeight: 700 }}>1단계 (카톡 공유) 보상:</label>
              <Input value={questConfig.q1Reward} onChange={(e) => setCustomConfig((p) => ({ ...(p || questConfig), q1Reward: e.target.value }))} />
            </div>
            <div>
              <label style={{ fontWeight: 700 }}>2단계 (첫 상담) 보상:</label>
              <Input value={questConfig.q2Reward} onChange={(e) => setCustomConfig((p) => ({ ...(p || questConfig), q2Reward: e.target.value }))} />
            </div>
            <div>
              <label style={{ fontWeight: 700 }}>3단계 (첫 계약) 보상:</label>
              <Input value={questConfig.q3Reward} onChange={(e) => setCustomConfig((p) => ({ ...(p || questConfig), q3Reward: e.target.value }))} />
            </div>
            <Button
              size="sm"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await (updateSettingsMut as any).mutateAsync({
                    ...((settingsQuery.data as any) || {}),
                    questRewards: customConfig || questConfig,
                  });
                  setIsConfigOpen(false);
                  toast.success("퀘스트 보상이 수정되었습니다.");
                  settingsQuery.refetch();
                } catch (err: any) {
                  toast.error(err?.message || "보상 정책 저장에 실패했습니다.");
                } finally {
                  setSaving(false);
                }
              }}
              style={{ fontWeight: 700 }}
            >
              <Check size={13} className="mr-1" /> {saving ? ADMIN_STATE_TEXT.saving : "보상 정책 저장"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
