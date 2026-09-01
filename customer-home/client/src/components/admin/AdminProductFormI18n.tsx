import { useState } from "react";
import { ChevronDown, ChevronRight, Globe } from "lucide-react";
import { Input } from "@/components/ui/input";
import { LANGUAGES } from "@/lib/i18n/languages";
import type { ProductFormData } from "./AdminProductFormTypes";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormI18n({ formData, update }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const targetLanguages = LANGUAGES.filter((l) => l.code !== "ko");

  const handleI18nChange = (
    langCode: string,
    field: "name" | "spec1" | "spec2",
    val: string
  ) => {
    const currentI18n = formData.i18n ?? {};
    const currentLangObj = currentI18n[langCode as keyof typeof currentI18n] ?? {};
    const updatedLangObj = { ...currentLangObj, [field]: val };

    update("i18n", {
      ...currentI18n,
      [langCode]: updatedLangObj,
    });
  };

  return (
    <section className="form-section">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          background: "none",
          border: "none",
          color: "inherit",
          cursor: "pointer",
          padding: 0,
        }}
      >
        <h4 style={{ display: "flex", alignItems: "center", gap: "6px", margin: 0 }}>
          <Globe size={16} /> 언어별 제품 정보 오버라이드 (선택 입력)
        </h4>
        {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>

      {isOpen && (
        <div style={{ marginTop: "12px" }}>
          <p style={{ fontSize: "12px", color: "#a1a1aa", marginBottom: "12px" }}>
            * 특정 언어의 이름/사양을 입력하지 않으면 고객 화면에 한국어 원본이 자동으로 표시됩니다.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {targetLanguages.map((lang) => {
              const langI18n = formData.i18n?.[lang.code as keyof typeof formData.i18n] ?? {};
              return (
                <div
                  key={lang.code}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "6px",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    background: "rgba(0, 0, 0, 0.2)",
                  }}
                >
                  <strong style={{ fontSize: "13px", display: "block", marginBottom: "8px", color: "#e4e4e7" }}>
                    {lang.label} ({lang.code})
                  </strong>
                  <div className="form-row-3">
                    <label>
                      <span>제품명 ({lang.code})</span>
                      <Input
                        value={langI18n.name ?? ""}
                        onChange={(e) => handleI18nChange(lang.code, "name", e.target.value)}
                        placeholder={formData.name || "한국어 제품명"}
                      />
                    </label>
                    <label>
                      <span>사양 1 ({lang.code})</span>
                      <Input
                        value={langI18n.spec1 ?? ""}
                        onChange={(e) => handleI18nChange(lang.code, "spec1", e.target.value)}
                        placeholder={formData.spec1 || "한국어 사양 1"}
                      />
                    </label>
                    <label>
                      <span>사양 2 ({lang.code})</span>
                      <Input
                        value={langI18n.spec2 ?? ""}
                        onChange={(e) => handleI18nChange(lang.code, "spec2", e.target.value)}
                        placeholder={formData.spec2 || "한국어 사양 2"}
                      />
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
