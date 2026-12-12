# Trip helper Brasil

React app to plan a Brazil trip with free public APIs (Nominatim geocoding + Open-Meteo
weather). Learning project for Santiago (PM, learning to code): explain the "why", keep it
simple, concise and informal, no em-dashes. UI text in Spanish (rioplatense, voseo); code,
comments and docs in English.

## Notion
Read at the start of a task (Notion MCP):
- Agent rules: https://app.notion.com/p/3fe5c27e2811815abbbeca9113b8437b
- Task database: `collection://afe78d31-603e-4df9-ae54-7c7c6a24d544`
  (task "Trip helper Brasil - practice public APIs (React + Bruno)")

## Stack
- Vite + React 19 + TypeScript, plain CSS. No UI framework, no router, no state library.
- Vitest + @testing-library/react + jsdom.
- Bruno collection in `bruno/` (`.bru` files), one request per API call the app makes.
- No backend, no API keys, no env vars. State lives in `localStorage`.

## Layout
- `src/lib/dates.ts`: ISO date strings ("YYYY-MM-DD") only, never `Date` objects in state.
  `splitByForecastWindow()` decides forecast vs last-year reference (16-day window).
- `src/lib/geocode.ts`: Nominatim. Brazil only (`countrycodes=br`), search on submit only,
  1 request/second throttle, `localStorage` cache. Keep all of that: it is the usage policy.
- `src/lib/weather.ts`: Open-Meteo forecast + archive; `dailyToRows()` turns columns into rows.
- `src/lib/storage.ts`: the saved trip (`trip-helper-brasil:trip:v1`).
- `src/App.tsx`, `src/components/DayCard.tsx`: UI.

## Rules
- **Git:** work on `main`, small commits, messages end with the Co-Authored-By line.
- **Pushes and deploys need Santiago's OK.** The repo is public and live on GitHub Pages
  (https://samule.github.io/trip-helper-brasil/): every push to `main` runs
  `.github/workflows/deploy.yml` (test + build + publish), so a push to `main` is a deploy.
  Never create Vercel/Netlify accounts or projects yourself.
- Cloud sessions can't change repo settings (visibility, Pages): the proxy blocks those
  writes, so Santiago does them in GitHub Settings.
- **New dependencies need his approval.** Keep the dependency list short.
- **Tests:** after any change run `npm test`, `npm run lint` and `npm run build`. Not done if
  one fails. Data-shaping code gets unit tests with a mocked `fetch` (`src/test-utils.ts`);
  tests never call the real APIs. Real API checks go in the Bruno collection (run it with the
  Bruno MCP or the Bruno app). For UI changes, also run the dev server and check it in a
  browser with a real city (e.g. Florianópolis).
- Install note: `npm install` with npm 10 crashed (`Cannot read properties of null (reading
  'edgesOut')`) while resolving Vitest 5's peers; `npx npm@latest install` worked. `npm ci`
  from the committed lockfile works with npm 10.
- Cloud sessions: the network blocks Nominatim, Open-Meteo and openstreetmap.org, so the browser
  check there needs Playwright `page.route()` answering those calls with canned data (same shape
  as the README examples). Say so in the result; the real-API check stays for the laptop/Bruno.
