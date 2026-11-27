# Travel Hub

A website + Android app for planning trips: calendar, travel notices, important links and documents.

- **Calendar**: month view per trip. Days are in the trip's main time zone, and every item also shows a second zone. Tap a day to see flights, stays, tickets and plans. Items can carry a map (Google Maps embed + **Directions**, which opens the Maps app).
- **Notices**: travel notices per trip (urgent / important / info) plus **Important links**.
- **Documents**: reference numbers with copy buttons and links to files in Google Drive (each trip has a Drive folder; **Upload to Drive** opens it). In the Android app a document can also be linked to a file stored on the phone, which opens offline.
- **Trips**: add/edit trips (dates, two time zones, Drive folder), settings, language, update check.
- **English / 日本語** switch. Items can hold a Japanese version (`ja: { title, note/body }`).

## Where things live

| Part | Path | Notes |
|---|---|---|
| Website (Next.js, `src/`, static export) | `web/` | One component: `web/src/components/TravelHub.jsx` |
| Data API | `web/netlify/functions/hub.mjs` | `GET/POST /api/hub`, Netlify Blobs store `travel-hub`, one blob per item (`<collection>/<id>`) |
| Android app (plain Java WebView, no libraries) | `app/` | Bundles `web/out` into `assets/www` and serves it from `https://app.travelhub.local/`, so it opens offline |
| APK build + release | `.github/workflows/build.yml` | Every push to `main` → GitHub release `v<run>` with `travel-hub.apk` |

**No personal data is in this repo.** All trip data lives in Netlify Blobs behind a shared passphrase (`TRAVEL_PIN` environment variable on the Netlify project). Change it there, then enter the new one in the app (Trips → Settings).

Collections: `trips`, `events`, `notices`, `docs`, `links`, `meta` (`settings.driveRoot`). Each device caches everything and queues edits made offline; they upload on the next sync. Phone-file links (`content://` URIs) are per device and never synced.

## Signing

`app/release.keystore.b64` is an encrypted keystore. CI needs its password in the `SIGNING_PASSWORD` repository secret (Settings → Secrets and variables → Actions). The same key must sign every release or the in-app update won't install.

## Install the app

Download `travel-hub.apk` from the [latest release](../../releases/latest) on the phone and open it (allow installs from the browser once). After that the app checks GitHub on every launch and offers to install new versions.

## Deploy the website

`netlify.toml` builds `web/`. Deploy with the Netlify CLI / MCP `deploy-site` from a checkout, or link the repo in Netlify.
