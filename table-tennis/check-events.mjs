// Checks table-tennis/events.json before it is committed.
//   node table-tennis/check-events.mjs
import { readFile } from "node:fs/promises";

const data = JSON.parse(await readFile(new URL("./events.json", import.meta.url), "utf8"));
const problems = [];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TYPES = ["tournament", "open", "championship", "teams", "league", "social", "coaching", "other"];
const AREAS = ["canberra", "regional", "sydney"];
const CANBERRA = [-35.2809, 149.13];

const km = ([lat1, lon1], [lat2, lon2]) => {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
};

if (data.checked !== null && !DAY.test(data.checked)) problems.push(`checked: "${data.checked}" is not YYYY-MM-DD`);
if (!Array.isArray(data.events)) problems.push("events: must be a list");

const seen = new Set();
for (const e of data.events ?? []) {
  const where = `${e.name ?? "?"} (${e.start ?? "?"})`;
  if (!e.name) problems.push(`${where}: missing name`);
  if (seen.has(where)) problems.push(`${where}: listed twice`);
  seen.add(where);
  if (!DAY.test(e.start ?? "")) problems.push(`${where}: start must be YYYY-MM-DD`);
  if (e.end != null && (!DAY.test(e.end) || e.end < e.start)) problems.push(`${where}: end must be YYYY-MM-DD and not before start`);
  if (e.entriesClose != null && !DAY.test(e.entriesClose)) problems.push(`${where}: entriesClose must be YYYY-MM-DD`);
  if (!TYPES.includes(e.type)) problems.push(`${where}: type must be one of ${TYPES.join(", ")}`);
  if (!AREAS.includes(e.area)) problems.push(`${where}: area must be one of ${AREAS.join(", ")}`);
  if (!e.venue || !e.town) problems.push(`${where}: needs venue and town`);
  if (typeof e.lat !== "number" || typeof e.lon !== "number") problems.push(`${where}: needs numeric lat and lon`);
  else {
    const d = km(CANBERRA, [e.lat, e.lon]);
    if (e.area !== "sydney" && d > 160) problems.push(`${where}: ${Math.round(d)} km from Canberra, outside the 150 km area`);
    if (e.area === "canberra" && d > 30) problems.push(`${where}: ${Math.round(d)} km away is not Canberra; use "regional"`);
    if (e.area === "sydney" && (d < 230 || d > 330)) problems.push(`${where}: ${Math.round(d)} km from Canberra does not look like Sydney`);
  }
  if (!/^https:\/\//.test(e.source ?? "")) problems.push(`${where}: needs an https source link`);
}

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${data.events.length} events checked`);
