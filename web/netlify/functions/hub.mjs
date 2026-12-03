// Shared data API for the travel hub (website + Android app).
//
// GET  /api/hub            -> { trips, events, notices, docs, links, places, meta }
// POST /api/hub  { op: "put", coll, item }   -> upsert one item
// POST /api/hub  { op: "del", coll, id }     -> delete one item
//
// Every request must send the shared passphrase in the `x-travel-pin` header;
// it is compared with the TRAVEL_PIN environment variable set in Netlify.
// Each item is its own blob (`<coll>/<id>`), so two phones editing different
// things never overwrite each other. Personal data lives only here, never in git.

import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const COLLS = ["trips", "events", "notices", "docs", "links", "places", "meta"];
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY = 32 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, x-travel-pin",
  "Access-Control-Max-Age": "86400",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "content-type": "application/json", "cache-control": "no-store" },
  });

const digest = (s) => createHash("sha256").update(String(s)).digest();
const pinOk = (given) => {
  const want = process.env.TRAVEL_PIN;
  if (!want || !given) return false;
  return timingSafeEqual(digest(given.trim()), digest(want.trim()));
};

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  if (!pinOk(req.headers.get("x-travel-pin"))) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 1200));
    return json({ error: "Wrong passphrase" }, 401);
  }

  const store = getStore({ name: "travel-hub", consistency: "strong" });

  if (req.method === "GET") {
    const out = Object.fromEntries(COLLS.map((c) => [c, []]));
    const { blobs } = await store.list();
    const items = await Promise.all(
      blobs.map(async ({ key }) => [key, await store.get(key, { type: "json" })])
    );
    for (const [key, item] of items) {
      const coll = key.split("/")[0];
      if (item && out[coll]) out[coll].push(item);
    }
    return json(out);
  }

  if (req.method === "POST") {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "Too large" }, 413);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: "Bad JSON" }, 400);
    }
    const { op, coll } = body || {};
    if (op === "geo") return json(await geo(body));
    if (!COLLS.includes(coll)) return json({ error: "Unknown collection" }, 400);

    if (op === "put") {
      const item = body.item;
      if (!item || typeof item !== "object" || !ID.test(item.id || "")) return json({ error: "Bad item" }, 400);
      item.updatedAt = Date.now();
      await store.setJSON(`${coll}/${item.id}`, item);
      return json({ ok: true, item });
    }
    if (op === "del") {
      if (!ID.test(body.id || "")) return json({ error: "Bad id" }, 400);
      await store.delete(`${coll}/${body.id}`);
      return json({ ok: true });
    }
    return json({ error: "Unknown op" }, 400);
  }

  return json({ error: "Method not allowed" }, 405);
};

// ---------- places for the map ----------
// POST { op: "geo", q }   -> { lat, lng } for an address or place name
// POST { op: "geo", url } -> { name, address, lat, lng } from a Google Maps link
//                            (short maps.app.goo.gl links are followed first)
// Coordinates come from OpenStreetMap Nominatim (no key; ~1 request a second).

const GOOGLE = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.)?google\.[a-z.]+)$/i;
const UA = "TravelHub/1.0 (https://trip.irvingduran.dev)";

async function follow(url) {
  let u = url;
  for (let i = 0; i < 6; i++) {
    const host = new URL(u).hostname;
    if (!GOOGLE.test(host)) return null;
    if (!/goo\.gl$/i.test(host)) return u;
    const r = await fetch(u, { redirect: "manual", headers: { "user-agent": UA } });
    const next = r.headers.get("location");
    if (!next) return u;
    u = new URL(next, u).toString();
  }
  return u;
}

async function nominatim(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, {
    headers: { "user-agent": UA, "accept-language": "en" },
  });
  if (!r.ok) return null;
  const [hit] = await r.json();
  return hit ? { lat: +hit.lat, lng: +hit.lon } : null;
}

async function find(q) {
  // "Shop name, 145 Orchard St, New York" -> try it whole, then without the name.
  return (await nominatim(q)) || (q.includes(",") ? await nominatim(q.slice(q.indexOf(",") + 1).trim()) : null);
}

async function geo(body) {
  try {
    if (typeof body.q === "string" && body.q.trim()) {
      return (await find(body.q.trim().slice(0, 200))) || { error: "not found" };
    }
    if (typeof body.url !== "string") return { error: "nothing to look up" };
    const long = await follow(body.url.trim());
    if (!long) return { error: "not a Google Maps link" };
    const u = new URL(long);
    const out = {};
    const pt = long.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || long.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const seg = u.pathname.match(/\/place\/([^/]+)/);
    const text = seg ? decodeURIComponent(seg[1].replace(/\+/g, " ")) : u.searchParams.get("q") || u.searchParams.get("query") || "";
    const ll = text.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
    if (text && !ll) {
      const i = text.indexOf(",");
      out.name = (i > 0 ? text.slice(0, i) : text).trim();
      out.address = i > 0 ? text.slice(i + 1).replace(/,\s*United States$/, "").trim() : "";
    }
    if (pt || ll) { const m = pt || ll; out.lat = +m[1]; out.lng = +m[2]; }
    else if (text) Object.assign(out, await find(text));
    return out;
  } catch {
    return { error: "lookup failed" };
  }
}

export const config = { path: "/api/hub" };
