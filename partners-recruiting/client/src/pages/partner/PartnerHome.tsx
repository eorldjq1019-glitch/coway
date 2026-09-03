import React, { useState } from "react";
import { useParams } from "wouter";
import { Copy, Check, TrendingUp, Users, CheckCircle2, Wallet, Share2 } from "lucide-react";
import { toast } from "sonner";
import { PartnerLayout } from "./PartnerLayout";
import { PartnerContractModal } from "@/components/PartnerContractModal";

export const PartnerHome: React.FC = () => {
  const params = useParams<{ token: string }>();
  const token = params.token || "demo-token";
  const [copied, setCopied] = useState(false);
  const [showContractModal, setShowContractModal] = useState(() => {
    return !localStorage.getItem(`contractAccepted_${token}`);
  });

  // Mock initial dashboard state
  const referralCode = "COWAY-PARTNER-777";
  const shareLink = `https://coway.live/r/${referralCode}`;

  const stats = [
    { label: "누적 유입 고객", value: "48명", icon: Users, color: "text-blue-400" },
    { label: "상담 진행", value: "14건", icon: TrendingUp, color: "text-amber-400" },
    { label: "청약/계약 완료", value: "8건", icon: CheckCircle2, color: "text-emerald-400" },
    { label: "예상 누적 정산금", value: "928,320원", icon: Wallet, color: "text-cyan-400" },
  ];

  const settlements = [
    { month: "2026년 08월", contracts: 5, gross: 600000, tax: 19800, net: 580200, status: "지급완료" },
    { month: "2026년 09월 (예정)", contracts: 3, gross: 360000, tax: 11880, net: 348120, status: "정산대기" },
  ];

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareLink);
    setCopied(true);
    toast.success("나만의 코웨이 렌탈 추천 링크가 복사되었습니다.");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <PartnerLayout token={token}>
      <div className="space-y-6">
        {/* 상단 프로필 및 공유 링크 카드 */}
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-300 ring-1 ring-cyan-500/30">
                인증된 파트너스
              </span>
              <h1 className="mt-2 text-xl font-extrabold text-white">파트너 활동 대시보드</h1>
              <p className="text-xs text-slate-400 mt-0.5">내 추천 코드로 유입된 고객의 실시간 렌탈 계약 성과를 확인하세요.</p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2">
              <div className="px-2">
                <div className="text-[10px] text-slate-500 font-bold uppercase">내 추천 코드</div>
                <div className="font-mono text-sm font-bold text-cyan-400">{referralCode}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "복사됨" : "공유 링크 복사"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4대 핵심 지표 카드 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs font-medium">{s.label}</span>
                  <Icon className={`h-4 w-4 ${s.color}`} />
                </div>
                <div className="text-lg font-bold text-white tracking-tight">{s.value}</div>
              </div>
            );
          })}
        </div>

        {/* 월별 수수료 정산 명세 */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">월별 수수료 정산 내역 (원천징수 3.3% 자동 반영)</h3>
            <span className="text-[11px] text-slate-500">매월 10일 정기 입금</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">정산월</th>
                  <th className="py-2.5 px-3">완료 건수</th>
                  <th className="py-2.5 px-3">총 수수료</th>
                  <th className="py-2.5 px-3">원천징수세액 (3.3%)</th>
                  <th className="py-2.5 px-3 text-cyan-300">실 수령액</th>
                  <th className="py-2.5 px-3 text-right">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {settlements.map((item) => (
                  <tr key={item.month} className="hover:bg-slate-900/50">
                    <td className="py-3 px-3 font-medium text-white">{item.month}</td>
                    <td className="py-3 px-3">{item.contracts}건</td>
                    <td className="py-3 px-3">{item.gross.toLocaleString()}원</td>
                    <td className="py-3 px-3 text-rose-300">-{item.tax.toLocaleString()}원</td>
                    <td className="py-3 px-3 font-bold text-cyan-300">{item.net.toLocaleString()}원</td>
                    <td className="py-3 px-3 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                        item.status === "지급완료"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <PartnerContractModal
          open={showContractModal}
          partnerId={token}
          partnerName="파트너스"
          onAccepted={() => {
            localStorage.setItem(`contractAccepted_${token}`, new Date().toISOString());
            setShowContractModal(false);
            toast.success("파트너스 표준 계약 및 규정 동의가 완료되었습니다.");
          }}
        />
      </div>
    </PartnerLayout>
  );
};
export default PartnerHome;
