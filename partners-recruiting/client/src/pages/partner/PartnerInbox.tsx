import React from "react";
import { useParams } from "wouter";
import { Users, Lock, Shield, Clock, CheckCircle } from "lucide-react";
import { PartnerLayout } from "./PartnerLayout";

interface ReferredLead {
  id: string;
  name: string;
  phone: string;
  status: "new" | "assigned" | "consulting" | "contract" | "installed";
  date: string;
}

export const PartnerInbox: React.FC = () => {
  const params = useParams<{ token: string }>();
  const token = params.token || "demo-token";

  const leads: ReferredLead[] = [
    { id: "ref-01", name: "김*수", phone: "010-****-1234", status: "installed", date: "2026-09-02" },
    { id: "ref-02", name: "이*영", phone: "010-****-5678", status: "contract", date: "2026-09-01" },
    { id: "ref-03", name: "박*호", phone: "010-****-9012", status: "consulting", date: "2026-08-30" },
    { id: "ref-04", name: "최*진", phone: "010-****-3456", status: "assigned", date: "2026-08-28" },
    { id: "ref-05", name: "정*우", phone: "010-****-7890", status: "new", date: "2026-08-26" },
  ];

  const getStatusBadge = (status: ReferredLead["status"]) => {
    switch (status) {
      case "installed":
        return <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300 font-semibold text-[11px]">설치완료</span>;
      case "contract":
        return <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-cyan-300 font-semibold text-[11px]">청약체결</span>;
      case "consulting":
        return <span className="rounded bg-blue-500/20 px-2 py-0.5 text-blue-300 font-semibold text-[11px]">상담중</span>;
      case "assigned":
        return <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300 font-semibold text-[11px]">플래너배정</span>;
      default:
        return <span className="rounded bg-slate-700/60 px-2 py-0.5 text-slate-300 font-semibold text-[11px]">접수완료</span>;
    }
  };

  return (
    <PartnerLayout token={token}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Users className="h-5 w-5 text-cyan-400" />
              내 추천 유입 고객 현황
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              내 링크를 통해 접수된 고객의 실시간 진행 현황입니다.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-amber-400/90 bg-amber-950/30 border border-amber-800/40 px-3 py-1.5 rounded-xl">
            <Lock className="h-3.5 w-3.5" />
            <span>개인정보보호법에 따라 세부 상담 메모는 비공개됩니다.</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">접수일시</th>
                  <th className="py-3 px-4">고객명 (익명화)</th>
                  <th className="py-3 px-4">연락처 (마스킹)</th>
                  <th className="py-3 px-4">진행 상태</th>
                  <th className="py-3 px-4 text-right">보안 등급</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-900/50 transition">
                    <td className="py-3 px-4 text-slate-400 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      <span>{lead.date}</span>
                    </td>
                    <td className="py-3 px-4 font-medium text-white">{lead.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">{lead.phone}</td>
                    <td className="py-3 px-4">{getStatusBadge(lead.status)}</td>
                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Shield className="h-3 w-3 text-emerald-400" />
                        PIPA 보호
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PartnerLayout>
  );
};
export default PartnerInbox;
