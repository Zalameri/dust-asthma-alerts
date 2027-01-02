# Dust & Asthma Alerts (تنبيهات الغبار والربو)

An Arabic-first, installable web app (PWA) that turns free air-quality forecasts into **personal** dust alerts.
Pick your city and your condition (none, allergy, asthma, asthma with frequent symptoms, child/older adult) and the app shows
how the air is now, when a dust episode is coming in the next 48 hours, the best time to go outside, and short advice.

> **Not medical advice and not an official air-quality index.** Levels are a simple heuristic described below.
> Follow the asthma plan written by your own doctor.

## What it does
- Forecast from the free [Open-Meteo Air Quality API](https://open-meteo.com) (no key): PM10, PM2.5, dust and ozone per hour.
- **Personal level (0-3)** per hour: the worst of PM10, PM2.5 and ozone against limits anchored on the WHO 2021 guideline values
  (PM10 45, PM2.5 15, ozone 100 µg/m³) and interim targets. A more sensitive profile scales every limit down, so alerts come earlier.
  Hourly forecasts are compared with limits WHO defines for 24-hour averages: a deliberate simplification that warns early.
- **Alerts**: episodes of level 2+ ("high") in the next 48 h with start/end, peak and cause (dust, other particles, ozone).
- **Best time to go out**: the longest daytime window at the lowest level in the next 24 h.
- **Chart** of 48 hours (colour + height + legend text, not colour alone), advice per level and per condition.
- **Offline**: the app shell is cached by a service worker; the last forecast is kept on the device and labelled "from memory".
- **Demo mode**: a made-up dust-storm scenario, always labelled as not real, used when there is no network and nothing cached.
- **Why this level?**: a collapsible card shows which pollutant decided the level, its forecast value, and the limits for your profile (WHO 2021 guideline values scaled by your sensitivity), so the number can be checked.
- **Stale warning**: a forecast saved on the device and older than 6 hours is shown with a visible warning that it may have changed, so yesterday's forecast never looks like today's.
- Ongoing alerts say how many hours are left ("ends in about N hours"); if the forecast ends while the air is still bad, the app says the end is unknown instead of guessing.
- **Share**: one button builds a short message (Arabic or English, as chosen) (city, level now, worst dust period with hours, best time) and opens the phone's share sheet, or copies it when sharing is unsupported. Demo and cached data are labelled in the message.
- **Arabic and English**: a language button in the header switches the whole interface (text, direction RTL/LTR, time format, chart direction, city names, share message, notifications). The choice is remembered on the device; Arabic is the default. All words live in `src/i18n.js`; a test checks that both languages define the same keys and that English text contains no Arabic. The installed-app name in `manifest.webmanifest` stays Arabic (a manifest has one fixed language).
- Optional device notification when the app is opened and a dust episode starts within 24 h (no background push; there is no server).

## Privacy
No account, no backend. Your condition and city are stored in your browser. Only rounded latitude/longitude (2 decimals)
are sent to Open-Meteo to get the forecast.

## Run, test
Needs Node 20+ (tested with 22). No runtime dependencies.
```bash
npm start            # http://127.0.0.1:8080
npm test             # 60 unit tests (node --test)
npm ci && npx playwright install chromium && npm run e2e   # browser test at 360 px
```
The browser test answers the Open-Meteo request itself, so it needs no network. It checks: calm now + storm tomorrow shown with
hours, 48 chart bars, no sideways scroll, city/profile remembered after reload, offline start from cache, demo fallback, and that
hostile saved data cannot inject elements.

## Install on your phone
Android (Chrome): menu → *Add to Home screen*. iPhone (Safari): Share → *Add to Home Screen*.
Live demo: GitHub Pages deploy workflow is included (`.github/workflows/pages.yml`); the owner must enable *Settings → Pages → Source: GitHub Actions* once.

## Architecture
```
src/time.js      local-time helpers (Open-Meteo gives local timestamps without a zone)
src/forecast.js  API URL builder, response validation (bad data -> error -> fallback), fetch with timeout
src/risk.js      bands, profiles, per-hour level, episodes, best window, notification rule  (pure, unit-tested)
src/i18n.js      all Arabic and English text (t(lang, key)); Arabic is the default
src/advice.js    advice per level / condition / cause, in both languages
src/share.js     share message text (pure)
src/explain.js   "why this level?" numbers and text (pure)
src/freshness.js age of a saved forecast and the stale warning (pure)
src/demo.js      deterministic demo scenario     src/cities.js  16 Saudi cities
src/storage.js   validated localStorage          src/app.js     DOM (text only, never innerHTML)
sw.js            app-shell cache; cross-origin forecast requests are never cached by it
```

## Screenshots (from the running app; forecast data in them is mocked by the browser test)
`docs/phone-today.png`, `docs/phone-asthma.png`, `docs/phone-offline.png`, `docs/phone-demo.png`, `docs/phone-english.png` (English, left-to-right)

## Honest limits
- The Open-Meteo request and response shape follow its documentation. The environment this was built in could not reach the live API,
  so the **live call has not been verified yet**; the tests use a response shaped like the documented one. Check the live badge after the first deploy.
- Thresholds are a heuristic, not validated clinically. Advice is general and never gives doses.
- City coordinates are approximate city centres.
