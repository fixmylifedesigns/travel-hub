"use client";

// Travel Hub — one component for the website and the Android app.
// Data (trips, events, notices, docs) syncs through /api/hub behind a shared
// passphrase and is cached on the device, so everything still shows offline.
// Edits made offline wait in a queue and go up on the next sync.
// In the Android app, window.TravelApp (see MainActivity.java) adds: open links
// in other apps (Drive), link files stored on the phone, copy, update checks.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

const API = (process.env.NEXT_PUBLIC_API_BASE || "") + "/api/hub";
const COLLS = ["trips", "events", "notices", "docs", "links", "places", "meta"];
const EMPTY = { trips: [], events: [], notices: [], docs: [], links: [], places: [], meta: [] };
// Places added from chat. Each is put into the shared data once (meta "seeded"
// remembers it), so deleting one in the app keeps it deleted.
const SEED_PLACES = [
  { id: "seed-brooklyn-charm", trip: null, name: "Brooklyn Charm", address: "145 Orchard St, New York, NY 10002", lat: 40.7209, lng: -73.9887, url: "https://maps.app.goo.gl/iJYsShDGGBabcioi7" },
];
const ZONES = [
  ["America/New_York", "New York"],
  ["Asia/Tokyo", "Japan"],
  ["America/Santo_Domingo", "Dominican Rep."],
  ["Europe/Madrid", "Spain"],
  ["Asia/Seoul", "Korea"],
  ["Europe/London", "London"],
  ["America/Los_Angeles", "Los Angeles"],
  ["UTC", "UTC"],
];
const zoneName = (tz) => (LANG === "ja" && ZONES_JA[tz]) || (ZONES.find((z) => z[0] === tz) || [tz, tz])[1];
const ZONES_JA = { "America/New_York": "ニューヨーク", "Asia/Tokyo": "日本", "America/Santo_Domingo": "ドミニカ共和国", "Europe/Madrid": "スペイン", "Asia/Seoul": "韓国", "Europe/London": "ロンドン", "America/Los_Angeles": "ロサンゼルス", UTC: "UTC" };

// ---------- English / 日本語 ----------
const STR = {
  en: {
    appName: "Travel Hub", lang: "日本語", syncing: "Syncing…", badPin: "Passphrase wrong", offline: "Offline", waiting: (n) => ` · ${n} waiting`, synced: (t) => `Synced ${t}`, notSynced: "Not synced",
    nextFlight: "Next flight", noneBooked: "none booked", pinRejected: "The passphrase wasn't accepted. Showing saved data.", enterAgain: "Enter again",
    tabCal: "Calendar", tabNotices: "Notices", tabDocs: "Documents", tabTrips: "Trips",
    gateHint: "Enter the shared passphrase. It's saved on this device, so you only do this once.", passphrase: "Passphrase", unlock: "Unlock",
    remove: "Remove", tapAgain: "Tap again to remove", deleteTrip: "Delete trip",
    daysIn: (z) => `Days in ${z} time`, today: "Today", legend: "Red = flight day · blue underline = trip dates. Tap a day.",
    zoneTime: (z) => `${z} time`, ahead: (z, h) => `${z} is ${h} hours ahead`, behind: (z, h) => `${z} is ${h} hours behind`, same: (z) => `${z} is the same time`,
    cont: "cont.", nothing: "Nothing planned. Add something below.",
    addPlan: "Add a plan", what: "What", whatPh: "Dinner in Flushing", date: "Date", time: "Time", timeIn: "Time is in", length: "Length", allDay: "All day", hour: "hour", hours: "hours", min: "min",
    type: "Type", kPlan: "Plan", kFlight: "Flight", kStay: "Stay / hotel", kTicket: "Event / ticket", kPrep: "To-do", whereNotes: "Where / notes", whereNotesPh: "Address, reservation number, link", addToCal: "Add to calendar",
    noticesTitle: "Important travel notices", urgent: "Urgent", important: "Important", info: "Info", allTrips: "All trips", openLink: "Open link", noNotices: "No notices yet.",
    addNotice: "Add a notice", title: "Title", titlePh: "Passport must be valid 6 months", details: "Details", level: "Level", forWhat: "For", thisTrip: "This trip", addNoticeBtn: "Add notice",
    docsTitle: "Documents", tripFolder: (n) => `${n} folder`, docsFolder: "Travel Documents folder", folderHint: "Upload visas, tickets and confirmations in Google Drive, then add the link below.",
    uploadDrive: "Upload to Drive", allTripsFolder: "All trips folder", expired: (d) => `Expired ${d}`, validUntil: (d) => `Valid until ${d}`,
    copyNumber: "Copy number", copied: "Copied", openDrive: "Open in Drive", openPhone: "Open on phone", linkPhone: "Link file on this phone", unlinkPhone: "Unlink phone file", onPhone: (n) => `On this phone: ${n}`, noDocs: "No documents yet.",
    addDoc: "Add a document", name: "Name", namePh: "Broadway tickets", whose: "Whose", whosePh: "Both", number: "Number / code", validTo: "Valid until", driveLink: "Google Drive link", notes: "Notes",
    pickPhone: "Pick a file on this phone", phoneFile: (n) => `Phone file: ${n}`, phoneHint: "Files stored on the phone can be linked in the Android app.", addDocBtn: "Add document",
    tripsTitle: "Trips", showTrip: "Show this trip", driveFolder: "Drive folder", edit: "Edit", editTrip: "Edit trip", addTrip: "Add a trip", tripName: "Name", tripNamePh: "Dominican Republic, summer",
    from: "From", to: "To", calDaysIn: "Calendar days in", alsoShow: "Also show", tripFolderLabel: "Google Drive folder for this trip", saveTrip: "Save trip", addTripBtn: "Add trip", cancel: "Cancel",
    settings: "Settings", sync: "Sync", lastSynced: (t) => `Last synced ${t}`, never: "never", changesWaiting: (n) => ` · ${n} change(s) waiting for internet`, syncNow: "Sync now",
    rootFolder: "All-trips Drive folder", save: "Save", pinHint: "Saved on this device. Change it here if it's changed in Netlify.", newPin: "New passphrase",
    app: "App", version: (v) => `Version ${v}. Updates install from GitHub when you open the app.`, checkUpdates: "Check for updates", language: "Language",
    dow: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    showMap: "Map", hideMap: "Hide map", directions: "Directions", mapPlace: "Map: place or address", mapPlacePh: "Montrose Av station, Brooklyn",
    linksTitle: "Important links", addLink: "Add a link", linkUrl: "Web address", noLinks: "No links yet.", open: "Open",
    tabMap: "Map", mapTitle: "Map", fAll: "All", fBooked: "Booked", fWant: "Want to go", showOnMap: "Show on map", gmaps: "Google Maps",
    finding: (n) => `Finding ${n} place(s) on the map…`, notOnMap: "Not on the map yet", noPlaces: "Nothing on the map yet. Add a place below, or a calendar plan with a map place.",
    addPlace: "Add a place to visit", placeLink: "Google Maps link or address", placeLinkPh: "https://maps.app.goo.gl/… or 145 Orchard St, New York", placeName: "Name (optional)", addPlaceBtn: "Add to map", adding: "Adding…", gmapsLink: "Google Maps link",
  },
  ja: {
    appName: "トラベルハブ", lang: "English", syncing: "同期中…", badPin: "パスフレーズが違います", offline: "オフライン", waiting: (n) => `・${n}件待機中`, synced: (t) => `${t} に同期`, notSynced: "未同期",
    nextFlight: "次のフライト", noneBooked: "予約なし", pinRejected: "パスフレーズが認証されませんでした。保存済みのデータを表示しています。", enterAgain: "再入力",
    tabCal: "カレンダー", tabNotices: "お知らせ", tabDocs: "書類", tabTrips: "旅行",
    gateHint: "共有パスフレーズを入力してください。この端末に保存されるので、入力は一度だけです。", passphrase: "パスフレーズ", unlock: "開く",
    remove: "削除", tapAgain: "もう一度タップで削除", deleteTrip: "旅行を削除",
    daysIn: (z) => `日付は${z}時間`, today: "今日", legend: "赤＝フライトの日・青の下線＝旅行期間。日付をタップしてください。",
    zoneTime: (z) => `${z}時間`, ahead: (z, h) => `${z}は${h}時間進んでいます`, behind: (z, h) => `${z}は${h}時間遅れています`, same: (z) => `${z}と同じ時刻です`,
    cont: "続き", nothing: "予定はありません。下から追加できます。",
    addPlan: "予定を追加", what: "内容", whatPh: "フラッシングで夕食", date: "日付", time: "時刻", timeIn: "時刻の基準", length: "長さ", allDay: "終日", hour: "時間", hours: "時間", min: "分",
    type: "種類", kPlan: "予定", kFlight: "フライト", kStay: "宿泊", kTicket: "イベント・チケット", kPrep: "やること", whereNotes: "場所・メモ", whereNotesPh: "住所、予約番号、リンク", addToCal: "カレンダーに追加",
    noticesTitle: "大切な旅行のお知らせ", urgent: "緊急", important: "重要", info: "情報", allTrips: "すべての旅行", openLink: "リンクを開く", noNotices: "お知らせはまだありません。",
    addNotice: "お知らせを追加", title: "タイトル", titlePh: "パスポートの残存期間は6か月必要", details: "詳細", level: "重要度", forWhat: "対象", thisTrip: "この旅行", addNoticeBtn: "追加",
    docsTitle: "書類", tripFolder: (n) => `${n} フォルダ`, docsFolder: "旅行書類フォルダ", folderHint: "ビザ・チケット・確認書はGoogleドライブにアップロードし、下にリンクを追加してください。",
    uploadDrive: "ドライブにアップロード", allTripsFolder: "全旅行フォルダ", expired: (d) => `${d} に期限切れ`, validUntil: (d) => `${d} まで有効`,
    copyNumber: "番号をコピー", copied: "コピーしました", openDrive: "ドライブで開く", openPhone: "スマホで開く", linkPhone: "スマホのファイルを紐付け", unlinkPhone: "紐付けを解除", onPhone: (n) => `このスマホ：${n}`, noDocs: "書類はまだありません。",
    addDoc: "書類を追加", name: "名前", namePh: "ブロードウェイのチケット", whose: "誰の", whosePh: "二人", number: "番号・コード", validTo: "有効期限", driveLink: "Googleドライブのリンク", notes: "メモ",
    pickPhone: "スマホのファイルを選ぶ", phoneFile: (n) => `スマホのファイル：${n}`, phoneHint: "スマホ内のファイルはAndroidアプリで紐付けできます。", addDocBtn: "追加",
    tripsTitle: "旅行", showTrip: "この旅行を表示", driveFolder: "ドライブフォルダ", edit: "編集", editTrip: "旅行を編集", addTrip: "旅行を追加", tripName: "名前", tripNamePh: "ドミニカ共和国・夏",
    from: "出発", to: "帰着", calDaysIn: "カレンダーの基準", alsoShow: "併記する時間", tripFolderLabel: "この旅行のGoogleドライブフォルダ", saveTrip: "保存", addTripBtn: "追加", cancel: "キャンセル",
    settings: "設定", sync: "同期", lastSynced: (t) => `最終同期：${t}`, never: "なし", changesWaiting: (n) => `・${n}件がネット接続待ち`, syncNow: "今すぐ同期",
    rootFolder: "全旅行のドライブフォルダ", save: "保存", pinHint: "この端末に保存されています。Netlifyで変更した場合はここで更新してください。", newPin: "新しいパスフレーズ",
    app: "アプリ", version: (v) => `バージョン ${v}。アプリを開くとGitHubから更新が入ります。`, checkUpdates: "アップデートを確認", language: "言語",
    dow: ["日", "月", "火", "水", "木", "金", "土"],
    showMap: "地図", hideMap: "地図を閉じる", directions: "経路", mapPlace: "地図：場所・住所", mapPlacePh: "Montrose Av駅（ブルックリン）",
    linksTitle: "大切なリンク", addLink: "リンクを追加", linkUrl: "URL", noLinks: "リンクはまだありません。", open: "開く",
    tabMap: "地図", mapTitle: "地図", fAll: "すべて", fBooked: "予約済み", fWant: "行きたい", showOnMap: "地図で見る", gmaps: "Googleマップ",
    finding: (n) => `${n}件の場所を地図で検索中…`, notOnMap: "まだ地図にありません", noPlaces: "地図にはまだ何もありません。下から場所を追加するか、カレンダーの予定に地図の場所を入れてください。",
    addPlace: "行きたい場所を追加", placeLink: "Googleマップのリンクまたは住所", placeLinkPh: "https://maps.app.goo.gl/… または住所", placeName: "名前（任意）", addPlaceBtn: "地図に追加", adding: "追加中…", gmapsLink: "Googleマップのリンク",
  },
};
let LANG = "en";
const t = (k, ...a) => { const v = (STR[LANG] || STR.en)[k] ?? STR.en[k] ?? k; return typeof v === "function" ? v(...a) : v; };
// Items can carry a Japanese version: { title, note, ja: { title, note } }
const tx = (item, field) => (LANG === "ja" && item?.ja?.[field]) || item?.[field] || "";

// ---------- storage + bridge ----------
const LS = {
  get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const bridge = () => (typeof window !== "undefined" && window.TravelApp) || null;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const openLink = (url) => {
  if (!url) return;
  const b = bridge();
  if (b) b.openUrl(url);
  else window.open(url, "_blank", "noopener");
};
// Google Maps without an API key: an embeddable view plus a link that opens the Maps app.
const MODES = { transit: "r", walking: "w", driving: "d" };
const mapEmbed = (m) => m.from
  ? `https://www.google.com/maps?saddr=${encodeURIComponent(m.from)}&daddr=${encodeURIComponent(m.to)}&dirflg=${MODES[m.mode] || "r"}&output=embed`
  : `https://www.google.com/maps?q=${encodeURIComponent(m.to)}&output=embed`;
// Look up coordinates through the API (see geo in netlify/functions/hub.mjs).
const geo = async (body) => {
  const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", "x-travel-pin": LS.get("th-pin", "") }, body: JSON.stringify({ op: "geo", ...body }) });
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
};
const mapLink = (m) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.to)}${m.from ? `&origin=${encodeURIComponent(m.from)}` : ""}&travelmode=${m.mode || "transit"}`;

function MapBox({ map }) {
  const [open, setOpen] = useState(false);
  if (!map?.to) return null;
  return (
    <>
      <div className="btns">
        <button className="small" onClick={() => setOpen(!open)}>{open ? t("hideMap") : t("showMap")}</button>
        <button className="small primary" onClick={() => openLink(mapLink(map))}>{t("directions")}</button>
      </div>
      {open && <iframe className="map" title="map" src={mapEmbed(map)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
    </>
  );
}

const copyText = (text) => {
  const b = bridge();
  if (b) { b.copy(String(text)); return; }
  try { navigator.clipboard.writeText(String(text)); } catch {}
};
const applyOp = (hub, op) => {
  const list = hub[op.coll] || [];
  if (op.op === "put") return { ...hub, [op.coll]: [...list.filter((x) => x.id !== op.item.id), op.item] };
  if (op.op === "del") return { ...hub, [op.coll]: list.filter((x) => x.id !== op.id) };
  return hub;
};

// ---------- time ----------
const F = {};
let LOC = "en-US"; // set from the language switch on every render
const fm = (tz, o, loc = LOC) => { const k = loc + tz + JSON.stringify(o); return F[k] || (F[k] = new Intl.DateTimeFormat(loc, { timeZone: tz, ...o })); };
const keyOf = (d, tz) => { const o = {}; for (const p of fm(tz, { year: "numeric", month: "2-digit", day: "2-digit" }, "en-US").formatToParts(d)) o[p.type] = p.value; return `${o.year}-${o.month}-${o.day}`; };
const time = (d, tz) => fm(tz, { hour: "numeric", minute: "2-digit" }).format(d);
const dlab = (d, tz) => fm(tz, { weekday: "short", month: "short", day: "numeric" }).format(d);
const zn = (d, tz) => {
  if (tz === "Asia/Tokyo") return "JST";
  if (tz === "Asia/Seoul") return "KST";
  return (fm(tz, { timeZoneName: "short" }, "en-US").formatToParts(d).find((p) => p.type === "timeZoneName") || {}).value || tz;
};
const wallOf = (t, tz) => { const o = {}; for (const p of fm(tz, { hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }, "en-US").formatToParts(new Date(t))) o[p.type] = p.value; return Date.UTC(+o.year, o.month - 1, +o.day, +o.hour % 24, +o.minute); };
const toUtc = (ds, ts, tz) => { const [y, m, d] = ds.split("-").map(Number), [h, mi] = ts.split(":").map(Number), w = Date.UTC(y, m - 1, d, h, mi); let t = w; for (let i = 0; i < 3; i++) t = w - (wallOf(t, tz) - t); return new Date(t); };
const addDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10); };
const longDay = (k) => { const [y, m, d] = k.split("-").map(Number); return fm("UTC", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(Date.UTC(y, m - 1, d))); };

// ---------- icons ----------
const Icon = ({ d }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>);
const I = {
  cal: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 20a2 2 0 0 0 4 0",
  doc: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  plane: "M10.5 21l1.5-1.5V15l6 2.5V15l-6-4V5a1.5 1.5 0 0 0-3 0v6l-6 4v2.5L9 15v4.5L10.5 21z",
};

// =====================================================================

export default function TravelHub() {
  const [ready, setReady] = useState(false);
  const [hub, setHub] = useState(EMPTY);
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState("idle"); // idle | syncing | ok | offline | badpin
  const [lastSync, setLastSync] = useState(0);
  const [pending, setPending] = useState(0);
  const [tab, setTab] = useState("calendar");
  const [tripId, setTripId] = useState(null);
  const [local, setLocal] = useState({}); // docId -> { uri, name } (this phone only)
  const [now, setNow] = useState(() => new Date());
  const [lang, setLang] = useState("en");
  const syncing = useRef(false);
  const again = useRef(false);
  const pinRef = useRef("");

  // load cache
  useEffect(() => {
    const h = LS.get("th-hub", EMPTY);
    setHub({ ...EMPTY, ...h });
    const p = LS.get("th-pin", "");
    setPin(p); pinRef.current = p;
    setLastSync(LS.get("th-last", 0));
    setPending(LS.get("th-queue", []).length);
    setTripId(LS.get("th-trip", null));
    setLocal(LS.get("th-local", {}));
    setTab(LS.get("th-tab", "calendar"));
    setLang(LS.get("th-lang", (navigator.language || "").startsWith("ja") ? "ja" : "en"));
    setReady(true);
  }, []);
  useEffect(() => { if (ready) LS.set("th-hub", hub); }, [hub, ready]);
  useEffect(() => { if (ready) LS.set("th-trip", tripId); }, [tripId, ready]);
  useEffect(() => { if (ready) LS.set("th-local", local); }, [local, ready]);
  useEffect(() => { if (ready) LS.set("th-tab", tab); }, [tab, ready]);
  useEffect(() => { if (ready) { LS.set("th-lang", lang); document.documentElement.lang = lang; } }, [lang, ready]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  const sync = useCallback(async () => {
    const p = pinRef.current;
    if (!p) return;
    if (syncing.current) { again.current = true; return; }
    syncing.current = true;
    setStatus("syncing");
    try {
      let q = LS.get("th-queue", []);
      while (q.length) {
        const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", "x-travel-pin": p }, body: JSON.stringify(q[0]) });
        if (r.status === 401) throw Object.assign(new Error("pin"), { pin: true });
        if (!r.ok && r.status !== 400) throw new Error("http " + r.status);
        q = LS.get("th-queue", []).slice(1); // re-read: edits made during this upload were appended
        LS.set("th-queue", q);
        setPending(q.length);
      }
      const r = await fetch(API, { headers: { "x-travel-pin": p }, cache: "no-store" });
      if (r.status === 401) throw Object.assign(new Error("pin"), { pin: true });
      if (!r.ok) throw new Error("http " + r.status);
      const data = await r.json();
      const fresh = { ...EMPTY };
      for (const c of COLLS) fresh[c] = Array.isArray(data[c]) ? data[c] : [];
      // anything queued meanwhile stays applied on top
      const after = LS.get("th-queue", []).reduce(applyOp, fresh);
      const seeded = new Set((after.meta.find((m) => m.id === "seeded") || {}).ids || []);
      const todo = SEED_PLACES.filter((x) => !seeded.has(x.id));
      if (todo.length) {
        const ops = todo.filter((x) => !after.places.some((y) => y.id === x.id)).map((item) => ({ op: "put", coll: "places", item }));
        ops.push({ op: "put", coll: "meta", item: { id: "seeded", ids: [...seeded, ...todo.map((x) => x.id)] } });
        const q2 = [...LS.get("th-queue", []), ...ops];
        LS.set("th-queue", q2); setPending(q2.length);
        again.current = true;
        setHub(ops.reduce(applyOp, after));
      } else setHub(after);
      const t = Date.now();
      setLastSync(t); LS.set("th-last", t);
      setStatus("ok");
    } catch (e) {
      setStatus(e.pin ? "badpin" : "offline");
    } finally {
      syncing.current = false;
      if (again.current) { again.current = false; setTimeout(sync, 50); }
    }
  }, []);

  useEffect(() => {
    if (!ready || !pin) return;
    sync();
    const on = () => sync();
    const vis = () => { if (document.visibilityState === "visible") sync(); };
    window.addEventListener("online", on);
    document.addEventListener("visibilitychange", vis);
    const t = setInterval(() => { if (document.visibilityState === "visible") sync(); }, 60000);
    return () => { window.removeEventListener("online", on); document.removeEventListener("visibilitychange", vis); clearInterval(t); };
  }, [ready, pin, sync]);

  const mutate = useCallback((op) => {
    setHub((h) => applyOp(h, op));
    const q = [...LS.get("th-queue", []), op];
    LS.set("th-queue", q);
    setPending(q.length);
    sync();
  }, [sync]);
  const put = (coll, item) => mutate({ op: "put", coll, item: { ...item, id: item.id || uid() } });
  const del = (coll, id) => mutate({ op: "del", coll, id });

  const savePin = (p) => { const v = p.trim(); LS.set("th-pin", v); pinRef.current = v; setPin(v); setStatus("idle"); };

  // trips
  const trips = useMemo(() => [...hub.trips].sort((a, b) => (a.start || "").localeCompare(b.start || "")), [hub.trips]);
  const trip = useMemo(() => {
    const t = trips.find((x) => x.id === tripId);
    if (t) return t;
    const today = keyOf(new Date(), "UTC");
    return trips.find((x) => (x.end || x.start || "") >= today) || trips[trips.length - 1] || null;
  }, [trips, tripId]);
  const tzA = trip?.tzA || "America/New_York";
  const tzB = trip?.tzB || "Asia/Tokyo";
  const settings = hub.meta.find((m) => m.id === "settings") || {};

  const nextFlight = useMemo(() => hub.events.filter((e) => e.kind === "flight" && new Date(e.start) > now).sort((a, b) => new Date(a.start) - new Date(b.start))[0], [hub.events, now]);
  const urgentCount = hub.notices.filter((n) => n.level === "urgent" && (!trip || !n.trip || n.trip === trip.id)).length;

  LANG = lang; LOC = lang === "ja" ? "ja-JP" : "en-US";
  const langBtn = <button className="sync" onClick={() => setLang(lang === "ja" ? "en" : "ja")}>{t("lang")}</button>;

  if (!ready) return null;

  if (!pin) return <Gate onSave={savePin} langBtn={langBtn} />;

  const ms = nextFlight ? new Date(nextFlight.start) - now : 0;
  const countdown = ms > 0 ? (ms >= 864e5 ? `${Math.floor(ms / 864e5)}d ${Math.floor((ms % 864e5) / 36e5)}h` : `${Math.floor(ms / 36e5)}h ${Math.floor((ms % 36e5) / 6e4)}m`) : "—";
  const syncLabel = status === "syncing" ? t("syncing") : status === "badpin" ? t("badPin") : status === "offline" ? t("offline") + (pending ? t("waiting", pending) : "") : lastSync ? t("synced", time(new Date(lastSync), tzA)) : t("notSynced");

  return (
    <div className="shell">
      <div className="top">
        <div className="toprow">
          {trips.length ? (
            <select className="tripsel" aria-label="Trip" value={trip?.id || ""} onChange={(e) => setTripId(e.target.value)}>
              {trips.map((x) => <option key={x.id} value={x.id}>{tx(x, "name")}</option>)}
            </select>
          ) : <h1 style={{ fontSize: 22 }}>{t("appName")}</h1>}
          <div className="btns" style={{ marginTop: 0 }}>
            {langBtn}
            <button className={"sync " + (status === "ok" ? "ok" : status === "badpin" || status === "offline" ? "bad" : "")} onClick={sync}>{syncLabel}</button>
          </div>
        </div>
        <div className="clocks">
          <div className="clock a"><span>{zoneName(tzA)} ({zn(now, tzA)})</span><b>{time(now, tzA)}</b><span>{dlab(now, tzA)}</span></div>
          <div className="clock"><span>{zoneName(tzB)} ({zn(now, tzB)})</span><b>{time(now, tzB)}</b><span>{dlab(now, tzB)}</span></div>
          <div className="clock go"><span>{t("nextFlight")}</span><b>{countdown}</b><span>{nextFlight ? nextFlight.title.split(" ")[0] : t("noneBooked")}</span></div>
        </div>
        {status === "badpin" && (
          <div className="banner"><span>{t("pinRejected")}</span><button className="small" onClick={() => { LS.set("th-pin", ""); pinRef.current = ""; setPin(""); }}>{t("enterAgain")}</button></div>
        )}
      </div>

      <main>
        {tab === "calendar" && <CalendarView hub={hub} trip={trip} tzA={tzA} tzB={tzB} put={put} del={del} />}
        {tab === "map" && <MapView hub={hub} trip={trip} tzA={tzA} put={put} del={del} />}
        {tab === "notices" && <NoticesView hub={hub} trip={trip} put={put} del={del} />}
        {tab === "docs" && <DocsView hub={hub} trip={trip} settings={settings} put={put} del={del} local={local} setLocal={setLocal} />}
        {tab === "trips" && <TripsView trips={trips} trip={trip} setTripId={setTripId} put={put} del={del} settings={settings} pin={pin} savePin={savePin} sync={sync} lastSync={lastSync} pending={pending} lang={lang} setLang={setLang} />}
      </main>

      <nav className="tabs">
        {[["calendar", t("tabCal"), I.cal], ["map", t("tabMap"), I.map], ["notices", t("tabNotices"), I.bell], ["docs", t("tabDocs"), I.doc], ["trips", t("tabTrips"), I.plane]].map(([k, label, d]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); window.scrollTo(0, 0); }} aria-current={tab === k ? "page" : undefined}>
            <Icon d={d} />{label}
            {k === "notices" && urgentCount > 0 && <span className="badge">{urgentCount}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}

// ---------- passphrase gate ----------
function Gate({ onSave, langBtn }) {
  const [v, setV] = useState("");
  return (
    <form className="gate" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v); }}>
      <div className="toprow"><h1>{t("appName")}</h1>{langBtn}</div>
      <p className="hint">{t("gateHint")}</p>
      <label>{t("passphrase")}<input autoFocus value={v} onChange={(e) => setV(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>
      <button className="primary" type="submit">{t("unlock")}</button>
    </form>
  );
}

// ---------- two-tap delete ----------
function DelButton({ onDel, label }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return <button className="small danger" onClick={() => (armed ? onDel() : setArmed(true))}>{armed ? t("tapAgain") : label || t("remove")}</button>;
}

// ---------- calendar ----------
function CalendarView({ hub, trip, tzA, tzB, put, del }) {
  const today = keyOf(new Date(), tzA);
  const startKey = trip?.start && trip.start > today ? trip.start : today;
  const [sel, setSel] = useState(startKey);
  const [vy, setVy] = useState(+startKey.slice(0, 4));
  const [vm, setVm] = useState(+startKey.slice(5, 7) - 1);
  const [flash, setFlash] = useState(false);
  const boardRef = useRef(null);

  useEffect(() => { setSel(startKey); setVy(+startKey.slice(0, 4)); setVm(+startKey.slice(5, 7) - 1); /* eslint-disable-next-line */ }, [trip?.id]);

  const events = useMemo(() => hub.events.map((e) => ({ ...e, s: new Date(e.start), e2: e.end ? new Date(e.end) : null })).filter((e) => !isNaN(e.s)).sort((a, b) => a.s - b.s), [hub.events]);
  const byDay = useMemo(() => {
    const m = {};
    for (const ev of events) {
      const a = keyOf(ev.s, tzA), b = ev.e2 ? keyOf(new Date(ev.e2 - 1), tzA) : a;
      let k = a, n = 0;
      for (;;) { (m[k] = m[k] || []).push(ev); if (k >= b || ++n > 40) break; k = addDay(k); }
    }
    return m;
  }, [events, tzA]);

  const first = new Date(Date.UTC(vy, vm, 1)).getUTCDay();
  const n = new Date(Date.UTC(vy, vm + 1, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(<div key={"o" + i} className="day out" aria-hidden="true" />);
  for (let d = 1; d <= n; d++) {
    const k = `${vy}-${String(vm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const evs = byDay[k] || [];
    const fl = evs.some((e) => e.kind === "flight");
    const inTrip = trip && trip.start && k >= trip.start && k <= (trip.end || trip.start);
    const cls = ["day", fl && "trip", inTrip && "intrip", k === sel && "sel", k === today && "today"].filter(Boolean).join(" ");
    cells.push(
      <button key={k} className={cls} onClick={() => { setSel(k); if (window.innerWidth < 900) boardRef.current?.scrollIntoView({ behavior: "smooth" }); }} aria-label={`${d}: ${evs.length}`}>
        <span className="n">{d}</span>
        {evs.slice(0, 2).map((e) => <span key={e.id} className={"chip" + (e.kind === "flight" ? " flight" : "")}>{tx(e, "title")}</span>)}
        {evs.length > 2 && <span className="chip">+{evs.length - 2} more</span>}
        <span className="dots">{evs.slice(0, 4).map((e) => <i key={e.id} className={e.kind === "flight" ? "flight" : ""} />)}</span>
      </button>
    );
  }
  const move = (dir) => { let m = vm + dir, y = vy; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } setVm(m); setVy(y); };

  const noon = toUtc(sel, "12:00", tzA);
  const diff = Math.round((wallOf(noon, tzB) - wallOf(noon, tzA)) / 36e5);
  const dayEvs = byDay[sel] || [];

  return (
    <div className="grid">
      <div className="cal">
        <div className="calbar">
          <h3>{fm("UTC", { year: "numeric", month: "long" }).format(new Date(Date.UTC(vy, vm, 1)))}<small>{t("daysIn", zoneName(tzA))}</small></h3>
          <div className="nav2"><button onClick={() => move(-1)} aria-label="Previous month">‹</button><button onClick={() => { setVy(+today.slice(0, 4)); setVm(+today.slice(5, 7) - 1); setSel(today); }}>{t("today")}</button><button onClick={() => move(1)} aria-label="Next month">›</button></div>
        </div>
        <div className="dow">{t("dow").map((d) => <div key={d}>{d}</div>)}</div>
        <div className="days">{cells}</div>
        <p className="legend">{t("legend")}</p>
      </div>

      <div className={"board" + (flash ? " flash" : "")} ref={boardRef}>
        <header>
          <h3>{longDay(sel)}</h3>
          <p>{t("zoneTime", zoneName(tzA))} ({zn(noon, tzA)}) · {diff > 0 ? t("ahead", zoneName(tzB), diff) : diff < 0 ? t("behind", zoneName(tzB), -diff) : t("same", zoneName(tzB))}</p>
        </header>
        <div>
          {dayEvs.length ? dayEvs.map((e) => {
            const startsToday = keyOf(e.s, tzA) === sel;
            const endA = e.e2 ? ` – ${time(e.e2, tzA)}${keyOf(e.e2, tzA) !== keyOf(e.s, tzA) ? " (" + dlab(e.e2, tzA) + ")" : ""}` : "";
            const endB = e.e2 ? ` – ${keyOf(e.e2, tzB) !== keyOf(e.s, tzB) ? dlab(e.e2, tzB) + ", " : ""}${time(e.e2, tzB)}` : "";
            return (
              <div key={e.id} className={"ev" + (e.kind === "flight" ? " flight" : "")}>
                <div className="t">{startsToday ? time(e.s, tzA) : t("cont")}<small>{zn(e.s, tzA)}</small></div>
                <div>
                  <h4>{tx(e, "title")}</h4>
                  <div>{zoneName(tzA)}: {dlab(e.s, tzA)}, {time(e.s, tzA)}{endA} {zn(e.s, tzA)}</div>
                  <div className="alt">{zoneName(tzB)}: {dlab(e.s, tzB)}, {time(e.s, tzB)}{endB} {zn(e.s, tzB)}</div>
                  {tx(e, "note") && <p>{tx(e, "note")}</p>}
                  <MapBox map={e.map} />
                  <div className="btns"><DelButton onDel={() => del("events", e.id)} /></div>
                </div>
              </div>
            );
          }) : <div className="empty">{t("nothing")}</div>}
        </div>
        <AddEvent sel={sel} tzA={tzA} tzB={tzB} trip={trip} onAdd={(ev) => {
          put("events", ev);
          const k = keyOf(new Date(ev.start), tzA);
          setSel(k); setVy(+k.slice(0, 4)); setVm(+k.slice(5, 7) - 1);
          setFlash(true); setTimeout(() => setFlash(false), 700);
        }} />
      </div>
    </div>
  );
}

function AddEvent({ sel, tzA, tzB, trip, onAdd }) {
  const [f, setF] = useState({ title: "", date: sel, time: "12:00", tz: tzA, len: "60", kind: "plan", note: "", place: "" });
  useEffect(() => setF((x) => ({ ...x, date: sel })), [sel]);
  useEffect(() => setF((x) => ({ ...x, tz: tzA })), [tzA]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form" onSubmit={(e) => {
      e.preventDefault();
      if (!f.title.trim() || !f.date || !f.time) return;
      const s = toUtc(f.date, f.time, f.tz);
      const ev = { trip: trip?.id || null, kind: f.kind, title: f.title.trim(), start: s.toISOString(), note: f.note.trim() };
      if (+f.len) ev.end = new Date(+s + +f.len * 6e4).toISOString();
      if (f.place.trim()) ev.map = { to: f.place.trim() };
      onAdd(ev);
      setF({ ...f, title: "", note: "", place: "" });
    }}>
      <strong>{t("addPlan")}</strong>
      <label>{t("what")}<input value={f.title} onChange={set("title")} maxLength={90} placeholder={t("whatPh")} /></label>
      <div className="row">
        <label>{t("date")}<input type="date" value={f.date} onChange={set("date")} /></label>
        <label>{t("time")}<input type="time" value={f.time} onChange={set("time")} /></label>
        <label>{t("timeIn")}<select value={f.tz} onChange={set("tz")}><option value={tzA}>{t("zoneTime", zoneName(tzA))}</option>{tzB !== tzA && <option value={tzB}>{t("zoneTime", zoneName(tzB))}</option>}</select></label>
        <label>{t("length")}<select value={f.len} onChange={set("len")}>{[["0", "—"], ["30", "30 " + t("min")], ["60", "1 " + t("hour")], ["120", "2 " + t("hours")], ["180", "3 " + t("hours")], ["240", "4 " + t("hours")], ["480", "8 " + t("hours")], ["1440", t("allDay")]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>{t("type")}<select value={f.kind} onChange={set("kind")}><option value="plan">{t("kPlan")}</option><option value="flight">{t("kFlight")}</option><option value="stay">{t("kStay")}</option><option value="ticket">{t("kTicket")}</option><option value="prep">{t("kPrep")}</option></select></label>
      </div>
      <label>{t("whereNotes")}<input value={f.note} onChange={set("note")} maxLength={300} placeholder={t("whereNotesPh")} /></label>
      <label>{t("mapPlace")}<input value={f.place} onChange={set("place")} maxLength={200} placeholder={t("mapPlacePh")} /></label>
      <button className="primary" type="submit">{t("addToCal")}</button>
    </form>
  );
}

// ---------- map ----------
// Red pins: calendar items with a map place (booked). Blue pins: places to visit.
// Pins without coordinates are looked up once online and saved back, so the
// other phone gets them too. Tiles come from OpenStreetMap, free with no key.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastGeo = 0; // keep lookups ~1 a second (Nominatim's limit)
// The map shows one region at a time (pins within km of its center, from every trip).
// Opens on the region of the current trip's calendar time zone.
const REGIONS = [
  { id: "nyc", tz: "America/New_York", c: [40.71, -74.0], km: 400, en: "New York", ja: "ニューヨーク" },
  { id: "dr", tz: "America/Santo_Domingo", c: [18.8, -70.2], km: 400, en: "Dominican Rep.", ja: "ドミニカ共和国" },
  { id: "jp", tz: "Asia/Tokyo", c: [35.0, 136.5], km: 1500, en: "Japan", ja: "日本" },
];
const km = ([a, b], [c, d]) => { const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

function MapView({ hub, trip, tzA, put, del }) {
  const [filter, setFilter] = useState("all"); // all | booked | want
  const [region, setRegion] = useState(() => (REGIONS.find((r) => r.tz === tzA) || REGIONS[0]).id);
  useEffect(() => { const r = REGIONS.find((x) => x.tz === tzA); if (r) setRegion(r.id); }, [tzA]);
  const [finding, setFinding] = useState(0);
  const [focus, setFocus] = useState(null);
  const boxRef = useRef(null);
  const mapRef = useRef(null); // { L, map, layer, pins }
  const tried = useRef(new Set());
  const [mapReady, setMapReady] = useState(false);

  const inScope = () => true; // every trip; the region decides what shows
  const items = useMemo(() => {
    const booked = hub.events.filter((e) => e.map?.to && inScope(e)).map((e) => ({
      key: "e-" + e.id, kind: "booked", name: tx(e, "title"), address: e.map.to, lat: e.map.lat, lng: e.map.lng,
      when: new Date(e.start), q: e.map.to, dest: e.map.to,
      save: (g) => put("events", { ...e, map: { ...e.map, lat: g.lat, lng: g.lng } }),
    })).sort((a, b) => a.when - b.when);
    const want = hub.places.filter(inScope).map((p) => ({
      key: "p-" + p.id, id: p.id, kind: "want", name: tx(p, "name") || p.address || t("gmapsLink"), address: p.address, note: tx(p, "note"),
      lat: p.lat, lng: p.lng, url: p.url, q: [p.name, p.address].filter(Boolean).join(", "), dest: [p.name, p.address].filter(Boolean).join(", ") || (p.lat != null ? `${p.lat},${p.lng}` : ""),
      save: (g) => put("places", { ...p, lat: g.lat, lng: g.lng, name: p.name || g.name || "", address: p.address || g.address || "" }),
    })).sort((a, b) => a.name.localeCompare(b.name));
    return [...booked, ...want];
    // eslint-disable-next-line
  }, [hub.events, hub.places, LANG]);
  const reg = REGIONS.find((r) => r.id === region) || REGIONS[0];
  const near = (x) => x.lat == null || km(reg.c, [x.lat, x.lng]) <= reg.km;
  const shown = items.filter((x) => near(x) && (filter === "all" || x.kind === filter));
  const pinned = shown.filter((x) => x.lat != null && x.lng != null);

  // create the map once
  useEffect(() => {
    let dead = false;
    import("leaflet").then(({ default: L }) => {
      if (dead || !boxRef.current) return;
      const map = L.map(boxRef.current, { zoomControl: true, attributionControl: true }).setView([40.72, -73.99], 12);
      // OpenStreetMap's own tiles: free, no key (dark mode is a CSS filter in globals.css).
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      mapRef.current = { L, map, layer: L.layerGroup().addTo(map), pins: {} };
      setMapReady(true);
    });
    return () => { dead = true; if (mapRef.current) { mapRef.current.map.remove(); mapRef.current = null; } };
  }, []);

  // pins
  const pinKey = pinned.map((x) => `${x.key}:${x.lat},${x.lng}:${x.name}`).join("|");
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const { L, map, layer } = m;
    layer.clearLayers(); m.pins = {};
    for (const x of pinned) {
      const icon = L.divIcon({ className: "", html: `<span class="pin ${x.kind}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -10] });
      const sub = x.kind === "booked" ? `${dlab(x.when, tzA)}, ${time(x.when, tzA)}` : t("fWant");
      m.pins[x.key] = L.marker([x.lat, x.lng], { icon, title: x.name }).bindPopup(`<b>${esc(x.name)}</b><br><small>${esc(sub)}</small>${x.address && x.address !== x.name ? `<br><small>${esc(x.address)}</small>` : ""}`).addTo(layer);
    }
    if (!pinned.length) map.setView(reg.c, reg.id === "jp" ? 5 : 8);
    else if (pinned.length === 1) map.setView([pinned[0].lat, pinned[0].lng], 15);
    else map.fitBounds(L.latLngBounds(pinned.map((x) => [x.lat, x.lng])), { padding: [30, 30], maxZoom: 15 });
    // eslint-disable-next-line
  }, [pinKey, mapReady, tzA, region]);

  useEffect(() => {
    const m = mapRef.current, x = focus && pinned.find((y) => y.key === focus);
    if (!m || !x) return;
    m.map.setView([x.lat, x.lng], Math.max(m.map.getZoom(), 16));
    m.pins[x.key]?.openPopup();
    boxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // eslint-disable-next-line
  }, [focus]);

  // look up pins that have no coordinates yet
  const missing = items.filter((x) => x.lat == null && (x.q || x.url) && !tried.current.has(x.key));
  const missKey = missing.map((x) => x.key).join("|");
  useEffect(() => {
    if (!missing.length || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    let stop = false;
    (async () => {
      setFinding(missing.length);
      for (const x of missing) {
        if (stop) break;
        const wait = lastGeo + 1100 - Date.now();
        if (wait > 0) await sleep(wait);
        if (stop) break;
        tried.current.add(x.key);
        lastGeo = Date.now();
        try {
          const g = await geo(x.q ? { q: x.q } : { url: x.url });
          if (g && g.lat != null) x.save(g);
        } catch {}
        setFinding((n) => Math.max(0, n - 1));
      }
    })();
    return () => { stop = true; setFinding(0); };
    // eslint-disable-next-line
  }, [missKey]);

  const count = (k) => items.filter((x) => near(x) && (k === "all" || x.kind === k)).length;

  return (
    <>
      <h2 className="section-title">{t("mapTitle")}</h2>
      <div className="btns" style={{ marginTop: 0 }}>
        {["all", "booked", "want"].map((k) => (
          <button key={k} className={"small" + (filter === k ? " primary" : "")} onClick={() => setFilter(k)}>
            {k === "booked" && <span className="pin booked mini" />}{k === "want" && <span className="pin want mini" />}
            {t(k === "all" ? "fAll" : k === "booked" ? "fBooked" : "fWant")} ({count(k)})
          </button>
        ))}
      </div>
      <div className="btns">
        {REGIONS.map((r) => <button key={r.id} className={"small" + (region === r.id ? " primary" : "")} onClick={() => setRegion(r.id)}>{LANG === "ja" ? r.ja : r.en}</button>)}
      </div>
      <div className="mapview" ref={boxRef} />
      {finding > 0 && <p className="hint">{t("finding", finding)}</p>}

      <div className="list" style={{ marginTop: 14 }}>
        {shown.length ? shown.map((x) => (
          <div key={x.key} className={"card place " + x.kind}>
            <div className="meta"><span className={"pin mini " + x.kind} />{x.kind === "booked" ? `${t("fBooked")} · ${dlab(x.when, tzA)}, ${time(x.when, tzA)}` : t("fWant")}{x.lat == null ? ` · ${t("notOnMap")}` : ""}</div>
            <h3 style={{ marginTop: 4 }}>{x.name}</h3>
            {x.address && x.address !== x.name && <div className="meta">{x.address}</div>}
            {x.note && <p className="meta">{x.note}</p>}
            <div className="btns">
              {x.lat != null && <button className="small" onClick={() => { setFocus(null); setTimeout(() => setFocus(x.key), 0); }}>{t("showOnMap")}</button>}
              {x.dest && <button className="small primary" onClick={() => openLink(mapLink({ to: x.dest }))}>{t("directions")}</button>}
              {x.url && <button className="small" onClick={() => openLink(x.url)}>{t("gmaps")}</button>}
              {x.kind === "want" && <DelButton onDel={() => del("places", x.id)} />}
            </div>
          </div>
        )) : <p className="hint">{t("noPlaces")}</p>}
      </div>

      <AddPlace trip={trip} put={put} />
    </>
  );
}

function AddPlace({ trip, put }) {
  const [f, setF] = useState({ where: "", name: "", note: "", scope: "trip" });
  const [busy, setBusy] = useState(false);
  return (
    <form className="form boxed" style={{ marginTop: 18 }} onSubmit={async (e) => {
      e.preventDefault();
      const where = f.where.trim();
      if (!where || busy) return;
      const isUrl = /^https?:\/\//i.test(where);
      const item = { id: uid(), trip: f.scope === "trip" ? trip?.id || null : null, name: f.name.trim(), note: f.note.trim(), address: isUrl ? "" : where, url: isUrl ? where : "" };
      setBusy(true);
      try {
        const g = await geo(isUrl ? { url: where } : { q: f.name.trim() ? `${f.name.trim()}, ${where}` : where });
        if (g && !g.error) {
          if (g.lat != null) { item.lat = g.lat; item.lng = g.lng; }
          item.name = item.name || g.name || "";
          item.address = item.address || g.address || "";
        }
      } catch {} // offline: saved now, looked up later
      if (!item.name && !isUrl) { const i = where.indexOf(","); item.name = (i > 0 ? where.slice(0, i) : where).slice(0, 80); }
      put("places", item);
      setBusy(false);
      setF({ ...f, where: "", name: "", note: "" });
    }}>
      <strong>{t("addPlace")}</strong>
      <label>{t("placeLink")}<input value={f.where} onChange={(e) => setF({ ...f, where: e.target.value })} maxLength={300} placeholder={t("placeLinkPh")} /></label>
      <div className="row">
        <label>{t("placeName")}<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></label>
        <label>{t("forWhat")}<select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="trip">{trip ? tx(trip, "name") : t("thisTrip")}</option><option value="all">{t("allTrips")}</option></select></label>
      </div>
      <label>{t("notes")}<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} /></label>
      <button className="primary" type="submit" disabled={busy}>{busy ? t("adding") : t("addPlaceBtn")}</button>
    </form>
  );
}

// ---------- notices ----------
function NoticesView({ hub, trip, put, del }) {
  const [f, setF] = useState({ title: "", body: "", level: "important", scope: "trip" });
  const [lf, setLf] = useState({ title: "", url: "" });
  const links = hub.links.filter((l) => !l.trip || !trip || l.trip === trip.id).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || (a.title || "").localeCompare(b.title || ""));
  const order = { urgent: 0, important: 1, info: 2 };
  const list = hub.notices
    .filter((n) => !n.trip || !trip || n.trip === trip.id)
    .sort((a, b) => (order[a.level] ?? 3) - (order[b.level] ?? 3) || (b.updatedAt || 0) - (a.updatedAt || 0));
  return (
    <>
      <h2 className="section-title">{t("noticesTitle")}</h2>
      <div className="list">
        {list.length ? list.map((n) => (
          <div key={n.id} className={"card notice " + (n.level || "info")}>
            <div className="meta"><span className="tag">{t(["urgent", "important", "info"].includes(n.level) ? n.level : "info")}</span>{n.trip ? tx(trip, "name") : t("allTrips")}</div>
            <h3 style={{ marginTop: 6 }}>{tx(n, "title")}</h3>
            {tx(n, "body") && <p>{tx(n, "body")}</p>}
            {n.link && <div className="btns"><button className="small" onClick={() => openLink(n.link)}>{t("openLink")}</button></div>}
            <div className="btns"><DelButton onDel={() => del("notices", n.id)} /></div>
          </div>
        )) : <p className="hint">{t("noNotices")}</p>}
      </div>
      <form className="form boxed" style={{ marginTop: 18 }} onSubmit={(e) => {
        e.preventDefault();
        if (!f.title.trim()) return;
        put("notices", { title: f.title.trim(), body: f.body.trim(), level: f.level, trip: f.scope === "trip" ? trip?.id || null : null });
        setF({ ...f, title: "", body: "" });
      }}>
        <strong>{t("addNotice")}</strong>
        <label>{t("title")}<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={120} placeholder={t("titlePh")} /></label>
        <label>{t("details")}<textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={1500} /></label>
        <div className="row">
          <label>{t("level")}<select value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}><option value="urgent">{t("urgent")}</option><option value="important">{t("important")}</option><option value="info">{t("info")}</option></select></label>
          <label>{t("forWhat")}<select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="trip">{trip ? tx(trip, "name") : t("thisTrip")}</option><option value="all">{t("allTrips")}</option></select></label>
        </div>
        <button className="primary" type="submit">{t("addNoticeBtn")}</button>
      </form>

      <h2 className="section-title" style={{ marginTop: 28 }}>{t("linksTitle")}</h2>
      <div className="list">
        {links.length ? links.map((l) => (
          <div key={l.id} className="card linkcard">
            <div>
              <h3>{tx(l, "title")}</h3>
              {tx(l, "note") && <div className="meta">{tx(l, "note")}</div>}
              <div className="hint" style={{ overflowWrap: "anywhere" }}>{l.url.replace(/^https?:\/\//, "")}</div>
            </div>
            <div className="btns" style={{ marginTop: 0 }}>
              <button className="small primary" onClick={() => openLink(l.url)}>{t("open")}</button>
              <DelButton onDel={() => del("links", l.id)} />
            </div>
          </div>
        )) : <p className="hint">{t("noLinks")}</p>}
      </div>
      <form className="form boxed" style={{ marginTop: 18 }} onSubmit={(e) => {
        e.preventDefault();
        let url = lf.url.trim();
        if (!lf.title.trim() || !url) return;
        if (!/^https?:\/\//i.test(url)) url = "https://" + url;
        put("links", { title: lf.title.trim(), url, trip: null });
        setLf({ title: "", url: "" });
      }}>
        <strong>{t("addLink")}</strong>
        <div className="row">
          <label>{t("name")}<input value={lf.title} onChange={(e) => setLf({ ...lf, title: e.target.value })} maxLength={80} /></label>
          <label>{t("linkUrl")}<input value={lf.url} onChange={(e) => setLf({ ...lf, url: e.target.value })} inputMode="url" placeholder="spain.irvingduran.dev" /></label>
        </div>
        <button className="primary" type="submit">{t("addLink")}</button>
      </form>
    </>
  );
}

// ---------- documents ----------
function DocsView({ hub, trip, settings, put, del, local, setLocal }) {
  const b = bridge();
  const [f, setF] = useState({ title: "", who: "", ref: "", url: "", expires: "", note: "", scope: "trip" });
  const [copied, setCopied] = useState("");
  const list = hub.docs.filter((d) => !d.trip || !trip || d.trip === trip.id).sort((a, b2) => (a.title || "").localeCompare(b2.title || ""));

  const pick = (cb) => {
    if (!b) return;
    window.__thPicked = (s) => { try { cb(JSON.parse(s)); } catch {} };
    b.pickFile("__thPicked");
  };
  const linkFile = (docId) => pick((file) => setLocal((l) => ({ ...l, [docId]: file })));
  const unlink = (docId) => { const f0 = local[docId]; if (f0 && b) b.releaseFile(f0.uri); setLocal((l) => { const c = { ...l }; delete c[docId]; return c; }); };
  const doCopy = (id, v) => { copyText(v); setCopied(id); setTimeout(() => setCopied(""), 1200); };

  return (
    <>
      <h2 className="section-title">{t("docsTitle")}</h2>
      <div className="folder">
        <div><b>{trip ? t("tripFolder", tx(trip, "name")) : t("docsFolder")}</b><span className="hint">{t("folderHint")}</span></div>
        <div className="btns" style={{ marginTop: 0 }}>
          {trip?.driveFolder && <button className="primary" onClick={() => openLink(trip.driveFolder)}>{t("uploadDrive")}</button>}
          {settings.driveRoot && <button onClick={() => openLink(settings.driveRoot)}>{t("allTripsFolder")}</button>}
        </div>
      </div>
      <div className="list">
        {list.length ? list.map((d) => {
          const lf = local[d.id];
          const expired = d.expires && d.expires < keyOf(new Date(), "UTC");
          return (
            <div key={d.id} className="card">
              <div className="meta">{[tx(d, "who"), d.expires && (expired ? t("expired", d.expires) : t("validUntil", d.expires)), !d.trip && t("allTrips")].filter(Boolean).join(" · ")}</div>
              <h3 style={{ marginTop: 4 }}>{tx(d, "title")}</h3>
              {d.ref && <div className="ref">{d.ref}</div>}
              {tx(d, "note") && <p className="meta">{tx(d, "note")}</p>}
              <div className="btns">
                {d.ref && <button className="small" onClick={() => doCopy(d.id, d.ref)}>{copied === d.id ? t("copied") : t("copyNumber")}</button>}
                {d.url && <button className="small primary" onClick={() => openLink(d.url)}>{t("openDrive")}</button>}
                {lf && <button className="small primary" onClick={() => b ? b.openFile(lf.uri) : null}>{t("openPhone")}</button>}
                {b && !lf && <button className="small" onClick={() => linkFile(d.id)}>{t("linkPhone")}</button>}
                {lf && <button className="small" onClick={() => unlink(d.id)}>{t("unlinkPhone")}</button>}
                <DelButton onDel={() => { unlink(d.id); del("docs", d.id); }} />
              </div>
              {lf && <div className="hint" style={{ marginTop: 6 }}>{t("onPhone", lf.name)}</div>}
            </div>
          );
        }) : <p className="hint">{t("noDocs")}</p>}
      </div>

      <form className="form boxed" style={{ marginTop: 18 }} onSubmit={(e) => {
        e.preventDefault();
        if (!f.title.trim()) return;
        const id = uid();
        put("docs", { id, title: f.title.trim(), who: f.who.trim(), ref: f.ref.trim(), url: f.url.trim(), expires: f.expires, note: f.note.trim(), trip: f.scope === "trip" ? trip?.id || null : null });
        if (f.localFile) setLocal((l) => ({ ...l, [id]: f.localFile }));
        setF({ title: "", who: "", ref: "", url: "", expires: "", note: "", scope: f.scope });
      }}>
        <strong>{t("addDoc")}</strong>
        <label>{t("name")}<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={100} placeholder={t("namePh")} /></label>
        <div className="row">
          <label>{t("whose")}<input value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} maxLength={40} placeholder={t("whosePh")} /></label>
          <label>{t("number")}<input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} maxLength={60} /></label>
          <label>{t("validTo")}<input type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></label>
          <label>{t("forWhat")}<select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value })}><option value="trip">{trip ? tx(trip, "name") : t("thisTrip")}</option><option value="all">{t("allTrips")}</option></select></label>
        </div>
        <label>{t("driveLink")}<input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} inputMode="url" placeholder="https://drive.google.com/…" /></label>
        <label>{t("notes")}<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} /></label>
        {b ? (
          <div className="btns" style={{ marginTop: 0 }}>
            <button type="button" onClick={() => pick((file) => setF((x) => ({ ...x, localFile: file, title: x.title || file.name.replace(/\.[^.]+$/, "") })))}>{f.localFile ? t("phoneFile", f.localFile.name) : t("pickPhone")}</button>
          </div>
        ) : <p className="hint">{t("phoneHint")}</p>}
        <button className="primary" type="submit">{t("addDocBtn")}</button>
      </form>
    </>
  );
}

// ---------- trips + settings ----------
function TripsView({ trips, trip, setTripId, put, del, settings, pin, savePin, sync, lastSync, pending, lang, setLang }) {
  const b = bridge();
  const blank = { name: "", start: "", end: "", tzA: "America/New_York", tzB: "Asia/Tokyo", driveFolder: "" };
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [newPin, setNewPin] = useState("");
  const [root, setRoot] = useState(settings.driveRoot || "");
  useEffect(() => setRoot(settings.driveRoot || ""), [settings.driveRoot]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <h2 className="section-title">{t("tripsTitle")}</h2>
      <div className="list">
        {trips.map((x) => (
          <div key={x.id} className="card" style={trip?.id === x.id ? { borderColor: "var(--red)" } : null}>
            <h3>{tx(x, "name")}</h3>
            <div className="meta">{x.start}{x.end && x.end !== x.start ? ` → ${x.end}` : ""} · {zoneName(x.tzA)} + {zoneName(x.tzB)}</div>
            <div className="btns">
              {trip?.id !== x.id && <button className="small primary" onClick={() => setTripId(x.id)}>{t("showTrip")}</button>}
              {x.driveFolder && <button className="small" onClick={() => openLink(x.driveFolder)}>{t("driveFolder")}</button>}
              <button className="small" onClick={() => { setEditing(x.id); setF({ ...blank, ...x }); }}>{t("edit")}</button>
              <DelButton onDel={() => del("trips", x.id)} label={t("deleteTrip")} />
            </div>
          </div>
        ))}
      </div>

      <form className="form boxed" style={{ marginTop: 18 }} onSubmit={(e) => {
        e.preventDefault();
        if (!f.name.trim() || !f.start) return;
        const id = editing || uid();
        put("trips", { ...f, id, name: f.name.trim(), end: f.end || f.start });
        setTripId(id); setEditing(null); setF(blank);
      }}>
        <strong>{editing ? t("editTrip") : t("addTrip")}</strong>
        <label>{t("tripName")}<input value={f.name} onChange={set("name")} maxLength={60} placeholder={t("tripNamePh")} /></label>
        <div className="row">
          <label>{t("from")}<input type="date" value={f.start} onChange={set("start")} /></label>
          <label>{t("to")}<input type="date" value={f.end} onChange={set("end")} /></label>
          <label>{t("calDaysIn")}<select value={f.tzA} onChange={set("tzA")}>{ZONES.map(([z]) => <option key={z} value={z}>{zoneName(z)}</option>)}</select></label>
          <label>{t("alsoShow")}<select value={f.tzB} onChange={set("tzB")}>{ZONES.map(([z]) => <option key={z} value={z}>{zoneName(z)}</option>)}</select></label>
        </div>
        <label>{t("tripFolderLabel")}<input value={f.driveFolder} onChange={set("driveFolder")} inputMode="url" placeholder="https://drive.google.com/drive/folders/…" /></label>
        <div className="btns" style={{ marginTop: 0 }}>
          <button className="primary" type="submit">{editing ? t("saveTrip") : t("addTripBtn")}</button>
          {editing && <button type="button" onClick={() => { setEditing(null); setF(blank); }}>{t("cancel")}</button>}
        </div>
      </form>

      <h2 className="section-title" style={{ marginTop: 28 }}>{t("settings")}</h2>
      <div className="list">
        <div className="card">
          <h3>{t("language")}</h3>
          <div className="btns">
            <button className={"small" + (lang === "en" ? " primary" : "")} onClick={() => setLang("en")}>English</button>
            <button className={"small" + (lang === "ja" ? " primary" : "")} onClick={() => setLang("ja")}>日本語</button>
          </div>
        </div>
        <div className="card">
          <h3>{t("sync")}</h3>
          <p className="meta">{t("lastSynced", lastSync ? new Date(lastSync).toLocaleString(LOC) : t("never"))}{pending ? t("changesWaiting", pending) : ""}</p>
          <div className="btns"><button className="small primary" onClick={sync}>{t("syncNow")}</button></div>
        </div>
        <div className="card">
          <h3>{t("rootFolder")}</h3>
          <div className="btns">
            <input value={root} onChange={(e) => setRoot(e.target.value)} inputMode="url" placeholder="https://drive.google.com/drive/folders/…" />
            <button className="small" onClick={() => put("meta", { ...settings, id: "settings", driveRoot: root.trim() })}>{t("save")}</button>
          </div>
        </div>
        <div className="card">
          <h3>{t("passphrase")}</h3>
          <p className="meta">{t("pinHint")}</p>
          <div className="btns">
            <input value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder={t("newPin")} autoCapitalize="off" />
            <button className="small" onClick={() => { if (newPin.trim()) { savePin(newPin); setNewPin(""); setTimeout(sync, 50); } }}>{t("save")}</button>
          </div>
        </div>
        {b && (
          <div className="card">
            <h3>{t("app")}</h3>
            <p className="meta">{t("version", b.version())}</p>
            <div className="btns"><button className="small" onClick={() => b.checkUpdates()}>{t("checkUpdates")}</button></div>
          </div>
        )}
      </div>
    </>
  );
}
