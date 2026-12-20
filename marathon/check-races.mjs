// Checks marathon/races.json before it is committed.
//   node marathon/check-races.mjs
import { readFile } from "node:fs/promises";

const file = new URL("./races.json", import.meta.url);
const data = JSON.parse(await readFile(file, "utf8"));
const problems = [];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_OR_MONTH = /^\d{4}-\d{2}(-\d{2})?$/;
const STATUSES = ["dates", "none", "unknown"];

if (data.checked !== null && !DAY.test(data.checked)) problems.push(`checked: "${data.checked}" is not YYYY-MM-DD`);
if (!Array.isArray(data.races) || !data.races.length) problems.push("races: missing or empty");

const seen = new Set();
for (const r of data.races ?? []) {
  const where = `${r.name} ${r.year}`;
  if (!r.name || !Number.isInteger(r.year)) problems.push(`${where}: needs name and whole-number year`);
  if (seen.has(where)) problems.push(`${where}: listed twice`);
  seen.add(where);
  if (!DAY_OR_MONTH.test(r.date ?? "")) problems.push(`${where}: date "${r.date}" is not YYYY-MM or YYYY-MM-DD`);
  else if (!r.date.startsWith(String(r.year))) problems.push(`${where}: date ${r.date} is not in ${r.year}`);
  if (r.site && !/^https:\/\//.test(r.site)) problems.push(`${where}: site must be an https link`);
  const b = r.ballot;
  if (!b) { problems.push(`${where}: missing ballot`); continue; }
  if (!STATUSES.includes(b.status)) problems.push(`${where}: ballot status "${b.status}" is not one of ${STATUSES.join(", ")}`);
  for (const k of ["opens", "closes", "results"]) {
    if (b[k] !== null && b[k] !== undefined && !DAY_OR_MONTH.test(b[k])) problems.push(`${where}: ballot ${k} "${b[k]}" is not a date`);
  }
  if (b.status === "dates") {
    if (!b.opens || !b.closes) problems.push(`${where}: status "dates" needs opens and closes`);
    else if (b.opens > b.closes) problems.push(`${where}: ballot opens after it closes`);
    if (!b.source) problems.push(`${where}: status "dates" needs a source link`);
  }
  if (b.source && !/^https:\/\//.test(b.source)) problems.push(`${where}: source must be an https link`);
}

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${data.races.length} races checked`);
