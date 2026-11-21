import { ChevronDown, ChevronRight } from "lucide-react";
import { DevFeatureCard, type DevFeatureCardFlag } from "./DevFeatureCard";
import type { FlagGroup } from "@/lib/featureFlagGroups";
import { isEmergencyExempt } from "../../../../shared/featureFlagWiring";

export function DevFlagGroupSection({ group, collapsed, compact, isEmergencyActive, pending, onToggleCollapse, onToggleFlag, onToggleGroup }: {
  group: FlagGroup<DevFeatureCardFlag>;
  collapsed: boolean;
  compact: boolean;
  isEmergencyActive: boolean;
  pending: boolean;
  onToggleCollapse: () => void;
  onToggleFlag: (flag: DevFeatureCardFlag) => void;
  onToggleGroup: (nextOn: boolean) => void;
}) {
  const onCount = group.flags.filter((f) => f.isEnabled).length;
  const allOn = group.flags.length > 0 && onCount === group.flags.length;
  const gridId = `dev-flag-grid-${group.category}`;
  return (
    <section className="dev-flag-group">
      <div className="dev-flag-group-head">
        <h3 className="dev-flag-group-title">
          <button type="button" className="dev-flag-group-toggle" aria-expanded={!collapsed} aria-controls={gridId} onClick={onToggleCollapse}>
            {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
            {group.label} <span className="dev-flag-group-count">{group.flags.length}개 · 켜짐 {onCount}</span>
          </button>
        </h3>
        <button
          type="button"
          className={`dev-switch-btn dev-group-switch ${allOn ? "on" : "off"}`}
          aria-label={`${group.label} 전체 ${allOn ? "끄기" : "켜기"}`}
          disabled={pending || isEmergencyActive}
          onClick={() => onToggleGroup(!allOn)}
        >
          <span className="switch-knob" /><span className="switch-text">{allOn ? "전체 켜짐" : "전체 켜기"}</span>
        </button>
      </div>
      {!collapsed && (
        <div id={gridId} className="dev-features-grid">
          {group.flags.map((flag) => (
            <DevFeatureCard
              key={flag.key}
              flag={flag}
              compact={compact}
              isEffectiveOn={isEmergencyActive && !isEmergencyExempt(flag.key) ? false : flag.isEnabled}
              disabled={pending || isEmergencyActive}
              onToggle={() => onToggleFlag(flag)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
