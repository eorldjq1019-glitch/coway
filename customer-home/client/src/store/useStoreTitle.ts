import { useEffect } from "react";

export function useStoreTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (typeof document === "undefined" || !title) return;
    document.documentElement.dataset.titleOwner = "store";
    document.title = title;
    return () => {
      delete document.documentElement.dataset.titleOwner;
    };
  }, [title]);
}
