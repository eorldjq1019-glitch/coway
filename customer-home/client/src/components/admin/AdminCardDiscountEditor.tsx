import { Plus, Trash2, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AffiliateCardRule } from "@shared/pricing";
import "./AdminCardDiscountEditor.css";

interface Props {
  cards: AffiliateCardRule[];
  onChange: (cards: AffiliateCardRule[]) => void;
}

/**
 * 제휴카드 청구할인 편집.
 *
 * 예전 화면은 값을 글자로만 그려서 고칠 수가 없었고, 실적 구간을
 * 30/70/150만원으로 **고정**해 두어 실제로는 120만·100만원 구간을 쓰는
 * 카드사 7곳의 최상위 할인이 전부 "0원"으로 보였다.
 * 구간은 카드사마다 다르므로 저장된 값을 그대로 편집한다.
 */
export function AdminCardDiscountEditor({ cards, onChange }: Props) {
  const patchCard = (index: number, patch: Partial<AffiliateCardRule>) => {
    onChange(cards.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const patchTier = (cardIdx: number, tierIdx: number, key: "minSpend" | "discount", value: number) => {
    const card = cards[cardIdx];
    const tiers = card.tiers.map((t, i) => (i === tierIdx ? { ...t, [key]: Math.max(0, Math.round(value)) } : t));
    patchCard(cardIdx, { tiers });
  };

  const addTier = (cardIdx: number) => {
    const card = cards[cardIdx];
    const last = card.tiers[card.tiers.length - 1];
    patchCard(cardIdx, {
      tiers: [...card.tiers, { minSpend: (last?.minSpend ?? 0) + 300000, discount: last?.discount ?? 0 }],
    });
  };

  const removeTier = (cardIdx: number, tierIdx: number) => {
    patchCard(cardIdx, { tiers: cards[cardIdx].tiers.filter((_, i) => i !== tierIdx) });
  };

  return (
    <section className="card-discount-editor">
      <header>
        <h2><CreditCard size={15} /> 제휴카드 청구할인 ({cards.length}개 카드사)</h2>
        <p>실적 구간은 카드사마다 다릅니다. 카드사별로 실제 구간을 그대로 입력하세요.</p>
      </header>

      <div className="card-discount-list">
        {cards.map((card, cardIdx) => (
          <article key={card.issuer} className="card-discount-item">
            <div className="card-discount-head">
              <strong>{card.issuer}카드</strong>
              <label>
                <span>연회비</span>
                <Input
                  type="number"
                  min={0}
                  value={card.annualFee ?? ""}
                  placeholder="없음"
                  onChange={(e) => patchCard(cardIdx, { annualFee: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
                  aria-label={`${card.issuer}카드 연회비`}
                />
                <em>원</em>
              </label>
              <Button type="button" size="sm" variant="outline" onClick={() => addTier(cardIdx)}>
                <Plus size={13} /> 구간 추가
              </Button>
            </div>

            <div className="card-discount-tiers">
              {card.tiers.length === 0 && <p className="card-discount-empty">등록된 실적 구간이 없습니다.</p>}
              {card.tiers.map((tier, tierIdx) => (
                <div key={tierIdx} className="card-discount-tier">
                  <label>
                    <span>전월 실적</span>
                    <Input
                      type="number"
                      min={0}
                      step={10000}
                      value={tier.minSpend}
                      onChange={(e) => patchTier(cardIdx, tierIdx, "minSpend", Number(e.target.value))}
                      aria-label={`${card.issuer}카드 ${tierIdx + 1}구간 전월 실적`}
                    />
                    <em>원 이상</em>
                  </label>
                  <label>
                    <span>청구할인</span>
                    <Input
                      type="number"
                      min={0}
                      step={1000}
                      value={tier.discount}
                      onChange={(e) => patchTier(cardIdx, tierIdx, "discount", Number(e.target.value))}
                      aria-label={`${card.issuer}카드 ${tierIdx + 1}구간 청구할인`}
                    />
                    <em>원</em>
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="card-discount-remove"
                    onClick={() => removeTier(cardIdx, tierIdx)}
                    aria-label={`${card.issuer}카드 ${tierIdx + 1}구간 삭제`}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
