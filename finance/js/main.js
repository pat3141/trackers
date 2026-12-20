(function () {
  function initTabs() {
    const buttons = document.querySelectorAll(".tab-btn");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        buttons.forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((panel) => {
          panel.classList.toggle("active", panel.id === `tab-${btn.dataset.tab}`);
        });
      });
    });
  }

  function initTheme() {
    const key = "fp.theme";
    const saved = localStorage.getItem(key);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
    document.getElementById("themeToggle").addEventListener("click", () => {
      const current =
        document.documentElement.getAttribute("data-theme") ||
        (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(key, next);
    });
  }

  // Details that mean the same thing on more than one tab. Changing one updates
  // the others, so they only need entering once. The first id in each group is
  // the source when the page loads.
  const SHARED = [
    ["superAgeRange", "fireAgeRange"], // current age
    ["superRetireAgeRange", "retAgeRange"], // retirement age
    ["superSalaryRange", "taxSalaryRange1", "pct-personal-range"], // salary
    ["superSalSacRange", "taxSalSacRange1"], // salary sacrifice
  ];

  function initSharedDetails() {
    let syncing = false;
    const boxFor = (id) => document.getElementById(id.replace("Range", "Num").replace("-range", "-num"));
    const copy = (from, group) => {
      if (syncing) return;
      syncing = true;
      const fromBox = boxFor(from.id);
      const value = fromBox && fromBox.value !== "" ? fromBox.value : from.value;
      for (const id of group) {
        const el = document.getElementById(id);
        if (!el || el === from) continue;
        const box = boxFor(id);
        // Goes through the field's own handler, which updates the slider, label, state and chart.
        if (box) {
          if (box.value === value) continue;
          box.value = value;
          box.dispatchEvent(new Event("input"));
        } else if (el.value !== value) {
          el.value = value;
          el.dispatchEvent(new Event("input"));
        }
      }
      syncing = false;
    };
    for (const group of SHARED) {
      for (const id of group) {
        const range = document.getElementById(id);
        const number = boxFor(id);
        if (!range) continue;
        // bindPair copies the number box into the range on its own input handler,
        // which runs first, so the range already holds the new value here.
        range.addEventListener("input", () => copy(range, group));
        if (number) number.addEventListener("input", () => copy(range, group));
      }
      const source = document.getElementById(group[0]);
      if (source) copy(source, group);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Each part starts on its own, so one failing (for example on old saved
    // data) does not leave the tabs after it blank.
    const parts = [
      initTabs,
      initTheme,
      () => FP_Super.init(),
      () => FP_Tax.init(),
      () => FP_Mortgage.init(),
      () => FP_Retirement.init(),
      () => FP_Percentiles.init(),
      initSharedDetails,
    ];
    for (const start of parts) {
      try {
        start();
      } catch (e) {
        console.error("Finance Planner: a section failed to start", e);
      }
    }
  });
})();
