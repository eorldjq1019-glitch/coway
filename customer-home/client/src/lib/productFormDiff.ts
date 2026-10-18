export function diffProductForm(initial: any, current: any): string[] {
  const changes: string[] = [];

  if ((initial?.name ?? "") !== (current?.name ?? "")) {
    changes.push("제품명");
  }

  if ((initial?.model ?? "") !== (current?.model ?? "")) {
    changes.push("모델 설명");
  }

  if ((initial?.category ?? "") !== (current?.category ?? "")) {
    changes.push("카테고리");
  }

  if ((initial?.image ?? "") !== (current?.image ?? "")) {
    changes.push("이미지");
  }

  if (JSON.stringify(initial?.priceTable ?? null) !== JSON.stringify(current?.priceTable ?? null)) {
    changes.push("가격표");
  }

  const initialPlanChanged =
    initial?.plan3 !== current?.plan3 ||
    initial?.plan5 !== current?.plan5 ||
    initial?.plan7 !== current?.plan7 ||
    initial?.plan9 !== current?.plan9 ||
    JSON.stringify(initial?.rentalPlans ?? null) !== JSON.stringify(current?.rentalPlans ?? null);

  if (initialPlanChanged) {
    changes.push("약정 요금");
  }

  const initialVisible = initial?.visible === undefined ? true : Boolean(initial?.visible);
  const currentVisible = current?.visible === undefined ? true : Boolean(current?.visible);
  if (initialVisible !== currentVisible) {
    changes.push("공개 여부");
  }

  if (JSON.stringify(initial?.dimensions ?? null) !== JSON.stringify(current?.dimensions ?? null)) {
    changes.push("크기");
  }

  const specsChanged =
    (initial?.spec1 ?? "") !== (current?.spec1 ?? "") ||
    (initial?.spec2 ?? "") !== (current?.spec2 ?? "") ||
    JSON.stringify(initial?.specsTable ?? null) !== JSON.stringify(current?.specsTable ?? null);

  if (specsChanged) {
    changes.push("스펙");
  }

  if ((initial?.description ?? "") !== (current?.description ?? "")) {
    changes.push("설명");
  }

  if ((initial?.tags ?? "") !== (current?.tags ?? "")) {
    changes.push("태그");
  }

  if (JSON.stringify(initial?.i18n ?? null) !== JSON.stringify(current?.i18n ?? null)) {
    changes.push("언어별 정보");
  }

  if (JSON.stringify(initial?.variants ?? null) !== JSON.stringify(current?.variants ?? null)) {
    changes.push("색상");
  }

  if (JSON.stringify(initial?.detailImages ?? null) !== JSON.stringify(current?.detailImages ?? null)) {
    changes.push("상세 이미지");
  }

  if (JSON.stringify(initial?.promotions ?? null) !== JSON.stringify(current?.promotions ?? null)) {
    changes.push("프로모션");
  }

  return changes;
}
