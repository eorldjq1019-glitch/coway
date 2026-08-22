import React from "react";
import { Check, Copy, Share2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Product, SHARE_BRAND_MESSAGE } from "./types";

interface PlanShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shareText: string;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  planShareUrl: string;
  shortLinkExpiry: Date | null;
  onShareToKakao: () => void;
  onCopyShareLink: () => void;
  isPending: boolean;
  shareFeedback: string | null;
}

export function PlanShareDialog({
  open,
  onOpenChange,
  shareText,
  selectedProducts,
  term,
  formattedTotalMonthlyFee,
  planShareUrl,
  shortLinkExpiry,
  onShareToKakao,
  onCopyShareLink,
  isPending,
  shareFeedback,
}: PlanShareDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog plan-share-dialog">
        <DialogHeader className="consult-title">
          <p>SHARE RENTAL PLAN</p>
          <DialogTitle>
            내 렌탈 플랜을<br />함께 살펴보세요.
          </DialogTitle>
          <DialogDescription>
            링크를 열면 선택한 제품과 약정 조건, 월 합산 요금을 그대로 확인할 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="kakao-preview-card">
          <span className="preview-brand">우리집 RENTAL GUIDE</span>
          <b>함께 살펴보는<br />렌탈 추천 플랜</b>
          <p>{shareText}</p>
          <small>{SHARE_BRAND_MESSAGE}</small>
        </div>

        <div className="share-plan-preview">
          <span><small>선택 제품</small><b>{selectedProducts.map((p) => p.category).join(" · ")}</b></span>
          <span><small>약정·예상 월 요금</small><b>{term} · 월 {formattedTotalMonthlyFee}원~</b></span>
        </div>

        <label className="share-link-field">
          <span>7일 후 자동 만료되는 단축 링크</span>
          <input readOnly value={planShareUrl || "단축 링크를 준비하고 있습니다."} aria-label="렌탈 플랜 공유 링크" />
        </label>

        {shortLinkExpiry && (
          <p className="share-expiry">
            보안을 위해 {shortLinkExpiry.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}에 링크가 만료됩니다.
          </p>
        )}

        <div className="share-actions">
          <button className="share-kakao-button" onClick={onShareToKakao} disabled={isPending}>
            <Share2 size={17} /> 카카오톡으로 공유
          </button>
          <button className="share-copy-button" onClick={onCopyShareLink} disabled={isPending}>
            <Copy size={16} /> 링크 복사
          </button>
        </div>

        {shareFeedback && (
          <p className="share-feedback" role="status">
            <Check size={14} /> {shareFeedback}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
