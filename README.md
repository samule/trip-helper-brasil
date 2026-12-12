# Trip helper Brasil

Plan a trip to Brazil: pick a place and a date range, see the weather for each day, and
write a day-by-day plan. Built as a learning project for React, public APIs, GitHub and
Vercel. Free APIs only, **no API keys**, no booking or payments. The UI is in Spanish
(rioplatense).

![Screenshot: Florianópolis, 6-day trip, forecast + last-year reference](docs/screenshot.png)

## What it does

- **Search a place** (only in Brazil) with Nominatim / OpenStreetMap. Several matches? You pick one.
- **Pick dates** (up to 30 days, up to a year ahead).
- **Weather per day** from Open-Meteo:
  - days within the next 16 days: the real **forecast** (green "Pronóstico" badge);
  - days further out: there is no forecast yet, so the app shows the weather of the **same
    day last year**, with a yellow "Referencia: 2025" badge and a note saying so. Honest
    reference, not a fake prediction. As the date gets closer, the real forecast replaces it.
- **Plan per day**: add and delete items. Everything (place, dates, plan) is saved in your
  browser's `localStorage`, so a reload keeps it. Nothing leaves your browser except the API calls.
- **Map link**: "Ver en el mapa" opens [OpenStreetMap](https://www.openstreetmap.org/) centered on
  the place, with a marker. It is just a URL (`osmMapUrl()` in `src/lib/map.ts`), so no map
  library and no API key.
- **Export the plan**: "Descargar plan (Markdown)" or "(JSON)" downloads place, dates, map link
  and the plan per day. Markdown is for reading or pasting into your notes; JSON keeps the raw
  data. The file is built in your browser (a `Blob` plus a temporary `<a download>`), nothing is
  uploaded. Only the trip's days are exported, even if the saved plan still has items for dates
  you dropped. Formatters: `src/lib/exportPlan.ts`.

## Stack

- [Vite](https://vite.dev/) + React 19 + TypeScript. Plain CSS, no UI framework.
- [Vitest](https://vitest.dev/) + Testing Library + jsdom for tests.
- [Bruno](https://www.usebruno.com/) collection in `bruno/` documenting the API calls.

### Why Vite: a static build

The browser can't run TypeScript or JSX as written. Vite has two jobs:

- `npm run dev`: a local server that translates each file when the browser asks for it and
  reloads on save. For working only, never published.
- `npm run build`: translates everything once and bundles it into `dist/`: one `index.html`,
  one `.js`, one `.css`. File names carry a hash (`index-k-83q7bG.js`) so browsers don't keep
  an old copy after a change.

That `dist/` folder is a **static site**: fixed files, no code running on a server. The app's
logic runs in the visitor's browser, which calls Nominatim and Open-Meteo directly. That's
why we picked Vite for this project: fast to develop with, and the result needs **no backend**.

So `dist/` can be hosted anywhere that serves files: GitHub Pages (what we use), Vercel,
Netlify, an S3 bucket, or a plain web server (nginx, Apache, IIS) on a company's internal
network. Two conditions:

- **Served over HTTP, not opened as a file.** Double-clicking `dist/index.html` (`file://`)
  shows a blank page, because browsers block module scripts from `file://`. Any web server
  works, even `npx vite preview` or `python3 -m http.server` inside `dist/`.
- **The app's logic must allow it.** Here the browser needs internet access to reach
  Nominatim and Open-Meteo, so an internal network without internet would load the page but
  not the places or the weather. An app whose data is local (or served inside that network)
  works fully offline from the internet.

## Run it locally

Needs Node 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts: `npm run build` (type-check + production build into `dist/`),
`npm run preview` (serve that build), `npm run lint` (oxlint).

## Tests

```bash
npm test           # run once
npm run test:watch # re-run on save
```

Tests never hit the real APIs: they replace `fetch` with a fake that returns canned answers
(`src/test-utils.ts`). That keeps them fast, free and repeatable. What they cover:

- `src/lib/dates.test.ts`: date range -> list of days, validation, leap years, and the split
  between "forecastable" and "too far ahead" days.
- `src/lib/weather.test.ts`: Open-Meteo's answer -> one row per day; which API gets called for
  which days; error messages.
- `src/lib/geocode.test.ts`: Brazil-only URL, string -> number coordinates, cache, 1 request/second.
- `src/lib/map.test.ts`: the OpenStreetMap URL (marker, zoom, rounding).
- `src/lib/exportPlan.test.ts`: the exact Markdown, the JSON shape, the file name (no accents).
- `src/App.test.tsx`: the whole flow on screen (search, dates, weather, map link, add a plan item,
  reload, both downloads).

The real APIs are checked separately with the Bruno collection (below).

## The API calls, explained

The app makes at most three kinds of request (the map link is a plain link you click, not an API call). You can run each one in Bruno: open Bruno,
"Open Collection", pick the `bruno/` folder. Each request has a Docs tab and tests.

### 1. Nominatim: place name -> coordinates

```
GET https://nominatim.openstreetmap.org/search?q=Florianopolis&format=jsonv2&countrycodes=br&limit=5&accept-language=es
```

Answer (trimmed):

```json
[{ "place_id": 7692565, "name": "Florianópolis",
   "display_name": "Florianópolis, Santa Catarina, Región Sur, Brasil",
   "lat": "-27.5973002", "lon": "-48.5496098" }]
```

Note `lat`/`lon` are **strings**; the app converts them to numbers (`parsePlaces()` in
`src/lib/geocode.ts`).

Nominatim is free because volunteers run it, so it has a
[usage policy](https://operations.osmfoundation.org/policies/nominatim/). How the app respects it:

| Rule | How |
|---|---|
| Max 1 request per second | `searchPlaces()` waits if the last request was less than 1 s ago |
| No search-as-you-type | Searches only when you press "Buscar" |
| Cache results | Results are kept in `localStorage`; the same search never hits the API twice |
| Identify your app | A browser is not allowed to set `User-Agent`, but it sends `Referer` (your site's address) automatically, which the policy accepts. Bruno sets a `User-Agent` with the app's name and a contact URL (a generic one breaks the policy). |

### 2. Open-Meteo forecast: coordinates + dates -> daily weather

```
GET https://api.open-meteo.com/v1/forecast?latitude=-27.5973&longitude=-48.5496
    &daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max
    &timezone=auto&start_date=2026-12-14&end_date=2026-12-16
```

Answer (trimmed):

```json
{ "timezone": "America/Sao_Paulo",
  "daily": {
    "time":               ["2026-12-14", "2026-12-15", "2026-12-16"],
    "temperature_2m_max": [29.5, 34.7, 24.5],
    "precipitation_sum":  [6.4, 3.8, 22.8] } }
```

Two things worth learning here:

- **Columns, not rows.** Each field is its own array, lined up by position: `time[1]` goes
  with `temperature_2m_max[1]`. The UI wants one object per day, so `dailyToRows()` in
  `src/lib/weather.ts` flips columns into rows.
- **`timezone=auto`** makes "a day" mean the local day in Brazil, not a UTC day.
- `weather_code` is a [WMO code](https://open-meteo.com/en/docs) (0 = clear, 61 = rain,
  95 = thunderstorm...). `describeCode()` turns it into Spanish text.

**The limit:** the forecast covers today + 15 days. Ask for later dates and you get
`400 {"error": true, "reason": "Parameter 'start_date' is out of allowed range ..."}`
(request 4 in Bruno shows it). The app never asks: `splitByForecastWindow()` in
`src/lib/dates.ts` splits the trip first.

### 3. Open-Meteo archive: the same days last year

```
GET https://archive-api.open-meteo.com/v1/archive?latitude=-27.5973&longitude=-48.5496
    &daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum
    &timezone=auto&start_date=2025-12-28&end_date=2025-12-30
```

Same shape as the forecast. Used only for trip days past the forecast window. Each trip day is
matched with the same calendar day one year earlier (29 Feb uses 28 Feb).

If a trip straddles the edge, the app makes both calls **in parallel** (`Promise.all`) and
takes each day from the right one.

## Deploy

The app is a static site: `npm run build` produces plain HTML/JS/CSS in `dist/`, and all API
calls go from the visitor's browser straight to Nominatim and Open-Meteo. No server, no
environment variables, no secrets. So no `vercel.json` is needed. `vite.config.ts` sets
`base: './'` (relative paths), so the same build works at a domain root or in a subfolder.

**GitHub Pages** (the one in use): `.github/workflows/deploy.yml` runs the tests, builds and
publishes `dist/` on every push to `main` (or by hand: Actions > "Deploy to GitHub Pages" >
"Run workflow"). One-time setup: repo Settings > Pages > Source: **GitHub Actions**. The site
lives at <https://samule.github.io/trip-helper-brasil/>. Note: Pages on a **private** repo needs
a paid GitHub plan (Pro); on the free plan the repo has to be public.

**Vercel** (alternative):

1. Sign in at <https://vercel.com> with GitHub.
2. "Add New..." > "Project" > import `samule/trip-helper-brasil` (grant Vercel access to this
   repo if asked; it works with a private repo).
3. Framework preset: **Vite** (auto-detected). Build command `npm run build`, output
   directory `dist`. Leave environment variables empty.
4. Deploy. Every push to `main` then redeploys automatically; other branches get preview URLs.

**Netlify** (alternative): "Add new site" > "Import an existing project" > GitHub > this repo,
build command `npm run build`, publish directory `dist`.

After the first deploy, open the site, search "Florianópolis", pick dates, and check that the
weather shows up.

## Credits and license

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Place data ©
[OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), via Nominatim.
Code under the MIT license (see `LICENSE`).
