import { z } from "zod";
import { router, firebaseAgentProcedure } from "../_core/trpc.js";
import { setAgentWorkStatus, getAgentTodayAttendance, listOnDutyAgents } from "../db/attendance.js";

export const attendanceRouter = router({
  // 본인 실시간 출퇴근/가용성 상태 변경
  setWorkStatus: firebaseAgentProcedure
    .input(
      z.object({
        workStatus: z.enum(["on_duty", "break", "meeting", "off_duty"]),
        branchId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const openId = ctx.user?.openId;
      if (!openId) throw new Error("인증된 상담원 정보가 없습니다.");
      const branchId = ctx.user?.branchId || input.branchId;
      if (!branchId) throw new Error("소속 지점이 지정되지 않은 계정입니다.");
      const record = await setAgentWorkStatus(openId, branchId, input.workStatus);
      return { success: true, record };
    }),

  // 오늘 본인의 출근 및 일일 목표 달성 현황 조회
  todayStatus: firebaseAgentProcedure.query(async ({ ctx }) => {
    const openId = ctx.user?.openId;
    if (!openId) return null;
    return await getAgentTodayAttendance(openId);
  }),

  // 관리자/지점장용 지점 내 상담원 실시간 가용성 목록 조회
  listAgentsWithStatus: firebaseAgentProcedure
    .input(z.object({ branchId: z.string().optional() }).optional())
    .query(async ({ input }) => {
      return await listOnDutyAgents(input?.branchId);
    }),
});
