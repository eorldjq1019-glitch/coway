import { describe, it, expect } from "vitest";
import { validateIntakeSchemaDraft } from "./intakeSchemaDraft";
import { ADMIN_STATE_TEXT } from "./adminStateText";
import type { IntakeSchemaField } from "@shared/intakeRules";

describe("validateIntakeSchemaDraft", () => {
  it("returns ok: true when select field has valid non-empty options", () => {
    const fields: IntakeSchemaField[] = [
      {
        key: "f1",
        label: "선택 항목",
        type: "select",
        options: ["옵션1", "옵션2"],
        required: { individual: true, soleProprietor: false, corporate: false, nonProfit: false },
        hqOrder: 1,
      },
    ];
    const res = validateIntakeSchemaDraft(fields);
    expect(res).toEqual({ ok: true });
  });

  it("returns ok: false when select field options are empty or missing", () => {
    const fieldsEmpty: IntakeSchemaField[] = [
      {
        key: "f1",
        label: "선택 항목",
        type: "select",
        options: [],
        required: { individual: true, soleProprietor: false, corporate: false, nonProfit: false },
        hqOrder: 1,
      },
    ];
    const resEmpty = validateIntakeSchemaDraft(fieldsEmpty);
    expect(resEmpty).toEqual({
      ok: false,
      error: ADMIN_STATE_TEXT.selectOptionsEmptyError,
    });

    const fieldsSpaces: IntakeSchemaField[] = [
      {
        key: "f2",
        label: "선택 항목",
        type: "select",
        options: ["  ", ""],
        required: { individual: true, soleProprietor: false, corporate: false, nonProfit: false },
        hqOrder: 1,
      },
    ];
    const resSpaces = validateIntakeSchemaDraft(fieldsSpaces);
    expect(resSpaces).toEqual({
      ok: false,
      error: ADMIN_STATE_TEXT.selectOptionsEmptyError,
    });
  });
});
