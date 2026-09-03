import { useEffect, useMemo, useRef, useState } from "react";
import { Product, getRentalFee, terms, budgets, totalBudgetGuides } from "@/components/home/types";
import { parseStoredRentalPlan, type StoredRentalPlan } from "@/lib/planStorage";
import { RentalTerm, parseLegacyTerm, termToYears } from "@/lib/rentalTerm";
import { useI18n } from "@/lib/i18n/useI18n";
import type { SharedPlan } from "./useSharedPlan";
import { saveResumeState } from "@/lib/resumeState";

export function useHomePlan(
  products: Product[],
  sharedToken?: string,
  enableResumePopup: boolean = false,
  initialPlan?: SharedPlan
) {
  const { t } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [term, setTerm] = useState<RentalTerm>(60);
  const [budget, setBudget] = useState("2만원대");
  const [savedPlan, setSavedPlan] = useState<StoredRentalPlan | null>(null);
  const [resumePlanOpen, setResumePlanOpen] = useState(false);
  const [planPersistenceActive, setPlanPersistenceActive] = useState(false);
  const [planNotice, setPlanNotice] = useState<string | null>(null);

  const initialPlanApplied = useRef(false);

  useEffect(() => {
    if (initialPlan && !initialPlanApplied.current) {
      initialPlanApplied.current = true;
      if (initialPlan.productIds && initialPlan.productIds.length > 0) {
        setSelectedIds(initialPlan.productIds);
      }
      if (initialPlan.term) {
        setTerm(parseLegacyTerm(initialPlan.term));
      }
      if (initialPlan.budget) {
        setBudget(initialPlan.budget);
      }
      setPlanPersistenceActive(true);
      return;
    }
  }, [initialPlan]);

  useEffect(() => {
    if (sharedToken || initialPlan) {
      if (!initialPlan) setPlanPersistenceActive(true);
      return;
    }
    try {
      const rawPlan = window.localStorage.getItem("rental-home-plan");
      if (!rawPlan) { setPlanPersistenceActive(true); return; }
      const parsedPlan = parseStoredRentalPlan(rawPlan, products.map((p) => p.id), [...terms, "36", "60", "72"], budgets);
      if (parsedPlan) {
        setSavedPlan(parsedPlan);
        setTerm(parseLegacyTerm(parsedPlan.term));
        // PC 전용 모드에서만 팝업 허용, 모바일 1안 쇼룸에서는 자동 팝업 차단
        if (enableResumePopup) {
          setResumePlanOpen(true);
        }
      } else {
        window.localStorage.removeItem("rental-home-plan");
      }
      setPlanPersistenceActive(true);
    } catch {
      window.localStorage.removeItem("rental-home-plan");
      setPlanPersistenceActive(true);
    }
  }, [sharedToken, initialPlan, products.length, enableResumePopup]);

  useEffect(() => {
    if (!planPersistenceActive) return;
    if (!selectedIds.length) { window.localStorage.removeItem("rental-home-plan"); return; }
    window.localStorage.setItem(
      "rental-home-plan",
      JSON.stringify({ productIds: selectedIds, term: String(term), budget, savedAt: new Date().toISOString() } satisfies StoredRentalPlan)
    );
    try {
      const selected = products.filter((p) => selectedIds.includes(p.id));
      saveResumeState({
        housingId: "family",
        housingLabel: "쇼룸",
        sceneId: "living",
        sceneLabel: "거실",
        cartProductIds: selectedIds,
        productNames: selected.map((p) => p.name),
      });
    } catch {}
  }, [selectedIds, term, budget, planPersistenceActive, products]);

  const selectedProducts = useMemo(() => products.filter((p) => selectedIds.includes(p.id)), [products, selectedIds]);
  const selectedProductCount = selectedProducts.length;
  const totalMonthlyFee = useMemo(() => selectedProducts.reduce((total, p) => total + getRentalFee(p, `${termToYears(term)}년`), 0), [selectedProducts, term]);
  const formattedTotalMonthlyFee = new Intl.NumberFormat("ko-KR").format(totalMonthlyFee);
  const roomSelectionCounts = useMemo(
    () => Object.fromEntries(["living", "kitchen", "bathroom", "bedroom"].map((r) => [r, selectedProducts.filter((p) => p.room === r).length])) as Record<Product["room"], number>,
    [selectedProducts]
  );
  const budgetGuide = totalBudgetGuides[budget] ?? 30000;
  const budgetFit = selectedProducts.length === 0
    ? { label: t("home.plan.budgetFit.empty"), state: "empty" }
    : totalMonthlyFee <= budgetGuide
    ? { label: t("home.plan.budgetFit.good"), state: "good" }
    : { label: t("home.plan.budgetFit.over", { diff: new Intl.NumberFormat("ko-KR").format(totalMonthlyFee - budgetGuide) }), state: "over" };

  const toggleProduct = (product: Product) => {
    setSelectedIds((ids) => (ids.includes(product.id) ? ids.filter((id) => id !== product.id) : [...ids, product.id]));
  };

  return {
    selectedIds,
    setSelectedIds,
    term,
    setTerm,
    budget,
    setBudget,
    savedPlan,
    setSavedPlan,
    resumePlanOpen,
    setResumePlanOpen,
    planPersistenceActive,
    setPlanPersistenceActive,
    planNotice,
    setPlanNotice,
    selectedProducts,
    selectedProductCount,
    totalMonthlyFee,
    formattedTotalMonthlyFee,
    roomSelectionCounts,
    budgetFit,
    toggleProduct,
  };
}
