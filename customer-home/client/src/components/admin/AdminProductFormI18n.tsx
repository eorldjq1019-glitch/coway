import { useState } from "react";
import { ChevronDown, ChevronRight, Globe, Sparkles, Loader2, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LANGUAGES } from "@/lib/i18n/languages";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";
import type { ProductFormData } from "./AdminProductFormTypes";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormI18n({ formData, update }: Props) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const targetLanguages = LANGUAGES.filter((l) => l.code !== "ko");

  const meQuery = trpc.auth.me.useQuery(undefined, { staleTime: 60_000 });
  const role = meQuery.data?.role as string | undefined;
  const isDeveloper = role === "super_admin" || role === "developer";

  const apiKeysQuery = trpc.llmOps.getApiKeysStatus.useQuery(undefined, {
    enabled: isDeveloper,
  });
  const translateMutation = trpc.llmOps.translateProductText.useMutation();

  const geminiStatus = apiKeysQuery.data?.find((s) => s.provider === "gemini");
  const hasKey = geminiStatus?.hasValue ?? false;
  const isKeyLoading = apiKeysQuery.isLoading;

  const handleAiTranslate = async () => {
    if (!formData.name) {
      setStatusMsg("한국어 제품명을 먼저 입력해주세요.");
      return;
    }
    setStatusMsg(null);
    try {
      const res = await translateMutation.mutateAsync({
        name: formData.name,
        spec1: formData.spec1,
        spec2: formData.spec2,
        targetLangs: targetLanguages.map((l) => l.code),
      });

      if (!res.ok && Object.keys(res.results).length === 0) {
        setStatusMsg(res.message);
        return;
      }

      const currentI18n = { ...(formData.i18n ?? {}) };
      let filledCount = 0;

      for (const lang of targetLanguages) {
        const trans = res.results[lang.code];
        if (trans) {
          const prev = currentI18n[lang.code as keyof typeof currentI18n] ?? {};
          // Preserve existing non-empty values (do not overwrite)
          const newName = (prev.name ?? "").trim() !== "" ? prev.name : (trans.name || prev.name || "");
          const newSpec1 = (prev.spec1 ?? "").trim() !== "" ? prev.spec1 : (trans.spec1 || prev.spec1 || "");
          const newSpec2 = (prev.spec2 ?? "").trim() !== "" ? prev.spec2 : (trans.spec2 || prev.spec2 || "");

          currentI18n[lang.code as keyof typeof currentI18n] = {
            ...prev,
            name: newName,
            spec1: newSpec1,
            spec2: newSpec2,
          };
          filledCount++;
        }
      }

      // Explicitly update form state only (no auto-save)
      update("i18n", currentI18n);

      if (res.failedLangs && res.failedLangs.length > 0) {
        setStatusMsg(`일부 언어 번역 실패: ${res.failedLangs.join(", ")} (${filledCount}개 언어 적용)`);
      } else {
        setStatusMsg("AI 초안입니다. 저장 전 확인하세요.");
      }
    } catch (err: any) {
      setStatusMsg(err?.message || "번역 요청 실패");
    }
  };

  const handleI18nChange = (langCode: string, field: "name" | "spec1" | "spec2", val: string) => {
    const currentI18n = formData.i18n ?? {};
    const currentLangObj = currentI18n[langCode as keyof typeof currentI18n] ?? {};
    update("i18n", {
      ...currentI18n,
      [langCode]: { ...currentLangObj, [field]: val },
    });
  };

  return (
    <section className="form-section">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          style={{ display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0 }}
        >
          <h4 style={{ display: "flex", alignItems: "center", gap: "6px", margin: 0 }}>
            <Globe size={16} /> 언어별 제품 정보 오버라이드 (선택 입력)
          </h4>
          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!isDeveloper || !hasKey || translateMutation.isPending || isKeyLoading || !formData.name}
            onClick={handleAiTranslate}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", height: "30px" }}
          >
            {translateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            AI 번역 초안 생성
          </Button>
        </div>
      </div>

      {!isDeveloper && (
        <p style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "6px", display: "flex", alignItems: "center", gap: "4px" }}>
          <AlertCircle size={12} /> {t("productForm.i18n.developerOnly")}
        </p>
      )}

      {isDeveloper && !hasKey && !isKeyLoading && (
        <p style={{ fontSize: "11px", color: "var(--admin-warning-text)", marginTop: "6px", display: "flex", alignItems: "center", gap: "4px" }}>
          <AlertCircle size={12} /> 개발자 콘솔에서 API 키를 먼저 등록하세요 (AI 번역 비활성화됨)
        </p>
      )}

      {isOpen && (
        <div style={{ marginTop: "12px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "12px" }}>
            <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>
              * 특정 언어의 이름/사양을 입력하지 않으면 고객 화면에 한국어 원본이 자동으로 표시됩니다.
            </p>
            <p style={{ fontSize: "11px", color: "var(--admin-text-muted)", margin: 0 }}>
              * 기존에 입력된 항목은 덮어쓰지 않습니다. 다시 번역하려면 해당 칸을 비운 후 실행하세요.
            </p>
          </div>

          {statusMsg && (
            <div style={{ padding: "8px 12px", borderRadius: "4px", background: "rgba(59, 130, 246, 0.15)", border: "1px solid rgba(59, 130, 246, 0.3)", color: "var(--admin-bg)", fontSize: "12px", marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
              <Sparkles size={14} /> {statusMsg}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {targetLanguages.map((lang) => {
              const langI18n = formData.i18n?.[lang.code as keyof typeof formData.i18n] ?? {};
              return (
                <div key={lang.code} style={{ padding: "10px 12px", borderRadius: "6px", border: "1px solid rgba(255, 255, 255, 0.1)", background: "rgba(0, 0, 0, 0.2)" }}>
                  <strong style={{ fontSize: "13px", display: "block", marginBottom: "8px", color: "var(--admin-card-border)" }}>
                    {lang.label} ({lang.code})
                  </strong>
                  <div className="form-row-3">
                    <label>
                      <span>제품명 ({lang.code})</span>
                      <Input value={langI18n.name ?? ""} onChange={(e) => handleI18nChange(lang.code, "name", e.target.value)} placeholder={formData.name || "한국어 제품명"} />
                    </label>
                    <label>
                      <span>사양 1 ({lang.code})</span>
                      <Input value={langI18n.spec1 ?? ""} onChange={(e) => handleI18nChange(lang.code, "spec1", e.target.value)} placeholder={formData.spec1 || "한국어 사양 1"} />
                    </label>
                    <label>
                      <span>사양 2 ({lang.code})</span>
                      <Input value={langI18n.spec2 ?? ""} onChange={(e) => handleI18nChange(lang.code, "spec2", e.target.value)} placeholder={formData.spec2 || "한국어 사양 2"} />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
