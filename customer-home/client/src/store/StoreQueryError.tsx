import React from "react";
import { HOME_TOP_TEXT } from "./sections/homeTopTexts";

export interface StoreQueryErrorProps {
  onRetry: () => void;
}

export function StoreQueryError({ onRetry }: StoreQueryErrorProps) {
  return (
    <div className="w-full py-8 text-center border border-border rounded-lg mb-8 flex flex-col items-center gap-2">
      <p className="text-xs text-muted-foreground">{HOME_TOP_TEXT.generalError}</p>
      <button
        type="button"
        onClick={onRetry}
        className="text-xs text-primary font-semibold hover:underline"
      >
        {HOME_TOP_TEXT.retry}
      </button>
    </div>
  );
}

export default StoreQueryError;
