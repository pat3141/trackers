# Weekly table tennis events update

A scheduled agent runs this once a week. It can also be done by hand.

## What to find

Upcoming table tennis events that an adult club player in Canberra could enter or attend:

- **Canberra**: the ACT and Queanbeyan.
- **Regional**: anywhere within 150 km of Canberra in a straight line, for example Yass, Goulburn, Braidwood, Cooma, Young, Tumut, Batemans Bay and the Southern Highlands. Check the distance; `check-events.mjs` rejects anything too far.
- **Sydney**: Greater Sydney, including Wollongong only if it is listed as a Sydney event.

Include tournaments, opens, state and national championships held in these areas, teams events, new league or pennant seasons with registration dates, and come-and-try or social events. Leave out events that have already finished, junior-only events, and events for which you cannot find a date.

## Where to look

Start with the sources in `events.json` (Table Tennis Australia, Table Tennis NSW), then Table Tennis ACT, club websites and Facebook pages that are publicly visible, and Ratings Central for club names. Prefer the organiser's own page.

## Fields

Each event in `events` has:

| Field | Meaning |
|---|---|
| `name` | Event name as the organiser writes it |
| `type` | `tournament`, `open`, `championship`, `teams`, `league`, `social`, `coaching` or `other` |
| `start`, `end` | YYYY-MM-DD; `end` is `null` for one-day events |
| `entriesClose` | YYYY-MM-DD, or `null` if not published |
| `area` | `canberra`, `regional` or `sydney` |
| `venue`, `town` | Venue name, and the suburb or town |
| `lat`, `lon` | Venue coordinates, to four decimal places |
| `rated` | `true` if it is a Ratings Central rated event, `false` if not, `null` if unknown |
| `fee` | Entry fee as text, such as `"$45"`, or `null` |
| `note` | One short sentence: divisions, rating limits, who can enter |
| `source` | The https page the details came from |

## Rules

- Never guess a date, fee or venue. If a detail is not published, use `null`.
- Remove events whose last day has passed.
- Keep `events` sorted by `start`.
- Set the top-level `checked` to today's date.

## Check and publish

```
node table-tennis/check-events.mjs
```

It must print `✓`. Commit only `table-tennis/events.json` with a message starting "Table tennis weekly update:" that lists what was added or removed, and push to `main`. Commit even if only `checked` changed.
