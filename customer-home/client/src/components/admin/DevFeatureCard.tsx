import { Lock, Unlock } from "lucide-react";
import {
  formatFlagCategory,
  formatFlagScope,
  formatFlagStatus,
  formatFlagSwitch,
} from "@/lib/featureFlagLabels";
import { FLAG_WIRING_LABEL, flagWiringOf, type FlagWiring } from "../../../../shared/featureFlagWiring";

const WIRING_COLOR: Record<FlagWiring, string> = {
  server: "var(--admin-success-text)",
  menu: "var(--admin-warning-text)",
  client: "var(--admin-accent-text)",
  none: "var(--admin-text-muted)",
};

export interface DevFeatureCardFlag {
  key: string;
  name: string;
  description: string;
  category: string;
  targetScope: string;
  isEnabled: boolean;
}

export function DevFeatureCard({ flag, isEffectiveOn, disabled, onToggle }: {
  flag: DevFeatureCardFlag;
  isEffectiveOn: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={`dev-feature-card ${isEffectiveOn ? "is-on" : "is-off"}`}>
      <div className="card-top-row">
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span className="card-category-badge">{formatFlagCategory(flag.category)}</span>
          <span className="card-status-badge" style={{ fontSize: "11px", fontWeight: 700, color: WIRING_COLOR[flagWiringOf(flag.key)], padding: "2px 6px" }}>
            {FLAG_WIRING_LABEL[flagWiringOf(flag.key)]}
          </span>
        </div>
        <span className={`card-status-badge ${isEffectiveOn ? "live" : "locked"}`}>
          {isEffectiveOn ? <Unlock size={11} /> : <Lock size={11} />} {formatFlagStatus(isEffectiveOn ? "LIVE" : "LOCKED")}
        </span>
      </div>
      <div className="card-content">
        <h4>{flag.name}</h4><p>{flag.description}</p>
      </div>
      <div className="card-bottom-row">
        <span className="scope-tag">{formatFlagScope(flag.targetScope)}</span>
        <button className={`dev-switch-btn ${flag.isEnabled ? "on" : "off"}`} disabled={disabled} onClick={onToggle}>
          <span className="switch-knob" /><span className="switch-text">{formatFlagSwitch(flag.isEnabled)}</span>
        </button>
      </div>
    </div>
  );
}
