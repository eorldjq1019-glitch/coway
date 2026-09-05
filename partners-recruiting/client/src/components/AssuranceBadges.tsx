import React from "react";
import { ShieldCheck, UserCheck, Sparkles } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface BadgeItem {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  targetFaqId: string;
  chipBg: string;
}

const BADGES: BadgeItem[] = [
  {
    id: "notice",
    label: "회사 통보 없음 (3.3% 사업소득)",
    description: "회사나 타 기관에 별도 통보되지 않는 개인 사업소득입니다.",
    icon: ShieldCheck,
    targetFaqId: "faq-work-notice",
    chipBg: "#d7ffe2", // Mint
  },
  {
    id: "insurance",
    label: "4대보험 영향 없음",
    description: "직장 가입자의 4대보험 자격이나 보험료에 영향을 주지 않아요.",
    icon: UserCheck,
    targetFaqId: "faq-work-insurance",
    chipBg: "#e8f1ff", // Sky
  },
  {
    id: "freedom",
    label: "자유로운 활동",
    description: "출퇴근이나 의무 실적 없이 원하는 시간에 자유롭게 활동해요.",
    icon: Sparkles,
    targetFaqId: "faq-work-freedom",
    chipBg: "#ffebd6", // Peach
  },
];

export function AssuranceBadges() {
  const contentQuery = (trpc.public.content as any).useQuery({ locale: "ko" });
  const rawContent = contentQuery?.data;
  let customSubtitle: string | undefined;
  if (Array.isArray(rawContent)) {
    const found = rawContent.find(
      (item: any) => item.key === "assurance.subtitle" || item.id === "assurance.subtitle" || item.title === "assurance.subtitle"
    );
    customSubtitle = found?.body || found?.value || found?.summary || (found?.title !== "assurance.subtitle" ? found?.title : undefined);
  } else if (rawContent && typeof rawContent === "object") {
    customSubtitle = (rawContent as any)["assurance.subtitle"]?.body || (rawContent as any)["assurance.subtitle"]?.value || (rawContent as any)["assurance.subtitle"];
  }

  const handleClick = (targetFaqId: string) => {
    const el = document.getElementById(targetFaqId) || document.querySelector(".faq-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="py-14 px-4 max-w-[1168px] mx-auto" aria-label="안심 활동 기준">
      <div className="text-center mb-8">
        <span className="inline-block px-3 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-xs font-bold mb-2">
          안심 활동 기준
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold text-[#08304c]">
          {customSubtitle ? (
            customSubtitle
          ) : (
            <>
              부담 없이 시작하는 <strong>3대 안심 기준</strong>
            </>
          )}
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {BADGES.map((badge) => {
          const Icon = badge.icon;
          return (
            <button
              type="button"
              key={badge.id}
              className="rounded-[24px] bg-white border border-[oklab(0_0_0/0.06)] p-6 shadow-[var(--shadow-subtle)] text-left flex flex-col justify-between hover:shadow-[var(--shadow-md)] transition-shadow cursor-pointer"
              onClick={() => handleClick(badge.targetFaqId)}
              aria-label={`${badge.label} 안내 확인하기`}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center mb-4 text-[#08304c]"
                style={{ backgroundColor: badge.chipBg }}
              >
                <Icon size={20} />
              </div>
              <div>
                <strong className="text-base font-bold text-[#08304c] block mb-2">
                  {badge.label}
                </strong>
                <p className="text-xs sm:text-sm text-[#797979] leading-relaxed m-0">
                  {badge.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default AssuranceBadges;
