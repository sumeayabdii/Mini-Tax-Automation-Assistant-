"use client";

import { useState } from "react";
import { compareDeductions, formatMoney, type DeductionResult } from "../lib/calculate";
import { DEFAULT_STATUS, FILING_STATUSES, RULES, type FilingStatus } from "../lib/rules";
import {
  FIELD_LABELS,
  REQUIRED_FIELDS,
  validateInputs,
  type FieldErrors,
  type FieldName,
  type RawInputs,
} from "../lib/validate";

const EMPTY: RawInputs = {
  agi: "",
  mortgageInterest: "",
  propertyTaxes: "",
  stateIncomeTaxes: "",
  charitableDonations: "",
  medicalExpenses: "",
};

// Synthetic sample from the assessment brief.
const SAMPLE: RawInputs = {
  agi: "95000",
  mortgageInterest: "9500",
  propertyTaxes: "5200",
  stateIncomeTaxes: "4800",
  charitableDonations: "3200",
  medicalExpenses: "8000",
};

const INCOME_FIELDS: FieldName[] = ["agi"];
const EXPENSE_FIELDS: FieldName[] = [
  "mortgageInterest",
  "propertyTaxes",
  "stateIncomeTaxes",
  "charitableDonations",
  "medicalExpenses",
];

export default function Home() {
  const [inputs, setInputs] = useState<RawInputs>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<DeductionResult | null>(null);
  const [status, setStatus] = useState<FilingStatus>(DEFAULT_STATUS);

  function update(field: FieldName, value: string) {
    setInputs((prev) => ({ ...prev, [field]: value }));
  }

  function calculate() {
    const check = validateInputs(inputs);
    setErrors(check.errors);
    if (!check.ok || !check.values) {
      setResult(null); // never show a stale result next to errors
      return;
    }
    setResult(compareDeductions(check.values, check.blanksTreatedAsZero, status));
  }

  function loadSample() {
    setInputs(SAMPLE);
    setErrors({});
    setResult(null);
  }

  function reset() {
    setInputs(EMPTY);
    setErrors({});
    setResult(null);
  }

  const errorList = Object.entries(errors) as [FieldName, string][];

  function renderField(field: FieldName) {
    const required = REQUIRED_FIELDS.includes(field);
    const error = errors[field];
    return (
      <div className="field" key={field}>
        <label htmlFor={field}>
          {FIELD_LABELS[field]}
          {required ? <span className="req"> (required)</span> : <span className="opt"> (optional)</span>}
        </label>
        <div className={`money ${error ? "has-error" : ""}`}>
          <span aria-hidden="true">$</span>
          <input
            id={field}
            inputMode="decimal"
            autoComplete="off"
            value={inputs[field]}
            onChange={(e) => update(field, e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${field}-error` : undefined}
            placeholder="0"
          />
        </div>
        {error && (
          <p className="error" id={`${field}-error`}>
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <main>
      <header>
        <h1>Deduction Assistant</h1>
        <p className="sub">
          Standard or itemized? {RULES.taxYear}, {status.toLowerCase()}. Practice tool with synthetic data only.
        </p>
      </header>

      <section aria-labelledby="inputs-heading" className="card">
        <h2 id="inputs-heading">Your figures</h2>
        <div className="field">
          <label htmlFor="status">Filing status</label>
          <select
            id="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as FilingStatus);
              setResult(null); // never show a result for a different status
            }}
          >
            {FILING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="grid">{INCOME_FIELDS.map(renderField)}</div>
        <div className="grid">{EXPENSE_FIELDS.map(renderField)}</div>

        {errorList.length > 0 && (
          <div className="error-summary" role="alert">
            <strong>Please fix {errorList.length === 1 ? "this" : "these"} before calculating:</strong>
            <ul>
              {errorList.map(([field, message]) => (
                <li key={field}>
                  {FIELD_LABELS[field]}: {message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="actions">
          <button type="button" className="primary" onClick={calculate}>
            Compare deductions
          </button>
          <button type="button" onClick={loadSample}>
            Load sample data
          </button>
          <button type="button" onClick={reset}>
            Clear
          </button>
        </div>
      </section>

      {result && (
        <section aria-labelledby="result-heading" className="card" aria-live="polite">
          <h2 id="result-heading">Result</h2>

          <div className={`banner ${result.recommendation}`}>
            {result.recommendation === "standard"
              ? "Recommendation: take the standard deduction"
              : "Recommendation: itemize your deductions"}
          </div>

          <div className="compare">
            <div className={result.recommendation === "standard" ? "col winner" : "col"}>
              <span className="col-label">Standard deduction</span>
              <span className="col-value">{formatMoney(result.standard)}</span>
            </div>
            <div className={result.recommendation === "itemized" ? "col winner" : "col"}>
              <span className="col-label">Itemized deductions</span>
              <span className="col-value">{formatMoney(result.itemizedTotal)}</span>
            </div>
          </div>

          <h3>Why</h3>
          {result.explanation.map((line) => (
            <p key={line}>{line}</p>
          ))}

          <h3>How the itemized total is built</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="num">Entered</th>
                  <th scope="col" className="num">Counts</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Medical (above 7.5% of AGI)</th>
                  <td className="num">{formatMoney(result.medical.entered)}</td>
                  <td className="num">{formatMoney(result.medical.deductible)}</td>
                </tr>
                <tr>
                  <th scope="row">Property + state income taxes (cap {formatMoney(result.salt.cap)})</th>
                  <td className="num">{formatMoney(result.salt.combined)}</td>
                  <td className="num">{formatMoney(result.salt.deductible)}</td>
                </tr>
                <tr>
                  <th scope="row">Mortgage interest</th>
                  <td className="num">{formatMoney(result.mortgageInterest)}</td>
                  <td className="num">{formatMoney(result.mortgageInterest)}</td>
                </tr>
                <tr>
                  <th scope="row">Charitable donations</th>
                  <td className="num">{formatMoney(result.charitableDonations)}</td>
                  <td className="num">{formatMoney(result.charitableDonations)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Itemized total</th>
                  <td />
                  <td className="num">{formatMoney(result.itemizedTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {result.notes.length > 0 && (
            <>
              <h3>Notes</h3>
              <ul className="notes">
                {result.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <footer>
        Exercise rules: standard deduction {formatMoney(RULES.standardDeduction[status] * 100)}; state and local tax cap{" "}
        {formatMoney(RULES.saltCap * 100)}; medical counts only above 7.5% of AGI. Educational tool, not tax advice.
        A preparer makes the final decision.
      </footer>
    </main>
  );
}