export interface ObjectionScriptFormItem {
  title: string;
  script: string;
  point: string;
}

export interface BattleCardFormItem {
  spec: string;
  coway: string;
  competitor: string;
  impact: string;
  cowayWin?: boolean;
}

export interface SalesCopyFormState {
  objectionScripts: {
    price: ObjectionScriptFormItem;
    term: ObjectionScriptFormItem;
    family: ObjectionScriptFormItem;
    care: ObjectionScriptFormItem;
  };
  battleCard: BattleCardFormItem[];
  shareText: string;
  corePitch: string;
}

export function createEmptySalesCopyForm(): SalesCopyFormState {
  return {
    objectionScripts: {
      price: { title: "", script: "", point: "" },
      term: { title: "", script: "", point: "" },
      family: { title: "", script: "", point: "" },
      care: { title: "", script: "", point: "" },
    },
    battleCard: [],
    shareText: "",
    corePitch: "",
  };
}

export function fromSalesCopyValue(value: unknown): SalesCopyFormState {
  const form = createEmptySalesCopyForm();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return form;
  }
  const raw = value as Record<string, any>;
  const rawScripts = raw.objectionScripts && typeof raw.objectionScripts === "object" ? raw.objectionScripts : {};
  const tabs: Array<keyof SalesCopyFormState["objectionScripts"]> = ["price", "term", "family", "care"];
  for (const t of tabs) {
    const item = rawScripts[t];
    if (item && typeof item === "object") {
      form.objectionScripts[t] = {
        title: typeof item.title === "string" ? item.title : "",
        script: typeof item.script === "string" ? item.script : "",
        point: typeof item.point === "string" ? item.point : "",
      };
    }
  }

  if (Array.isArray(raw.battleCard)) {
    form.battleCard = raw.battleCard
      .filter((b) => b && typeof b === "object")
      .map((b: any) => ({
        spec: typeof b.spec === "string" ? b.spec : "",
        coway: typeof b.coway === "string" ? b.coway : "",
        competitor: typeof b.competitor === "string" ? b.competitor : "",
        impact: typeof b.impact === "string" ? b.impact : "",
        cowayWin: Boolean(b.cowayWin),
      }));
  }

  form.shareText = typeof raw.shareText === "string" ? raw.shareText : "";
  form.corePitch = typeof raw.corePitch === "string" ? raw.corePitch : "";
  return form;
}

export function toSalesCopyValue(form: SalesCopyFormState): {
  objectionScripts: {
    price: ObjectionScriptFormItem;
    term: ObjectionScriptFormItem;
    family: ObjectionScriptFormItem;
    care: ObjectionScriptFormItem;
  };
  battleCard: BattleCardFormItem[];
  shareText: string;
  corePitch: string;
} {
  const cleanBattleCard = (form.battleCard || [])
    .map((item) => ({
      spec: item.spec?.trim() || "",
      coway: item.coway?.trim() || "",
      competitor: item.competitor?.trim() || "",
      impact: item.impact?.trim() || "",
      cowayWin: Boolean(item.cowayWin),
    }))
    .filter((item) => item.spec || item.coway || item.competitor || item.impact);

  return {
    objectionScripts: {
      price: {
        title: form.objectionScripts.price.title.trim(),
        script: form.objectionScripts.price.script.trim(),
        point: form.objectionScripts.price.point.trim(),
      },
      term: {
        title: form.objectionScripts.term.title.trim(),
        script: form.objectionScripts.term.script.trim(),
        point: form.objectionScripts.term.point.trim(),
      },
      family: {
        title: form.objectionScripts.family.title.trim(),
        script: form.objectionScripts.family.script.trim(),
        point: form.objectionScripts.family.point.trim(),
      },
      care: {
        title: form.objectionScripts.care.title.trim(),
        script: form.objectionScripts.care.script.trim(),
        point: form.objectionScripts.care.point.trim(),
      },
    },
    battleCard: cleanBattleCard,
    shareText: form.shareText.trim(),
    corePitch: form.corePitch.trim(),
  };
}
