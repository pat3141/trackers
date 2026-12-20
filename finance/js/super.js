// Superannuation / compound-interest growth calculator.
(function () {
  const STORE_KEY = "fp.super.v1";

  const state = {
    age: 30,
    retireAge: 60,
    balance: 40000,
    salary: 85000,
    sgRate: 12,
    salSac: 0,
    afterTax: 0,
    returnRate: 7.5,
    inflation: 2.5,
    wageGrowth: 4,
    feePct: 0.85,
    feeFlat: 93,
    showBaseline: false,
  };

  let chart;

  function projectDeterministic(s, overrideSalSac, overrideAfterTax) {
    const years = Math.max(1, s.retireAge - s.age);
    const salSac = overrideSalSac === undefined ? s.salSac : overrideSalSac;
    const afterTax = overrideAfterTax === undefined ? s.afterTax : overrideAfterTax;
    const rows = [];
    let balance = s.balance;
    for (let t = 0; t < years; t++) {
      const salary = s.salary * Math.pow(1 + s.wageGrowth / 100, t);
      const sg = salary * (s.sgRate / 100);
      const concessional = sg + salSac;
      const taxableApprox = Math.max(0, salary - salSac);
      const contribTax = concessional * CONTRIBUTIONS_TAX_RATE;
      const div293 = calcDiv293(taxableApprox, concessional);
      const netConcessional = concessional - contribTax - div293;
      const contributionsNet = netConcessional + afterTax;
      const fees = balance * (s.feePct / 100) + s.feeFlat;
      const preGrowth = Math.max(0, balance + contributionsNet - fees);
      const growth = preGrowth * (s.returnRate / 100);
      const closing = preGrowth + growth;
      const real = closing / Math.pow(1 + s.inflation / 100, t + 1);
      rows.push({
        age: s.age + t + 1,
        opening: balance,
        contributionsNet,
        fees,
        growth,
        closing,
        real,
        concessional,
      });
      balance = closing;
    }
    return rows;
  }

  // Bootstraps each year's return from real historical Australian super "Growth"
  // option returns (see HISTORICAL_GROWTH_RETURNS), shifted so the sampled series
  // averages out to the user's chosen expected-return assumption. This keeps the
  // real shape of history — including actual crash years like the GFC — rather
  // than a synthetic bell-curve distribution.
  function runMonteCarlo(s, sims = 400) {
    const years = Math.max(1, s.retireAge - s.age);
    const rng = mulberry32(42);
    const shift = s.returnRate / 100 - HISTORICAL_RETURN_MEAN;
    const n = HISTORICAL_GROWTH_RETURNS.length;
    const paths = [];
    for (let i = 0; i < sims; i++) {
      let balance = s.balance;
      const path = [];
      for (let t = 0; t < years; t++) {
        const salary = s.salary * Math.pow(1 + s.wageGrowth / 100, t);
        const sg = salary * (s.sgRate / 100);
        const concessional = sg + s.salSac;
        const taxableApprox = Math.max(0, salary - s.salSac);
        const contribTax = concessional * CONTRIBUTIONS_TAX_RATE;
        const div293 = calcDiv293(taxableApprox, concessional);
        const netConcessional = concessional - contribTax - div293;
        const contributionsNet = netConcessional + s.afterTax;
        const fees = balance * (s.feePct / 100) + s.feeFlat;
        const preGrowth = Math.max(0, balance + contributionsNet - fees);
        const historicalReturn = HISTORICAL_GROWTH_RETURNS[Math.floor(rng() * n)];
        const r = historicalReturn + shift;
        const growth = preGrowth * r;
        balance = Math.max(0, preGrowth + growth);
        path.push(balance);
      }
      paths.push(path);
    }
    const bands = { p10: [], p25: [], p50: [], p75: [], p90: [] };
    for (let t = 0; t < years; t++) {
      const vals = paths.map((p) => p[t]).sort((a, b) => a - b);
      bands.p10.push(percentile(vals, 0.1));
      bands.p25.push(percentile(vals, 0.25));
      bands.p50.push(percentile(vals, 0.5));
      bands.p75.push(percentile(vals, 0.75));
      bands.p90.push(percentile(vals, 0.9));
    }
    return bands;
  }

  function statCard(label, value, cls = "") {
    return `<div class="stat"><div class="label">${label}</div><div class="value ${cls}">${value}</div></div>`;
  }

  function render() {
    const s = state;
    const years = Math.max(1, s.retireAge - s.age);
    const rows = projectDeterministic(s);
    const bands = runMonteCarlo(s);
    const last = rows[rows.length - 1];

    const totalContrib = rows.reduce((a, r) => a + r.contributionsNet, 0);
    const totalFees = rows.reduce((a, r) => a + r.fees, 0);
    const totalGrowth = rows.reduce((a, r) => a + r.growth, 0);

    const warnEl = document.getElementById("superWarning");
    const concessionalPerYear = s.salary * (s.sgRate / 100) + s.salSac;
    let warning = "";
    if (concessionalPerYear > CONCESSIONAL_CAP) {
      warning = `Heads up: your employer SG + salary-sacrifice (${fmtCurrency(concessionalPerYear)}/yr) exceeds the ${fmtCurrency(
        CONCESSIONAL_CAP
      )} concessional cap. The excess is generally taxed at your marginal rate, not modelled here.`;
    }
    warnEl.textContent = warning;

    document.getElementById("superStats").innerHTML = [
      statCard("Balance at retirement (nominal)", fmtCurrency(last.closing), "accent"),
      statCard("In today's dollars (real)", fmtCurrency(last.real)),
      statCard("10th–90th percentile range", `${fmtCurrency(bands.p10[years - 1])} – ${fmtCurrency(bands.p90[years - 1])}`),
      statCard("Total net contributions", fmtCurrency(totalContrib)),
      statCard("Total investment growth", fmtCurrency(totalGrowth)),
      statCard("Total fees paid", fmtCurrency(totalFees), "warn"),
    ].join("");

    const labels = rows.map((r) => r.age);
    const datasets = [
      {
        label: "90th percentile",
        data: bands.p90,
        borderWidth: 0,
        pointRadius: 0,
        backgroundColor: CHART_COLORS.band,
        fill: "+1",
        order: 3,
      },
      {
        label: "10th percentile",
        data: bands.p10,
        borderWidth: 0,
        pointRadius: 0,
        backgroundColor: CHART_COLORS.band,
        fill: false,
        order: 4,
      },
      {
        label: "Median (simulated from real AU super history)",
        data: bands.p50,
        borderColor: CHART_COLORS.primary,
        backgroundColor: "transparent",
        borderWidth: 2,
        pointRadius: 0,
        order: 1,
      },
      {
        label: "Today's dollars (real, expected)",
        data: rows.map((r) => r.real),
        borderColor: CHART_COLORS.secondary,
        backgroundColor: "transparent",
        borderWidth: 2,
        borderDash: [5, 4],
        pointRadius: 0,
        order: 2,
      },
    ];

    if (s.showBaseline) {
      const baseline = projectDeterministic(s, 0, 0);
      datasets.push({
        label: "Baseline (SG only, no extra contributions)",
        data: baseline.map((r) => r.closing),
        borderColor: CHART_COLORS.text,
        backgroundColor: "transparent",
        borderWidth: 2,
        borderDash: [2, 3],
        pointRadius: 0,
        order: 1,
      });
    }

    const ctx = document.getElementById("superChart");
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "line",
      data: { labels, datasets },
      options: baseChartOptions({
        plugins: {
          legend: { labels: { color: CHART_COLORS.text, usePointStyle: true, boxHeight: 6, filter: (item) => item.text !== "10th percentile" } },
          tooltip: { mode: "index", intersect: false, filter: (item) => item.dataset.label !== "10th percentile" && item.dataset.label !== "90th percentile" },
        },
        scales: {
          x: { title: { display: true, text: "Age", color: CHART_COLORS.text }, ticks: { color: CHART_COLORS.text }, grid: { color: CHART_COLORS.grid } },
          y: { ticks: { color: CHART_COLORS.text, callback: (v) => fmtCurrency(v) }, grid: { color: CHART_COLORS.grid } },
        },
      }),
    });

    const tbody = document.querySelector("#superTable tbody");
    tbody.innerHTML = rows
      .map(
        (r) => `<tr>
        <td>${r.age}</td>
        <td>${fmtCurrency(r.opening)}</td>
        <td>${fmtCurrency(r.contributionsNet)}</td>
        <td>${fmtCurrency(r.fees)}</td>
        <td>${fmtCurrency(r.growth)}</td>
        <td>${fmtCurrency(r.closing)}</td>
        <td>${fmtCurrency(r.real)}</td>
      </tr>`
      )
      .join("");

    saveState(STORE_KEY, state);
  }

  const debouncedRender = debounce(render, 60);

  function init() {
    const saved = loadState(STORE_KEY);
    if (saved) Object.assign(state, saved);

    document.getElementById("superAgeRange").value = state.age;
    document.getElementById("superAgeNum").value = state.age;
    document.getElementById("superRetireAgeRange").value = state.retireAge;
    document.getElementById("superRetireAgeNum").value = state.retireAge;
    document.getElementById("superBalanceRange").value = state.balance;
    document.getElementById("superBalanceNum").value = state.balance;
    document.getElementById("superSalaryRange").value = state.salary;
    document.getElementById("superSalaryNum").value = state.salary;
    document.getElementById("superSgRange").value = state.sgRate;
    document.getElementById("superSgNum").value = state.sgRate;
    document.getElementById("superSalSacRange").value = state.salSac;
    document.getElementById("superSalSacNum").value = state.salSac;
    document.getElementById("superAfterTaxRange").value = state.afterTax;
    document.getElementById("superAfterTaxNum").value = state.afterTax;
    document.getElementById("superReturnRange").value = state.returnRate;
    document.getElementById("superReturnNum").value = state.returnRate;
    document.getElementById("superInflationRange").value = state.inflation;
    document.getElementById("superInflationNum").value = state.inflation;
    document.getElementById("superWageRange").value = state.wageGrowth;
    document.getElementById("superWageNum").value = state.wageGrowth;
    document.getElementById("superFeePctRange").value = state.feePct;
    document.getElementById("superFeeFlatRange").value = state.feeFlat;
    document.getElementById("superShowBaseline").checked = state.showBaseline;

    bindPair("superAgeRange", "superAgeNum", (v) => {
      state.age = v;
      document.getElementById("superAgeOut").textContent = v;
      debouncedRender();
    });
    bindPair("superRetireAgeRange", "superRetireAgeNum", (v) => {
      state.retireAge = v;
      document.getElementById("superRetireAgeOut").textContent = v;
      debouncedRender();
    });
    bindPair("superBalanceRange", "superBalanceNum", (v) => {
      state.balance = v;
      debouncedRender();
    });
    bindPair("superSalaryRange", "superSalaryNum", (v) => {
      state.salary = v;
      debouncedRender();
    });
    bindPair("superSgRange", "superSgNum", (v) => {
      state.sgRate = v;
      document.getElementById("superSgOut").textContent = fmtPercent(v / 100);
      debouncedRender();
    });
    bindPair("superSalSacRange", "superSalSacNum", (v) => {
      state.salSac = v;
      debouncedRender();
    });
    bindPair("superAfterTaxRange", "superAfterTaxNum", (v) => {
      state.afterTax = v;
      debouncedRender();
    });
    bindPair("superReturnRange", "superReturnNum", (v) => {
      state.returnRate = v;
      document.getElementById("superReturnOut").textContent = fmtPercent(v / 100);
      debouncedRender();
    });
    bindPair("superInflationRange", "superInflationNum", (v) => {
      state.inflation = v;
      document.getElementById("superInflationOut").textContent = fmtPercent(v / 100);
      debouncedRender();
    });
    bindPair("superWageRange", "superWageNum", (v) => {
      state.wageGrowth = v;
      document.getElementById("superWageOut").textContent = fmtPercent(v / 100);
      debouncedRender();
    });

    const feeOut = document.getElementById("superFeeOut");
    document.getElementById("superFeePctRange").addEventListener("input", (e) => {
      state.feePct = parseFloat(e.target.value);
      feeOut.textContent = `${state.feePct.toFixed(2)}% + $${state.feeFlat}/yr`;
      debouncedRender();
    });
    document.getElementById("superFeeFlatRange").addEventListener("input", (e) => {
      state.feeFlat = parseFloat(e.target.value);
      feeOut.textContent = `${state.feePct.toFixed(2)}% + $${state.feeFlat}/yr`;
      debouncedRender();
    });
    feeOut.textContent = `${state.feePct.toFixed(2)}% + $${state.feeFlat}/yr`;

    bindCheckbox("superShowBaseline", (v) => {
      state.showBaseline = v;
      render();
    });

    document.getElementById("superAgeOut").textContent = state.age;
    document.getElementById("superRetireAgeOut").textContent = state.retireAge;
    document.getElementById("superSgOut").textContent = fmtPercent(state.sgRate / 100);
    document.getElementById("superReturnOut").textContent = fmtPercent(state.returnRate / 100);
    document.getElementById("superInflationOut").textContent = fmtPercent(state.inflation / 100);
    document.getElementById("superWageOut").textContent = fmtPercent(state.wageGrowth / 100);

    render();
  }

  window.FP_Super = { init, render };
})();
