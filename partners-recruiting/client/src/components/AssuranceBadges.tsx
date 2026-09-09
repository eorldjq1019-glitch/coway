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
    label: "소득은 3.3% 사업소득으로 처리됩니다",
    description: "원천징수(3.3%) 대상 사업소득으로 처리되며 세무 처리 기준을 안내해 드립니다.",
    icon: ShieldCheck,
    targetFaqId: "faq-work-notice",
    chipBg: "#d7ffe2", // Mint
  },
  {
    id: "insurance",
    label: "고용보험·산재보험 가입 여부는 상담 시 안내드립니다",
    description: "특수형태근로종사자 관련 법령 및 운영 기준에 따른 가입 여부를 상담 시 상세히 안내드립니다.",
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

export interface AssuranceBadgesProps {
  onBadgeClick?: (targetFaqId: string) => void;
}

export function AssuranceBadges({ onBadgeClick }: AssuranceBadgesProps = {}) {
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
    if (onBadgeClick) {
      onBadgeClick(targetFaqId);
      return;
    }
    const el = document.getElementById(targetFaqId) || document.querySelector(".faq-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const btn = el.querySelector("button");
      if (btn && btn.getAttribute("aria-expanded") !== "true") {
        btn.click();
      }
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
