import React, { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";

interface LegacyShowroomFoldProps {
  title?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function LegacyShowroomFold({
  title = LEGACY_SHOWROOM_TEXTS.foldTitle,
  children,
  defaultOpen = false,
}: LegacyShowroomFoldProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="legacy-showroom-fold border rounded-lg p-3 my-3 bg-muted/10 text-xs">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-2 w-full text-left font-medium text-muted-foreground hover:text-foreground cursor-pointer select-none"
        aria-expanded={isOpen}
      >
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        <span>{title}</span>
      </button>
      {isOpen ? <div className="mt-3 pt-3 border-t">{children}</div> : null}
    </div>
  );
}

export default LegacyShowroomFold;
