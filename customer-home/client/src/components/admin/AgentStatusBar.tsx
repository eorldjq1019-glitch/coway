import { useState, useEffect } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import "./AgentStatusBar.css";

const STATUS_LABELS: Record<string, string> = {
  on_duty: "출근 (상담 가용)",
  break: "자리비움 / 식사",
  meeting: "외근 / 실측 방문",
  off_duty: "퇴근",
};

export function AgentStatusBar() {
  const utils = trpc.useUtils();
  const todayQuery = trpc.attendance.todayStatus.useQuery(undefined, {
    retry: false,
    refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.AGENT_STATUS),
    refetchIntervalInBackground: false,
  });
  const [currentStatus, setCurrentStatus] = useState<string>("off_duty");

  useEffect(() => {
    if (todayQuery.data?.workStatus) {
      setCurrentStatus(todayQuery.data.workStatus);
    }
  }, [todayQuery.data]);

  const setStatusMutation = trpc.attendance.setWorkStatus.useMutation({
    onSuccess: (data) => {
      setCurrentStatus(data.record.workStatus);
      utils.attendance.todayStatus.invalidate();
      utils.attendance.listAgentsWithStatus.invalidate();
      toast.success(`근태 상태가 [${STATUS_LABELS[data.record.workStatus]}]으로 변경되었습니다.`);
    },
    onError: (err) => {
      toast.error(err.message || "근태 상태 변경에 실패했습니다.");
    },
  });

  const handleChange = (newStatus: any) => {
    setStatusMutation.mutate({ workStatus: newStatus });
  };

  return (
    <div className="agent-status-bar">
      <span className={`agent-status-dot status-${currentStatus}`} />
      <select
        className="agent-status-select"
        value={currentStatus}
        onChange={(e) => handleChange(e.target.value)}
        disabled={setStatusMutation.isPending}
        aria-label="상담원 근태 및 상담 가용성 상태"
      >
        <option value="on_duty">출근 (상담 가용)</option>
        <option value="break">자리비움 / 식사</option>
        <option value="meeting">외근 / 실측 방문</option>
        <option value="off_duty">퇴근</option>
      </select>
    </div>
  );
}
