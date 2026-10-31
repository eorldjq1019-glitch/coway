import React, { useEffect, useState } from "react";
import { Save, RotateCcw, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import {
  COMMISSION_TRACKS, TRACK_LABELS, DEFAULT_COMMISSION_TABLE, tiersForTrack,
  type CommissionTierRow,
} from "@shared/commissionTiers";
import { WonHint } from "@/components/admin/WonHint";
import "./AdminCommissionTableCard.css";

/**
 * 파트너스 건당 단가표 편집.
 * 이 값이 파트너 화면의 단가표와 월 정산 금액을 동시에 정한다.
 */
export function AdminCommissionTableCard() {
  const utils = trpc.useUtils();
  const saved = trpc.partnerSettlement.commissionTable.useQuery(undefined, { retry: false });
  const [rows, setRows] = useState<CommissionTierRow[]>(DEFAULT_COMMISSION_TABLE);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (saved.data && saved.data.length > 0) { setRows(saved.data); setDirty(false); }
  }, [saved.data]);

  const save = trpc.partnerSettlement.updateCommissionTable.useMutation({
    onSuccess: async () => {
      toast.success("단가표를 저장했습니다. 파트너 화면과 정산에 함께 반영됩니다.");
      await utils.partnerSettlement.commissionTable.invalidate();
      setDirty(false);
    },
    onError: (e) => toast.error(e.message || "저장에 실패했습니다."),
  });

  const setPerUnit = (track: string, minCount: number, value: number) => {
    setRows((prev) => prev.map((r) => (r.track === track && r.minCount === minCount ? { ...r, perUnitKrw: Math.max(0, Math.round(value)) } : r)));
    setDirty(true);
  };

  return (
    <section className="commission-card">
      <header className="commission-card-head">
        <div>
          <h3><Coins size={15} /> 장팀장렌탈 건당 단가표</h3>
        </div>
        <div className="commission-card-actions">
          <Button type="button" variant="outline" size="sm" disabled={!dirty} onClick={() => { setRows(saved.data?.length ? saved.data : DEFAULT_COMMISSION_TABLE); setDirty(false); }}>
            <RotateCcw size={13} /> 되돌리기
          </Button>
          <Button type="button" size="sm" disabled={save.isPending} onClick={() => save.mutate(rows)}>
            <Save size={13} /> {save.isPending ? "저장 중" : "저장"}
          </Button>
        </div>
      </header>

      <p className="commission-card-hint">
        계약과 소개는 <strong>각각 따로 건수를 세어 각각의 등급</strong>이 적용됩니다.
        건수가 구간 시작값 이상이면 그 구간 단가를 씁니다. 즉 16건은 16건 이상 구간입니다.
      </p>

      <div className="commission-card-grid">
        {COMMISSION_TRACKS.map((track) => (
          <div key={track} className="commission-card-track">
            <h4>{TRACK_LABELS[track]}</h4>
            {tiersForTrack(track, rows).map((row) => (
              <label key={`${row.track}-${row.minCount}`}>
                <span>{row.label}</span>
                <div className="commission-card-input">
                  <Input
                    type="number"
                    min={0}
                    step={10000}
                    value={row.perUnitKrw}
                    onChange={(e) => setPerUnit(track, row.minCount, Number(e.target.value))}
                    aria-label={`${TRACK_LABELS[track]} ${row.label} 건당 지급액`}
                  />
                  <em>원</em>
                </div>
                <WonHint value={row.perUnitKrw} />
              </label>
            ))}
          </div>
        ))}
      </div>

      {saved.isError && (
        <p className="commission-card-warn">
          아직 저장된 단가표가 없습니다. 위 값을 확인하고 저장하면 정산이 시작됩니다.
        </p>
      )}
    </section>
  );
}
