import React from "react";
import { Award, DollarSign, Users } from "lucide-react";

type PerformanceMetricGridProps = {
  totalCodes: number;
  totalUsages: number;
  totalMonthlyRevenue: number;
};

export const PerformanceMetricGrid: React.FC<PerformanceMetricGridProps> = ({
  totalCodes,
  totalUsages,
  totalMonthlyRevenue,
}) => {
  return (
    <div className="performance-metric-grid">
      <article className="performance-metric-card">
        <small className="flex items-center gap-1.5">
          <Award size={14} /> 총 발급 코드
        </small>
        <strong>{totalCodes.toLocaleString()}개</strong>
      </article>
      <article className="performance-metric-card">
        <small className="flex items-center gap-1.5">
          <Users size={14} /> 총 유입 실적
        </small>
        <strong>{totalUsages.toLocaleString()}건</strong>
      </article>
      <article className="performance-metric-card">
        <small className="flex items-center gap-1.5">
          <DollarSign size={14} /> 합산 월 렌탈료
        </small>
        <strong className="text-sky-600">{totalMonthlyRevenue.toLocaleString()}원</strong>
      </article>
    </div>
  );
};
