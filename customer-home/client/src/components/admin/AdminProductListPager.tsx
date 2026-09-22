import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AdminProductListPagerProps {
  currentPage: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}

export function AdminProductListPager({
  currentPage,
  totalPages,
  onPrev,
  onNext,
}: AdminProductListPagerProps) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px" }}>
      <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
        {currentPage} / {totalPages} 페이지
      </span>
      <div style={{ display: "flex", gap: "6px" }}>
        <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={onPrev}>
          <ChevronLeft size={14} /> 이전
        </Button>
        <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={onNext}>
          다음 <ChevronRight size={14} />
        </Button>
      </div>
    </div>
  );
}
