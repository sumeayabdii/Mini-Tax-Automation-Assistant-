import { FIELD_LABELS, type FieldName, type ParsedInputs } from "./validate";
import { DEFAULT_STATUS, RULES, type FilingStatus } from "./rules";

export interface DeductionResult {
  /** All money values are whole cents. */
  standard: number;
  medical: { entered: number; floor: number; deductible: number };
  salt: {
    propertyTaxes: number;
    stateIncomeTaxes: number;
    combined: number;
    cap: number;
    deductible: number;
  };
  mortgageInterest: number;
  charitableDonations: number;
  itemizedTotal: number;
  recommendation: "standard" | "itemized";
  /** True when both totals are exactly equal. */
  tie: boolean;
  /** Absolute gap between the two totals. */
  difference: number;
  explanation: string[];
  notes: string[];
}

/** Formats cents as dollars: $29,200 or $712.50 (cents shown only when needed). */
export function formatMoney(cents: number): string {
  const whole = cents % 100 === 0;
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function compareDeductions(
  input: ParsedInputs,
  blanksTreatedAsZero: FieldName[] = [],
  status: FilingStatus = DEFAULT_STATUS,
): DeductionResult {
  const standard = RULES.standardDeduction[status] * 100;

  // Medical: only the part ABOVE 7.5% of AGI counts, never less than zero.
  const medicalFloor = Math.round(input.agi * RULES.medicalFloorRate);
  const medicalDeductible = Math.max(0, input.medicalExpenses - medicalFloor);

  // State and local taxes: property + state income tax, capped.
  const saltCombined = input.propertyTaxes + input.stateIncomeTaxes;
  const saltCap = RULES.saltCap * 100;
  const saltDeductible = Math.min(saltCombined, saltCap);

  const itemizedTotal =
    medicalDeductible +
    saltDeductible +
    input.mortgageInterest +
    input.charitableDonations;

  const tie = itemizedTotal === standard;
  const recommendation: "standard" | "itemized" =
    itemizedTotal > standard ? "itemized" : "standard"; // a tie goes to standard: simpler, no receipts
  const difference = Math.abs(itemizedTotal - standard);

  const explanation: string[] = [
    `The standard deduction is ${formatMoney(standard)}.`,
    `Your itemized deductions total ${formatMoney(itemizedTotal)}: ` +
      `medical ${formatMoney(medicalDeductible)} + state and local taxes ${formatMoney(saltDeductible)} + ` +
      `mortgage interest ${formatMoney(input.mortgageInterest)} + charitable donations ${formatMoney(input.charitableDonations)}.`,
  ];

  if (tie) {
    explanation.push(
      `Both come to the same amount, so take the standard deduction: it is simpler and needs no receipts.`,
    );
  } else if (recommendation === "standard") {
    explanation.push(
      `The standard deduction is higher by ${formatMoney(difference)}, so the recommendation is to take the standard deduction.`,
    );
  } else {
    explanation.push(
      `Itemizing is higher by ${formatMoney(difference)}, so the recommendation is to itemize your deductions.`,
    );
  }

  const notes: string[] = [];

  if (input.medicalExpenses > 0) {
    if (medicalDeductible === 0) {
      notes.push(
        `Medical expenses (${formatMoney(input.medicalExpenses)}) do not exceed 7.5% of AGI (${formatMoney(medicalFloor)}), so none are deductible.`,
      );
    } else {
      notes.push(
        `Only medical expenses above 7.5% of AGI (${formatMoney(medicalFloor)}) are deductible: ${formatMoney(input.medicalExpenses)} - ${formatMoney(medicalFloor)} = ${formatMoney(medicalDeductible)}.`,
      );
    }
  }

  if (saltCombined > saltCap) {
    notes.push(
      `Property taxes and state income taxes together (${formatMoney(saltCombined)}) are above the ${formatMoney(saltCap)} cap, so only ${formatMoney(saltCap)} counts.`,
    );
  } else if (saltCombined === saltCap) {
    notes.push(
      `Property taxes and state income taxes together equal the ${formatMoney(saltCap)} cap, so the full amount counts.`,
    );
  }

  if (blanksTreatedAsZero.length > 0) {
    const names = blanksTreatedAsZero.map((f) => FIELD_LABELS[f].toLowerCase());
    notes.push(`Left blank and treated as $0: ${names.join(", ")}.`);
  }

  return {
    standard,
    medical: {
      entered: input.medicalExpenses,
      floor: medicalFloor,
      deductible: medicalDeductible,
    },
    salt: {
      propertyTaxes: input.propertyTaxes,
      stateIncomeTaxes: input.stateIncomeTaxes,
      combined: saltCombined,
      cap: saltCap,
      deductible: saltDeductible,
    },
    mortgageInterest: input.mortgageInterest,
    charitableDonations: input.charitableDonations,
    itemizedTotal,
    recommendation,
    tie,
    difference,
    explanation,
    notes,
  };
}
