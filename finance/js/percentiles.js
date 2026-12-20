// "Where you stand": income and wealth percentiles in Australia and the world.
//
// The tables below are APPROXIMATE anchor points (percentile -> annual amount),
// rounded and grown to about 2025-26 levels. Between anchors the amount is
// interpolated on a log scale; above the 99th percentile a Pareto tail is used.
// They give a rough position, not an exact rank. Update the numbers here if
// better figures turn up; nothing else needs changing.
(function () {
  const STORE_KEY = "fp.percentiles.v1";
  const USD_TO_AUD = 1.5;

  const usd = (rows) => rows.map(([p, v]) => [p, v * USD_TO_AUD]);

  const DATA = {
    // Individuals who lodged a tax return: taxable income. Based on ATO taxation statistics, grown to 2025-26.
    auPersonal: [[10, 12000], [20, 25000], [30, 37000], [40, 50000], [50, 62000], [60, 75000], [70, 90000], [80, 110000], [90, 150000], [95, 195000], [99, 400000]],
    // Households: gross income. Based on the ABS Survey of Income and Housing, grown to 2025-26.
    auHousehold: [[10, 35000], [20, 50000], [30, 70000], [40, 93000], [50, 118000], [60, 143000], [70, 172000], [80, 210000], [90, 275000], [95, 340000], [99, 550000]],
    // Households: net worth. Based on the ABS Survey of Income and Housing, grown to 2025-26.
    auWealth: [[10, 20000], [20, 90000], [30, 250000], [40, 480000], [50, 720000], [60, 950000], [70, 1250000], [80, 1700000], [90, 2600000], [95, 3800000], [99, 9000000]],
    // Adults worldwide: pre-tax income, US$ at purchasing-power parity. Based on the World Inequality Database.
    worldIncome: usd([[10, 600], [20, 1500], [30, 2600], [40, 4000], [50, 6000], [60, 9000], [70, 14000], [80, 23000], [90, 45000], [95, 65000], [99, 140000]]),
    // Adults worldwide: net worth, US$. Based on the UBS Global Wealth Report.
    worldWealth: usd([[10, 300], [20, 1000], [30, 2800], [40, 5500], [50, 8700], [60, 14000], [70, 25000], [80, 50000], [90, 140000], [95, 300000], [99, 1100000]]),
  };

  function percentileOf(value, table) {
    if (!(value > 0)) return 0;
    const [p0, v0] = table[0];
    if (value <= v0) return (p0 * value) / v0;
    for (let i = 1; i < table.length; i++) {
      const [pa, va] = table[i - 1];
      const [pb, vb] = table[i];
      if (value <= vb) return pa + ((pb - pa) * Math.log(value / va)) / Math.log(vb / va);
    }
    const [pTop, vTop] = table[table.length - 1];
    const alpha = 1.5;
    return 100 - (100 - pTop) * Math.pow(value / vTop, -alpha);
  }

  function describe(p) {
    if (p >= 99.95) return "Top 0.1%";
    if (p >= 50) {
      const top = 100 - p;
      return `Top ${top < 1 ? top.toFixed(1) : Math.max(1, Math.round(top))}%`;
    }
    return `Bottom ${Math.max(1, Math.round(p))}%`;
  }

  const state = { personal: 85000, household: 150000, wealth: 500000, adults: 2, filled: false };

  // Values from the other tabs, used for the "Use ..." buttons and the first visit.
  const num = (id) => parseFloat(document.getElementById(id)?.value) || 0;
  function householdFromTax() {
    const household = document.querySelector('.mode-btn.active')?.dataset.mode === "household";
    return num("taxSalaryNum1") + (household ? num("taxSalaryNum2") : 0);
  }
  function wealthFromNetWorth() {
    let total = 0;
    document.querySelectorAll(".nw-row").forEach((row) => {
      const v = parseFloat(row.querySelector(".nw-value")?.value) || 0;
      total += row.dataset.kind === "liabilities" ? -v : v;
    });
    return total;
  }

  const ROWS = [
    {
      key: "personal",
      title: "Personal income",
      note: "Your income before tax, per year.",
      bars: (s) => [
        ["Australia", percentileOf(s.personal, DATA.auPersonal), "of people who lodge a tax return"],
        ["World", percentileOf(s.personal, DATA.worldIncome), "of adults"],
      ],
    },
    {
      key: "household",
      title: "Household income",
      note: "Everyone in your household, before tax, per year.",
      bars: (s) => [
        ["Australia", percentileOf(s.household, DATA.auHousehold), "of households"],
        ["World", percentileOf(s.household / s.adults, DATA.worldIncome), "of adults, per adult in your household"],
      ],
    },
    {
      key: "wealth",
      title: "Wealth",
      note: "Household net worth: everything you own, including super and your home, minus debts.",
      bars: (s) => [
        ["Australia", percentileOf(s.wealth, DATA.auWealth), "of households"],
        ["World", percentileOf(s.wealth / s.adults, DATA.worldWealth), "of adults, per adult in your household"],
      ],
    },
  ];

  function render() {
    for (const row of ROWS) {
      const host = document.getElementById(`pct-${row.key}-bars`);
      host.innerHTML = row
        .bars(state)
        .map(([where, p, of]) => {
          const pos = Math.min(100, Math.max(0, p));
          return `<div class="pct-bar">
            <div class="pct-head"><span>${where}</span><strong>${describe(p)}</strong></div>
            <div class="pct-track" role="img" aria-label="${where}: higher than ${Math.round(p)}% ${of}">
              <span class="pct-fill" style="width:${pos}%"></span>
              <span class="pct-dot" style="left:${pos}%"></span>
            </div>
            <div class="pct-scale"><span>0</span><span>50th</span><span>100th</span></div>
            <div class="muted small">Higher than about ${Math.round(Math.min(p, 99.9))}% ${of}.</div>
          </div>`;
        })
        .join("");
    }
    saveState(STORE_KEY, state);
  }

  function setAmount(key, value) {
    state[key] = Math.max(0, Math.round(value));
    const range = document.getElementById(`pct-${key}-range`);
    range.value = Math.min(state[key], parseFloat(range.max));
    document.getElementById(`pct-${key}-num`).value = state[key];
  }

  function init() {
    const saved = loadState(STORE_KEY);
    if (saved) Object.assign(state, saved);
    if (!state.filled) {
      // First visit: start from what is already on the other tabs.
      state.personal = num("taxSalaryNum1") || state.personal;
      state.household = householdFromTax() || state.household;
      state.wealth = wealthFromNetWorth() || state.wealth;
      state.filled = true;
    }

    for (const row of ROWS) {
      setAmount(row.key, state[row.key]);
      const range = document.getElementById(`pct-${row.key}-range`);
      const number = document.getElementById(`pct-${row.key}-num`);
      range.addEventListener("input", () => {
        state[row.key] = parseFloat(range.value);
        number.value = state[row.key];
        render();
      });
      number.addEventListener("input", () => {
        const v = parseFloat(number.value);
        if (Number.isNaN(v)) return;
        state[row.key] = Math.max(0, v);
        range.value = Math.min(state[row.key], parseFloat(range.max));
        render();
      });
    }

    const adults = document.getElementById("pct-adults");
    adults.value = String(state.adults);
    adults.addEventListener("change", () => {
      state.adults = parseInt(adults.value, 10) || 1;
      render();
    });

    document.getElementById("pct-use-tax").addEventListener("click", () => {
      setAmount("household", householdFromTax());
      render();
    });
    document.getElementById("pct-use-nw").addEventListener("click", () => {
      setAmount("wealth", wealthFromNetWorth());
      render();
    });

    render();
  }

  window.FP_Percentiles = { init, render, percentileOf, DATA };
})();
