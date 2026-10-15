import React from "react";

export interface StoreSkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 테두리만 있는 스켈레톤 (회색 채움 배경 금지 원칙)
 */
export function StoreSkeleton({ className = "", style }: StoreSkeletonProps) {
  return (
    <div
      className={`border border-border bg-background rounded-lg ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

export function StoreCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`border border-border bg-background rounded-lg p-3 flex flex-col gap-2 ${className}`}>
      <div className="w-full aspect-square border border-border/60 rounded-md" />
      <div className="w-1/3 h-3 border border-border/60 rounded" />
      <div className="w-3/4 h-4 border border-border/60 rounded" />
      <div className="w-1/2 h-5 border border-border/60 rounded mt-1" />
    </div>
  );
}
