import { describe, expect, it } from "vitest";
import { compareDeductions, formatMoney } from "./calculate";
import { parseAmount, validateInputs, type RawInputs } from "./validate";
import { RULES, type FilingStatus } from "./rules";

// Helper: runs validation then calculation, like the page does.
function run(raw: Partial<RawInputs>) {
  const v = validateInputs(raw);
  if (!v.ok || !v.values) throw new Error("validation failed: " + JSON.stringify(v.errors));
  return compareDeductions(v.values, v.blanksTreatedAsZero);
}

const SAMPLE: RawInputs = {
  agi: "95000",
  mortgageInterest: "9500",
  propertyTaxes: "5200",
  stateIncomeTaxes: "4800",
  charitableDonations: "3200",
  medicalExpenses: "8000",
};

describe("assessment sample (2024, married filing jointly)", () => {
  const r = run(SAMPLE);
  it("applies the 7.5% medical floor", () => {
    expect(r.medical.floor).toBe(712_500); // $7,125
    expect(r.medical.deductible).toBe(87_500); // $875
  });
  it("applies the state and local tax cap exactly at the cap", () => {
    expect(r.salt.combined).toBe(1_000_000);
    expect(r.salt.deductible).toBe(1_000_000);
  });
  it("totals itemized deductions", () => {
    expect(r.itemizedTotal).toBe(2_357_500); // $23,575
  });
  it("recommends the standard deduction by $5,625", () => {
    expect(r.recommendation).toBe("standard");
    expect(r.difference).toBe(562_500);
  });
});

describe("recommendation logic", () => {
  it("recommends itemizing when itemized is higher", () => {
    const r = run({ agi: "120000", mortgageInterest: "20000", propertyTaxes: "6000", stateIncomeTaxes: "6000", charitableDonations: "5000", medicalExpenses: "0" });
    expect(r.itemizedTotal).toBe(3_500_000); // 20,000 + 10,000 (capped) + 5,000
    expect(r.recommendation).toBe("itemized");
    expect(r.difference).toBe(580_000);
  });
  it("goes to standard on an exact tie", () => {
    const r = run({ agi: "100000", mortgageInterest: "19200", propertyTaxes: "5000", stateIncomeTaxes: "5000", charitableDonations: "0", medicalExpenses: "0" });
    expect(r.itemizedTotal).toBe(2_920_000);
    expect(r.tie).toBe(true);
    expect(r.recommendation).toBe("standard");
  });
});

describe("medical floor boundary", () => {
  it("gives $0 when medical equals the floor exactly", () => {
    const r = run({ ...SAMPLE, agi: "100000", medicalExpenses: "7500" });
    expect(r.medical.deductible).toBe(0);
  });
  it("gives $0 (never negative) when medical is below the floor", () => {
    const r = run({ ...SAMPLE, agi: "100000", medicalExpenses: "5000" });
    expect(r.medical.deductible).toBe(0);
  });
  it("gives $1 when medical is $1 above the floor", () => {
    const r = run({ ...SAMPLE, agi: "100000", medicalExpenses: "7501" });
    expect(r.medical.deductible).toBe(100);
  });
});

describe("state and local tax cap", () => {
  it("caps at $10,000 when combined taxes are higher", () => {
    const r = run({ ...SAMPLE, propertyTaxes: "8000", stateIncomeTaxes: "7000" });
    expect(r.salt.combined).toBe(1_500_000);
    expect(r.salt.deductible).toBe(1_000_000);
  });
  it("does not raise the deduction when taxes are below the cap", () => {
    const r = run({ ...SAMPLE, propertyTaxes: "3000", stateIncomeTaxes: "2000" });
    expect(r.salt.deductible).toBe(500_000);
  });
});

describe("missing and invalid inputs", () => {
  it("requires AGI", () => {
    const v = validateInputs({ ...SAMPLE, agi: "" });
    expect(v.ok).toBe(false);
    expect(v.errors.agi).toMatch(/required/i);
  });
  it("treats blank expense fields as $0 and says so", () => {
    const r = run({ agi: "95000" });
    expect(r.itemizedTotal).toBe(0);
    expect(r.recommendation).toBe("standard");
    expect(r.notes.join(" ")).toMatch(/left blank/i);
  });
  it("rejects negative numbers", () => {
    const v = validateInputs({ ...SAMPLE, charitableDonations: "-50" });
    expect(v.ok).toBe(false);
    expect(v.errors.charitableDonations).toMatch(/negative/i);
  });
  it("rejects text", () => {
    const v = validateInputs({ ...SAMPLE, mortgageInterest: "abc" });
    expect(v.ok).toBe(false);
    expect(v.errors.mortgageInterest).toBeDefined();
  });
  it("rejects absurdly large amounts", () => {
    const v = validateInputs({ ...SAMPLE, agi: "99999999999999" });
    expect(v.ok).toBe(false);
    expect(v.errors.agi).toMatch(/too large/i);
  });
  it("reports every bad field at once", () => {
    const v = validateInputs({ ...SAMPLE, agi: "", medicalExpenses: "x" });
    expect(Object.keys(v.errors).sort()).toEqual(["agi", "medicalExpenses"]);
  });
});

describe("parsing and formatting", () => {
  it("accepts commas and a dollar sign", () => {
    expect(parseAmount("$9,500.50")).toEqual({ cents: 950_050 });
  });
  it("rejects three decimal places", () => {
    expect(parseAmount("10.555")).toHaveProperty("error");
  });
  it("formats whole dollars without cents and others with cents", () => {
    expect(formatMoney(2_920_000)).toBe("$29,200");
    expect(formatMoney(71_250)).toBe("$712.50");
  });
});

describe("filing statuses", () => {
  const cases: [FilingStatus, number][] = [
    ["Married filing jointly", 2_920_000],
    ["Married filing separately", 1_460_000],
    ["Single", 1_460_000],
    ["Head of household", 2_190_000],
    ["Qualifying surviving spouse", 2_920_000],
  ];
  it.each(cases)("uses the right standard deduction for %s", (status, cents) => {
    const v = validateInputs({ agi: "50000" });
    const r = compareDeductions(v.values!, v.blanksTreatedAsZero, status);
    expect(r.standard).toBe(cents);
  });
});