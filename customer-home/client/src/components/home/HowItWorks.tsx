import React from "react";
import { CheckCircle2, PhoneOff, CalendarCheck, ShieldCheck, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export function HowItWorks({ className = "" }: { className?: string }) {
  const { t } = useI18n();

  const steps = [
    {
      step: 1,
      title: t("howItWorks.step1Title"),
      whoWhen: t("howItWorks.step1WhoWhen"),
      desc: t("howItWorks.step1Desc"),
      badge: t("howItWorks.step1Badge"),
      isNoCallBadge: true,
    },
    {
      step: 2,
      title: t("howItWorks.step2Title"),
      whoWhen: t("howItWorks.step2WhoWhen"),
      desc: t("howItWorks.step2Desc"),
      badge: t("howItWorks.step2Badge"),
      isNoCallBadge: true,
    },
    {
      step: 3,
      title: t("howItWorks.step3Title"),
      whoWhen: t("howItWorks.step3WhoWhen"),
      desc: t("howItWorks.step3Desc"),
      badge: t("howItWorks.step3Badge"),
      isNoCallBadge: false,
    },
    {
      step: 4,
      title: t("howItWorks.step4Title"),
      whoWhen: t("howItWorks.step4WhoWhen"),
      desc: t("howItWorks.step4Desc"),
      badge: t("howItWorks.step4Badge"),
      isNoCallBadge: false,
    },
  ];

  return (
    <section className={`rounded-2xl border border-border/80 bg-card p-5 space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Sparkles size={15} className="text-primary" />
            {t("howItWorks.title")}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{t("howItWorks.subtitle")}</p>
        </div>
        <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
          <PhoneOff size={12} />
          <span>{t("howItWorks.headerNoCallNotice")}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
        {steps.map((s) => (
          <div
            key={s.step}
            className="p-3.5 rounded-xl border border-border/60 bg-muted/20 relative flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center font-mono">
                  {s.step}
                </span>
                {s.badge && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      s.isNoCallBadge
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {s.badge}
                  </span>
                )}
              </div>
              <h4 className="text-xs font-bold text-foreground mb-1">{s.title}</h4>
              <p className="text-[11px] font-medium text-primary mb-1.5">{s.whoWhen}</p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default HowItWorks;
