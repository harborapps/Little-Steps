# Little Steps

**Managing your baby's life from first breath to first step and beyond.**

A private planner and guide for both parents — from the first positive test to the toddler years. Two phones share one plan **directly**, with no accounts, no cloud and no servers. Data lives only on the phones you choose.

## What's inside

Five tabs, each thing in one obvious place:

| Tab | What's there |
| --- | --- |
| **Today** | Pregnancy week and size, or each child's age; It's time button late in pregnancy; today's feeds and diapers; next visit; your to-dos; shortcuts |
| **Guide** | Short, searchable steps for both parents, from first steps in pregnancy to babyproofing |
| **Visits** | Prenatal, postpartum and well-child checkups with "to book" reminders, questions to ask, calendar export |
| **Baby** | **Log** (feeding & diaper log with timers and a 7-day summary) · **Growth** (chart on WHO curves from birth to 2 and CDC curves from 2 to 20, plus milestones) · **Health** (shots record, medicine timer, new foods, milk stash) · **Bedtime** (picture routine chart kids tap through) · **Firsts** (memory book with photos) |
| **Family** | **Places** (doctors on a map with call and directions) · **People** · **Emergency** (numbers + family emergency plan card) · **Sitter** (babysitter info sheet maker) · **Plans** (to-dos, mom's health, paperwork, checklists, birth plan, baby names) |

**Up to 6 children:** twins, triplets, or siblings over the years — each with a name, color, due or birth date, gender (Boy or Girl, changeable once), their own log, growth chart, bedtime chart, milestones and checkups.

**Pregnancy tools (on Today while expecting):** It's time (Google Maps directions from where you are to your hospital, call and text buttons), contraction timer with 5-1-1 check, kick counter, birth plan, baby names, hospital bag.

**Comfort & privacy:** PIN lock, dim red night mode, backup reminders, feeding and medicine reminders (Android app), a how-to tour, and a tip jar in Settings (PayPal, Cash App).

**Shop links:** checklist items you might buy have an Amazon link with the Associates tag; items parents add get one too. All Amazon links go through `www/js/shop.js`; the tag lives in `www/js/config.js`. As an Amazon Associate I earn from qualifying purchases.

## How the two phones sync (no servers)

1. Both phones on the **same Wi-Fi**, or one phone connected to the other's **hotspot**.
2. Phone A: **Sync → Start**. It shows a QR code.
3. Phone B: **Sync → Join**, scans A's code, then shows its own code.
4. Phone A scans B's code. The phones connect directly (encrypted WebRTC, local network only — no STUN/TURN servers are configured) and merge everything. Newest edit wins; deletions carry over.

No common Wi-Fi? **Send sync file** over AirDrop / Nearby Share / Quick Share and open it on the other phone with **Load sync file**.

The only things that touch the internet: map pictures (OpenStreetMap sees which map area is on screen, never your data), the optional "Find address on map" lookup, and links you tap (directions, CDC). The map can be turned off in Settings.

## Install

- **Android:** download [LittleSteps.apk](https://github.com/harborapps/Little-Steps/releases/latest/download/LittleSteps.apk) on the phone and open it.
- **iPhone:** open **https://harborapps.github.io/Little-Steps/** in Safari → Share → **Add to Home Screen**. It works offline after the first visit.

## Builds

- `.github/workflows/android.yml` builds the APK with Capacitor and publishes it as a GitHub Release on every push to `main` that changes the app.
- `.github/workflows/pages.yml` publishes `www/` to GitHub Pages. One-time setup: **Settings → Pages → Source: GitHub Actions**. (Pages on a private repo needs a paid GitHub plan.)

Run locally: `npm run serve` then open http://localhost:8080 (camera sync needs HTTPS or localhost).

## Project layout

```
www/             the app (plain HTML/CSS/JS modules, no build step)
  js/config.js   app name — rename here, in index.html and manifest.webmanifest
  js/content.js  guide text, week sizes, checkup schedules, milestones, checklists
  js/store.js    on-device data + merge rules
  js/sync.js     QR + direct WebRTC sync, sync files
  vendor/        Leaflet, QR generator, jsQR, Capacitor bridge (bundled)
assets/          Android icon and splash sources
native/bridge.js source for www/vendor/capacitor-bridge.js (npm run bridge)
```

## Medical note

General education based on ACOG, AAP and CDC guidance — **not medical advice**. Always follow your own doctor, midwife or pediatrician. In an emergency call 911.
