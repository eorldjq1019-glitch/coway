import { PhoneCall, Trophy, CheckCircle2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import "./AgentGoalTracker.css";

interface Props {
  completedCalls?: number;
  monthlyContracts?: number;
}

export function AgentGoalTracker({ completedCalls = 0, monthlyContracts = 0 }: Props) {
  const callGoal = 10;
  const contractGoal = 3;

  const callPercent = Math.min(100, Math.round((completedCalls / callGoal) * 100));
  const contractPercent = Math.min(100, Math.round((monthlyContracts / contractGoal) * 100));

  return (
    <div className="agent-goal-tracker">
      {/* 1. 오늘의 통화 목표 (10콜) */}
      <div className="agent-goal-item">
        <div className="agent-goal-label">
          <PhoneCall size={12} color="#a25530" />
          <span>오늘 목표 콜: <strong>{completedCalls} / {callGoal}콜</strong> ({callPercent}%)</span>
        </div>
        <div className="agent-goal-bar-bg">
          <div className={`agent-goal-bar-fill ${callPercent >= 100 ? "success" : ""}`} style={{ width: `${callPercent}%` }} />
        </div>
      </div>

      {/* 2. 당월 계약 목표 (3건) */}
      <div className="agent-goal-item">
        <div className="agent-goal-label">
          <Trophy size={12} color="#d97706" />
          <span>당월 계약 목표: <strong>{monthlyContracts} / {contractGoal}건</strong> ({contractPercent}%)</span>
        </div>
        <div className="agent-goal-bar-bg">
          <div className={`agent-goal-bar-fill ${contractPercent >= 100 ? "success" : ""}`} style={{ width: `${contractPercent}%` }} />
        </div>
      </div>
    </div>
  );
}
