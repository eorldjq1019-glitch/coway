import { useState } from "react";
import { Tag, Check, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  getStoredSpecialChannel,
  setStoredSpecialChannel,
  clearSpecialChannel,
  trackSpecialEnter,
} from "@/lib/specialChannel";

interface Props {
  onSpecialCodeApplied?: (code: string) => void;
}

export function SpecialCodeEntry({ onSpecialCodeApplied }: Props) {
  const current = getStoredSpecialChannel();
  const [isOpen, setIsOpen] = useState(false);
  const [inputCode, setInputCode] = useState("");
  const [loading, setLoading] = useState(false);
  const utils = trpc.useUtils();

  const handleApply = async () => {
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) {
      toast.error("특판 코드를 입력해주세요.");
      return;
    }

    setLoading(true);
    try {
      const result = await utils.client.pricingRules.validateSpecialCode.query({ code: trimmed });
      if (result && result.active) {
        setStoredSpecialChannel({
          code: result.code,
          label: result.label,
          active: true,
          validFrom: result.validFrom,
          validTo: result.validTo,
        });
        trackSpecialEnter(result.code);
        toast.success(`[${result.label}] 특판 가격이 전 제품에 적용되었습니다.`);
        setIsOpen(false);
        setInputCode("");
        onSpecialCodeApplied?.(result.code);
        window.location.reload();
      } else {
        toast.error("유효하지 않거나 기간이 만료된 특판 프로모션 코드입니다.");
      }
    } catch {
      toast.error("코드 확인 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    clearSpecialChannel();
    toast.info("특판 혜택이 해제되고 일반 렌탈 가격으로 전환되었습니다.");
    window.location.reload();
  };

  if (current?.active) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-full text-xs text-primary font-medium">
        <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
        <span>특판가 적용 중: {current.label} ({current.code})</span>
        <button
          onClick={handleClear}
          className="ml-1 hover:text-destructive transition-colors text-muted-foreground"
          title="특판 해제"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div>
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5 underline-offset-4 hover:underline"
        >
          <Tag className="w-3.5 h-3.5" /> 특판 프로모션 코드 입력
        </button>
      ) : (
        <div className="flex items-center gap-2 p-2 border rounded-lg bg-card shadow-sm">
          <Input
            placeholder="특판 코드 입력"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            className="h-8 text-xs font-mono w-36 uppercase"
            onKeyDown={(e) => e.key === "Enter" && handleApply()}
          />
          <Button size="sm" onClick={handleApply} disabled={loading} className="h-8 text-xs">
            {loading ? "확인 중" : "적용"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setIsOpen(false)} className="h-8 w-8 p-0">
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default SpecialCodeEntry;
