# Trackers

One site for all my trackers. The home page lists them by area, and a bar at the top of every page links back home and across to the others.

| Tracker | Folder | What it does |
|---|---|---|
| Finance Planner | [`finance/`](finance/) | Super, income tax, mortgage and retirement/FIRE calculators (from `pat3141/financial-planner`) |
| Grocery Log | [`groceries/`](groceries/) | Voice or text grocery log, colour-coded by age (from `pat3141/grocery-tracker`) |
| Marathon Majors | [`marathon/`](marathon/) | Qualifying standards, real cut-offs, travel costs and a results log |
| Table tennis events | [`table-tennis/`](table-tennis/) | Events in Canberra, Sydney and within 150 km of Canberra, updated weekly |
| Free trials near Coombs | [`lists/`](lists/README.md) | Free classes and passes for gyms, fight clubs, Pilates and spas |

## Running it

```
npm start        # same as: npx serve .
```

Then open the address it prints. Lists need a web server; the apps also open straight from disk. GitHub Pages works as-is.

## Layout

```
index.html          home page with search and a card per tracker
shared/hub.js       list of apps, and the top bar added to every app page
shared/hub.css      styles for the top bar
finance/            Finance Planner
groceries/          Grocery Log
marathon/           Marathon Majors
lists/              data-only trackers (JSON) and their viewer
```

## Adding a tracker

- **An app with its own page:** put it in a new folder, add `<script src="../shared/hub.js" defer></script>` inside its `<head>`, and add an entry to the `apps` list in `shared/hub.js`.
- **A data-only list:** see [`lists/README.md`](lists/README.md). It appears on the home page by itself.

All data is stored in the browser's `localStorage`, so it stays on the device you use it on. Each app uses its own keys, so they do not clash.
