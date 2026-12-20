// Australian tax & super figures — FY2025–26 (1 Jul 2025 – 30 Jun 2026).
// These change every financial year (indexation, legislated cuts). Update here each July.
// Sources: ato.gov.au, moneysmart.gov.au, studyassist.gov.au (checked Oct 2025).
// HECS-HELP bands reflect the 2025 marginal-rate reform — indicative only, confirm exact
// band edges on ato.gov.au before relying on them for real repayment decisions.

const TAX_YEAR_LABEL = "2025–26";

const RESIDENT_BRACKETS = [
  { min: 0, max: 18200, rate: 0.00, base: 0 },
  { min: 18200, max: 45000, rate: 0.16, base: 0 },
  { min: 45000, max: 135000, rate: 0.30, base: 4288 },
  { min: 135000, max: 190000, rate: 0.37, base: 31288 },
  { min: 190000, max: Infinity, rate: 0.45, base: 51638 },
];

const FOREIGN_RESIDENT_BRACKETS = [
  { min: 0, max: 135000, rate: 0.30, base: 0 },
  { min: 135000, max: 190000, rate: 0.37, base: 40500 },
  { min: 190000, max: Infinity, rate: 0.45, base: 60850 },
];

const WHM_BRACKETS = [
  { min: 0, max: 45000, rate: 0.15, base: 0 },
  { min: 45000, max: 135000, rate: 0.30, base: 6750 },
  { min: 135000, max: 190000, rate: 0.37, base: 33750 },
  { min: 190000, max: Infinity, rate: 0.45, base: 54100 },
];

const MEDICARE_LEVY_RATE = 0.02;
const MEDICARE_SINGLE_LOWER = 28011;
const MEDICARE_SINGLE_UPPER = 34027;
const MEDICARE_FAMILY_LOWER = 47238;
const MEDICARE_FAMILY_UPPER = 59047;
const MEDICARE_FAMILY_CHILD_ADD = 4027; // approx increase to thresholds per dependent child after the first

const MLS_SINGLE_TIERS = [
  { min: 0, max: 101000, rate: 0 },
  { min: 101000, max: 118000, rate: 0.01 },
  { min: 118000, max: 158000, rate: 0.0125 },
  { min: 158000, max: Infinity, rate: 0.015 },
];

const MLS_FAMILY_TIERS = [
  { min: 0, max: 202000, rate: 0 },
  { min: 202000, max: 236000, rate: 0.01 },
  { min: 236000, max: 316000, rate: 0.0125 },
  { min: 316000, max: Infinity, rate: 0.015 },
];

const LITO_MAX = 700;
const LITO_T1 = 37500;
const LITO_T2 = 45000;
const LITO_T3 = 66667;
const LITO_RATE1 = 0.05;
const LITO_RATE2 = 0.015;

// HECS-HELP repayment — 2025 marginal-rate reform (indicative, see note above).
const HECS_BRACKETS = [
  { min: 0, max: 67000, rate: 0.00, base: 0 },
  { min: 67000, max: 125000, rate: 0.15, base: 0 },
  { min: 125000, max: 179285, rate: 0.17, base: 8700 },
  { min: 179285, max: Infinity, rate: 0.10, base: 17928.45 },
];

const DIV293_THRESHOLD = 250000;
const DIV293_EXTRA_RATE = 0.15;

const SUPER_GUARANTEE_RATE = 0.12; // from 1 Jul 2025, final scheduled step
const CONCESSIONAL_CAP = 30000;
const NON_CONCESSIONAL_CAP = 120000;
const CONTRIBUTIONS_TAX_RATE = 0.15;
const PRESERVATION_AGE = 60;

// Moneysmart superannuation-calculator style defaults
const DEFAULT_INVESTMENT_RETURN = 7.5;
const DEFAULT_INFLATION = 2.5;
const DEFAULT_WAGE_GROWTH = 4.0;
const DEFAULT_FEE_PERCENT = 0.85;
const DEFAULT_FEE_FLAT = 93;

// Legislated minimum pension drawdown rates by age band (account-based pensions)
const MIN_DRAWDOWN_BANDS = [
  { min: 0, max: 64, rate: 0.04 },
  { min: 65, max: 74, rate: 0.05 },
  { min: 75, max: 79, rate: 0.06 },
  { min: 80, max: 84, rate: 0.07 },
  { min: 85, max: 89, rate: 0.09 },
  { min: 90, max: 94, rate: 0.11 },
  { min: 95, max: Infinity, rate: 0.14 },
];

// Real historical annual returns for a representative Australian super "Growth"
// option (61-80% growth assets — the typical default/MySuper allocation), FY1992-93
// to FY2025-26. Used to bootstrap the percentile fan chart from actual history
// (dot-com crash, GFC, COVID, recent years) instead of a made-up distribution.
// Source: Chant West Growth median survey, via SuperGuide "Super funds returns by
// financial year" (superguide.com.au/super-booster/super-funds-returns-financial-year),
// checked Oct 2025. Indicative only — past performance is not a reliable guide to
// future performance.
const HISTORICAL_GROWTH_RETURNS = [
  0.114, 0.071, 0.074, 0.107, 0.194, 0.100, 0.086, 0.127, 0.060, -0.033,
  0.003, 0.135, 0.131, 0.147, 0.156, -0.069, -0.129, 0.104, 0.092, 0.005,
  0.156, 0.128, 0.098, 0.030, 0.108, 0.094, 0.070, -0.006, 0.180, -0.033,
  0.092, 0.091, 0.105, 0.095,
];
const HISTORICAL_RETURN_MEAN = HISTORICAL_GROWTH_RETURNS.reduce((a, b) => a + b, 0) / HISTORICAL_GROWTH_RETURNS.length;

function bracketTax(income, brackets) {
  if (income <= 0) return 0;
  for (const b of brackets) {
    if (income > b.min && income <= b.max) {
      return b.base + (income - b.min) * b.rate;
    }
  }
  const last = brackets[brackets.length - 1];
  return last.base + (income - last.min) * last.rate;
}

function marginalRate(income, brackets) {
  for (const b of brackets) {
    if (income > b.min && income <= b.max) return b.rate;
  }
  return brackets[brackets.length - 1].rate;
}

function calcLito(taxableIncome) {
  if (taxableIncome <= LITO_T1) return LITO_MAX;
  if (taxableIncome <= LITO_T2) return Math.max(0, LITO_MAX - (taxableIncome - LITO_T1) * LITO_RATE1);
  if (taxableIncome <= LITO_T3) {
    const afterStep1 = LITO_MAX - (LITO_T2 - LITO_T1) * LITO_RATE1;
    return Math.max(0, afterStep1 - (taxableIncome - LITO_T2) * LITO_RATE2);
  }
  return 0;
}

function calcMedicareLevy(taxableIncome, isFamily, familyIncome, dependentChildren) {
  const lower = isFamily ? MEDICARE_FAMILY_LOWER + (Math.max(0, (dependentChildren || 0) - 1)) * MEDICARE_FAMILY_CHILD_ADD : MEDICARE_SINGLE_LOWER;
  const upper = isFamily ? MEDICARE_FAMILY_UPPER + (Math.max(0, (dependentChildren || 0) - 1)) * MEDICARE_FAMILY_CHILD_ADD : MEDICARE_SINGLE_UPPER;
  const basis = isFamily ? familyIncome : taxableIncome;
  if (basis <= lower) return 0;
  if (basis <= upper) {
    const shadeIn = (basis - lower) * 0.1;
    return Math.min(shadeIn, taxableIncome * MEDICARE_LEVY_RATE);
  }
  return taxableIncome * MEDICARE_LEVY_RATE;
}

function calcMls(income, hasPrivateCover, isFamily) {
  if (hasPrivateCover) return 0;
  const tiers = isFamily ? MLS_FAMILY_TIERS : MLS_SINGLE_TIERS;
  const rate = marginalRate(income, tiers) === undefined ? 0 : (() => {
    for (const t of tiers) if (income > t.min && income <= t.max) return t.rate;
    return tiers[tiers.length - 1].rate;
  })();
  return income * rate;
}

function calcHecs(repaymentIncome) {
  if (repaymentIncome <= HECS_BRACKETS[0].max) return 0;
  return bracketTax(repaymentIncome, HECS_BRACKETS);
}

function calcDiv293(taxableIncome, concessionalContributions) {
  const combined = taxableIncome + concessionalContributions;
  if (combined <= DIV293_THRESHOLD) return 0;
  const excess = combined - DIV293_THRESHOLD;
  const taxable293 = Math.min(concessionalContributions, excess);
  return taxable293 * DIV293_EXTRA_RATE;
}

function minDrawdownRate(age) {
  for (const b of MIN_DRAWDOWN_BANDS) if (age >= b.min && age <= b.max) return b.rate;
  return MIN_DRAWDOWN_BANDS[MIN_DRAWDOWN_BANDS.length - 1].rate;
}
