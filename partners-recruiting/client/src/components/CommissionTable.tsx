import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { COMMISSION_TRACKS, TRACK_LABELS, rowsForTrack, type CommissionTierRow } from "@shared/commissionTable";
import "./CommissionTable.css";

function formatMan(krw: number): string {
  if (krw % 10000 === 0) return `${(krw / 10000).toLocaleString("ko-KR")}만원`;
  return `${krw.toLocaleString("ko-KR")}원`;
}

/** 구간 설명. 다음 구간의 시작 건수에서 1을 빼 "11~15건" 형태로 만든다. */
function rangeText(rows: CommissionTierRow[], index: number): string {
  const row = rows[index];
  const next = rows[index + 1];
  if (!next) return `${row.minCount}건 이상`;
  const upper = next.minCount - 1;
  if (row.minCount === 0) return `${upper}건 이하`;
  if (row.minCount === upper) return `${upper}건`;
  return `${row.minCount}~${upper}건`;
}

/**
 * 파트너에게 보여 주는 건당 단가표.
 * 금액은 관리자 CMS에 저장된 값만 쓴다. 값이 없으면 표 자체를 감춘다.
 */
export function CommissionTable() {
  const { data } = trpc.public.config.useQuery();
  const table = (data as { commissionTable?: CommissionTierRow[] | null } | undefined)?.commissionTable;
  const asOf = data?.commission?.asOf ?? null;

  const tracks = useMemo(
    () => (table ? COMMISSION_TRACKS.map((track) => ({ track, rows: rowsForTrack(table, track) })).filter((t) => t.rows.length > 0) : []),
    [table],
  );

  if (tracks.length === 0) return null;

  return (
    <section className="commission-table-section" aria-labelledby="commission-table-heading">
      <h2 id="commission-table-heading">활동 건수별 건당 지급 단가</h2>
      <p className="commission-table-lead">
        직접 계약과 소개는 각각 따로 세어 각각의 등급이 적용됩니다.
      </p>

      <div className="commission-table-grid">
        {tracks.map(({ track, rows }) => (
          <div key={track} className={`commission-track commission-track-${track}`}>
            <h3>{TRACK_LABELS[track]}</h3>
            <table>
              <thead>
                <tr>
                  <th scope="col">활동 건수</th>
                  <th scope="col">건당 지급</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${row.track}-${row.minCount}`}>
                    <th scope="row">{rangeText(rows, index)}</th>
                    <td>{formatMan(row.perUnitKrw)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <p className="commission-table-note">
        지급액은 세전 기준이며 사업소득 원천징수 3.3%가 공제됩니다. 소개 건은 고객 연락처를 전달하고 상담은 본사가 진행하는 경우입니다.
        표는 기본 수수료 예시이며 실제 지급액은 계약 조건에 따라 달라질 수 있습니다.
        {asOf ? ` (기준 시점: ${asOf})` : ""}
      </p>
    </section>
  );
}
