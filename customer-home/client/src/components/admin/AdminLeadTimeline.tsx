import { Clock, PhoneCall, FileText, MapPin, MessageSquare, Tag, RotateCcw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import "./AdminLeadTimeline.css";

interface Props {
  consultationId: string;
}

const TYPE_ICONS: Record<string, any> = {
  call: PhoneCall,
  quote_sent: FileText,
  visit: MapPin,
  status_change: Tag,
  note: MessageSquare,
  reapplied: RotateCcw,
};

export function AdminLeadTimeline({ consultationId }: Props) {
  const activitiesQuery = trpc.crmActivities.list.useQuery({ consultationId }, { retry: false });
  const activities = activitiesQuery.data ?? [];

  return (
    <div className="admin-timeline-wrap">
      {activities.map((act) => {
        const IconComponent = TYPE_ICONS[act.type] || MessageSquare;
        return (
          <div key={act.id} className="admin-timeline-item">
            <span className="admin-timeline-dot" />
            <div className="admin-timeline-meta">
              <IconComponent size={12} color="var(--admin-accent-text)" />
              <strong>{act.actorName}</strong> · <Clock size={10} /> {fmtKst(act.createdAt)}
            </div>
            <div className="admin-timeline-note">{act.note}</div>
          </div>
        );
      })}
      {!activities.length && (
        <div style={{ textAlign: "center", padding: "20px", color: "var(--admin-text-muted)", fontSize: "12px" }}>
          기록된 활동 내역이 없습니다.
        </div>
      )}
    </div>
  );
}
