// Mortgage / loan repayment calculator with extra repayments & offset account.
(function () {
  const STORE_KEY = "fp.mortgage.v1";

  const state = {
    amount: 600000,
    rate: 6,
    termYears: 30,
    freq: 12,
    extra: 0,
    offset: 0,
  };

  let chart;

  function repaymentAmount(principal, annualRatePct, periodsPerYear, termYears) {
    const r = annualRatePct / 100 / periodsPerYear;
    const n = termYears * periodsPerYear;
    if (r === 0) return principal / n;
    return (principal * r) / (1 - Math.pow(1 + r, -n));
  }

  function simulate(s, extra, offset) {
    const periodsPerYear = s.freq;
    const r = s.rate / 100 / periodsPerYear;
    const n = s.termYears * periodsPerYear;
    const payment = repaymentAmount(s.amount, s.rate, periodsPerYear, s.termYears);

    let balance = s.amount;
    let totalInterest = 0;
    let period = 0;
    const maxPeriods = n * 3 + 12;
    const balances = [balance];

    while (balance > 0.5 && period < maxPeriods) {
      const interestBearing = Math.max(0, balance - offset);
      const interest = interestBearing * r;
      let principalPaid = payment + extra - interest;
      if (principalPaid > balance) principalPaid = balance;
      balance = Math.max(0, balance - principalPaid);
      totalInterest += interest;
      period++;
      balances.push(balance);
    }

    return { payment, totalInterest, periods: period, balances, periodsPerYear };
  }

  function statCard(label, value, cls = "") {
    return `<div class="stat"><div class="label">${label}</div><div class="value ${cls}">${value}</div></div>`;
  }

  function freqLabel(n) {
    return { 12: "month", 26: "fortnight", 52: "week" }[n];
  }

  function render() {
    const s = state;
    const baseline = simulate(s, 0, 0);
    const withExtra = simulate(s, s.extra, s.offset);

    const interestSaved = baseline.totalInterest - withExtra.totalInterest;
    const periodsSaved = baseline.periods - withExtra.periods;
    const yearsSaved = periodsSaved / s.freq;

    const payoffYears = withExtra.periods / s.freq;
    const payoffDate = new Date();
    payoffDate.setFullYear(payoffDate.getFullYear() + Math.floor(payoffYears));
    payoffDate.setMonth(payoffDate.getMonth() + Math.round((payoffYears % 1) * 12));

    document.getElementById("mortStats").innerHTML = [
      statCard(`Repayment / ${freqLabel(s.freq)}`, fmtCurrency(withExtra.payment + s.extra), "accent"),
      statCard("Total interest paid", fmtCurrency(withExtra.totalInterest), "warn"),
      statCard("Interest saved vs no extras", fmtCurrency(Math.max(0, interestSaved)), "accent"),
      statCard("Time saved", yearsSaved > 0.05 ? `${yearsSaved.toFixed(1)} years` : "—"),
      statCard("Estimated payoff", payoffDate.toLocaleDateString("en-AU", { year: "numeric", month: "short" })),
      statCard("Loan term (original)", `${s.termYears} years`),
    ].join("");

    const maxLen = Math.max(baseline.balances.length, withExtra.balances.length);
    const labels = Array.from({ length: maxLen }, (_, i) => (i / s.freq).toFixed(1));

    const ctx = document.getElementById("mortChart");
    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Baseline (no extra repayments / offset)",
            data: baseline.balances,
            borderColor: CHART_COLORS.text,
            backgroundColor: "transparent",
            borderDash: [4, 4],
            borderWidth: 2,
            pointRadius: 0,
          },
          {
            label: "With extra repayments / offset",
            data: withExtra.balances,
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
          x: { title: { display: true, text: "Years", color: CHART_COLORS.text }, ticks: { color: CHART_COLORS.text, maxTicksLimit: 10 }, grid: { color: CHART_COLORS.grid } },
          y: { ticks: { color: CHART_COLORS.text, callback: (v) => fmtCurrency(v) }, grid: { color: CHART_COLORS.grid } },
        },
      }),
    });

    saveState(STORE_KEY, state);
  }

  const debouncedRender = debounce(render, 60);

  function init() {
    const saved = loadState(STORE_KEY);
    if (saved) Object.assign(state, saved);

    document.getElementById("mortAmountRange").value = state.amount;
    document.getElementById("mortAmountNum").value = state.amount;
    document.getElementById("mortRateRange").value = state.rate;
    document.getElementById("mortRateNum").value = state.rate;
    document.getElementById("mortTermRange").value = state.termYears;
    document.getElementById("mortTermNum").value = state.termYears;
    document.getElementById("mortFreq").value = state.freq;
    document.getElementById("mortExtraRange").value = state.extra;
    document.getElementById("mortExtraNum").value = state.extra;
    document.getElementById("mortOffsetRange").value = state.offset;
    document.getElementById("mortOffsetNum").value = state.offset;
    document.getElementById("mortRateOut").textContent = fmtPercent(state.rate / 100);
    document.getElementById("mortTermOut").textContent = `${state.termYears} years`;

    bindPair("mortAmountRange", "mortAmountNum", (v) => {
      state.amount = v;
      debouncedRender();
    });
    bindPair("mortRateRange", "mortRateNum", (v) => {
      state.rate = v;
      document.getElementById("mortRateOut").textContent = fmtPercent(v / 100);
      debouncedRender();
    });
    bindPair("mortTermRange", "mortTermNum", (v) => {
      state.termYears = v;
      document.getElementById("mortTermOut").textContent = `${v} years`;
      debouncedRender();
    });
    bindPair("mortExtraRange", "mortExtraNum", (v) => {
      state.extra = v;
      debouncedRender();
    });
    bindPair("mortOffsetRange", "mortOffsetNum", (v) => {
      state.offset = v;
      debouncedRender();
    });
    bindSelect("mortFreq", (v) => {
      state.freq = parseInt(v, 10);
      render();
    });

    render();
  }

  window.FP_Mortgage = { init, render };
})();
