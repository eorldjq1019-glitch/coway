import { useState } from "react";
import { X, Send, Phone, MessageSquare, Clock, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import "./AdminLeadDetailDrawer.css";

interface LeadDetailDrawerProps {
  consultation: {
    id: string;
    customerName: string;
    phone: string;
    region?: string | null;
    status: string;
    preferredTime?: string | null;
    source?: string | null;
    createdAt?: string | Date;
  };
  onClose: () => void;
}

export function AdminLeadDetailDrawer({ consultation, onClose }: LeadDetailDrawerProps) {
  const [showFullPhone, setShowFullPhone] = useState(false);
  const [note, setNote] = useState("");
  const [activityType, setActivityType] = useState<"call" | "visit" | "quote_sent" | "note">("call");

  const utils = trpc.useUtils();
  const activitiesQuery = trpc.crmActivities.list.useQuery({
    consultationId: consultation.id,
  });

  const addActivity = trpc.crmActivities.add.useMutation({
    onSuccess: () => {
      setNote("");
      utils.crmActivities.list.invalidate({ consultationId: consultation.id });
      toast.success("상담 이력이 등록되었습니다.");
    },
    onError: (err) => {
      toast.error(err.message || "이력 등록에 실패했습니다.");
    },
  });

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    addActivity.mutate({
      consultationId: consultation.id,
      type: activityType,
      note: note.trim(),
    });
  };

  const maskedPhone = consultation.phone
    ? consultation.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1-****-$2")
    : "연락처 없음";

  return (
    <div className="admin-drawer-overlay" onClick={onClose}>
      <aside className="admin-drawer-container" onClick={(e) => e.stopPropagation()}>
        <header className="admin-drawer-header">
          <div>
            <div style={{ fontSize: "10px", color: "#a25530", fontWeight: 700 }}>LEAD INTELLIGENCE</div>
            <h3>{consultation.customerName} 고객 상담</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </Button>
        </header>

        <div className="admin-drawer-body">
          <section className="admin-drawer-section">
            <h4>기본 고객 정보</h4>
            <div className="admin-drawer-field">
              <span>연락처</span>
              <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                {showFullPhone ? consultation.phone : maskedPhone}
                <button
                  type="button"
                  style={{ border: 0, background: "transparent", cursor: "pointer", color: "#8c796d" }}
                  onClick={() => setShowFullPhone(!showFullPhone)}
                  aria-label="연락처 마스킹 토글"
                >
                  {showFullPhone ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </strong>
            </div>
            <div className="admin-drawer-field">
              <span>희망 지역</span>
              <strong>{consultation.region || "전국/미지정"}</strong>
            </div>
            <div className="admin-drawer-field">
              <span>상담 상태</span>
              <strong style={{ color: "#d46f3a" }}>{consultation.status}</strong>
            </div>
            <div className="admin-drawer-field">
              <span>희망 시간대</span>
              <strong>{consultation.preferredTime || "상시 가능"}</strong>
            </div>
          </section>

          <section className="admin-drawer-section">
            <h4>새 상담 활동 기록</h4>
            <form onSubmit={handleAddNote} style={{ display: "grid", gap: "8px" }}>
              <div style={{ display: "flex", gap: "6px" }}>
                <Button
                  type="button"
                  size="sm"
                  variant={activityType === "call" ? "default" : "outline"}
                  onClick={() => setActivityType("call")}
                >
                  <Phone size={12} className="mr-1" /> 통화
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activityType === "visit" ? "default" : "outline"}
                  onClick={() => setActivityType("visit")}
                >
                  <Clock size={12} className="mr-1" /> 방문
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activityType === "note" ? "default" : "outline"}
                  onClick={() => setActivityType("note")}
                >
                  <MessageSquare size={12} className="mr-1" /> 메모
                </Button>
              </div>
              <div style={{ display: "flex", gap: "6px" }}>
                <Input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="상담 내용, 고객 반응, 후속 조치 입력..."
                  disabled={addActivity.isPending}
                />
                <Button type="submit" size="sm" disabled={addActivity.isPending || !note.trim()}>
                  <Send size={14} />
                </Button>
              </div>
            </form>
          </section>

          <section className="admin-drawer-section">
            <h4>상담 타임라인 ({activitiesQuery.data?.length ?? 0})</h4>
            <div className="admin-timeline">
              {activitiesQuery.data?.map((act) => (
                <div className="admin-timeline-item" key={act.id}>
                  <div className="admin-timeline-meta">
                    <strong>{act.actorName}</strong> · {new Date(act.createdAt).toLocaleString("ko-KR")}
                  </div>
                  <div className="admin-timeline-note">{act.note}</div>
                </div>
              ))}
              {!activitiesQuery.data?.length && (
                <div style={{ color: "#98877b", fontSize: "11px", textAlign: "center", padding: "12px 0" }}>
                  아직 등록된 활동 이력이 없습니다.
                </div>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
