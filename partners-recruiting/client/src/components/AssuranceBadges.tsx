import React from "react";
import { ShieldCheck, UserCheck, Sparkles } from "lucide-react";

interface BadgeItem {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  targetFaqId: string;
}

const BADGES: BadgeItem[] = [
  {
    id: "notice",
    label: "회사 통보 없음(3.3% 사업소득)",
    description: "회사나 타 기관에 별도 통보되지 않는 개인 사업소득입니다.",
    icon: ShieldCheck,
    targetFaqId: "faq-work-notice",
  },
  {
    id: "insurance",
    label: "4대보험 영향 없음",
    description: "직장 가입자의 4대보험 자격이나 보험료에 영향을 주지 않아요.",
    icon: UserCheck,
    targetFaqId: "faq-work-insurance",
  },
  {
    id: "freedom",
    label: "자유로운 활동",
    description: "출퇴근이나 의무 실적 없이 원하는 시간에 자유롭게 활동해요.",
    icon: Sparkles,
    targetFaqId: "faq-work-freedom",
  },
];

export function AssuranceBadges() {
  const handleClick = (targetFaqId: string) => {
    const el = document.getElementById(targetFaqId) || document.querySelector(".faq-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="assurance-badges-section" aria-label="안심 활동 기준">
      <div className="assurance-container">
        <p className="assurance-kicker">ASSURANCE FOR PARTNERS</p>
        <h2 className="assurance-title">부담 없이 시작하는 <strong>3대 안심 기준</strong></h2>
        <div className="badges-grid">
          {BADGES.map((badge) => {
            const Icon = badge.icon;
            return (
              <button
                type="button"
                key={badge.id}
                className="assurance-badge-card"
                onClick={() => handleClick(badge.targetFaqId)}
                aria-label={`${badge.label} 안내 확인하기`}
              >
                <div className="badge-icon-wrap">
                  <Icon size={20} />
                </div>
                <strong className="badge-label">{badge.label}</strong>
                <p className="badge-desc">{badge.description}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default AssuranceBadges;
