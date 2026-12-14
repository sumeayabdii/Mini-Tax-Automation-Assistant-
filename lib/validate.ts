import { RULES } from "./rules";

export type FieldName =
  | "agi"
  | "mortgageInterest"
  | "propertyTaxes"
  | "stateIncomeTaxes"
  | "charitableDonations"
  | "medicalExpenses";

export type RawInputs = Record<FieldName, string>;
export type FieldErrors = Partial<Record<FieldName, string>>;

export interface ParsedInputs {
  /** Amounts in whole cents, so we never add floating-point rounding errors. */
  agi: number;
  mortgageInterest: number;
  propertyTaxes: number;
  stateIncomeTaxes: number;
  charitableDonations: number;
  medicalExpenses: number;
}

export const FIELD_LABELS: Record<FieldName, string> = {
  agi: "Adjusted gross income (AGI)",
  mortgageInterest: "Mortgage interest",
  propertyTaxes: "Property taxes",
  stateIncomeTaxes: "State income taxes",
  charitableDonations: "Charitable donations",
  medicalExpenses: "Medical expenses",
};

// Only AGI must be entered. The expense fields may be left blank (treated as $0).
export const REQUIRED_FIELDS: FieldName[] = ["agi"];

/**
 * Turns text such as "9,500", "$9500" or "9500.50" into cents.
 * Returns either { cents } or { error }.
 */
export function parseAmount(
  raw: string | undefined | null,
): { cents: number } | { error: string } | { blank: true } {
  const text = (raw ?? "").trim();
  if (text === "") return { blank: true };

  const cleaned = text.replace(/^\$/, "").replace(/,/g, "").trim();

  if (/^-/.test(cleaned)) return { error: "Cannot be negative." };
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return { error: "Enter a number such as 9500 or 9,500.50." };
  }

  const dollars = Number(cleaned);
  if (!Number.isFinite(dollars) || dollars > RULES.maxAmount) {
    return { error: "That amount is too large." };
  }
  return { cents: Math.round(dollars * 100) };
}

export interface ValidationResult {
  ok: boolean;
  errors: FieldErrors;
  values?: ParsedInputs;
  /** Expense fields that were left blank and treated as $0 (for the explanation). */
  blanksTreatedAsZero: FieldName[];
}

export function validateInputs(raw: Partial<RawInputs>): ValidationResult {
  const fields = Object.keys(FIELD_LABELS) as FieldName[];
  const errors: FieldErrors = {};
  const blanksTreatedAsZero: FieldName[] = [];
  const values = {} as ParsedInputs;

  for (const field of fields) {
    const parsed = parseAmount(raw[field]);
    if ("blank" in parsed) {
      if (REQUIRED_FIELDS.includes(field)) {
        errors[field] = "This field is required.";
      } else {
        values[field] = 0;
        blanksTreatedAsZero.push(field);
      }
    } else if ("error" in parsed) {
      errors[field] = parsed.error;
    } else {
      values[field] = parsed.cents;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, blanksTreatedAsZero };
  }
  return { ok: true, errors, values, blanksTreatedAsZero };
}
