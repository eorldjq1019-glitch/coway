import React from "react";
import { Minus, Plus } from "lucide-react";
import { useTextScale } from "@/hooks/useTextScale";

export function TextSizeControl() {
  const { increase, decrease, canIncrease, canDecrease } = useTextScale();
  return (
    <div className="text-size-control" role="group" aria-label="글자 크기 조절">
      <button type="button" onClick={decrease} disabled={!canDecrease} aria-label="글자 크기 줄이기">
        <Minus size={12} />
      </button>
      <span aria-hidden="true">가</span>
      <button type="button" onClick={increase} disabled={!canIncrease} aria-label="글자 크기 키우기">
        <Plus size={12} />
      </button>
    </div>
  );
}
