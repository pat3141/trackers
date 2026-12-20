// Shared registry and top bar for every page on the Trackers site.
//
// Each app page loads this file with <script src="../shared/hub.js" defer></script>
// and gets a slim bar at the top linking back home and across to the other apps.
// The home page uses the same list (window.HUB.apps) to draw its cards.
//
// To add an app: put it in its own folder and add an entry below.
// Data-only trackers go in lists/trackers.json instead and show up on the home page by themselves.

(() => {
  const script = document.currentScript;
  const base = new URL("..", script.src);

  const ICONS = {
    finance: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6"/>',
    basket: '<path d="M3 10h18l-2 9H5L3 10zM8 10l4-6 4 6M9 14v2M15 14v2M12 14v2"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7z"/><path d="M10 7v10" stroke-dasharray="2 2"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    paddle: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20"/><circle cx="19" cy="6" r="1.5"/>',
  };
  const icon = (name) =>
    `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.list}</svg>`;

  const apps = [
    {
      id: "finance",
      title: "Finance Planner",
      short: "Finance",
      href: "finance/",
      category: "Money",
      icon: "finance",
      color: "#0f766e",
      summary: "Super growth, income tax, mortgage repayments and retirement or FIRE planning, using Australian rules.",
      tags: ["Calculator", "Australia"],
    },
    {
      id: "groceries",
      title: "Grocery Log",
      short: "Groceries",
      href: "groceries/",
      category: "Home",
      icon: "basket",
      color: "#4d7c0f",
      summary: "Log groceries by voice or text. Items are sorted by category and colour-coded by how long ago you bought them.",
      tags: ["Voice input", "Calendar"],
    },
    {
      id: "marathon",
      title: "Marathon Majors",
      short: "Marathon",
      href: "marathon/",
      category: "Sport and fitness",
      icon: "flag",
      color: "#0b4bd3",
      summary: "Qualifying standards, the real cut-offs, travel costs and a results log for the majors from 2026 to 2028.",
      tags: ["Ballot dates", "Updated monthly"],
    },
    {
      id: "table-tennis",
      title: "Table tennis events",
      short: "Table tennis",
      href: "table-tennis/",
      category: "Sport and fitness",
      icon: "paddle",
      color: "#dc2626",
      summary: "Tournaments, opens, league seasons and social nights in Canberra, Sydney and within 150 km of Canberra.",
      tags: ["Updated weekly"],
    },
  ];

  const lists = { id: "lists", title: "Lists", short: "Lists", href: "lists/", icon: "list", color: "#7c3aed" };

  const abs = (href) => new URL(href, base).href;
  window.HUB = { apps, lists, icon, abs, base: base.href };

  if (document.documentElement.hasAttribute("data-hub-home")) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("shared/hub.css", base).href;
  document.head.append(link);

  const here = location.href.split(/[?#]/)[0].replace(/index\.html$/, "");
  const navItems = [...apps, lists];
  const bar = document.createElement("nav");
  bar.className = "hub-bar";
  bar.setAttribute("aria-label", "All trackers");
  bar.innerHTML = `
    <a class="hub-home" href="${base.href}">
      <span class="hub-logo" aria-hidden="true">${icon("list")}</span><span>Trackers</span>
    </a>
    <div class="hub-links">
      ${navItems
        .map((a) => {
          const target = abs(a.href).split("?")[0];
          const current = here.startsWith(target) ? ' aria-current="page"' : "";
          return `<a href="${abs(a.href)}" style="--hub-c:${a.color}"${current}>${a.short}</a>`;
        })
        .join("")}
    </div>`;

  const mount = () => {
    document.body.prepend(bar);
    const current = bar.querySelector('[aria-current="page"]');
    const links = bar.querySelector(".hub-links");
    if (current && links.scrollWidth > links.clientWidth) links.scrollLeft = current.offsetLeft - links.clientWidth / 2;
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
