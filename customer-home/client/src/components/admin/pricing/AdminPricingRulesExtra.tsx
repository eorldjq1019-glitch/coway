import React from "react";
import { Settings2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GlobalPricingRules } from "../../../../../shared/pricing";
import { PRICING_RULES_TEXT } from "@/lib/pricingRulesText";
import { WonHint } from "@/components/admin/WonHint";

export interface AdminPricingRulesExtraProps {
  rules: GlobalPricingRules;
  onChange: (r: GlobalPricingRules) => void;
}

const PREPAY_TERMS = [12, 24, 36] as const;
const BUSINESS_TERMS = [36, 60, 72, 84] as const;

export function AdminPricingRulesExtra({ rules, onChange }: AdminPricingRulesExtraProps) {
  const updateBundle = (field: string, val: any) => {
    onChange({ ...rules, bundle: { ...rules.bundle, [field]: val } });
  };
  const updatePrepay = (term: number, val: number) => {
    onChange({ ...rules, prepay: { ...rules.prepay, [term]: val } });
  };
  const updateBusiness = (term: number, val: number) => {
    onChange({ ...rules, business: { ...rules.business, [term]: val } });
  };
  const parseVal = (e: React.ChangeEvent<HTMLInputElement>) =>
    e.target.value === "" ? NaN : parseInt(e.target.value, 10);

  return (
    <div
      className="p-5 border rounded-lg space-y-4 md:col-span-2"
      style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)" }}
    >
      <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--admin-text-main)" }}>
        <Settings2 className="w-4 h-4 text-primary" /> {PRICING_RULES_TEXT.extraTitle}
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div>
          <Label htmlFor="registrationInstallments" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.registrationInstallments}
          </Label>
          <Input
            id="registrationInstallments"
            aria-label={PRICING_RULES_TEXT.registrationInstallments}
            type="number"
            value={Number.isNaN(rules.registrationInstallments) ? "" : (rules.registrationInstallments ?? "")}
            onChange={(e) => onChange({ ...rules, registrationInstallments: parseVal(e) })}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
        </div>
        <div>
          <Label htmlFor="bundleNewRate" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.bundleNewRate}
          </Label>
          <Input
            id="bundleNewRate"
            aria-label={PRICING_RULES_TEXT.bundleNewRate}
            type="number"
            value={Number.isNaN(rules.bundle?.newRate) ? "" : (rules.bundle?.newRate ?? "")}
            onChange={(e) => updateBundle("newRate", parseVal(e))}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
        </div>
        <div>
          <Label htmlFor="bundleRerentRate" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.bundleRerentRate}
          </Label>
          <Input
            id="bundleRerentRate"
            aria-label={PRICING_RULES_TEXT.bundleRerentRate}
            type="number"
            value={Number.isNaN(rules.bundle?.rerentRate) ? "" : (rules.bundle?.rerentRate ?? "")}
            onChange={(e) => updateBundle("rerentRate", parseVal(e))}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
        </div>
        <div>
          <Label htmlFor="bundleSimultaneousRerentRate" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.bundleSimultaneousRerentRate}
          </Label>
          <Input
            id="bundleSimultaneousRerentRate"
            aria-label={PRICING_RULES_TEXT.bundleSimultaneousRerentRate}
            type="number"
            value={Number.isNaN(rules.bundle?.simultaneousRerentRate) ? "" : (rules.bundle?.simultaneousRerentRate ?? "")}
            onChange={(e) => updateBundle("simultaneousRerentRate", parseVal(e))}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
        </div>
        <div className="flex items-center gap-2 pt-4">
          <input
            id="bundleSimultaneousWaivesRegistration"
            aria-label={PRICING_RULES_TEXT.bundleSimultaneousWaivesRegistration}
            type="checkbox"
            checked={Boolean(rules.bundle?.simultaneousWaivesRegistration)}
            onChange={(e) => updateBundle("simultaneousWaivesRegistration", e.target.checked)}
            className="h-4 w-4 rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent)]"
          />
          <Label htmlFor="bundleSimultaneousWaivesRegistration" className="text-xs cursor-pointer" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.bundleSimultaneousWaivesRegistration}
          </Label>
        </div>
        <div>
          <Label htmlFor="penaltyMattressGroupRate" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.penaltyMattressGroupRate}
          </Label>
          <Input
            id="penaltyMattressGroupRate"
            aria-label={PRICING_RULES_TEXT.penaltyMattressGroupRate}
            type="number"
            value={Number.isNaN(rules.penalty?.mattressGroupRate) ? "" : (rules.penalty?.mattressGroupRate ?? "")}
            onChange={(e) => onChange({ ...rules, penalty: { ...rules.penalty, mattressGroupRate: parseVal(e) } })}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
        </div>
        <div>
          <Label htmlFor="manualDiscountMax" className="text-xs" style={{ color: "var(--admin-text-main)" }}>
            {PRICING_RULES_TEXT.manualDiscountMax}
          </Label>
          <Input
            id="manualDiscountMax"
            aria-label={PRICING_RULES_TEXT.manualDiscountMax}
            type="number"
            value={rules.manualDiscountMax === undefined || Number.isNaN(rules.manualDiscountMax) ? "" : rules.manualDiscountMax}
            onChange={(e) => onChange({ ...rules, manualDiscountMax: e.target.value === "" ? undefined : parseInt(e.target.value, 10) })}
            className="h-8 mt-1"
            style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
          />
          <WonHint value={rules.manualDiscountMax} />
        </div>
        {PREPAY_TERMS.map((term) => {
          const key = `prepay${term}` as keyof typeof PRICING_RULES_TEXT;
          const label = PRICING_RULES_TEXT[key] as string;
          return (
            <div key={term}>
              <Label htmlFor={key} className="text-xs" style={{ color: "var(--admin-text-main)" }}>
                {label}
              </Label>
              <Input
                id={key}
                aria-label={label}
                type="number"
                value={Number.isNaN(rules.prepay?.[term]) ? "" : (rules.prepay?.[term] ?? "")}
                onChange={(e) => updatePrepay(term, parseVal(e))}
                className="h-8 mt-1"
                style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
              />
            </div>
          );
        })}
        {BUSINESS_TERMS.map((term) => {
          const key = `business${term}` as keyof typeof PRICING_RULES_TEXT;
          const label = PRICING_RULES_TEXT[key] as string;
          return (
            <div key={term}>
              <Label htmlFor={key} className="text-xs" style={{ color: "var(--admin-text-main)" }}>
                {label}
              </Label>
              <Input
                id={key}
                aria-label={label}
                type="number"
                value={Number.isNaN(rules.business?.[term]) ? "" : (rules.business?.[term] ?? "")}
                onChange={(e) => updateBusiness(term, parseVal(e))}
                className="h-8 mt-1"
                style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
