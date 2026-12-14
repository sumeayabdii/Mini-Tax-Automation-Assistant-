# Deduction Assistant (Mini Tax Automation Assistant)

A single-page calculator that compares the **standard** and **itemized** deduction for one fixed scenario: **2024, married filing jointly** and also other filing statuses ; **single**,**married filing separately**,**qualifying surviving spouse** and **head of household** with their standard deduction for year 2024. It explains its recommendation and handles missing or invalid input. **Synthetic data only.**

Built for the CareBearBooks technical assessment (Part B).

## Setup

Requires Node.js 20 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # runs the unit tests
npm run build    # production build check
```

Deploy: import the repository into Vercel (free tier). No environment variables are needed.

Live URL: _add here if deployed_

## What it does

1. Enter adjusted gross income (AGI) and the expense figures. Only AGI is required.
2. Press **Compare deductions**. The page shows both totals, the recommendation, a plain-language explanation, a breakdown of how the itemized total was built, and notes (for example when the state and local tax cap applies).
3. **Load sample data** fills in the brief's example. **Clear** resets the form.

Sample result (from the brief): itemized $23,575 versus standard $29,200, so the standard deduction is recommended, higher by $5,625.

## Rules and assumptions

Taken from the brief:

- Standard deduction: $29,200.
- State and local taxes (property taxes plus state income taxes) are capped at $10,000 combined.
- Deductible medical expenses are the amount above 7.5% of AGI, never below zero.
- Eligibility for every listed expense and for the standard deduction is assumed.
- Only this filing status and tax year are supported.
- Age 65+ and blind add-ons are not modelled

My decisions:

- **Only AGI is required.** A blank expense field is treated as $0, and the result says so.
- **Invalid input is rejected with a message per field:** text, negative numbers, more than two decimal places, and absurdly large amounts (over $1 billion). Commas and a leading `$` are accepted. Several errors are shown at once, and no result is shown next to an error.
- **A tie goes to the standard deduction**, because it is simpler and needs no receipts.
- **Money is calculated in whole cents** to avoid floating-point rounding errors.
- The percentage limit on charitable donations is not modelled, because the brief says to assume eligibility.
- The tool compares deductions only. It does not calculate tax owed, and it is not tax advice.

## Project structure

| File | Purpose |
| --- | --- |
| `lib/rules.ts` | Every tax rule and limit in one place. Change a rule here only. |
| `lib/validate.ts` | Parses text input into cents and reports errors. |
| `lib/calculate.ts` | The comparison logic and the explanation text. |
| `lib/calculate.test.ts` | Unit tests (Vitest). |
| `app/page.tsx` | The single page (form, errors, results). |
| `app/globals.css` | Plain CSS with light and dark themes. |

The calculation code has no React in it, so it can be tested on its own and reused.

## Testing

`npm test` runs the unit tests, including the brief's sample, state and local taxes exactly at, above and below the cap, medical expenses below, equal to and $1 above the floor, a tie, an itemizing case, blank fields, and invalid values.

## AI usage

I used Claude (Anthropic) while working on this assessment:

- To help plan the structure (separating rules, validation, calculation and the page) and to draft the first version of the code, tests and this README.
- To explain the tax rules from the training material and check my understanding of them.

I reviewed the code, ran the tests, and can explain each file and make changes to it. The rules and the expected sample result come from the assessment brief. No AI is used at runtime, and no data is sent anywhere.
