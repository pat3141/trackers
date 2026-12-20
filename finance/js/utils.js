// Shared helpers used across all calculator tabs.

const fmtCurrency = (v, opts = {}) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0, ...opts }).format(
    Number.isFinite(v) ? v : 0
  );

const fmtCurrency2 = (v) => fmtCurrency(v, { maximumFractionDigits: 2, minimumFractionDigits: 2 });

const fmtPercent = (v, dp = 1) => `${(v * 100).toFixed(dp)}%`;

const fmtNumber = (v) => new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(Number.isFinite(v) ? v : 0);

function debounce(fn, wait = 80) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

// Pairs a <input type=range> with a <input type=number> (or a label span) so they
// stay in sync, then calls onChange on every update. Returns a setter to update both
// programmatically.
//
// Typing in the number box is never overwritten mid-keystroke. The typed value is
// used as is (it may go past the slider's maximum, which just pins the slider at
// its end); it is only tidied to the allowed range when the box loses focus.
function bindPair(rangeId, numberId, onChange, { format = (v) => v } = {}) {
  const range = document.getElementById(rangeId);
  const number = document.getElementById(numberId);
  if (!range) return () => {};
  const isInput = number && number.tagName === "INPUT";

  const limits = () => {
    const lo = parseFloat(isInput && number.min !== "" ? number.min : range.min);
    const hi = isInput && number.max !== "" ? parseFloat(number.max) : Infinity;
    return [Number.isNaN(lo) ? -Infinity : lo, hi];
  };
  const clamp = (v) => {
    const [lo, hi] = limits();
    return Math.min(hi, Math.max(lo, v));
  };

  const update = (val, source) => {
    range.value = val;
    if (number && source !== "number") {
      if (isInput) number.value = val;
      else number.textContent = format(val);
    }
    onChange(parseFloat(val));
  };

  range.addEventListener("input", () => update(range.value, "range"));
  if (isInput) {
    number.addEventListener("input", () => {
      const v = parseFloat(number.value);
      if (Number.isNaN(v)) return;
      update(clamp(v), "number");
    });
    number.addEventListener("change", () => {
      const v = parseFloat(number.value);
      const tidy = Number.isNaN(v) ? parseFloat(range.value) : clamp(v);
      if (String(tidy) !== number.value) {
        number.value = tidy;
        update(tidy, "number");
      }
    });
  }

  return (val) => update(val, "programmatic");
}

function bindCheckbox(id, onChange) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("change", () => onChange(el.checked));
}

function bindSelect(id, onChange) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("change", () => onChange(el.value));
}

// Seeded PRNG (mulberry32) so a given set of inputs always produces the same-looking
// Monte Carlo fan chart until the user actually changes something.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRandom(rng, mean, stdev) {
  let u = 0,
    v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return z * stdev + mean;
}

function percentile(sortedArr, p) {
  const idx = (sortedArr.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedArr[lo];
  return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
}

const CHART_COLORS = {
  primary: "#3b82f6",
  primaryFill: "rgba(59,130,246,0.15)",
  secondary: "#10b981",
  warn: "#f59e0b",
  danger: "#ef4444",
  band: "rgba(59,130,246,0.12)",
  bandMid: "rgba(59,130,246,0.22)",
  grid: "rgba(148,163,184,0.2)",
  text: "#94a3b8",
};

function baseChartOptions(extra = {}) {
  return Object.assign(
    {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { labels: { color: CHART_COLORS.text, usePointStyle: true, boxHeight: 6 } },
        tooltip: { mode: "index", intersect: false },
      },
      scales: {
        x: { ticks: { color: CHART_COLORS.text }, grid: { color: CHART_COLORS.grid } },
        y: { ticks: { color: CHART_COLORS.text }, grid: { color: CHART_COLORS.grid } },
      },
    },
    extra
  );
}

function saveState(key, obj) {
  try {
    localStorage.setItem(key, JSON.stringify(obj));
  } catch (e) {
    /* storage unavailable, ignore */
  }
}

function loadState(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
