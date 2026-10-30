import React, { useState, useRef, useEffect } from "react";
import { Bell, CheckCheck, Volume2, VolumeX, AlertTriangle, PhoneCall, Info } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useNewLeadAlert } from "@/hooks/useNewLeadAlert";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { fmtKst, fmtRelativeKst } from "@/lib/adminDate";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { soundEnabled, setSoundEnabled } = useNewLeadAlert();

  const utils = trpc.useContext();
  const notificationsQuery = trpc.leadInbox.notifications.useQuery(undefined, {
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.NOTIFICATION_BELL, { essential: true }),
    refetchIntervalInBackground: false,
  });

  const readMutation = trpc.leadInbox.readNotification.useMutation({
    onSuccess: () => utils.leadInbox.notifications.invalidate(),
    onError: () => toast.error(ADMIN_STATE_TEXT.notifReadFail),
  });

  const readAllMutation = trpc.leadInbox.readAllNotifications.useMutation({
    onSuccess: () => utils.leadInbox.notifications.invalidate(),
    onError: () => toast.error(ADMIN_STATE_TEXT.notifReadFail),
  });

  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div className="relative" ref={dropdownRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-label="운영 알림 열기"
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "32px",
          height: "32px",
          borderRadius: "8px",
          border: "1px solid var(--admin-card-border)",
          background: "var(--admin-card)",
          color: "var(--admin-text-main)",
          cursor: "pointer",
        }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span
            className="admin-chip-danger"
            style={{
              position: "absolute",
              top: "-4px",
              right: "-4px",
              fontSize: "10px",
              fontWeight: 800,
              padding: "1px 5px",
              borderRadius: "10px",
              lineHeight: 1.2,
            }}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="notification-bell-panel"
          style={{
            position: "absolute",
            right: 0,
            top: "40px",
            width: "320px",
            background: "var(--admin-card)",
            border: "1px solid var(--admin-card-border)",
            borderRadius: "10px",
            boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
            zIndex: 100,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 14px",
              borderBottom: "1px solid var(--admin-card-border)",
              background: "var(--admin-bg)",
            }}
          >
            <strong style={{ fontSize: "13px", color: "var(--admin-text-main)" }}>운영 알림</strong>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? "알림음 끄기" : "알림음 켜기"}
                style={{ background: "none", border: "none", color: "var(--admin-success-text)", cursor: "pointer", padding: 0 }}
              >
                {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} color="var(--admin-text-muted)" />}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => readAllMutation.mutate()}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    background: "none",
                    border: "none",
                    color: "var(--admin-success-text)",
                    fontSize: "11px",
                    cursor: "pointer",
                  }}
                >
                  <CheckCheck size={13} /> 모두 읽음
                </button>
              )}
            </div>
          </div>

          <div style={{ maxHeight: "320px", overflowY: "auto" }}>
            {notifications.length === 0 ? (
              <div style={{ padding: "20px", textAlign: "center", color: "var(--admin-text-muted)", fontSize: "12px" }}>
                새로운 운영 알림이 없습니다.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.isRead) readMutation.mutate({ id: item.id });
                  }}
                  style={{
                    padding: "10px 14px",
                    borderBottom: "1px solid var(--admin-card-border)",
                    background: item.isRead ? "transparent" : "var(--admin-info-soft)",
                    borderLeft: item.isRead ? "none" : "3px solid var(--admin-accent)",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                    {item.type === "sla_alert" ? (
                      <AlertTriangle size={15} color="var(--admin-danger)" style={{ marginTop: "2px", flexShrink: 0 }} />
                    ) : item.type === "lead_new" ? (
                      <PhoneCall size={15} color="var(--admin-success)" style={{ marginTop: "2px", flexShrink: 0 }} />
                    ) : (
                      <Info size={15} color="var(--admin-accent-text)" style={{ marginTop: "2px", flexShrink: 0 }} />
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "12px", fontWeight: item.isRead ? 500 : 700, color: "var(--admin-text-main)" }}>
                          {item.title}
                        </span>
                        <small style={{ fontSize: "10px", color: "var(--admin-text-muted)" }}>
                          {fmtRelativeKst(item.createdAt)}
                        </small>
                      </div>
                      <p style={{ margin: "3px 0 0", fontSize: "11px", color: "var(--admin-text-muted)", lineHeight: 1.4 }}>
                        {item.message}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
