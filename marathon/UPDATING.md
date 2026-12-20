# Monthly marathon update

A scheduled agent runs this once a month. It can also be done by hand.

## What to update

Only `marathon/races.json`. Do not edit `index.html`.

For every race in the file, and for any race year that should be added:

1. **Race date.** Replace a month-only date (`2028-04`) with the exact day (`2028-04-23`) once the race announces it.
2. **Public ballot (lottery).** Find when the ballot opens and closes, and when results come out.
   - Opening and closing dates known: `status: "dates"`, fill `opens`, `closes`, and `results` if published, and put the page you read in `source`.
   - The race says there is no public ballot (Boston): `status: "none"`.
   - Not announced yet: `status: "unknown"`, dates `null`, and a short `note` such as "Not announced yet. Last year it opened in late April."
   - Use `note` for anything a runner needs: overseas entrants, a separate international draw, guaranteed-entry rules for repeat applicants, or the entry fee.
3. **New race years.** When a race finishes, keep its row until the next update, then add the following year if it is not already there (for example, add 2029 rows once the 2028 race has passed).
4. Set the top-level `checked` to today's date (YYYY-MM-DD).

## Rules

- Read the race's own website first. Use news or running sites only when the race has not published, and say so in `note`.
- Never guess a date. If you cannot confirm it, leave it `null` with `status: "unknown"`.
- Dates are local to the race, in YYYY-MM-DD.
- Keep notes short and plain, written for a runner in Australia.

## Check and publish

```
node marathon/check-races.mjs
```

It must print `✓`. Then commit only `marathon/races.json` with a message that lists what changed (for example "Marathon: NYC 2027 ballot 3–10 Feb; Berlin 2028 date confirmed"), and push to `main`. GitHub Pages republishes the site within a few minutes.

If nothing changed apart from `checked`, still commit, so the page shows when it was last checked.

Also mention in the commit message, without editing the page, anything that looks out of date in `index.html`: qualifying standards, cut-offs or package prices that a race or tour operator has changed.
