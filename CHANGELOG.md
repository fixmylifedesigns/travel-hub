# Changelog

## 1.x — first version
- Website + Android app (offline-capable WebView, self-updating from GitHub releases).
- Calendar with two time zones per trip, maps with directions, notices, important links, documents (Drive links + phone files), trips, English/日本語.
- Shared data API on Netlify Blobs behind a passphrase; offline cache + edit queue.

## 1.x — build trigger
- Rebuild to publish the first APK release.

## 1.x — map tab
- New **Map** tab in the bottom nav: calendar items with a place (red, booked) and places to visit (blue) on one map, with filters, directions and Google Maps links.
- Add places from a Google Maps link or an address; coordinates are looked up through the API and shared between phones.
- Added Brooklyn Charm (145 Orchard St, New York) as a place to visit.
- Fix: edits made while a sync was uploading could be dropped from the offline queue.
- Map tiles switched from CARTO (now needs an API key) to OpenStreetMap, free with no key.
- Map region filter: New York · Dominican Rep. · Japan, so one region shows at a time.
