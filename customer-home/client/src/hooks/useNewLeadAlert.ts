import { useEffect, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import { adminPath } from "@/lib/adminPath";

export function useNewLeadAlert() {
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    return localStorage.getItem("new-lead-sound-enabled") !== "false";
  });
  const [newLeadCount, setNewLeadCount] = useState<number>(0);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    return typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "default";
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audioRef.current = new Audio("/sounds/new-lead.mp3");
  }, []);

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    localStorage.setItem("new-lead-sound-enabled", enabled ? "true" : "false");
  };

  const requestNotificationPermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      return perm;
    }
    return "denied";
  };

  const playAlertSound = useCallback(() => {
    if (soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {
        // audio play blocked before user interaction
      });
    }
  }, [soundEnabled]);

  const triggerAlert = useCallback(
    (lead: { name?: string; channel?: string; id?: string }) => {
      setNewLeadCount((prev) => prev + 1);
      playAlertSound();

      const customerName = lead.name
        ? lead.name.length > 2
          ? `${lead.name[0]}*${lead.name.slice(2)}`
          : `${lead.name[0]}*`
        : "고객";

      toast.info(`신규 상담 접수: ${customerName}님 (${lead.channel || "온라인"})`, {
        description: "신규 리드가 도착했습니다. 지금 접수 상태를 확인하세요.",
        action: {
          label: "열기",
          onClick: () => {
            window.location.href = adminPath("/customers");
          },
        },
      });

      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification("신규 상담 접수", {
          body: `${customerName}님의 상담 신청이 접수되었습니다.`,
          icon: "/favicon.ico",
        });
      }
    },
    [playAlertSound]
  );

  useEffect(() => {
    const originalTitle = document.title;
    if (newLeadCount > 0) {
      document.title = `(${newLeadCount}) 신규 상담 - 코웨이 관리자`;
    }
    return () => {
      document.title = originalTitle;
    };
  }, [newLeadCount]);

  const clearAlerts = () => {
    setNewLeadCount(0);
  };

  return {
    soundEnabled,
    setSoundEnabled,
    newLeadCount,
    clearAlerts,
    triggerAlert,
    notificationPermission,
    requestNotificationPermission,
  };
}
