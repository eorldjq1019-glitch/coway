import { Eye, History, RotateCcw, Rocket, Save, Send, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";

interface Props {
  workflowStatus: "draft" | "review" | "published" | "rollback";
  version: number;
  changeHistory: Array<{ status: string; at: string; version: number }>;
  isSaving: boolean;
  saved: boolean;
  hasPublishedSnapshot: boolean;
  scheduleAt: string;
  isSchedulePending: boolean;
  onOpenPreview: () => void;
  onRequestReview: () => void;
  onRollback: () => void;
  onPublish: () => void;
  onSaveDraft: () => void;
  onScheduleChange: (val: string) => void;
  onScheduleSubmit: () => void;
}

export function AdminSceneEditorHeader({
  workflowStatus,
  version,
  changeHistory,
  isSaving,
  saved,
  hasPublishedSnapshot,
  scheduleAt,
  isSchedulePending,
  onOpenPreview,
  onRequestReview,
  onRollback,
  onPublish,
  onSaveDraft,
  onScheduleChange,
  onScheduleSubmit,
}: Props) {
  const meQuery = trpc.admin.me.useQuery();
  const userRole = meQuery.data?.role ?? "agent";
  const canPublish = userRole === "president" || userRole === "branch_manager" || userRole === "manager" || userRole === "super_admin";

  return (
    <>
      <header className="admin-editor-header">
        <div className="admin-editor-brand">
          <span className="admin-editor-mark">01</span>
          <div>
            <strong>RENTAL OPERATIONS</strong>
            <small>문턱 너머의 하루 · Scene Composer</small>
          </div>
        </div>
        <div className="admin-editor-header-actions">
          <Badge variant="outline" className={`admin-workflow-badge status-${workflowStatus}`}>
            <span /> {workflowStatus === "draft" ? "초안" : workflowStatus === "review" ? "검토 대기" : workflowStatus === "published" ? "게시됨" : "롤백됨"} · v{version}
          </Badge>
          <details className="admin-history-popover">
            <summary><History size={15} /> 변경 이력</summary>
            <div>
              {changeHistory.length ? (
                changeHistory.map((item, index) => (
                  <p key={`${item.at}-${index}`}>
                    <strong>{item.status}</strong>
                    <span>v{item.version} · {new Date(item.at).toLocaleString("ko-KR")}</span>
                  </p>
                ))
              ) : (
                <p>이번 세션의 변경 이력이 없습니다.</p>
              )}
            </div>
          </details>
          <Button variant="outline" onClick={onOpenPreview}><Eye size={16} /> 미리보기</Button>
          <Button variant="outline" onClick={onRequestReview}><Send size={16} /> 검토 요청</Button>
          <Button variant="outline" onClick={onRollback} disabled={!hasPublishedSnapshot || !canPublish}><RotateCcw size={16} /> 롤백</Button>
          <Button onClick={onPublish} disabled={isSaving || !canPublish} title={!canPublish ? "게시는 팀장/대표 권한이 필요합니다." : "고객 화면에 즉시 게시"} style={!canPublish ? { opacity: 0.6, cursor: "not-allowed" } : undefined}>
            {!canPublish ? <Lock size={15} className="mr-1" /> : <Rocket size={16} className="mr-1" />}
            {isSaving ? "저장 중..." : "게시"}
          </Button>
          <Button onClick={onSaveDraft} disabled={isSaving}><Save size={16} className="mr-1" /> {saved ? "저장됨" : isSaving ? "저장 중..." : "초안 저장"}</Button>
        </div>
      </header>
      <div className="admin-schedule-bar">
        <span>
          <strong>예약 게시</strong>
          <small>지정 시간에 현재 장면 순서를 자동 게시합니다.</small>
        </span>
        <input type="datetime-local" value={scheduleAt} onChange={(e) => onScheduleChange(e.target.value)} aria-label="예약 게시 시간" />
        <Button variant="outline" onClick={onScheduleSubmit} disabled={!scheduleAt || isSchedulePending || !canPublish}>
          {isSchedulePending ? "예약 중..." : "예약 등록"}
        </Button>
      </div>
    </>
  );
}
