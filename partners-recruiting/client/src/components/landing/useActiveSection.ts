import { useEffect, useState } from "react";

const TARGET_IDS = ["what", "calc", "compare", "reviews", "faq", "apply"] as const;

export function useActiveSection() {
  const [activeId, setActiveId] = useState<string>("what");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );

    TARGET_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  return activeId;
}
