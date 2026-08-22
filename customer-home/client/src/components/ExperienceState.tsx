import { AlertCircle, ArrowRight, Inbox, Loader2, RefreshCw } from "lucide-react";
import { LoadingSkeleton } from "./LoadingSkeleton";

type ExperienceStateProps = {
  kind: "loading" | "empty" | "error";
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionKind?: "retry" | "navigate";
  className?: string;
};

export function ExperienceState({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  actionKind = "retry",
  className = "",
}: ExperienceStateProps) {
  const Icon = kind === "loading" ? Loader2 : kind === "error" ? AlertCircle : Inbox;
  const ActionIcon = actionKind === "navigate" ? ArrowRight : RefreshCw;

  return (
    <div
      className={`experience-state experience-state-${kind} ${className}`}
      role={kind === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      {kind === "loading" ? (
        <LoadingSkeleton lines={3} className="experience-skeleton" />
      ) : (
        <Icon size={26} />
      )}
      <strong>{title}</strong>
      <p>{description}</p>
      {actionLabel && onAction ? (
        <button type="button" onClick={onAction}>
          <ActionIcon size={14} /> {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
