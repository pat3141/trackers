// Personal & household income tax calculator (FY2025–26 ATO-style rates).
(function () {
  const STORE_KEY = "fp.tax.v1";

  const state = {
    mode: "personal", // personal | household
    freq: "annual",
    people: [
      { salary: 85000, salSac: 0, otherPretax: 0, residency: "resident", hasHecs: false, hasCover: false },
      { salary: 65000, salSac: 0, otherPretax: 0, residency: "resident", hasHecs: false },
    ],
    familyCover: false,
    dependents: 0,
  };

  let chart;

  function bracketsFor(residency) {
    if (residency === "foreign") return FOREIGN_RESIDENT_BRACKETS;
    if (residency === "whm") return WHM_BRACKETS;
    return RESIDENT_BRACKETS;
  }

  function calcPerson(p, ctx) {
    const brackets = bracketsFor(p.residency);
    const taxableIncome = Math.max(0, p.salary - p.salSac - p.otherPretax);
    const grossTax = bracketTax(taxableIncome, brackets);
    const isResident = p.residency === "resident";
    const lito = isResident ? calcLito(taxableIncome) : 0;
    const taxAfterOffsets = Math.max(0, grossTax - lito);

    const medicare = isResident ? calcMedicareLevy(taxableIncome, ctx.isFamily, ctx.familyTaxableIncome, ctx.dependents) : 0;

    const hasCover = ctx.isFamily ? ctx.familyCover : !!p.hasCover;
    const mlsIncome = taxableIncome + p.salSac;
    const mlsBasis = ctx.isFamily ? ctx.familyMlsIncome : mlsIncome;
    const mls = isResident ? calcMls(mlsBasis, hasCover, ctx.isFamily) * (ctx.isFamily ? mlsIncome / Math.max(1, ctx.familyMlsIncome) : 1) : 0;

    const repaymentIncome = taxableIncome + p.salSac + p.otherPretax;
    const hecs = p.hasHecs ? calcHecs(repaymentIncome) : 0;

    const employerSg = p.salary * SUPER_GUARANTEE_RATE;
    const concessionalContrib = employerSg + p.salSac;
    const div293 = calcDiv293(taxableIncome, concessionalContrib);

    const totalTax = taxAfterOffsets + medicare + mls + hecs + div293;
    const takeHome = p.salary - p.salSac - p.otherPretax - totalTax;
    const effectiveRate = p.salary > 0 ? totalTax / p.salary : 0;
    const mRate = marginalRate(taxableIncome, brackets) + (isResident ? MEDICARE_LEVY_RATE : 0);

    const contribTax = concessionalContrib * CONTRIBUTIONS_TAX_RATE;
    const netToSuper = concessionalContrib - contribTax - div293;

    return {
      taxableIncome,
      grossTax,
      lito,
      taxAfterOffsets,
      medicare,
      mls,
      hecs,
      div293,
      totalTax,
      takeHome,
      effectiveRate,
      marginalRate: mRate,
      employerSg,
      concessionalContrib,
      netToSuper,
      gross: p.salary,
    };
  }

  function computeAll() {
    const s = state;
    const isFamily = s.mode === "household";
    const p1 = s.people[0];
    const p2 = s.people[1];

    const ti1 = Math.max(0, p1.salary - p1.salSac - p1.otherPretax);
    const ti2 = isFamily ? Math.max(0, p2.salary - p2.salSac - p2.otherPretax) : 0;
    const familyTaxableIncome = ti1 + ti2;
    const familyMlsIncome = ti1 + p1.salSac + (isFamily ? ti2 + p2.salSac : 0);

    const ctxBase = { isFamily, familyTaxableIncome, familyMlsIncome, familyCover: s.familyCover, dependents: s.dependents };

    const r1 = calcPerson(p1, ctxBase);
    const r2 = isFamily ? calcPerson(p2, ctxBase) : null;

    return { r1, r2, isFamily };
  }

  function periodDivisor() {
    return { annual: 1, monthly: 12, fortnightly: 26, weekly: 52 }[state.freq];
  }

  function perPeriod(v) {
    return v / periodDivisor();
  }

  function statCard(label, value, cls = "") {
    return `<div class="stat"><div class="label">${label}</div><div class="value ${cls}">${value}</div></div>`;
  }

  function render() {
    const { r1, r2, isFamily } = computeAll();
    const div = periodDivisor();
    const freqLabel = { annual: "year", monthly: "month", fortnightly: "fortnight", weekly: "week" }[state.freq];

    const combinedGross = r1.gross + (r2 ? r2.gross : 0);
    const combinedTakeHome = r1.takeHome + (r2 ? r2.takeHome : 0);
    const combinedTax = r1.totalTax + (r2 ? r2.totalTax : 0);
    const combinedEffRate = combinedGross > 0 ? combinedTax / combinedGross : 0;

    let statsHtml;
    if (!isFamily) {
      statsHtml = [
        statCard(`Take-home pay / ${freqLabel}`, fmtCurrency(perPeriod(r1.takeHome)), "accent"),
        statCard(`Total tax & levies / ${freqLabel}`, fmtCurrency(perPeriod(r1.totalTax)), "warn"),
        statCard("Effective tax rate", fmtPercent(r1.effectiveRate)),
        statCard("Marginal tax rate", fmtPercent(r1.marginalRate)),
        statCard(`Net to super / ${freqLabel}`, fmtCurrency(perPeriod(r1.netToSuper))),
        statCard("Taxable income", fmtCurrency(r1.taxableIncome)),
      ].join("");
    } else {
      statsHtml = [
        statCard(`Combined take-home / ${freqLabel}`, fmtCurrency(perPeriod(combinedTakeHome)), "accent"),
        statCard(`Combined tax & levies / ${freqLabel}`, fmtCurrency(perPeriod(combinedTax)), "warn"),
        statCard("Household effective rate", fmtPercent(combinedEffRate)),
        statCard("Combined gross income", fmtCurrency(combinedGross)),
        statCard(`Net to super (both) / ${freqLabel}`, fmtCurrency(perPeriod(r1.netToSuper + r2.netToSuper))),
        statCard("Combined taxable income", fmtCurrency(r1.taxableIncome + r2.taxableIncome)),
      ].join("");
    }
    document.getElementById("taxStats").innerHTML = statsHtml;

    document.getElementById("taxTableCol2").style.display = isFamily ? "" : "none";
    document.getElementById("taxTableColTotal").style.display = isFamily ? "" : "none";

    const rowsDef = [
      ["Gross income", (r) => r.gross, fmtCurrency],
      ["Taxable income", (r) => r.taxableIncome, fmtCurrency],
      ["Income tax (before offsets)", (r) => r.grossTax, fmtCurrency],
      ["Low income tax offset", (r) => -r.lito, fmtCurrency],
      ["Medicare levy", (r) => r.medicare, fmtCurrency],
      ["Medicare Levy Surcharge", (r) => r.mls, fmtCurrency],
      ["HECS-HELP repayment", (r) => r.hecs, fmtCurrency],
      ["Division 293 extra tax", (r) => r.div293, fmtCurrency],
      ["Total tax & levies", (r) => r.totalTax, fmtCurrency],
      ["Take-home pay", (r) => r.takeHome, fmtCurrency],
      ["Super contributions (employer + sacrifice)", (r) => r.concessionalContrib, fmtCurrency],
      ["Net added to super (after contrib. tax)", (r) => r.netToSuper, fmtCurrency],
      ["Effective tax rate", (r) => r.effectiveRate, (v) => fmtPercent(v)],
      ["Marginal tax rate", (r) => r.marginalRate, (v) => fmtPercent(v)],
    ];

    const tbody = document.querySelector("#taxTable tbody");
    tbody.innerHTML = rowsDef
      .map(([label, fn, fmt]) => {
        const v1 = fn(r1);
        const v2 = r2 ? fn(r2) : null;
        const total = r2 && typeof v1 === "number" && label !== "Effective tax rate" && label !== "Marginal tax rate" ? v1 + v2 : null;
        return `<tr>
          <td>${label}</td>
          <td>${fmt(v1)}</td>
          <td style="display:${isFamily ? "" : "none"}">${v2 !== null ? fmt(v2) : ""}</td>
          <td style="display:${isFamily ? "" : "none"}">${total !== null ? fmt(total) : ""}</td>
        </tr>`;
      })
      .join("");

    const ctx = document.getElementById("taxChart");
    const labels = isFamily ? ["You", "Partner"] : ["You"];
    const takeHomeData = isFamily ? [r1.takeHome, r2.takeHome] : [r1.takeHome];
    const taxData = isFamily ? [r1.totalTax, r2.totalTax] : [r1.totalTax];
    const superData = isFamily ? [r1.netToSuper, r2.netToSuper] : [r1.netToSuper];

    if (chart) chart.destroy();
    chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Take-home pay", data: takeHomeData, backgroundColor: CHART_COLORS.secondary, stack: "s" },
          { label: "Tax & levies", data: taxData, backgroundColor: CHART_COLORS.danger, stack: "s" },
          { label: "Net to super", data: superData, backgroundColor: CHART_COLORS.primary, stack: "s" },
        ],
      },
      options: baseChartOptions({
        indexAxis: "y",
        scales: {
          x: { stacked: true, ticks: { color: CHART_COLORS.text, callback: (v) => fmtCurrency(v) }, grid: { color: CHART_COLORS.grid } },
          y: { stacked: true, ticks: { color: CHART_COLORS.text }, grid: { display: false } },
        },
      }),
    });

    saveState(STORE_KEY, state);
  }

  const debouncedRender = debounce(render, 60);

  function syncPersonInputs(idx) {
    const n = idx + 1;
    const p = state.people[idx];
    const salaryRange = document.getElementById(`taxSalaryRange${n}`);
    const salaryNum = document.getElementById(`taxSalaryNum${n}`);
    if (salaryRange) {
      salaryRange.value = p.salary;
      salaryNum.value = p.salary;
    }
    const salSacRange = document.getElementById(`taxSalSacRange${n}`);
    if (salSacRange) {
      salSacRange.value = p.salSac;
      document.getElementById(`taxSalSacNum${n}`).value = p.salSac;
    }
    const otherRange = document.getElementById(`taxOtherPretaxRange${n}`);
    if (otherRange) {
      otherRange.value = p.otherPretax;
      document.getElementById(`taxOtherPretaxNum${n}`).value = p.otherPretax;
    }
    const residencySel = document.getElementById(`taxResidency${n}`);
    if (residencySel) residencySel.value = p.residency;
    const hecsBox = document.getElementById(`taxHasHecs${n}`);
    if (hecsBox) hecsBox.checked = p.hasHecs;
    const coverBox = document.getElementById(`taxHasCover${n}`);
    if (coverBox) coverBox.checked = !!p.hasCover;
  }

  function bindPerson(idx) {
    const n = idx + 1;
    const p = state.people[idx];
    bindPair(`taxSalaryRange${n}`, `taxSalaryNum${n}`, (v) => {
      p.salary = v;
      debouncedRender();
    });
    bindPair(`taxSalSacRange${n}`, `taxSalSacNum${n}`, (v) => {
      p.salSac = v;
      debouncedRender();
    });
    bindPair(`taxOtherPretaxRange${n}`, `taxOtherPretaxNum${n}`, (v) => {
      p.otherPretax = v;
      debouncedRender();
    });
    bindSelect(`taxResidency${n}`, (v) => {
      p.residency = v;
      render();
    });
    bindCheckbox(`taxHasHecs${n}`, (v) => {
      p.hasHecs = v;
      render();
    });
    if (idx === 0) {
      bindCheckbox("taxHasCover1", (v) => {
        p.hasCover = v;
        render();
      });
    }
  }

  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    document.querySelector('.person-card[data-person="2"]').style.display = mode === "household" ? "" : "none";
    document.getElementById("taxHouseholdExtras").style.display = mode === "household" ? "" : "none";
    document.getElementById("taxCoverRow1").style.display = mode === "household" ? "none" : "";
    render();
  }

  function init() {
    const saved = loadState(STORE_KEY);
    if (saved) Object.assign(state, saved, { people: saved.people || state.people });

    document.getElementById("taxYearLabel").textContent = TAX_YEAR_LABEL;
    document.querySelectorAll(".tyl").forEach((el) => (el.textContent = TAX_YEAR_LABEL));

    syncPersonInputs(0);
    syncPersonInputs(1);
    bindPerson(0);
    bindPerson(1);

    document.getElementById("taxFamilyCover").checked = state.familyCover;
    document.getElementById("taxDependents").value = state.dependents;
    bindCheckbox("taxFamilyCover", (v) => {
      state.familyCover = v;
      render();
    });
    document.getElementById("taxDependents").addEventListener("input", (e) => {
      state.dependents = parseInt(e.target.value || "0", 10);
      debouncedRender();
    });

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    document.querySelectorAll(".freq-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.freq = btn.dataset.freq;
        document.querySelectorAll(".freq-btn").forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });

    setMode(state.mode);
    render();
  }

  window.FP_Tax = { init, render };
})();
