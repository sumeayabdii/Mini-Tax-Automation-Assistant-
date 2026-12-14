// All tax rules for this exercise live in ONE place.
// To change a rule (for example the SALT cap), edit only this file.
export const RULES = {
  taxYear: 2024,
  // Standard deduction for each filing status (2024 amounts)
  standardDeduction: {
    "Married filing jointly": 29_200,
    "Married filing separately": 14_600,
    "Single": 14_600,
    "Head of household": 21_900,
    "Qualifying surviving spouse": 29_200,
  },
  // Combined cap on property taxes + state income taxes
  saltCap: 10_000,
  // Only medical expenses ABOVE this share of AGI are deductible
  medicalFloorRate: 0.075,
  // Sanity limit so a typo like 99999999999 is rejected
  maxAmount: 1_000_000_000,
} as const;

// "Married filing jointly" | "Single" | ... (taken from the keys above)
export type FilingStatus = keyof typeof RULES.standardDeduction;

// The same keys as a list, for the dropdown on the page
export const FILING_STATUSES = Object.keys(RULES.standardDeduction) as FilingStatus[];

// Used when no status is given (keeps the original exercise behaviour)
export const DEFAULT_STATUS: FilingStatus = "Married filing jointly";