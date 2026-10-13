import { useState } from "react";
import { toast } from "sonner";
import { Clock, Calendar, CheckCircle2, XCircle, RefreshCw, Layers, ShieldCheck } from "lucide-react";
import AdminShell from "./AdminShell";
import { Button } from "@/components/ui/button";
import { AdminHandoverNotes } from "@/components/admin/AdminHandoverNotes";
import { AdminBulkTagManager } from "@/components/admin/AdminBulkTagManager";
import { SystemStatusWidget } from "@/components/admin/SystemStatusWidget";
import { SecurityAlerts } from "@/components/admin/SecurityAlerts";
import { ClientErrorsPanel } from "@/components/admin/ClientErrorsPanel";
import { SchedulePublicationForm } from "@/components/admin/SchedulePublicationForm";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { sortUpcomingFirst } from "@/lib/listSort";
import { LIST_SORT_TEXT } from "@/lib/listSortText";
import "./AdminOperationsMonitor.css";

export default function AdminOperationsMonitor() {
  const utils = trpc.useUtils();
  const tagsQuery = trpc.adminOps.tags.useQuery(undefined, { retry: false });
  const scheduledQuery = trpc.adminOps.scheduledPublications.useQuery(undefined, { retry: false });

  const cancelScheduled = trpc.adminOps.cancelScheduledPublication.useMutation({
    onSuccess: () => {
      utils.adminOps.scheduledPublications.invalidate();
      toast.success("예약 작업이 취소되었습니다.");
    },
    onError: (err) => toast.error(err.message || "작업 취소 실패."),
  });

  const scheduled = sortUpcomingFirst(scheduledQuery.data ?? [], (s) => s.publishAt);
  const tags = tagsQuery.data ?? [];

  return (
    <AdminShell eyebrow="OPERATIONS CONTROL" title="지점 운영 관제 & 자동화 스케줄">
      <div className="admin-operations-shell">
        <header className="admin-operations-header">
          <div>
            <h1>지점 자동화 & 태그 운영 관제 센터</h1>
            <p>교대 인계 메모, 카탈로그 제품 태그 일괄 부여, 예약 배포 스케줄을 한곳에서 운영합니다.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { tagsQuery.refetch(); scheduledQuery.refetch(); }}>
            <RefreshCw size={14} className="mr-1" /> 실시간 새로고침
          </Button>
        </header>

        {/* -1. 보안 위협 및 이상 징후 관제 위젯 */}
        <SecurityAlerts />

        {/* 0. 시스템 백업 및 동기화 무결성 위젯 */}
        <SystemStatusWidget />

        {/* 0.5. 자체 클라이언트 브라우저 오류 관제 */}
        <ClientErrorsPanel />

        {/* 1. 지점 교대 인계 & 비상 공지 허브 */}
        <AdminHandoverNotes />

        {/* 2. 제품 태그 일괄 배치 관리자 */}
        <AdminBulkTagManager tags={tags} />

        {/* 3. 자동화 예약 게시 스케줄 타임라인 */}
        <SchedulePublicationForm />
        <section className="admin-operations-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
            <div>
              <strong style={{ fontSize: "14px", color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
                <Calendar size={16} color="var(--admin-accent-text)" /> 자동화 예약 게시 스케줄러
              </strong>
              <small style={{ color: "var(--admin-text-muted)" }}>지정된 시간에 맞춰 쇼룸 장면 및 제품 카탈로그가 자동 게시됩니다.</small>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{LIST_SORT_TEXT.upcomingFirst}</span>
              <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>총 {scheduled.length}건 예약됨</span>
            </div>
          </div>

          <div className="admin-scheduled-list">
            {scheduled.map((job) => {
              const diffMs = new Date(job.publishAt).getTime() - Date.now();
              const isPast = diffMs <= 0;
              const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
              const diffMins = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));

              return (
                <div key={job.id} className="admin-scheduled-item">
                  <div className="admin-scheduled-left">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <Clock size={14} color="var(--admin-accent-text)" />
                      <strong>장면 [{job.sceneId}] 자동 배포 예약</strong>
                      <span className={`admin-status-pill ${job.status === "completed" ? "pill-completed" : "pill-scheduled"}`}>
                        {job.status === "completed" ? "게시 완료" : isPast ? "실행 대기 중" : `${diffHours}시간 ${diffMins}분 후 실행`}
                      </span>
                    </div>
                    <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>
                      예약 일시: {fmtKst(job.publishAt)} · 대상 제품 {job.productIds.length}개
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    {job.status === "scheduled" && (
                      <Button size="sm" variant="ghost" onClick={() => cancelScheduled.mutate({ taskUid: job.taskUid })} disabled={cancelScheduled.isPending} style={{ color: "var(--admin-danger-text)" }}>
                        <XCircle size={13} className="mr-1" /> 예약 취소
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {!scheduled.length && (
              <div style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted)", fontSize: "12px" }}>
                현재 예약된 자동 배포 작업이 없습니다.
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
