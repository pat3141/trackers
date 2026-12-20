// Retirement drawdown, net worth snapshot, and FIRE / savings goal calculator.
(function () {
  const DRAWDOWN_KEY = "fp.drawdown.v1";
  const NW_KEY = "fp.networth.v1";
  const FIRE_KEY = "fp.fire.v1";

  // ---------- Account-based pension drawdown ----------
  const dd = { balance: 500000, age: 60, returnRate: 5, income: 45000, useMin: false };
  let ddChart;

  function simulateDrawdown(s) {
    let balance = s.balance;
    const rows = [];
    for (let age = s.age; age <= 100 && balance > 0.5; age++) {
      balance *= 1 + s.returnRate / 100;
      const nominalTarget = s.income * Math.pow(1 + DEFAULT_INFLATION / 100, age - s.age);
      const minReq = balance * minDrawdownRate(age);
      let withdrawal = s.useMin ? minReq : Math.max(nominalTarget, minReq);
      withdrawal = Math.min(withdrawal, balance);
      balance -= withdrawal;
      rows.push({ age, balance, withdrawal });
    }
    return rows;
  }

  function statCard(label, value, cls = "") {
    return `<div class="stat"><div class="label">${label}</div><div class="value ${cls}">${value}</div></div>`;
  }

  function renderDrawdown() {
    const rows = simulateDrawdown(dd);
    const depleted = rows.length > 0 && rows[rows.length - 1].balance <= 0.5 && rows[rows.length - 1].age < 100;
    const lastAge = rows.length ? rows[rows.length - 1].age : dd.age;
    const totalDrawn = rows.reduce((a, r) => a + r.withdrawal, 0);

    document.getElementById("retStats").innerHTML = [
      statCard("Funds last until age", depleted ? `${lastAge}` : "100+", depleted ? "warn" : "accent"),
      statCard("Total income drawn", fmtCurrency(totalDrawn)),
      statCard("First year withdrawal", fmtCurrency(rows[0] ? rows[0].withdrawal : 0)),
      statCard("Years in retirement modelled", `${rows.length}`),
    ].join("");

    const ctx = document.getElementById("retChart");
    if (ddChart) ddChart.destroy();
    ddChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: rows.map((r) => r.age),
        datasets: [
          {
            label: "Super balance",
            data: rows.map((r) => r.balance),
            borderColor: CHART_COLORS.primary,
            backgroundColor: CHART_COLORS.primaryFill,
            fill: true,
            borderWidth: 2,
            pointRadius: 0,
          },
        ],
      },
      options: baseChartOptions({
        scales: {
          x: { title: { display: true, text: "Age", color: CHART_COLORS.text }, ticks: { color: CHART_COLORS.text }, grid: { color: CHART_COLORS.grid } },
          y: { ticks: { color: CHART_COLORS.text, callback: (v) => fmtCurrency(v) }, grid: { color: CHART_COLORS.grid } },
        },
      }),
    });
    saveState(DRAWDOWN_KEY, dd);
  }
  const debouncedDrawdown = debounce(renderDrawdown, 60);

  function initDrawdown() {
    const saved = loadState(DRAWDOWN_KEY);
    if (saved) Object.assign(dd, saved);

    document.getElementById("retBalanceRange").value = dd.balance;
    document.getElementById("retBalanceNum").value = dd.balance;
    document.getElementById("retAgeRange").value = dd.age;
    document.getElementById("retAgeNum").value = dd.age;
    document.getElementById("retReturnRange").value = dd.returnRate;
    document.getElementById("retReturnNum").value = dd.returnRate;
    document.getElementById("retIncomeRange").value = dd.income;
    document.getElementById("retIncomeNum").value = dd.income;
    document.getElementById("retUseMin").checked = dd.useMin;
    document.getElementById("retAgeOut").textContent = dd.age;
    document.getElementById("retReturnOut").textContent = fmtPercent(dd.returnRate / 100);
    document.getElementById("retIncomeOut").textContent = fmtCurrency(dd.income);

    bindPair("retBalanceRange", "retBalanceNum", (v) => {
      dd.balance = v;
      debouncedDrawdown();
    });
    bindPair("retAgeRange", "retAgeNum", (v) => {
      dd.age = v;
      document.getElementById("retAgeOut").textContent = v;
      debouncedDrawdown();
    });
    bindPair("retReturnRange", "retReturnNum", (v) => {
      dd.returnRate = v;
      document.getElementById("retReturnOut").textContent = fmtPercent(v / 100);
      debouncedDrawdown();
    });
    bindPair("retIncomeRange", "retIncomeNum", (v) => {
      dd.income = v;
      document.getElementById("retIncomeOut").textContent = fmtCurrency(v);
      debouncedDrawdown();
    });
    bindCheckbox("retUseMin", (v) => {
      dd.useMin = v;
      renderDrawdown();
    });

    renderDrawdown();
  }

  // ---------- Net worth snapshot ----------
  const nwDefault = {
    assets: [
      { name: "Home", value: 650000 },
      { name: "Superannuation", value: 120000 },
      { name: "Savings / cash", value: 20000 },
    ],
    liabilities: [{ name: "Mortgage", value: 450000 }],
  };
  let nw = nwDefault;
  let nwChart;

  function nwRowHtml(kind, idx, row) {
    return `<div class="nw-row" data-kind="${kind}" data-idx="${idx}">
      <input type="text" class="nw-name" value="${row.name.replace(/"/g, "&quot;")}" placeholder="Name" />
      <input type="number" class="nw-value" value="${row.value}" min="0" />
      <button class="remove-row" title="Remove">✕</button>
    </div>`;
  }

  function renderNwRows() {
    document.getElementById("nwAssetRows").innerHTML = nw.assets.map((r, i) => nwRowHtml("assets", i, r)).join("");
    document.getElementById("nwLiabilityRows").innerHTML = nw.liabilities.map((r, i) => nwRowHtml("liabilities", i, r)).join("");
    bindNwRowEvents();
  }

  function bindNwRowEvents() {
    document.querySelectorAll(".nw-row").forEach((rowEl) => {
      const kind = rowEl.dataset.kind;
      const idx = parseInt(rowEl.dataset.idx, 10);
      rowEl.querySelector(".nw-name").addEventListener("input", (e) => {
        nw[kind][idx].name = e.target.value;
        saveState(NW_KEY, nw);
      });
      rowEl.querySelector(".nw-value").addEventListener("input", (e) => {
        nw[kind][idx].value = parseFloat(e.target.value) || 0;
        renderNw(false);
      });
      rowEl.querySelector(".remove-row").addEventListener("click", () => {
        nw[kind].splice(idx, 1);
        renderNw(true);
      });
    });
  }

  function renderNw(rebuildRows) {
    if (rebuildRows) renderNwRows();
    const totalAssets = nw.assets.reduce((a, r) => a + (r.value || 0), 0);
    const totalLiabilities = nw.liabilities.reduce((a, r) => a + (r.value || 0), 0);
    const netWorth = totalAssets - totalLiabilities;

    document.getElementById("nwStats").innerHTML = [
      statCard("Total assets", fmtCurrency(totalAssets), "accent"),
      statCard("Total liabilities", fmtCurrency(totalLiabilities), "danger"),
      statCard("Net worth", fmtCurrency(netWorth), netWorth >= 0 ? "accent" : "danger"),
    ].join("");

    const ctx = document.getElementById("nwChart");
    if (nwChart) nwChart.destroy();
    const palette = ["#3b82f6", "#10b981", "#f59e0b", "#a855f7", "#ec4899", "#14b8a6", "#f97316"];
    nwChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: nw.assets.map((r) => r.name || "Untitled"),
        datasets: [{ data: nw.assets.map((r) => r.value || 0), backgroundColor: nw.assets.map((_, i) => palette[i % palette.length]) }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { color: CHART_COLORS.text, boxHeight: 8 } } },
      },
    });

    saveState(NW_KEY, nw);
  }

  function initNetWorth() {
    const saved = loadState(NW_KEY);
    if (saved && saved.assets && saved.liabilities) nw = saved;

    document.getElementById("nwAddAsset").addEventListener("click", () => {
      nw.assets.push({ name: "New asset", value: 0 });
      renderNw(true);
    });
    document.getElementById("nwAddLiability").addEventListener("click", () => {
      nw.liabilities.push({ name: "New liability", value: 0 });
      renderNw(true);
    });

    renderNwRows();
    renderNw(false);
  }

  // ---------- FIRE / savings goal ----------
  const fire = { age: 30, current: 20000, contribution: 15000, returnRate: 7, expenses: 50000, swr: 4 };
  let fireChart;

  function simulateFire(s) {
    const target = s.expenses / (s.swr / 100);
    let balance = s.current;
    const rows = [{ age: s.age, balance }];
    let reachedAt = null;
    for (let i = 1; i <= 70; i++) {
      balance = balance * (1 + s.returnRate / 100) + s.contribution;
      rows.push({ age: s.age + i, balance });
      if (reachedAt === null && balance >= target) reachedAt = s.age + i;
      if (rows.length > 70) break;
    }
    return { rows, target, reachedAt };
  }

  function renderFire() {
    const { rows, target, reachedAt } = simulateFire(fire);

    document.getElementById("fireStats").innerHTML = [
      statCard("FIRE number", fmtCurrency(target), "accent"),
      statCard("Age you reach it", reachedAt ? `${reachedAt}` : "70+ years out", reachedAt ? "accent" : "warn"),
      statCard("Years to FI", reachedAt ? `${reachedAt - fire.age}` : "—"),
    ].join("");

    const plotRows = reachedAt ? rows.filter((r) => r.age <= reachedAt + 5) : rows;

    const ctx = document.getElementById("fireChart");
    if (fireChart) fireChart.destroy();
    fireChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: plotRows.map((r) => r.age),
        datasets: [
          {
            label: "Projected balance",
            data: plotRows.map((r) => r.balance),
            borderColor: CHART_COLORS.primary,
            backgroundColor: CHART_COLORS.primaryFill,
            fill: true,
            borderWidth: 2,
            pointRadius: 0,
          },
          {
            label: "FIRE number",
            data: plotRows.map(() => target),
            borderColor: CHART_COLORS.warn,
            backgroundColor: "transparent",
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0,
          },
        ],
      },
      options: baseChartOptions({
        scales: {
          x: { title: { display: true, text: "Age", color: CHART_COLORS.text }, ticks: { color: CHART_COLORS.text }, grid: { color: CHART_COLORS.grid } },
          y: { ticks: { color: CHART_COLORS.text, callback: (v) => fmtCurrency(v) }, grid: { color: CHART_COLORS.grid } },
        },
      }),
    });
    saveState(FIRE_KEY, fire);
  }
  const debouncedFire = debounce(renderFire, 60);

  function initFire() {
    const saved = loadState(FIRE_KEY);
    if (saved) Object.assign(fire, saved);

    document.getElementById("fireAgeRange").value = fire.age;
    document.getElementById("fireAgeNum").value = fire.age;
    document.getElementById("fireCurrentRange").value = fire.current;
    document.getElementById("fireCurrentNum").value = fire.current;
    document.getElementById("fireContribRange").value = fire.contribution;
    document.getElementById("fireContribNum").value = fire.contribution;
    document.getElementById("fireReturnRange").value = fire.returnRate;
    document.getElementById("fireReturnNum").value = fire.returnRate;
    document.getElementById("fireExpensesRange").value = fire.expenses;
    document.getElementById("fireExpensesNum").value = fire.expenses;
    document.getElementById("fireSwrRange").value = fire.swr;
    document.getElementById("fireSwrNum").value = fire.swr;
    document.getElementById("fireAgeOut").textContent = fire.age;
    document.getElementById("fireReturnOut").textContent = fmtPercent(fire.returnRate / 100);
    document.getElementById("fireSwrOut").textContent = fmtPercent(fire.swr / 100);

    bindPair("fireAgeRange", "fireAgeNum", (v) => {
      fire.age = v;
      document.getElementById("fireAgeOut").textContent = v;
      debouncedFire();
    });
    bindPair("fireCurrentRange", "fireCurrentNum", (v) => {
      fire.current = v;
      debouncedFire();
    });
    bindPair("fireContribRange", "fireContribNum", (v) => {
      fire.contribution = v;
      debouncedFire();
    });
    bindPair("fireReturnRange", "fireReturnNum", (v) => {
      fire.returnRate = v;
      document.getElementById("fireReturnOut").textContent = fmtPercent(v / 100);
      debouncedFire();
    });
    bindPair("fireExpensesRange", "fireExpensesNum", (v) => {
      fire.expenses = v;
      debouncedFire();
    });
    bindPair("fireSwrRange", "fireSwrNum", (v) => {
      fire.swr = v;
      document.getElementById("fireSwrOut").textContent = fmtPercent(v / 100);
      debouncedFire();
    });

    renderFire();
  }

  function init() {
    initDrawdown();
    initNetWorth();
    initFire();
  }

  window.FP_Retirement = { init };
})();
