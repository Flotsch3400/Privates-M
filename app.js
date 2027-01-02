/* Tracky – app logic. Loaded by index.html; APP_VERSION must equal sw.js CACHE and version.json. */
"use strict";
/* ================= Helpers ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const LOCALE = "de-AT";
const fmtE = new Intl.NumberFormat(LOCALE, {style: "currency", currency: "EUR"});
const fmtE0 = new Intl.NumberFormat(LOCALE, {style: "currency", currency: "EUR", maximumFractionDigits: 0});
const fmtN = new Intl.NumberFormat("de-DE", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const fmtQ = new Intl.NumberFormat("de-DE", {maximumFractionDigits: 8});
const fmtPx = v => new Intl.NumberFormat("de-DE", {minimumFractionDigits: 2, maximumFractionDigits: Math.abs(v) < 1 ? 6 : 2}).format(v);
const fmtP = new Intl.NumberFormat(LOCALE, {style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero"});
const fmtPs = new Intl.NumberFormat(LOCALE, {style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1});
/* Privacy mode: every euro amount is replaced by the same placeholder, so no length or magnitude shows. */
let PRIV = false;
const MASK = "€ •••••";
const eur = v => PRIV ? MASK : fmtE.format(v || 0);
const eur0 = v => PRIV ? MASK : fmtE0.format(v || 0);
const sEur = v => (v > 0.004 ? "+" : v < -0.004 ? "−" : "±") + (PRIV ? "€ •••" : fmtE.format(Math.abs(v || 0)));
const sEur0 = v => (v >= 0.5 ? "+" : v <= -0.5 ? "−" : "±") + (PRIV ? "€ •••" : fmtE0.format(Math.abs(v || 0)));
const qtyTxt = v => PRIV ? "•••" : fmtQ.format(v);
const pct = v => isFinite(v) ? fmtP.format(v).replace("-", "−") : "–";
const cls = v => v > 0.004 ? "pos" : v < -0.004 ? "neg" : "";
const compact = v => {
  if (PRIV) return "";
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString(LOCALE, {maximumFractionDigits: 1}) + " Mio";
  if (a >= 1e3) return (v / 1e3).toLocaleString(LOCALE, {maximumFractionDigits: 0}) + " Tsd";
  return v.toLocaleString(LOCALE, {maximumFractionDigits: 0});
};
const parseD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const isoD = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
/** Dates the way people write them: "28. Okt", with the year only when it is not this one. */
const MON = ["Jän", "Feb", "März", "Apr", "Mai", "Juni", "Juli", "Aug", "Sep", "Okt", "Nov", "Dez"];
const fmtDS = s => { const [, m, d] = s.split("-"); return `${+d}. ${MON[m - 1]}`; };
const fmtDate = s => fmtDS(s) + (+s.slice(0, 4) === new Date().getFullYear() ? "" : " " + s.slice(0, 4));
/** For lists: "heute", "gestern", else the short date. */
const fmtDay = s => { const n = Math.round((parseD(todayISO()) - parseD(s)) / 864e5); return n === 0 ? "heute" : n === 1 ? "gestern" : fmtDate(s); };
const fmtDateL = s => parseD(s).toLocaleDateString(LOCALE, {day: "numeric", month: "long", year: "numeric"});
const todayISO = () => isoD(new Date());
const addMonths = (iso, m) => { const d = parseD(iso); d.setMonth(d.getMonth() + m); return isoD(d); };
const addDays = (iso, n) => { const d = parseD(iso); d.setDate(d.getDate() + n); return isoD(d); };
const round2 = v => Math.round(v * 100) / 100;
/** German/English numbers plus simple arithmetic: "1.234,56", "629*4,69", "=2525/3". */
function parseNum(str) {
  if (str == null) return null;
  let s = String(str).trim().replace(/^=/, "").replace(/[€\s%]/g, "").replace(/−/g, "-");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\.(?=\d{3}(\D|$))/g, "").replace(/,/g, ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^[\d.+\-*/() ]+$/.test(s)) return NaN;
  try { const v = Function('"use strict";return (' + s + ")")(); return typeof v === "number" && isFinite(v) ? v : NaN; }
  catch { return NaN; }
}
const okNum = v => v != null && !Number.isNaN(v);
/** A tiny tick you can feel: vibration on Android, the system switch "click" on iPhone (iOS 18+). Silent everywhere else. */
const haptic = (() => { let lab; return () => { try {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (navigator.vibrate) { navigator.vibrate(7); return; }
  if (!/iPhone|iPad/.test(navigator.userAgent)) return;
  if (!lab) { lab = document.createElement("label"); lab.setAttribute("aria-hidden", "true"); lab.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden"; const i = document.createElement("input"); i.type = "checkbox"; i.tabIndex = -1; i.setAttribute("switch", ""); lab.append(i); }
  const host = document.querySelector("dialog[open]") || document.body, a = document.activeElement;   // outside an open dialog the page is inert
  if (lab.parentNode !== host) host.append(lab);
  lab.click();
  if (a && a !== document.activeElement && a.focus) a.focus({preventScroll: true});
} catch {} }; })();
const heroHTML = v => { if (PRIV) return MASK; const [w, c] = fmtE.format(v || 0).split(","); return `${esc(w)}<span class="cents">,${esc(c || "00")}</span>`; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
/** Short message at the bottom; with {undo} it carries a "Rückgängig" button and stays a little longer. */
function toast(msg, opts = {}) {
  $$(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast" + (opts.undo ? " has-undo" : ""); t.setAttribute("role", "status");
  t.append(document.createTextNode(msg));
  if (opts.undo || opts.action) {
    const b = document.createElement("button"); b.type = "button"; b.className = "toast-undo"; b.textContent = opts.action ? opts.action.label : "Rückgängig";
    b.onclick = () => { t.remove(); if (opts.undo) rowsMove({back: true}); opts.action ? opts.action.fn() : opts.undo(); };
    t.append(b); t.classList.add("has-undo");
  }
  document.body.append(t); setTimeout(() => t.remove(), opts.undo || opts.action ? 7000 : 2600);
}
/** Removes an item right away and offers to bring it back. */
function removeWithUndo(arr, item, msg, onUndo = () => go(true)) {
  const i = arr.indexOf(item); if (i < 0) return;
  rowsMove({out: true}); arr.splice(i, 1); save(true);
  toast(msg, {undo: () => { rowsMove({back: true}); arr.splice(Math.min(i, arr.length), 0, item); save(true); onUndo(); toast("Wiederhergestellt"); }});
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ================= Icons ================= */
/* Lucide icons (ISC licence, lucide.dev), embedded as SVG with 2px stroke. */
const svg = p => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  house: svg('<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  layers: svg('<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>'),
  trendingUp: svg('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'),
  chartCombined: svg('<path d="M12 16v5"/><path d="M16 14v7"/><path d="M20 10v11"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/><path d="M4 18v3"/><path d="M8 14v7"/>'),
  history: svg('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>'),
  wallet: svg('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
  target: svg('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'),
  calendarDays: svg('<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>'),
  calendar: svg('<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>'),
  chartColumn: svg('<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>'),
  database: svg('<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>'),
  refresh: svg('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
  plusCircle: svg('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>'),
  plus: svg('<path d="M5 12h14"/><path d="M12 5v14"/>'),
  download: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'),
  upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>'),
  search: svg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
  chev: svg('<path d="m9 18 6-6-6-6"/>').replace('class="ic"', 'class="ic chev"'),
  pencil: svg('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>'),
  x: svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  trash: svg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>'),
  paste: svg('<path d="M15 2H9a1 1 0 0 0-1 1v2c0 .6.4 1 1 1h6c.6 0 1-.4 1-1V3c0-.6-.4-1-1-1Z"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M16 4h2a2 2 0 0 1 2 2v2M11 14h10"/><path d="m17 10 4 4-4 4"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'),
  moon: svg('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'),
  monitor: svg('<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>'),
  coins: svg('<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>'),
  bitcoin: svg('<path d="M11.767 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894L5.86 18.047m5.908 1.042-.347 1.97m1.563-8.864c4.924.869 6.14-6.025 1.215-6.893m-1.215 6.893-3.94-.694m5.155-6.2L8.29 4.26m5.908 1.042.348-1.97M7.48 20.364l3.126-17.727"/>'),
  gift: svg('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>'),
  package: svg('<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>'),
  banknote: svg('<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>'),
  creditCard: svg('<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>'),
  trophy: svg('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'),
};
I.briefcase = svg('<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>');
I.utensils = svg('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>');
I.percent = svg('<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>');
I.tag = svg('<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>');
I.landmark = svg('<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>');
I.eye = svg('<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>');
I.copy = svg('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>');
I.eyeOff = svg('<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>');
I.lockIc = svg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>');
I.camera = svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>');
I.chevLeft = svg('<path d="m15 18-6-6 6-6"/>');
I.chevRight = svg('<path d="m9 18 6-6-6-6"/>');
I.sparkles = svg('<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>');
I.menu = svg('<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>');
I.flame = svg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>');
I.alert = svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>');
I.printer = svg('<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>');
I.users = svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>');
I.user = svg('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>');
I.hourglass = svg('<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>');
I.bell = svg('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>');
I.okCircle = svg('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>');
I.unlock = svg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>');
I.compass = svg('<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>');
I.droplet = svg('<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>');
I.book = svg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>');
I.pin = svg('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>');
I.globe = svg('<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>');
I.trendingDown = svg('<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>');
I.play = svg('<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>');
I.swap = svg('<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>');
I.cart = svg('<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>');
I.bag = svg('<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>');
I.car = svg('<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.300-1.400-2.200-2.300c-.5-.4-1.100-.7-1.800-.7H5c-.6 0-1.100.4-1.400.9l-1.400 2.900A3.700 3.700 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>');
I.heart = svg('<path d="M19 14c1.490-1.460 3-3.210 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.760 0-3 .5-4.500 2-1.500-1.500-2.740-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4.050 3 5.500l7 7Z"/>');
I.repeat = svg('<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>');
I.receipt = svg('<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8"/><path d="M8 12h8"/><path d="M8 16h5"/>');
I.pack = svg('<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.730l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.730z"/><path d="M12 22V12"/><path d="m3.300 7 8.700 5 8.700-5"/><path d="m7.500 4.270 9 5.150"/>');
I.shield = svg('<path d="M20 13c0 5-3.500 7.500-7.660 8.950a1 1 0 0 1-.67-.01C7.500 20.500 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.500-1.200 6.240-2.720a1.170 1.170 0 0 1 1.520 0C14.510 3.810 17 5 19 5a1 1 0 0 1 1 1z"/>');
I.clock = svg('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>');
// [route, label, icon, short label, group, shown in the phone tab bar]
const NAV = [
  ["uebersicht", "Übersicht", I.house, "Übersicht", "Vermögen", true],
  ["konten", "Vermögen", I.wallet, "Vermögen", "Vermögen", true],
  ["aktien", "Aktien & ETFs", I.trendingUp, "Aktien", "Vermögen", false],
  ["krypto", "Krypto", I.bitcoin, "Krypto", "Vermögen", false],
  ["edelmetalle", "Edelmetalle", I.coins, "Edelmetalle", "Vermögen", false],
  ["einkommen", "Einkommen", I.banknote, "Einkommen", "Vermögen", true],
  ["ausgaben", "Ausgaben", I.receipt, "Ausgaben", "Vermögen", false],
  ["lieferando", "Lieferando", `<span class="lf-ic" aria-hidden="true">${I.utensils}<img src="https://www.google.com/s2/favicons?domain=lieferando.at&sz=64" alt="" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()"></span>`, "Lieferando", "Vermögen", true],
  ["gutscheine", "Gutscheine", I.gift, "Gutscheine", "Vermögen", false],
  ["gratis", "Gratis", I.sparkles, "Gratis", "Vermögen", false],
  ["planung", "Ziele & Planung", I.target, "Ziele", "Vermögen", false],
  ["sport", "Sport", `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`, "Sport", "Leben", false],
  ["gutes", "Gutes", I.sun, "Gutes", "Leben", false],
  ["freunde", "Freunde", I.users, "Freunde", "Leben", false],
  ["zuletzt", "Zuletzt", I.clock, "Zuletzt", "Leben", false],
  ["bewertung", "Neue Bewertung", I.plusCircle, "Bewerten", "Verwalten", false],
  ["verlauf", "Verlauf", I.history, "Verlauf", "Verwalten", false],
  ["daten", "Daten & Einstellungen", I.database, "Daten", "Verwalten", false],
  ["depot", "Depot & Kurse", I.chartCombined, "Depot", "Verwalten", false, true],
];

/* "Mehr" on the phone: coloured tiles in groups. The bar below holds the overview plus three pages of your choice. */
const TILE_GROUPS = [["Vermögen", ["uebersicht", "konten", "aktien", "krypto", "edelmetalle", "planung"]], ["Alltag", ["einkommen", "ausgaben", "lieferando", "gutscheine", "gratis", "sport", "gutes", "freunde", "zuletzt"]], ["Verwalten", ["bewertung", "verlauf", "daten"]]];
const TILE_C = {uebersicht: "#059669", konten: "#2563EB", aktien: "#EA580C", krypto: "#B7791F", edelmetalle: "#A16207", planung: "#DB2777", einkommen: "#16A34A", ausgaben: "#B45309", lieferando: "#FF8000", gutscheine: "#7C3AED", gratis: "#0891B2", sport: "#4D7C0F", gutes: "#CA8A04", freunde: "#4F46E5", zuletzt: "#0D9488", bewertung: "#059669", verlauf: "#64748B", daten: "#475569"};
const BAR_DEF = ["konten", "einkommen", "lieferando"];
const barKeys = () => { const k = String(DB?.ui?.bar || "").split(",").filter((x, i, a) => x !== "uebersicht" && a.indexOf(x) === i && NAV.some(n => n[0] === x && !n[6])); return k.length === 3 ? k : BAR_DEF; };

/* ================= Data layer ================= */
let DB = null;
let MODE = "local";   // "server" (lokaler Python-Server) | "local" (nur Browser, z. B. GitHub Pages)
const LS_KEY = "vermoegen-data-v1";
let saveTimer = null;
const DEFAULT_CATS = [["liquiditaet","Konten & Tagesgeld"],["wertpapiere","Aktien & ETFs"],["edelmetalle","Edelmetalle & Rohstoffe"],["krypto","Krypto"],["bargeld","Bargeld"],["guthaben","Guthaben & Gutscheine"],["sachwerte","Sachwerte"],["kredite","Kreditkarten & Kredite"]];
const emptyDB = () => ({version: 2, currency: "EUR", categories: DEFAULT_CATS.map(([key, label]) => ({key, label})), accounts: [], snapshots: [], plan: {}, lastQuotes: {}});

async function loadData() {
  if (location.protocol.startsWith("http") && /^(localhost|127\.)/.test(location.hostname)) {
    try { const r = await fetch("api/ping", {cache: "no-store"}); if (r.ok && (await r.json()).ok) MODE = "server"; } catch {}
  }
  if (MODE === "server") { const r = await fetch("api/data", {cache: "no-store"}); DB = await r.json(); }
  else DB = store.get(LS_KEY, null) || (window.SEED ? JSON.parse(JSON.stringify(window.SEED)) : null);
  if (!DB) DB = emptyDB();
  migrate();
  setStoreStatus();
}
/** Brings older data files (version 1) to the current shape and fills defaults. */
function migrate() {
  DB.categories ||= emptyDB().categories; DB.accounts ||= []; DB.snapshots ||= []; DB.lastQuotes ||= {};
  DB.accounts.forEach(a => {
    a.holdings ||= [];
    if ((a.kind === "stock" || a.kind === "crypto") && a.symbol && !a.holdings.length) a.holdings.push({id: "h" + uid(), type: a.kind, symbol: a.symbol, name: a.symbol, qty: a.qty || 0});
    delete a.kind; delete a.symbol; delete a.qty;
    a.provider ||= a.name;
  });
  DB.snapshots.forEach(s => {
    s.values ||= {}; s.detail ||= {}; s.id ||= "s" + uid();
    if (s.quotes) { Object.entries(s.quotes).forEach(([id, q]) => { if (q && q.qty != null) s.detail[id] = {items: [{type: "crypto", qty: q.qty, price: q.price}]}; }); delete s.quotes; }
  });
  DB.snapshots.sort((a, b) => a.date.localeCompare(b.date));
  const p = DB.plan ||= {};
  p.targets ||= {}; p.goals ||= []; p.milestones ||= [100000, 250000, 500000, 1000000]; p.forecast ||= {}; p.years ||= 15;
  p.budget ||= {income: 0, expenses: 0}; p.cashflows ||= []; p.locks ||= [];
  const inc = DB.income ||= {};
  inc.entries ||= []; inc.orders ||= []; inc.deals ||= []; inc.settings ||= {}; inc.vouchers ||= [];
  DB.giftcards ||= []; DB.freebies ||= []; DB.lasts ||= []; DB.meets ||= []; DB.good ||= []; DB.spends ||= []; DB.spendRec ||= [];
  if (inc.settings.discount == null) inc.settings.discount = 0.1;
  if (inc.settings.serviceRate == null) inc.settings.serviceRate = 0.025;
  if (inc.settings.serviceCap == null) inc.settings.serviceCap = 0.89;
  inc.settings.employer ??= "";
  inc.settings.sourceDomains ||= {};
  inc.settings.sources ||= {}; inc.settings.sources.cashback ||= []; inc.settings.sources.zinsen ||= []; inc.settings.sources.sonstiges ||= []; inc.settings.sources.geschenk ||= []; inc.settings.sources.dividende ||= [];
  DB.transfers ||= [];
  DB.sport ||= {}; DB.sport.sessions ||= []; DB.sport.goals ||= {}; ["subs", "shoes", "races", "challenges"].forEach(k => DB.sport[k] ||= []);
  DB.version = 2;
}
/** quiet: store locally only (e.g. refreshed prices), do not trigger a sync. */
function save(immediate, quiet) {
  clearTimeout(saveTimer); TOT_CACHE = new WeakMap();
  DB.snapshots.sort((a, b) => a.date.localeCompare(b.date));
  const run = async () => {
    if (MODE === "server") {
      try { const r = await fetch("api/data", {method: "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify(DB)}); if (!r.ok) throw 0; setStoreStatus(); }
      catch { setStoreStatus("Speichern fehlgeschlagen. Läuft der Server noch?"); }
    } else { try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); setStoreStatus(); } catch { setStoreStatus("Speichern im Browser nicht möglich. Bitte Backup herunterladen."); } }
    if (!applyingRemote && !quiet) Sync.changed();
  };
  immediate ? run() : (saveTimer = setTimeout(run, 300));
}
function backupDue() {
  if (MODE === "server" || !DB?.snapshots.length) return false;
  if (Sync.on() && Sync.state.lastSyncAt && Date.now() - new Date(Sync.state.lastSyncAt) < 14 * 864e5) return false;
  const b = store.get("last-backup", null);
  return !b || Date.now() - new Date(b) > 30 * 864e5;
}
function setStoreStatus(err) {
  const dot = $("#st-store-dot"), t = $("#st-store");
  if (err) { dot.className = "dot warn"; t.textContent = err; return; }
  if (MODE === "server") { dot.className = "dot ok"; t.textContent = "Gespeichert in data.json"; return; }
  const b = store.get("last-backup", null);
  dot.className = backupDue() ? "dot warn" : "dot ok";
  t.textContent = "Gespeichert in diesem Browser" + (b ? ` · Backup ${fmtDay(isoD(new Date(b)))}` : " · noch kein Backup");
}

/* ================= Sync between devices =================
   Data is encrypted on the device (AES-256-GCM, key derived from your password with PBKDF2) and stored as a
   single file in a secret GitHub Gist of your own account. GitHub only ever sees ciphertext.
   Every device keeps its own copy; changes are pushed a few seconds after saving and pulled on start,
   when the app comes back to the foreground and every two minutes. */
let applyingRemote = false;
/* Chunked: spreading a large array into fromCharCode overflows the call stack (Safari allows ~65k arguments). */
const b64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
const devId = () => { let d = store.get("tracky-dev", null); if (!d) { d = b64(crypto.getRandomValues(new Uint8Array(6))); store.set("tracky-dev", d); } return d; };
const deviceName = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows-PC" : "Gerät"; };
/* ================= Merging two devices: three-way, against the last state both had ================= */
const isRec = x => !!x && typeof x === "object" && !Array.isArray(x);
/** Same content, whatever the order of the keys. */
function eqv(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => eqv(x, b[i]));
  const def = o => Object.keys(o).filter(k => o[k] !== undefined), A = def(a);
  return A.length === def(b).length && A.every(k => eqv(a[k], b[k]));
}
/** Field by which the entries of all these lists can be told apart (null = the list only counts as a whole). */
function listKey(...lists) {
  if (!lists.some(l => l.length)) return null;
  return ["id", "key", "k"].find(k => lists.every(l => l.every(x => isRec(x) && x[k] != null) && new Set(l.map(x => x[k])).size === l.length)) || null;
}
/** Joins both states: what only one side added, changed or deleted counts. Both changed the same field → the newer side;
 *  changed here but deleted there → stays. base undefined = unknown, then nothing can be recognised as deleted.
 *  Returns {data, conflicts: [{path, rec, mine, theirs}], doubles}. */
function mergeStates(base, mine, theirs, newer) {
  const conflicts = [], pick = (o, t) => newer === "mine" ? o : t;
  const m = (b, o, t, path, rec) => {
    if (eqv(o, t) || eqv(t, b)) return o;
    if (eqv(o, b)) return t;
    if (o === undefined || t === undefined) return o === undefined ? t : o;
    // prices, daily values and the positions behind a valuation belong together – never mix two of them
    const whole = (["lastQuotes", "daily"].includes(path[0]) && path.length > 1) || (path[0] === "snapshots" && path[2] === "detail" && path.length > 3);
    if (!whole && isRec(o) && isRec(t)) {
      const r = {}, B = isRec(b) ? b : {};
      new Set([...Object.keys(o), ...Object.keys(t)]).forEach(k => { const v = m(B[k], o[k], t[k], [...path, k], rec); if (v !== undefined) r[k] = v; });
      return r;
    }
    if (!whole && Array.isArray(o) && Array.isArray(t)) {
      const B = Array.isArray(b) ? b : [], key = listKey(B, o, t);
      if (key) {
        const by = l => new Map(l.map(x => [x[key], x])), Bm = by(B), O = by(o), T = by(t);
        const [first, second] = eqv([...O.keys()], [...Bm.keys()]) ? [T, O] : [O, T];   // only the other side re-sorted: its order
        return [...new Set([...first.keys(), ...second.keys()])].map(id => m(Bm.get(id), O.get(id), T.get(id), [...path, id], O.get(id) || T.get(id))).filter(x => x !== undefined);
      }
      if ([B, o, t].every(l => l.every(x => typeof x === "string") && new Set(l).size === l.length))
        return [...new Set([...pick(o, t), ...pick(t, o)])].filter(x => !B.includes(x) || (o.includes(x) && t.includes(x)));
    }
    if (!whole) conflicts.push({path, rec, mine: o, theirs: t});
    return pick(o, t);
  };
  const data = m(base, mine, theirs, [], null);
  // the same thing entered on both devices: one valuation per day, one Apple Health workout, one identical booking
  const isIn = (l, x) => (l || []).some(y => y.id === x.id);
  const both = (x, y, get) => !isIn(get(base || {}), x) && !isIn(get(base || {}), y) && isIn(get(mine), x) !== isIn(get(mine), y) && isIn(get(theirs), x) !== isIn(get(theirs), y);
  let doubles = 0;
  const once = (get, set, same) => { const out = []; (get(data) || []).forEach(x => { if (out.some(y => same(x, y) && both(x, y, get))) doubles++; else out.push(x); }); if (get(data)) set(data, out); };
  const days = [];
  (data.snapshots || []).forEach(s => {
    const i = days.findIndex(x => x.date === s.date); if (i < 0) { days.push(s); return; }
    const inMine = x => isIn(mine.snapshots, x), o = inMine(days[i]) ? days[i] : s, t = o === s ? days[i] : s;
    const j = m(undefined, {...o, id: ""}, {...t, id: ""}, ["snapshots", o.id], o); days[i] = {...j, id: o.id};
  });
  if (data.snapshots) data.snapshots = days;
  once(d => d.sport?.sessions, (d, l) => { d.sport = {...d.sport, sessions: l}; }, (x, y) => !!x.src && x.src === y.src);
  once(d => d.income?.entries, (d, l) => { d.income = {...d.income, entries: l}; }, (x, y) => eqv({...x, id: 0}, {...y, id: 0}));
  return {data: JSON.parse(JSON.stringify(data)), conflicts, doubles};
}
const MERGE_AREA = {accounts: "Konto", snapshots: "Bewertung", categories: "Kategorie", income: "Einkommen", plan: "Planung", sport: "Sport", giftcards: "Gutschein", freebies: "Gratis", lasts: "Zuletzt", meets: "Treffen", good: "Gutes", spends: "Ausgabe", spendRec: "Fixe Ausgabe", transfers: "Umbuchung", ui: "Ansicht"};
const MERGE_FIELD = {goal: "Sparziel", auto: "Dauerauftrag", bar: "Untere Leiste", amount: "Betrag", value: "Wert", date: "Datum", source: "Quelle", note: "Notiz", name: "Name", qty: "Menge", min: "Dauer (min)", km: "Kilometer", shop: "Shop", item: "Was", expires: "Gültig bis", type: "Art", cost: "Einstand", target: "Ziel", provider: "Plattform", cat: "Kategorie", expenses: "Ausgaben", income: "Einnahmen", restaurant: "Restaurant", participants: "Teilnehmer", hide: "Ausgeblendet", hidden: "Ausgeblendet"};
/** One line per field that was changed on both devices: what counts now and what it replaced. */
function mergeRow(c, newer, here, there) {
  const val = x => x === undefined || x === "" ? "leer" : typeof x === "number" ? (PRIV ? "•••" : x.toLocaleString(LOCALE, {maximumFractionDigits: 8})) : typeof x === "boolean" ? (x ? "ja" : "nein") : typeof x === "string" ? (/^\d{4}-\d{2}-\d{2}$/.test(x) ? fmtDate(x) : x) : "geändert";
  const last = c.path.at(-1), acc = c.path.includes("values") ? DB.accounts.find(a => a.id === last) : null, r = c.rec;
  const what = r ? [r.shop || r.source || r.name || r.label || r.restaurant || r.symbol || (INC_TYPES[r.type]?.label ?? ""), r.date ? fmtDay(r.date) : ""].filter(Boolean).join(" · ") : "";
  const [win, lose, wn, ln] = newer === "mine" ? [c.mine, c.theirs, here, there] : [c.theirs, c.mine, there, here];
  return `<div class="r"><span><b>${esc([MERGE_AREA[c.path[0]] || "Einstellungen", what].filter(Boolean).join(": "))}</b><small>${esc(acc ? acc.name : MERGE_FIELD[last] || (r ? "Angabe" : last))}</small></span><span class="num"><b>${esc(val(win))}</b> (${esc(wn)})<br><s>${esc(val(lose))}</s> (${esc(ln)})</span></div>`;
}
/** Is something being typed right now? Then a state from another device waits – otherwise it would pull the data away underneath. */
let typedOn = null;
document.addEventListener("input", e => { if (e.target.closest?.("#view")) typedOn = route; });
window.addEventListener("hashchange", () => { typedOn = null; });
const editingNow = () => dlg.open || (route === "bewertung" && typedOn === "bewertung") || !!document.activeElement?.closest?.("#view input, #view textarea");
const Sync = {
  KEY: "tracky-sync", seq: 0,
  state: store.get("tracky-sync", null) || {},
  key: null, timer: null, busy: false,
  on() { return !!(this.state.token && this.state.gistId && this.state.keyJwk); },
  persist() { store.set(this.KEY, this.state); },
  async importKey() { if (!this.key && this.state.keyJwk) this.key = await crypto.subtle.importKey("jwk", this.state.keyJwk, {name: "AES-GCM"}, true, ["encrypt", "decrypt"]); return this.key; },
  async derive(pass, saltB64) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({name: "PBKDF2", salt: unb64(saltB64), iterations: 310000, hash: "SHA-256"}, base, {name: "AES-GCM", length: 256}, true, ["encrypt", "decrypt"]);
  },
  /** Fingerprint of a data state – tells "really different" apart from "the same data, uploaded again". */
  async hash(objOrText) {
    const txt = typeof objOrText === "string" ? objOrText : JSON.stringify(objOrText);
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
  },
  /** States this device has uploaded or taken over – if GitHub hands one of them back, nothing new is waiting there. */
  remember(h) { if (!h) return; const k = (this.state.known || []).filter(x => x !== h); k.unshift(h); this.state.known = k.slice(0, 12); this.state.base = h; },
  /** The last state both sides had, kept on this device – only with it can the app tell what was changed or deleted where. */
  baseDb() { return this._db ||= new Promise((res, rej) => { const r = indexedDB.open("tracky-sync-base", 1); r.onupgradeneeded = () => r.result.createObjectStore("base", {keyPath: "id"}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async setBase(txt) {
    const bid = uid() + uid(); this.state.baseId = null; this.baseWant = bid;
    try {
      const db = await this.baseDb();
      await new Promise((res, rej) => { const t = db.transaction("base", "readwrite"); t.objectStore("base").put({id: "base", bid, txt}); t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); });
      if (this.baseWant === bid && this.on()) { this.state.baseId = bid; this.persist(); }
    } catch { /* without it the app asks instead of merging */ }
  },
  async getBase() {
    if (!this.state.baseId) return null;
    try {
      const db = await this.baseDb(), x = await new Promise((res, rej) => { const r = db.transaction("base").objectStore("base").get("base"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      return x && x.bid === this.state.baseId ? JSON.parse(x.txt) : null;
    } catch { return null; }
  },
  async seal(obj) {
    const txt = JSON.stringify(obj), changedAt = this.state.localChangedAt, h = await this.hash(txt);
    const iv = crypto.getRandomValues(new Uint8Array(12)), key = await this.importKey();
    const ct = await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, new TextEncoder().encode(txt));
    this.sealed = h; this.sealedTxt = txt;
    return JSON.stringify({app: "tracky", v: 1, salt: this.state.salt, iv: b64(iv), ct: b64(ct), savedAt: new Date().toISOString(), changedAt, device: deviceName(), dev: devId(), h});
  },
  async open(file, key) {
    const pt = await crypto.subtle.decrypt({name: "AES-GCM", iv: unb64(file.iv)}, key || await this.importKey(), unb64(file.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  },
  async api(path, opts = {}, token) {
    let r; try { r = await fetch("https://api.github.com" + path, {...opts, cache: "no-store", headers: {"Accept": "application/vnd.github+json", "Authorization": "Bearer " + (token || this.state.token), ...(opts.body ? {"Content-Type": "application/json"} : {})}}); }
    catch { throw new Error("Keine Verbindung zu GitHub. Bitte Internetverbindung prüfen."); }
    if (r.status === 401) throw new Error("Der GitHub-Token ist ungültig, abgelaufen oder wurde gelöscht. Erstelle am Laptop einen neuen Token und einen neuen Verbindungscode.");
    if (r.status === 403) throw new Error("GitHub verweigert den Zugriff. Hat der Token das Recht „gist“?");
    if (r.status === 404) throw new Error("Der Sync-Speicher wurde nicht gefunden.");
    if (!r.ok) throw new Error("GitHub antwortet nicht (" + r.status + ").");
    return r.json();
  },
  async readGist(id, token) {
    const g = await this.api("/gists/" + id, {}, token), f = g.files?.["tracky.json"];
    if (!f) throw new Error("In diesem Gist liegen keine Tracky-Daten.");
    const content = f.truncated ? await (await fetch(f.raw_url, {cache: "no-store"})).text() : f.content;
    return {file: JSON.parse(content), updatedAt: g.updated_at};
  },
  status(kind, text) {
    const row = $("#st-sync-row"); if (!row) return;
    row.hidden = !this.on() && !text;
    $("#st-sync-dot").className = "dot " + (kind || "");
    $("#st-sync").textContent = text || "";
    $("#sync-state") && (($("#sync-state").innerHTML = text ? `<span class="dot ${kind || ""}" style="display:inline-block;margin:0 6px 1px 0"></span>${esc(text)}` : ""));
  },
  showOk() { this.status("ok", "Synchronisiert " + (this.state.lastSyncAt ? new Date(this.state.lastSyncAt).toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"}) : "")); },
  /** First device: create the gist with the current data. */
  async create(token, pass) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await this.derive(pass, salt);
    this.key = key; this.state = {token, salt, keyJwk: await crypto.subtle.exportKey("jwk", key)};
    const g = await this.api("/gists", {method: "POST", body: JSON.stringify({description: "Tracky – verschlüsselte Daten (nicht löschen)", public: false, files: {"tracky.json": {content: await this.seal(DB)}}})}, token);
    Object.assign(this.state, {gistId: g.id, lastRemote: g.updated_at, lastSyncAt: new Date().toISOString(), dirty: false}); this.remember(this.sealed);
    this.persist(); await this.setBase(this.sealedTxt); this.showOk();
  },
  /** Further device: connect to an existing gist. Returns the remote data so the caller can decide. */
  async connect(token, gistId, pass) {
    const {file, updatedAt} = await this.readGist(gistId, token);
    const key = await this.derive(pass, file.salt);
    let data; try { data = await this.open(file, key); } catch { throw new Error("Das Passwort passt nicht zu diesen Daten."); }
    this.key = key; this.state = {token, gistId, salt: file.salt, keyJwk: await crypto.subtle.exportKey("jwk", key), lastRemote: updatedAt, dirty: false};
    this.persist();
    return {data, file};
  },
  disconnect() { this.state = {}; this.key = null; store.set(this.KEY, null); this.status("", ""); },
  changed() { if (!this.on()) return; this.seq++; this.state.dirty = true; this.state.localChangedAt = new Date().toISOString(); this.persist(); this.status("", "Änderungen werden synchronisiert …"); clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 2500); },
  async push(force) {
    if (!this.on()) return;
    if (this.busy) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); return; }
    this.busy = true;
    try {
      if (!force) {
        const g = await this.api("/gists/" + this.state.gistId);
        if (g.updated_at !== this.state.lastRemote) { this.busy = false; return this.pull(true); }
      }
      const seq = this.seq;
      const g = await this.api("/gists/" + this.state.gistId, {method: "PATCH", body: JSON.stringify({files: {"tracky.json": {content: await this.seal(DB)}}})});
      Object.assign(this.state, {lastRemote: g.updated_at, lastSyncAt: new Date().toISOString(), dirty: this.seq !== seq}); this.remember(this.sealed); this.persist(); await this.setBase(this.sealedTxt);
      if (this.state.dirty) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); }   // changed again while uploading
      else this.showOk();
      setStoreStatus();
    } catch (e) { this.status("warn", "Sync fehlgeschlagen: " + e.message); }
    this.busy = false;
  },
  async pull(fromPush) {
    if (!this.on() || this.busy) return; this.busy = true;
    try {
      const {file, updatedAt} = await this.readGist(this.state.gistId), last = this.state.lastRemote;
      /* Same version – or an older one: right after an upload GitHub sometimes still serves the previous copy for a
         moment. That used to look like a change from "another device" and asked which state to keep, both with the same time. */
      const stale = last && Date.parse(updatedAt) < Date.parse(last);
      if (updatedAt === last || stale) { this.busy = false; if (this.state.dirty) return this.push(stale); if (!this.state.baseId) await this.setBase(JSON.stringify(DB)); this.showOk(); return; }
      const data = await this.open(file), theirs = file.h || await this.hash(data);
      const seq = this.seq, mine = this.state.dirty ? await this.hash(DB) : null, base = await this.getBase();
      if ((this.state.known || []).includes(theirs) || mine === theirs) {
        // nothing new over there: it is a state this device already has (its own upload, or the very same data)
        this.state.lastRemote = updatedAt; if (mine === theirs) this.state.dirty = false; this.persist(); this.busy = false;
        if (this.state.dirty) return this.push(true);
        this.state.lastSyncAt = new Date().toISOString(); this.persist(); this.showOk(); return;
      }
      if (editingNow() || this.seq !== seq) {   // not while something is being entered: try again shortly
        this.busy = false; this.status("", `Neuer Stand von ${file.device || "anderem Gerät"} wartet …`);
        clearTimeout(this.timer); this.timer = setTimeout(() => this.pull(), 4000); return;
      }
      if (this.state.dirty && mine !== this.state.base) {
        this.busy = false;
        return base ? this.merge(base, data, file, updatedAt, theirs) : this.conflict(data, file, updatedAt, theirs);
      }
      // only the other device changed something (a save here without any real change does not count)
      this.apply(data, updatedAt, theirs);
      toast(`Neuer Stand von ${file.device || "einem anderen Gerät"} übernommen`);
    } catch (e) { this.status("warn", "Sync fehlgeschlagen: " + e.message); }
    this.busy = false;
  },
  apply(data, updatedAt, theirs) {
    RP.save("Vor dem Übernehmen vom anderen Gerät");
    applyingRemote = true;
    DB = data; migrate(); TOT_CACHE = new WeakMap(); const txt = JSON.stringify(DB); try { localStorage.setItem(LS_KEY, txt); } catch {}
    applyingRemote = false;
    Object.assign(this.state, {lastRemote: updatedAt, lastSyncAt: new Date().toISOString(), dirty: false}); this.remember(theirs);
    this.hash(txt).then(h => { this.remember(h); this.persist(); });
    this.setBase(txt);
    this.persist(); this.showOk();
    if (!dlg.open) go();
  },
  /** Which side was changed last? (Files from before v78 only know when they were uploaded.) */
  newer(file) { return (Date.parse(this.state.localChangedAt) || 0) >= (Date.parse(file.changedAt || file.savedAt) || 0) ? "mine" : "theirs"; },
  otherName(file) { return file.device ? (file.device === deviceName() ? "Anderes " + file.device : file.device) : "Anderes Gerät"; },
  /** Both devices changed something: join it, without asking. The state before is kept as a restore point. */
  merge(base, data, file, updatedAt, theirs) {
    RP.save("Vor dem Zusammenführen");
    const newer = this.newer(file), here = "dieses Gerät", there = this.otherName(file), own = DB;
    DB = data; migrate(); data = DB; DB = own;           // bring an older file to the current shape first
    const M = mergeStates(base || undefined, own, data, newer), same = eqv(M.data, data);
    DB = M.data; migrate(); TOT_CACHE = new WeakMap(); try { localStorage.setItem(LS_KEY, JSON.stringify(DB)); } catch {}
    Object.assign(this.state, {lastRemote: updatedAt, dirty: !same}); this.remember(theirs); this.persist();
    go(true);
    const n = M.conflicts.length, txt = `Mit ${there} zusammengeführt${M.doubles ? ` · ${M.doubles} doppelte${M.doubles === 1 ? "r Eintrag" : " Einträge"} nur einmal übernommen` : ""}`;
    toast(n ? `${txt} · ${n}× galt die neuere Angabe` : txt, n ? {action: {label: "Ansehen", fn: () => openDlg(`<div class="dlg-h"><h2>Auf beiden Geräten geändert</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><p class="sub" style="margin:0">Hier zählt jetzt die Angabe vom zuletzt geänderten Gerät. Die ersetzte ist durchgestrichen. Alles andere wurde von beiden Geräten übernommen.</p>
        <div class="struct sync-cf">${M.conflicts.slice(0, 40).map(c => mergeRow(c, newer, here, there)).join("")}</div>
        <p class="hint" style="margin:0">Der Stand davor liegt unter „Daten & Einstellungen“ bei den Wiederherstellungspunkten.</p></div>`)}} : {});
    // the other device's state is now the last common one; what came from here still has to be uploaded
    return this.setBase(JSON.stringify(data)).then(() => { if (this.state.dirty) return this.push(); this.state.lastSyncAt = new Date().toISOString(); this.persist(); this.showOk(); });
  },
  /** Only when the last common state is missing: ask, with the newer side clearly marked. */
  conflict(data, file, updatedAt, theirs) {
    const newer = this.newer(file), a = this.state.localChangedAt, b = file.changedAt || file.savedAt, there = this.otherName(file);
    const when = d => { if (!d) return "Zeitpunkt unbekannt"; const x = new Date(d), t = x.toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit", second: "2-digit"}), day = x.toDateString();
      return `${day === new Date().toDateString() ? "heute" : day === new Date(Date.now() - 864e5).toDateString() ? "gestern" : fmtDate(isoD(x))}, ${t}`; };
    const sum = d => { const S = d.snapshots || [], L = S[S.length - 1]; return [`${S.length} Bewertungen${L ? ` (letzte ${fmtDate(L.date)})` : ""}`, `${(d.income?.entries?.length || 0) + (d.income?.orders?.length || 0)} Einkommen`, d.sport?.sessions?.length ? `${d.sport.sessions.length} Sport` : "", d.giftcards?.length ? `${d.giftcards.length} Gutscheine` : ""].filter(Boolean).join(" · "); };
    const card = (side, name, d, t) => `<div class="sync-st ${newer === side ? "new" : ""}"><div class="split"><b>${esc(name)}</b><span class="chip ${newer === side ? "pos" : ""}">${newer === side ? "✓ Neuer" : "Älter"}</span></div><span>Zuletzt geändert: <b>${when(t)}</b></span><small>${esc(sum(d))}</small></div>`;
    openDlg(`<div class="dlg-h"><h2>Auf zwei Geräten geändert</h2></div>
      <div class="dlg-b"><p class="sub" style="margin:0">Am besten führst du beide zusammen, dann geht kein Eintrag verloren. Hast du zuletzt etwas gelöscht, kann es dabei wieder auftauchen.</p>
        ${card("mine", `Dieses Gerät (${deviceName()})`, DB, a)}${card("theirs", there, data, b)}
        <button class="btn primary" type="button" data-merge>Beide zusammenführen</button>
        <div class="sync-only"><button class="btn sm" type="button" data-local>Nur dieses Gerät${newer === "mine" ? " (neuer)" : ""}</button><button class="btn sm" type="button" data-remote>Nur ${esc(there)}${newer === "theirs" ? " (neuer)" : ""}</button></div>
        <p class="hint" style="margin:0">Danach führt Tracky Änderungen von selbst zusammen. Dein jetziger Stand wird vorher gesichert.</p></div>`);
    $("[data-merge]", dlg).onclick = () => { dlg.close(); this.merge(null, data, file, updatedAt, theirs); };
    $("[data-remote]", dlg).onclick = () => { dlg.close(); this.apply(data, updatedAt, theirs); toast("Anderer Stand übernommen"); };
    $("[data-local]", dlg).onclick = () => { dlg.close(); RP.save("Vor dem Abgleich"); this.state.lastRemote = updatedAt; this.persist(); this.push(true); toast("Dieser Stand wird hochgeladen"); };
  },
  pairCode() { return "TRACKY1:" + btoa(JSON.stringify({g: this.state.gistId, t: this.state.token})); },
  parseCode(code) {
    const clean = String(code || "").replace(/[\s\u200B-\u200D\uFEFF]+/g, "");
    const m = clean.match(/TRACKY1[:：]([A-Za-z0-9+/=_-]+)/i);
    if (!m) throw new Error("Das ist kein Tracky-Verbindungscode. Er beginnt mit TRACKY1:");
    let b = m[1].replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
    let o; try { o = JSON.parse(atob(b)); } catch { throw new Error("Der Verbindungscode ist beschädigt. Bitte noch einmal vollständig kopieren."); }
    if (!o.g || !o.t) throw new Error("Der Verbindungscode ist unvollständig.");
    return o;
  },
};

/* ================= App lock (Face ID / Touch ID / Windows Hello via WebAuthn, PIN as fallback) =================
   A local gate in front of the app: the device's platform authenticator confirms it is you.
   The data itself stays as it is on the device; the lock keeps people out who pick up the unlocked phone. */
const Lock = {
  KEY: "tracky-lock",
  get cfg() { return store.get(this.KEY, null); },
  set cfg(v) { store.set(this.KEY, v); },
  on() { const c = this.cfg; return !!(c && (c.credId || c.pinHash)); },
  async supported() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } },
  async pinHash(pin, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
    return b64(await crypto.subtle.deriveBits({name: "PBKDF2", salt: unb64(salt), iterations: 200000, hash: "SHA-256"}, base, 256));
  },
  /** Websites may use Face ID / Touch ID only through a passkey (WebAuthn). It is named so it is easy to recognise in the Passwords app. */
  async createPasskey() {
    const cred = await navigator.credentials.create({publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: {name: "Tracky App-Sperre"},
      user: {id: crypto.getRandomValues(new Uint8Array(16)), name: "Tracky App-Sperre", displayName: "Tracky App-Sperre"},
      pubKeyCredParams: [{type: "public-key", alg: -7}, {type: "public-key", alg: -257}],
      authenticatorSelection: {authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged"}, timeout: 60000}});
    return b64(cred.rawId);
  },
  async enable(pin, after, useBio = true) {
    const credId = useBio && await this.supported() ? await this.createPasskey() : null;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    this.cfg = {credId, salt, pinHash: await this.pinHash(pin, salt), pinLen: pin.length, after};
  },
  disable() { this.cfg = null; },
  show(auto = false) {
    if (!this.on()) return;
    dlg.closeNow();   // no farewell animation: the lock covers everything at once
    const c = this.cfg, el = $("#lock"); this.gen = (this.gen || 0) + 1;
    plusMenu(false); el.hidden = false; document.body.classList.add("locked");
    $("#lock-bio").hidden = !c.credId; $("#lock-bio").innerHTML = `${I.lockIc} ${/Mac|iPhone|iPad/.test(navigator.userAgent) ? (/iPhone|iPad/.test(navigator.userAgent) ? "Mit Face ID entsperren" : "Mit Touch ID entsperren") : "Entsperren"}`;
    $("#lock-pinf").hidden = !!c.credId; $("#lock-usepin").hidden = !c.credId; $("#lock-msg").textContent = "";
    $("#lock-pin").value = ""; this.dots(); $("#lock-pinf").classList.toggle("auto", !!c.pinLen);
    // keyboard users type right away; on touch screens the keypad replaces the system keyboard
    if (!c.credId && !("ontouchstart" in window)) setTimeout(() => { if (this.isShown()) $("#lock-pin").focus({preventScroll: true}); }, 250);
    else if (auto && c.credId) this.bio(true);   // never ask the system for a passkey without one – that showed a „Mit Passkey anmelden“ sheet on every start
  },
  hide() { $("#lock").hidden = true; document.body.classList.remove("locked"); this.unlockedAt = Date.now(); store.set("tracky-unlocked-at", Date.now()); hideAmountsOnOpen(); },
  isShown() { return !$("#lock").hidden; },
  dots() { const n = $("#lock-pin").value.length, len = this.cfg?.pinLen || Math.max(4, n), d = $("#lock-dots");
    if (d.children.length !== len) d.innerHTML = "<i></i>".repeat(len);
    [...d.children].forEach((x, i) => x.classList.toggle("on", i < n)); },
  /** Typed or tapped digit: with a known length the PIN is checked as soon as it is complete. */
  async typed() {
    const v = $("#lock-pin").value.replace(/\D/g, "").slice(0, 8); $("#lock-pin").value = v; this.dots();
    const len = this.cfg?.pinLen; if (len && v.length === len) await this.pin(v);
  },
  async bio(auto = false) {
    const c = this.cfg, msg = $("#lock-msg");
    if (!c?.credId) { $("#lock-pinf").hidden = false; $("#lock-usepin").hidden = true; return; }
    if (this.busy) return; this.busy = true;
    try {
      await navigator.credentials.get({publicKey: {challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{type: "public-key", id: unb64(c.credId)}], userVerification: "required", timeout: 60000}});
      this.hide();
    } catch (e) {
      /* An automatic attempt may be refused by the browser (no tap yet) – then the button simply stays. */
      if (!auto) msg.textContent = e?.name === "NotAllowedError" ? "Abgebrochen. Nochmal versuchen oder PIN verwenden." : "Entsperren nicht möglich. Bitte PIN verwenden.";
    } finally { this.busy = false; }
  },
  async pin(pin) {
    const c = this.cfg, gen = this.gen, ok = await this.pinHash(pin, c.salt) === c.pinHash;
    if (gen !== this.gen || !this.isShown()) return false;   // a check from before the last lock must not open it again
    if (ok) { if (!c.pinLen) { c.pinLen = pin.length; this.cfg = c; } this.hide(); return true; }
    $("#lock-msg").textContent = "Falsche PIN."; $("#lock-pin").value = ""; this.dots();
    const d = $("#lock-dots"); d.classList.remove("bad"); void d.offsetWidth; d.classList.add("bad"); navigator.vibrate?.(80);
    $("#lock-pin").focus({preventScroll: true}); return false;
  },
  init() {
    if (!store.get("lock-pinonly-v1", false)) { const c = this.cfg; if (c?.credId && c.pinHash) { c.credId = null; this.cfg = c; } store.set("lock-pinonly-v1", true); }
    $("#lock-bio").onclick = () => this.bio();
    $("#lock-usepin").onclick = () => { $("#lock-pinf").hidden = false; $("#lock-usepin").hidden = true; if (!("ontouchstart" in window)) $("#lock-pin").focus(); };
    $("#lock-pinf").onsubmit = e => { e.preventDefault(); this.pin($("#lock-pin").value); };
    $("#lock-pin").addEventListener("input", () => this.typed());
    $$("#lock-pinf [data-k]").forEach(b => b.onclick = () => { const i = $("#lock-pin"); i.value = b.dataset.k === "del" ? i.value.slice(0, -1) : i.value + b.dataset.k; this.typed(); });
    let hiddenAt = null;
    /* The Face ID / passkey sheet itself sends the page to the background for a moment – that must not lock again
       (it caused an endless loop). So: ignore while the check runs, while the lock is showing, and shortly after unlocking. */
    document.addEventListener("visibilitychange", () => {
      if (!this.on()) return;
      if (document.visibilityState === "hidden") { hiddenAt = this.busy || this.isShown() || Date.now() - (this.unlockedAt || 0) < 4000 ? null : Date.now(); return; }
      if (this.busy || this.isShown()) return;
      if (hiddenAt && Date.now() - hiddenAt > Math.max(this.cfg.after ?? 60, 3) * 1000) this.show(true);
      hiddenAt = null;
    });
    if (this.on()) this.show(true); else $("#lock").hidden = true;
  },
};

/* ================= Domain ================= */
const catIdx = key => Math.max(0, DB.categories.findIndex(c => c.key === key));
const CAT_META = {liquiditaet: "wallet", wertpapiere: "chartCombined", edelmetalle: "coins", krypto: "bitcoin", guthaben: "gift", bargeld: "banknote", sachwerte: "package", kredite: "creditCard"};
/** Every category keeps one colour and one icon everywhere (charts, legends, tables). */
const catColor = key => CAT_META[key] ? `var(--cat-${key})` : `var(--c${Math.min(catIdx(key) + 1, 9)})`;
const catIcon = key => I[CAT_META[key]] || I.layers;
const catChip = (key, size = "") => `<span class="cat-ic ${size}" style="--cc:${catColor(key)}" aria-hidden="true">${catIcon(key)}</span>`;
/* Display order for the donut, chosen so neighbouring colours stay distinguishable (incl. colour-vision deficiency). */
const DONUT_ORDER = ["wertpapiere", "liquiditaet", "edelmetalle", "guthaben", "krypto", "sachwerte", "bargeld", "kredite"];
const catLabel = key => DB.categories.find(c => c.key === key)?.label || key;
const accById = id => DB.accounts.find(a => a.id === id);
const latest = () => DB.snapshots.at(-1);
const total = s => s ? Object.values(s.values).reduce((a, b) => a + (+b || 0), 0) : 0;
let TOT_CACHE = new WeakMap();
function catTotals(s) {
  if (s && TOT_CACHE.has(s)) return TOT_CACHE.get(s);
  const out = Object.fromEntries(DB.categories.map(c => [c.key, 0]));
  if (!s) return out;
  TOT_CACHE.set(s, out);
  for (const [id, v] of Object.entries(s.values)) { const a = accById(id); if (a) out[a.cat] = (out[a.cat] || 0) + (+v || 0); }
  return out;
}
const assetsLiab = s => { let a = 0, l = 0; Object.values(s?.values || {}).forEach(v => v >= 0 ? a += v : l += v); return {a, l}; };
/** Automatic = the value comes from positions with live prices. a.manual keeps an account hand-maintained even with positions. */
const isLive = a => !!(a && !a.manual && a.holdings && a.holdings.length > 0);
/** Last valuation on or before a date. */
const snapAtOrBefore = iso => [...DB.snapshots].reverse().find(s => s.date <= iso);
const monthsBetween = (a, b) => (parseD(b) - parseD(a)) / (365.25 / 12 * 864e5);
function growthStats() {
  const S = DB.snapshots; if (S.length < 2) return null;
  const f = S[0], l = S.at(-1), m = monthsBetween(f.date, l.date), tf = total(f), tl = total(l);
  return {perMonth: (tl - tf) / m, cagr: tf > 0 ? Math.pow(tl / tf, 12 / m) - 1 : NaN, months: m};
}
const ath = () => DB.snapshots.reduce((m, s) => total(s) > m.v ? {v: total(s), d: s.date} : m, {v: -Infinity, d: null});

/* ================= Logos ================= */
/* Widely known providers; your own accounts carry their website in the data file (field "domain"). */
const KNOWN_DOMAINS = {
  "trade republic": "traderepublic.com", "flatex": "flatex.at", "flatexdegiro": "flatex.at", "degiro": "degiro.com", "scalable capital": "scalable.capital",
  "robinhood": "robinhood.com", "etoro": "etoro.com", "comdirect": "comdirect.de", "consorsbank": "consorsbank.de", "ing": "ing.de", "dkb": "dkb.de", "n26": "n26.com",
  "erste bank": "erstebank.at", "sparkasse": "sparkasse.at", "george": "george.sparkasse.at", "raiffeisen": "raiffeisen.at", "bank austria": "bankaustria.at", "bawag": "bawag.at",
  "easybank": "easybank.at", "dadat": "dad.at", "hello bank": "hellobank.at", "santander": "santander.at", "revolut": "revolut.com", "wise": "wise.com", "paypal": "paypal.com",
  "vivid": "vivid.money", "bitpanda": "bitpanda.com", "binance": "binance.com", "coinbase": "coinbase.com", "kraken": "kraken.com", "okx": "okx.com", "bybit": "bybit.com",
  "kucoin": "kucoin.com", "crypto.com": "crypto.com", "bitfinex": "bitfinex.com", "mexc": "mexc.com", "metamask": "metamask.io", "trust wallet": "trustwallet.com",
  "ledger": "ledger.com", "plutus": "plutus.it", "curve": "curve.com", "advanzia": "advanzia.com", "paylife": "paylife.at", "tf bank": "tfbank.at", "tfbank": "tfbank.at",
  "amazon": "amazon.de", "paysafecard": "paysafecard.com", "ether.fi": "ether.fi", "nexo": "nexo.com", "wirkaufens": "wirkaufens.at", "willhaben": "willhaben.at", "lieferando": "lieferando.at",
  "wirex": "wirexapp.com", "wpay": "wpay.io", "wirex pay": "wpay.io", "minipay": "minipay.opera.com", "ebay": "ebay.at", "kleinanzeigen": "kleinanzeigen.de", "vinted": "vinted.at",
};
const favicon = d => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=64`;
/** A name matches where a word starts – short names only as a whole word: "On Running" must not hit "ing",
    "Sparkasse" not "spar"; "Raiffeisenbank" still finds "raiffeisen". */
const hasWord = (text, k) => { const t = norm(text), w = norm(k), L = /[\p{L}\p{N}]/u; let i = t.indexOf(w);
  while (i >= 0) { if (!L.test(t[i - 1] || "") && (w.length > 4 || !L.test(t[i + w.length] || ""))) return true; i = t.indexOf(w, i + 1); }
  return false; };
const byLongest = M => Object.keys(M).sort((a, b) => b.length - a.length);
function guessDomain(name) {
  const hit = byLongest(KNOWN_DOMAINS).find(k => hasWord(name, k));
  return hit ? KNOWN_DOMAINS[hit] : "";
}
const initials = n => { const w = String(n || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/); return ((w[0]?.[0] || "?") + (w[1]?.[0] || w[0]?.[1] || "")).toUpperCase(); };

const METAL_COLORS = {XAU: ["#f5d27a", "#b8860b"], XAG: ["#e6e8eb", "#8a9099"], XPT: ["#dfe3e8", "#6f7a86"], XPD: ["#e9e4dc", "#7d7366"]};
/** Bullion forms for the picture of a precious-metal position. */
const COINS = {"": {name: "Münze (allgemein)"}, phil: {name: "Wiener Philharmoniker", t: "PH"}, krug: {name: "Krügerrand", t: "KR"}, maple: {name: "Maple Leaf", t: "ML"}, kang: {name: "Känguru / Nugget", t: "KÄ"},
  eagle: {name: "American Eagle", t: "AE"}, buff: {name: "American Buffalo", t: "AB"}, brit: {name: "Britannia", t: "BR"}, panda: {name: "Panda", t: "PA"}, bar: {name: "Barren"}};
const METAL_SYM = {XAU: "Au", XAG: "Ag", XPT: "Pt", XPD: "Pd"};
/** Embossed coin (reeded rim, inner ring, emblem) or a bar, in the colour of the metal. */
const metalIcon = (sym, coin = "") => {
  const [a, b] = METAL_COLORS[sym] || METAL_COLORS.XAU, id = "mg-" + (METAL_COLORS[sym] ? sym : "XAU");
  const grad = `<defs><radialGradient id="${id}" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="#fffaf0"/><stop offset=".42" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>`;
  if (coin === "bar") return `<svg viewBox="0 0 32 32">${grad}<path d="M6 22 9.5 10h13L26 22z" fill="url(#${id})" stroke="${b}" stroke-width="1" stroke-linejoin="round"/><path d="M9.5 10 6 22h20" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/><text x="16" y="18.6" font-size="5.2" font-weight="700" text-anchor="middle" fill="${b}" font-family="Georgia,serif">999.9</text></svg>`;
  const t = COINS[coin]?.t || METAL_SYM[sym] || "Au";
  return `<svg viewBox="0 0 32 32">${grad}<circle cx="16" cy="16" r="15" fill="url(#${id})" stroke="${b}" stroke-width="1"/><circle cx="16" cy="16" r="13.1" fill="none" stroke="${b}" stroke-width="1.7" stroke-dasharray=".7 .8" opacity=".5"/><circle cx="16" cy="16" r="10.6" fill="none" stroke="${b}" stroke-width=".7" opacity=".7"/><path d="M8.5 11.5a9 9 0 0 1 7-5" stroke="#fff" stroke-opacity=".7" stroke-width="1.2" fill="none" stroke-linecap="round"/><text x="16" y="19.6" font-size="${t.length > 2 ? 7 : 9}" font-weight="700" text-anchor="middle" fill="${b}" font-family="Georgia,'Times New Roman',serif" letter-spacing=".3">${t}</text></svg>`;
};
const CHAIN_LOGOS = {btc: "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png", eth: "https://coin-images.coingecko.com/coins/images/279/large/ethereum.png", sol: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png", algo: "https://coin-images.coingecko.com/coins/images/4380/large/download.png"};
const logoBox = (src, label, size = "", round = false) => `<span class="logo ${size} ${round ? "round" : ""}" aria-hidden="true">${esc(initials(label))}${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">` : ""}</span>`;
function accLogo(a, size = "") {
  if (!a) return logoBox("", "?", size);
  const coinLogo = a.holdings?.length === 1 && a.holdings[0].type === "crypto" ? (a.holdings[0].logo || QUOTES[hKey(a.holdings[0])]?.logo) : a.coinLogo;
  if (a.cat === "krypto" && coinLogo) return logoBox(coinLogo, a.name, size, true);
  const metal = a.holdings?.find(h => h.type === "metal");
  if (metal?.coin && !a.domain) return `<span class="logo metal ${size} ${metal.coin === "bar" ? "" : "round"}" aria-hidden="true">${metalIcon(metal.symbol, metal.coin)}</span>`;
  const d = a.domain || guessDomain(a.provider) || guessDomain(a.name);
  if (d) return logoBox(favicon(d), a.provider || a.name, size);
  if (metal || a.cat === "edelmetalle") return `<span class="logo metal ${size} ${metal?.coin === "bar" ? "" : "round"}" aria-hidden="true">${metalIcon(metal?.symbol || "XAU", metal?.coin)}</span>`;
  if (["bargeld", "guthaben", "sachwerte"].includes(a.cat)) return `<span class="logo ${size}" aria-hidden="true" style="color:${catColor(a.cat)}">${catIcon(a.cat)}</span>`;
  return logoBox("", a.provider || a.name, size);
}
function provLogo(name, size = "") { const a = DB.accounts.find(x => (x.provider || x.name) === name && x.domain) || DB.accounts.find(x => (x.provider || x.name) === name); return accLogo(a || {name, provider: name}, size); }
/** Company websites for logos, by ISIN (shares) – ETFs/ETCs use the issuer. */
const ISIN_DOMAIN = {
  US0378331005: "apple.com", US5949181045: "microsoft.com", US0231351067: "amazon.com", US02079K3059: "abc.xyz", US02079K1079: "abc.xyz", US30303M1027: "meta.com", US67066G1040: "nvidia.com",
  US09290D1019: "blackrock.com", US1912161007: "coca-colacompany.com", US5801351017: "mcdonalds.com", US6541061031: "nike.com", US0258161092: "americanexpress.com",
  US57636Q1040: "mastercard.com", US92826C8394: "visa.com", US40434L1052: "hp.com", US8740391003: "tsmc.com", US6153691059: "moodys.com", US34959E1091: "fortinet.com", US8740541094: "take2games.com",
  US88160R1014: "tesla.com", US64110L1061: "netflix.com", US4781601046: "jnj.com", US7427181091: "pg.com", US2546871060: "disney.com", US46625H1005: "jpmorganchase.com",
  DE0008404005: "allianz.com", DE0008430026: "munichre.com", DE0007030009: "rheinmetall.com", DE0008232125: "lufthansagroup.com", DE0007164600: "sap.com", DE0007236101: "siemens.com", DE0005557508: "telekom.com",
  DE0007100000: "mercedes-benz.com", DE0005190003: "bmwgroup.com", DE0007664039: "volkswagen-group.com", DE0008469008: "deutsche-boerse.com", DE000BASF111: "basf.com",
  AT0000818802: "doco.com", AT0000652011: "erstegroup.com", AT0000743059: "omv.com", AT0000937503: "voestalpine.com", AT0000606306: "rbinternational.com", AT0000831706: "wienerberger.com", AT0000720008: "a1.group", AT0000746409: "verbund.com",
  GB00BVZK7T90: "unilever.com", NL0015002MS2: "magnumicecream.com", NL0009805522: "nebius.com", NL0015001W49: "pluxeegroup.com", NL0010273215: "asml.com", FR0000120321: "loreal.com", FR0000121972: "se.com",
  FR0000121014: "lvmh.com", CH0038863350: "nestle.com", DK0062498333: "novonordisk.com", JP3304200003: "komatsu.jp", CNE100000296: "byd.com", HK0992009065: "lenovo.com", KYG9830T1067: "mi.com", KYG875721634: "tencent.com",
};
const ETF_ISSUERS = [["ishares", "ishares.com"], ["xtrackers", "xtrackers.com"], ["vanguard", "vanguard.com"], ["spdr", "ssga.com"], ["vaneck", "vaneck.com"], ["amundi", "amundi.com"], ["lyxor", "amundi.com"],
  ["invesco", "invesco.com"], ["wisdomtree", "wisdomtree.eu"], ["hanetf", "hanetf.com"], ["global x", "globalxetfs.eu"], ["franklin", "franklintempleton.com"], ["ubs", "ubs.com"], ["deka", "deka.de"], ["21shares", "21shares.com"]];
function secDomain(h) {
  if (h.domain) return h.domain;
  const isin = h.isin || (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(h.symbol || "") ? h.symbol : "");
  if (ISIN_DOMAIN[isin]) return ISIN_DOMAIN[isin];
  const n = norm(h.name), e = ETF_ISSUERS.find(([k]) => n.includes(k));
  return e ? e[1] : "";
}
function holdingLogo(h, size = "") {
  if (h.type === "cash") return `<span class="logo ${size}" aria-hidden="true" style="color:${h.neg ? "var(--neg)" : "var(--ink-2)"}">${h.neg ? I.creditCard : I.banknote}</span>`;
  if (h.type === "metal") return `<span class="logo metal ${size} ${h.coin === "bar" ? "" : "round"}" aria-hidden="true">${metalIcon(h.symbol, h.coin)}</span>`;
  if (h.type === "wallet") return logoBox(CHAIN_LOGOS[h.chain], h.chain, size, true);
  if (h.type === "crypto") return logoBox(h.logo || QUOTES["crypto:" + h.symbol]?.logo, h.name || h.symbol, size, true);
  const d = secDomain(h);
  if (h.logo || d) return logoBox(h.logo || favicon(d), h.name || h.symbol, size);
  const base = /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(h.symbol || "") ? "" : String(h.symbol || "").split(".")[0].replace(/[^A-Z0-9-]/gi, "");
  return logoBox(base ? `https://financialmodelingprep.com/image-stock/${encodeURIComponent(base.toUpperCase())}.png` : "", h.name || h.symbol, size);
}

/* ================= Market data ================= */
/* Prices come from the local server when it runs, otherwise straight from the browser:
   CoinGecko and the blockchain endpoints allow browser calls; Yahoo Finance is reached through public CORS relays. */
const RELAYS = [
  u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u),
  u => "https://api.codetabs.com/v1/proxy/?quest=" + encodeURIComponent(u),
  u => "https://corsproxy.io/?url=" + encodeURIComponent(u),
];
async function getJSON(url, opts = {}, ms = 10000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, {...opts, signal: ctl.signal}); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
/** Yahoo Finance is only reachable through public CORS relays – asked in parallel, first answer wins. Fallback only. */
async function viaRelay(url) {
  try { return await Promise.any(RELAYS.map(r => getJSON(r(url), {}, 7000))); }
  catch { throw new Error("Keine Verbindung"); }
}
async function yahoo(url) {
  if (MODE === "server") throw new Error("server");
  return viaRelay(url);
}
const FX = {};
let fxRates = null;
/** Euro value of one unit of a currency. Coinbase exchange rates (browser-friendly), then Frankfurter, then Yahoo. */
async function fxToEur(ccy) {
  if (!ccy || ccy === "EUR") return 1;
  let f = 1, c = ccy;
  if (ccy === "GBp" || ccy === "GBX") { f = 0.01; c = "GBP"; }
  if (ccy === "ZAc") { f = 0.01; c = "ZAR"; }
  if (ccy === "ILA") { f = 0.01; c = "ILS"; }
  c = c.toUpperCase();
  if (!FX[c]) {
    try {
      fxRates ||= getJSON("https://api.coinbase.com/v2/exchange-rates?currency=EUR", {}, 8000).then(j => j.data.rates).catch(e => { fxRates = null; throw e; });
      const r = await fxRates; if (!(+r[c] > 0)) throw new Error("fx");
      FX[c] = +r[c];
    } catch {
      try { const j = await getJSON(`https://api.frankfurter.dev/v1/latest?from=EUR&to=${c}`, {}, 8000); FX[c] = +j.rates[c]; }
      catch { const j = await yahoo(`https://query1.finance.yahoo.com/v8/finance/chart/EUR${c}=X?range=1d&interval=1d`); FX[c] = j.chart.result[0].meta.regularMarketPrice; }
    }
  }
  return f / FX[c];
}
/* onvista: shares, ETFs, funds, ETCs and precious metals with euro quotes from German exchanges; allows browser calls. */
const OV = "https://api.onvista.de/api/v1";
const OV_KINDS = ["STOCK", "FUND", "DERIVATIVE", "CERTIFICATE", "BOND", "PRECIOUS_METAL"];
const OV_LABEL = {STOCK: "Aktie", FUND: "Fonds / ETF", DERIVATIVE: "ETC / Zertifikat", CERTIFICATE: "Zertifikat", BOND: "Anleihe", PRECIOUS_METAL: "Edelmetall"};
const isIsin = v => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(v || "");
async function ovSearch(q) {
  const j = await getJSON(`${OV}/instruments/query?searchValue=${encodeURIComponent(q)}`, {}, 9000);
  return (j.list || []).filter(x => OV_KINDS.includes(x.entityType) && x.entityValue);
}
async function ovQuote(ref) {
  const d = await getJSON(`${OV}/instruments/${ref.type}/${encodeURIComponent(ref.id)}/snapshot`, {}, 9000);
  const list = (d.quoteList?.list || []).filter(x => x.last != null);
  let q = d.quote?.last != null ? d.quote : null;
  if (!q || q.isoCurrency !== "EUR") q = list.find(x => x.isoCurrency === "EUR") || q || list[0];
  if (!q) throw new Error("Kein Kurs");
  const fx = await fxToEur(q.isoCurrency || "EUR"), prev = q.previousLast;
  return {symbol: d.instrument?.isin || "", name: d.instrument?.name || "", price: q.last, currency: q.isoCurrency || "EUR", priceEur: q.last * fx,
    change: prev ? q.last / prev - 1 : q.performancePct != null ? q.performancePct / 100 : null, time: q.datetimeLast, source: `onvista · ${q.market?.name || "Börse"}`};
}
/** The onvista instrument behind a holding: stored, else by ISIN, else by ticker (EUNL.DE → EUNL, AAPL), else by name. null = not found. */
async function ovResolve(h) {
  if (h.ov?.type && h.ov?.id) return h.ov;
  const base = String(h.symbol || "").split(".")[0].toUpperCase(), word = t => norm(t).split(/[^a-z0-9]+/).filter(Boolean)[0] || "";
  const tries = [[h.isin, "isin"], [isIsin(h.symbol) ? h.symbol : null, "isin"], [/^[A-Z0-9-]{1,12}$/.test(base) ? base : null, "sym"], [h.name, "name"]].filter(([v], i, a) => v && a.findIndex(x => x[0] === v) === i);
  for (const [t, how] of tries) {
    const list = (await ovSearch(t)).filter(x => x.entityType !== "PRECIOUS_METAL" && (x.entityType !== "BOND" || how === "isin"));
    const hit = how === "isin" ? list.find(x => x.isin === t) || list[0]
      : how === "sym" ? list.find(x => (x.symbol || "").toUpperCase() === base) || list.find(x => ["STOCK", "FUND", "DERIVATIVE"].includes(x.entityType))
      : list.find(x => word(x.name) === word(t));
    if (hit) return {type: hit.entityType, id: hit.entityValue, isin: hit.isin || ""};
  }
  return null;
}
async function yahooQuote(sym) {
  if (!sym || isIsin(sym) || /^OV\d+$/.test(sym)) throw new Error("kein Yahoo-Symbol");
  const j = await yahoo(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`);
  const r = j.chart.result[0], m = r.meta;
  const closes = (r.indicators?.quote?.[0]?.close || []).filter(x => x != null);
  const prev = closes.length >= 2 ? closes.at(-2) : m.chartPreviousClose;
  return {symbol: sym, name: m.longName || m.shortName || sym, price: m.regularMarketPrice, currency: m.currency || "EUR",
    priceEur: m.regularMarketPrice * await fxToEur(m.currency), change: prev ? m.regularMarketPrice / prev - 1 : null, time: m.regularMarketTime, source: "Yahoo Finance"};
}
const METALS = {
  XAU: {name: "Gold", yahoo: "GC=F", cg: "pax-gold", ov: "1326189"},
  XAG: {name: "Silber", yahoo: "SI=F", cg: "kinesis-silver", ov: "1288094"},
  XPT: {name: "Platin", yahoo: "PL=F", ov: "1031430"},
  XPD: {name: "Palladium", yahoo: "PA=F", ov: "1031431"},
};
const OZ_G = 31.1034768;
const CHAINS = {
  btc: {name: "Bitcoin", coin: "bitcoin", ticker: "BTC", re: /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/},
  eth: {name: "Ethereum", coin: "ethereum", ticker: "ETH", re: /^0x[a-fA-F0-9]{40}$/},
  sol: {name: "Solana", coin: "solana", ticker: "SOL", re: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/},
  algo: {name: "Algorand", coin: "algorand", ticker: "ALGO", re: /^[A-Z2-7]{58}$/},
};
async function walletBalance(chain, addr) {
  if (chain === "btc") {
    const j = await getJSON(`https://mempool.space/api/address/${encodeURIComponent(addr)}`);
    const c = j.chain_stats, m = j.mempool_stats;
    return (c.funded_txo_sum - c.spent_txo_sum + m.funded_txo_sum - m.spent_txo_sum) / 1e8;
  }
  if (chain === "eth") {
    const j = await getJSON("https://ethereum-rpc.publicnode.com", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [addr, "latest"]})});
    return Number(BigInt(j.result)) / 1e18;
  }
  if (chain === "sol") {
    const j = await getJSON("https://solana-rpc.publicnode.com", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({jsonrpc: "2.0", id: 1, method: "getBalance", params: [addr]})});
    return j.result.value / 1e9;
  }
  if (chain === "algo") {
    const j = await getJSON(`https://mainnet-api.algonode.cloud/v2/accounts/${encodeURIComponent(addr)}`);
    return j.amount / 1e6;
  }
  throw new Error("Unbekannte Blockchain");
}
/** USD → EUR for prices that only exist in USD (DEX pairs). */
let usdEur = null;
async function usdToEur() {
  if (usdEur) return usdEur;
  try { usdEur = await fxToEur("USD"); }
  catch { const j = await getJSON("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=eur"); usdEur = j.tether.eur; }
  return usdEur;
}
/* Crypto fallback when CoinGecko is throttled or does not know the coin: by ticker on Binance, then Coinbase. */
const CG_TICKER = {bitcoin: "BTC", ethereum: "ETH", solana: "SOL", "usd-coin": "USDC", tether: "USDT", ripple: "XRP", cardano: "ADA", dogecoin: "DOGE", polkadot: "DOT", "avalanche-2": "AVAX", chainlink: "LINK", litecoin: "LTC",
  "polygon-ecosystem-token": "POL", "matic-network": "POL", binancecoin: "BNB", tron: "TRX", stellar: "XLM", algorand: "ALGO", cosmos: "ATOM", near: "NEAR", "shiba-inu": "SHIB", uniswap: "UNI", okb: "OKB", "pax-gold": "PAXG",
  "bitcoin-cash": "BCH", "ethereum-classic": "ETC", "hedera-hashgraph": "HBAR", "internet-computer": "ICP", aptos: "APT", sui: "SUI", arbitrum: "ARB", optimism: "OP", pepe: "PEPE", "the-open-network": "TON", "wrapped-bitcoin": "WBTC", dai: "DAI", "euro-coin": "EURC"};
const coinTicker = h => (h.ticker || CG_TICKER[h.symbol] || /\(([A-Za-z0-9]{2,10})\)\s*$/.exec(h.name || "")?.[1] || (/^[A-Za-z0-9]{2,5}$/.test(h.symbol || "") ? h.symbol : "")).toUpperCase();
async function tickerQuote(t) {
  const bv = sym => getJSON(`https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${sym}`, {}, 6000);
  try { const j = await bv(t + "EUR"); if (+j.lastPrice > 0) return {priceEur: +j.lastPrice, price: +j.lastPrice, currency: "EUR", change: +j.priceChangePercent / 100, source: "Binance", time: new Date().toISOString()}; } catch {}
  try { const j = await bv(t + "USDT"); if (+j.lastPrice > 0) return {priceEur: +j.lastPrice * await usdToEur(), price: +j.lastPrice, currency: "USD", change: +j.priceChangePercent / 100, source: "Binance", time: new Date().toISOString()}; } catch {}
  const j = await getJSON(`https://api.coinbase.com/v2/prices/${t}-EUR/spot`, {}, 6000);
  if (!(+j.data?.amount > 0)) throw new Error("Kein Kurs");
  return {priceEur: +j.data.amount, price: +j.data.amount, currency: "EUR", change: null, source: "Coinbase", time: new Date().toISOString()};
}
const CG_CACHE = {}; let cgBlockedUntil = 0;
const isAddr = v => /^0x[a-fA-F0-9]{40}$/.test(v) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
/** Best DEX pair per token address (highest liquidity), from DexScreener. */
async function dexQuotes(addrs) {
  const out = {};
  for (let i = 0; i < addrs.length; i += 30) {
    const chunk = addrs.slice(i, i + 30);
    const j = await getJSON(`https://api.dexscreener.com/latest/dex/tokens/${chunk.join(",")}`);
    const fx = await usdToEur();
    chunk.forEach(a => {
      const pairs = (j.pairs || []).filter(p => p.baseToken?.address?.toLowerCase() === a.toLowerCase() && p.priceUsd);
      if (!pairs.length) return;
      const best = pairs.sort((x, y) => (y.liquidity?.usd || 0) - (x.liquidity?.usd || 0))[0];
      out[a] = {priceEur: +best.priceUsd * fx, price: +best.priceUsd, currency: "USD", change: (best.priceChange?.h24 ?? 0) / 100, name: best.baseToken.name,
        logo: best.info?.imageUrl || "", source: `DexScreener (${best.dexId} · ${best.chainId})`, liquidity: best.liquidity?.usd || 0};
    });
  }
  return out;
}
const hKey = h => h.type === "wallet" ? `wallet:${h.chain}:${h.address}` : h.type === "cash" ? `fx:${h.ccy || "EUR"}` : `${h.type}:${h.symbol}`;
const CCYS = ["EUR", "USD", "GBP", "CHF"];
/** "572,47 USD" for amounts in a foreign currency. */
const cashTxt = h => h.ccy && h.ccy !== "EUR" ? `${fmtN.format(h.qty)} ${h.ccy}` : "";
const MARKET = {
  /** items: holdings ({type, symbol, chain, address}). Returns {quotes: {key: quote}, errors: {key: text}}. */
  async quotes(items, onPart) {
    // every price is handed out the moment it arrives, so the pages fill in step by step
    const quotes = onPart ? new Proxy({}, {set(o, k, v) { o[k] = v; try { onPart(k, v); } catch {} return true; }}) : {}, errors = {}, resolved = {};
    const uniq = new Map(items.filter(h => h.type !== "cash").map(h => [hKey(h), h]));
    // exchange rates for amounts held in a foreign currency
    await Promise.all([...new Set(items.filter(h => h.type === "cash" && h.ccy && h.ccy !== "EUR").map(h => h.ccy))].map(async c => {
      try { quotes["fx:" + c] = {priceEur: await fxToEur(c), price: 1, currency: c, change: null, name: c, source: "Wechselkurs", time: new Date().toISOString()}; } catch {}
    }));
    const stocks = [], metals = [], coins = new Set(), wallets = [], dexes = [], cryptos = [];
    for (const h of uniq.values()) {
      if (h.type === "stock") stocks.push(h);
      else if (h.type === "metal") metals.push(h.symbol);
      else if (h.type === "crypto" && (h.src === "dex" || isAddr(h.symbol))) dexes.push(h.symbol);
      else if (h.type === "crypto") { coins.add(h.symbol); cryptos.push(h); }
      else if (h.type === "wallet") { wallets.push(h); coins.add(CHAINS[h.chain]?.coin); }
    }
    metals.forEach(m => METALS[m]?.cg && coins.add(METALS[m].cg));
    // local server (Yahoo without relays) first, when it runs
    let srv = {};
    if (MODE === "server" && stocks.length) {
      try { const j = await getJSON(`api/quotes?stocks=${encodeURIComponent(stocks.map(h => h.symbol).join(","))}`); Object.entries(j.quotes || {}).forEach(([k, q]) => srv[k.slice(6)] = q); } catch {}
    }
    // shares, ETFs, funds, ETCs: onvista, Yahoo as fallback
    const stockJob = Promise.all(stocks.map(async h => {
      const k = hKey(h);
      if (srv[h.symbol]) { quotes[k] = srv[h.symbol]; return; }
      let why = "Kursquelle gerade nicht erreichbar";
      try {
        const ref = await ovResolve(h);
        if (ref) {
          if (!h.ov) resolved[k] = {ov: {type: ref.type, id: ref.id}, ...(ref.isin && !h.isin ? {isin: ref.isin} : {})};
          quotes[k] = await ovQuote(ref); return;
        }
        why = "Wertpapier nicht gefunden – bitte neu suchen (Name, ISIN oder WKN)";
      } catch {}
      try { quotes[k] = await yahooQuote(h.symbol); } catch { errors[k] = why; }
    }));
    // CoinGecko (cached for a minute; paused after a refusal)
    const cg = {}, now = Date.now();
    let cgFailed = false;
    const ids = [...coins].filter(Boolean);
    ids.forEach(id => { if (CG_CACHE[id] && now - CG_CACHE[id].t < 60000) cg[id] = CG_CACHE[id].q; });
    const need = ids.filter(id => !cg[id]);
    if (need.length && now > cgBlockedUntil) {
      try {
        const j = await getJSON(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=eur&per_page=250&ids=${encodeURIComponent(need.join(","))}`, {}, 9000);
        j.forEach(c => { if (c.current_price != null) { cg[c.id] = {priceEur: c.current_price, change: (c.price_change_percentage_24h ?? 0) / 100, name: c.name, logo: c.image, time: c.last_updated, source: "CoinGecko", currency: "EUR"}; CG_CACHE[c.id] = {t: now, q: cg[c.id]}; } });
      } catch {
        cgFailed = true; cgBlockedUntil = now + 60000;
        if (MODE === "server") { try { const j = await getJSON(`api/quotes?crypto=${encodeURIComponent(need.join(","))}`); Object.entries(j.quotes || {}).forEach(([k, q]) => cg[k.slice(7)] = q); } catch {} }
      }
    } else if (need.length) cgFailed = true;
    // coins CoinGecko did not deliver: by ticker
    await Promise.all(cryptos.map(async h => {
      const k = hKey(h);
      if (cg[h.symbol]) { quotes[k] = cg[h.symbol]; return; }
      const t = coinTicker(h);
      try { if (!t) throw 0; quotes[k] = {...await tickerQuote(t), name: h.name || t}; if (!h.ticker) resolved[k] = {...resolved[k], ticker: t}; }
      catch { errors[k] = cgFailed ? "CoinGecko gerade nicht erreichbar, kein Ersatzkurs gefunden" : "Coin nicht gefunden – bitte neu suchen"; }
    }));
    // precious metals: onvista spot price, then gold/silver tokens, then Yahoo futures
    await Promise.all(metals.map(async m => {
      const def = METALS[m], k = "metal:" + m;
      if (!def) { errors[k] = "Unbekanntes Metall"; return; }
      try { quotes[k] = {...await ovQuote({type: "PRECIOUS_METAL", id: def.ov}), name: def.name, symbol: m}; return; } catch {}
      if (def.cg && cg[def.cg]) { quotes[k] = {...cg[def.cg], name: def.name, symbol: m, source: "CoinGecko (Gold-Token)"}; return; }
      try { quotes[k] = {...await yahooQuote(def.yahoo), name: def.name, symbol: m}; } catch { errors[k] = "Kursquelle gerade nicht erreichbar"; }
    }));
    if (dexes.length) {
      let dq = {};
      try { dq = await dexQuotes([...new Set(dexes)]); } catch {}
      dexes.forEach(a => dq[a] ? quotes["crypto:" + a] = dq[a] : errors["crypto:" + a] = "Kein Handelspaar gefunden");
    }
    await Promise.all(wallets.map(async w => {
      const k = hKey(w), coin = CHAINS[w.chain]?.coin;
      try {
        const bal = await walletBalance(w.chain, w.address);
        const p = cg[coin] || await tickerQuote(CHAINS[w.chain].ticker);
        quotes[k] = {...p, balance: bal, name: CHAINS[w.chain].name};
      } catch (e) { errors[k] = "Wallet nicht abrufbar"; }
    }));
    await stockJob;
    return {quotes, errors, resolved};
  },
  async search(q, type) {
    if (type === "crypto") {
      const [cgR, dxR] = await Promise.allSettled([
        getJSON(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`),
        getJSON(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`),
      ]);
      const cg = cgR.status === "fulfilled" ? (cgR.value.coins || []).slice(0, 8).map(c => ({symbol: c.id, name: c.name, ticker: (c.symbol || "").toUpperCase(), type: "Krypto", exchange: "CoinGecko", logo: c.large || c.thumb, src: "cg"})) : [];
      const seen = new Set(), dx = [];
      (dxR.status === "fulfilled" ? dxR.value.pairs || [] : []).sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0)).forEach(p => {
        const a = p.baseToken?.address; if (!a || seen.has(a.toLowerCase())) return; seen.add(a.toLowerCase());
        if (dx.length < 6) dx.push({symbol: a, name: p.baseToken.name, ticker: p.baseToken.symbol, type: "DEX", exchange: `${p.chainId} · ${p.dexId} · Liquidität ${eur0((p.liquidity?.usd || 0) * (usdEur || 0.92))}`, logo: p.info?.imageUrl || "", src: "dex"});
      });
      const tick = q.trim().toUpperCase();
      if (cgR.status === "rejected" && /^[A-Z0-9]{2,10}$/.test(tick)) cg.push({symbol: tick, name: tick, ticker: tick, type: "Krypto", exchange: "per Kürzel (Binance / Coinbase)", logo: "", src: "cg"});
      if (!cg.length && !dx.length && cgR.status === "rejected" && dxR.status === "rejected") throw new Error("offline");
      return [...cg, ...dx];
    }
    let j;
    if (MODE === "server") { try { return await getJSON(`api/search?kind=stock&q=${encodeURIComponent(q)}`); } catch {} }
    try {
      const list = (await ovSearch(q)).filter(x => x.entityType !== "PRECIOUS_METAL");
      if (list.length) return list.slice(0, 10).map(x => ({symbol: x.isin || "OV" + x.entityValue, name: x.name, ticker: x.symbol || "", type: OV_LABEL[x.entityType] || "", exchange: [x.isin, x.wkn && "WKN " + x.wkn].filter(Boolean).join(" · "), isin: x.isin || "", ov: {type: x.entityType, id: x.entityValue}}));
    } catch {}
    j = await viaRelay(`https://query1.finance.yahoo.com/v1/finance/search?quotesCount=10&newsCount=0&q=${encodeURIComponent(q)}`);
    return (j.quotes || []).filter(x => x.symbol).map(x => ({symbol: x.symbol, name: x.longname || x.shortname || x.symbol, ticker: x.symbol, type: x.quoteType || "", exchange: x.exchDisp || ""}));
  },
};
/** Prefer a euro listing (Xetra, Frankfurt, Wien, Amsterdam, Paris, Mailand) when several listings match an ISIN. */
function pickListing(list) {
  const pref = [".DE", ".F", ".VI", ".AS", ".PA", ".MI", ".SG", ".DU", ".MU", ".BE", ".HM"];
  for (const p of pref) { const x = list.find(r => r.symbol.endsWith(p)); if (x) return x; }
  return list[0];
}

let QUOTES = {}, QERR = {}, quotesAt = null, quoteBusy = null;
/* Platforms (OKX, Trade Republic …) are the providers behind several accounts – one account per category,
   so the allocation stays right while positions are entered per platform. */
const TYPE_CAT = {stock: "wertpapiere", crypto: "krypto", metal: "edelmetalle", wallet: "krypto"};
const platKey = a => norm(a.provider || a.name).replace(/[^a-z0-9]+/g, "");
function platforms(incArchived = false) {
  const m = new Map();
  DB.accounts.filter(a => incArchived || !a.archived).forEach(a => { const k = platKey(a); if (!k) return; if (!m.has(k)) m.set(k, {key: k, name: a.provider || a.name, accs: []}); m.get(k).accs.push(a); });
  return [...m.values()];
}
const platByKey = k => platforms(true).find(p => p.key === k);
const platLogo = (p, size = "") => { const a = p.accs.find(x => x.domain) || p.accs[0]; return accLogo({name: p.name, provider: p.name, domain: a.domain, cat: "liquiditaet", holdings: []}, size); };
/** Platforms worth entering positions for: anything with an investment account or positions. */
const investPlatforms = () => platforms().filter(p => p.accs.some(a => ["wertpapiere", "krypto", "edelmetalle"].includes(a.cat) || a.holdings.length));
const allHoldings = (incArchived = false) => DB.accounts.filter(a => incArchived || !a.archived).flatMap(a => a.holdings.map(h => ({h, a})));
/** Accounts that could be valued live: they carry a suggested coin or wallet in the data file but no positions yet. */
const coinItem = a => a.coin?.wallet ? null : a.coin ? {type: "crypto", symbol: a.coin.id, src: a.coin.src || (isAddr(a.coin.id) ? "dex" : "cg")} : null;
const coinKey = a => { const it = coinItem(a); return it ? hKey(it) : ""; };
const suggestions = () => DB.accounts.filter(a => !a.archived && a.coin && a.cat === "krypto" && !a.holdings.length && !a.manual);
/** Coins priced by ticker (Binance/Coinbase) come without a picture – look it up once on CoinGecko. */
const coinLogoTried = new Set();
async function fillCoinLogos() {
  const todo = allHoldings(true).filter(({h}) => h.type === "crypto" && !h.logo && h.src !== "dex" && !isAddr(h.symbol || "") && !coinLogoTried.has((h.ticker || h.symbol || "").toLowerCase()));
  for (const {h} of todo.slice(0, 6)) {
    const q = (h.ticker || h.symbol || "").toLowerCase(); coinLogoTried.add(q);
    try {
      const j = await getJSON(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(q)}`, {}, 6000);
      const c = (j.coins || []).find(c => c.id === q || (c.symbol || "").toLowerCase() === q || (h.ticker && (c.symbol || "").toLowerCase() === h.ticker.toLowerCase()));
      if (c?.large || c?.thumb) { h.logo = c.large || c.thumb; save(false, true); onQuotes(); }
    } catch { break; }
  }
}
async function refreshQuotes(silent) {
  const items = [...allHoldings().map(x => x.h), ...suggestions().map(coinItem).filter(Boolean)];
  if (!items.length) { setLiveStatus(); return; }
  if (quoteBusy) return quoteBusy.then(() => refreshQuotes(silent)); // positions added meanwhile get their price right after
  setLiveStatus("busy"); $$("[data-refresh]").forEach(b => b.classList.add("spin"));
  quoteBusy = (async () => {
    try {
      let partT = null;
      const j = await MARKET.quotes(items, (k, q) => { QUOTES[k] = q; if (!partT) partT = setTimeout(() => { partT = null; if (quoteBusy) onQuotes(); }, 250); });
      clearTimeout(partT);
      Object.assign(QUOTES, j.quotes); QERR = j.errors;
      const res = Object.entries(j.resolved || {});
      if (res.length) allHoldings(true).forEach(({h}) => { const r = j.resolved[hKey(h)]; if (r) Object.entries(r).forEach(([f, v]) => { if (h[f] == null || h[f] === "") h[f] = v; }); });
      allHoldings(true).forEach(({h}) => { const q = j.quotes[hKey(h)]; if (q?.logo && h.type === "crypto" && h.logo !== q.logo) h.logo = q.logo; });
      fillCoinLogos();
      DB.accounts.forEach(a => { if (a.coin && !a.coinLogo) { const q = j.quotes[coinKey(a)]; if (q?.logo) a.coinLogo = q.logo; } });
      if (Object.keys(j.quotes).length) { setTimeout(recordDaily, 0);
        quotesAt = new Date();
        Object.entries(j.quotes).forEach(([k, q]) => DB.lastQuotes[k] = {priceEur: q.priceEur, balance: q.balance, at: quotesAt.toISOString()});
        save(false, true);
      } else if (res.length) save(false, true);
      if (!silent) toast(!Object.keys(j.quotes).length ? "Keine Kurse erreichbar. Besteht eine Internetverbindung?" : Object.keys(QERR).length ? `Kurse aktualisiert, ${Object.keys(QERR).length} ohne Kurs` : "Kurse aktualisiert");
    } finally {
      quoteBusy = null; setLiveStatus(); $$("[data-refresh]").forEach(b => b.classList.remove("spin")); onQuotes();
      if (!silent && quotesAt && Date.now() - quotesAt < 5000) $$("[data-refresh]").forEach(b => { const ic = $(".ic", b); if (!ic) return; const h = ic.outerHTML; ic.outerHTML = CK; setTimeout(() => { const c = $(".ck", b); if (c) c.outerHTML = h; }, 1400); });
    }
  })();
  return quoteBusy;
}
/** Current price, quantity and value of one holding (live quote, else last known). */
/** Cost basis of a holding in EUR: either per unit (scales with the quantity) or a fixed total. */
const hCost = (h, qty) => h.cost?.per != null ? h.cost.per * (qty ?? (+h.qty || 0)) : h.cost?.total != null ? +h.cost.total : null;
function hVal(h) {
  if (h.type === "cash") {
    const qty = +h.qty || 0, sign = h.neg ? -1 : 1, fx = !h.ccy || h.ccy === "EUR";
    const k = hKey(h), q = fx ? null : QUOTES[k], rate = fx ? 1 : q?.priceEur ?? DB.lastQuotes[k]?.priceEur ?? h.rateEur ?? null;
    return {price: rate != null ? sign * rate : null, qty, value: rate != null ? sign * qty * rate : null, cost: null, pl: null, plPct: null, fresh: fx || !!q, change: null, err: null, at: fx ? null : q ? quotesAt : DB.lastQuotes[k]?.at};
  }
  const k = hKey(h), q = QUOTES[k], lq = DB.lastQuotes[k];
  const price = q?.priceEur ?? lq?.priceEur ?? h.lastPrice ?? null;
  const qty = h.type === "wallet" ? (q?.balance ?? lq?.balance ?? h.qty ?? 0) : (+h.qty || 0);
  const value = price != null ? qty * price : null, cost = hCost(h, qty);
  const pl = value != null && cost != null ? value - cost : null;
  return {price, qty, value, cost, pl, plPct: pl != null && cost > 0 ? pl / cost : null, fresh: !!q, change: q?.change ?? null, err: QERR[k], at: q ? quotesAt : lq?.at};
}
/** Sum of value, cost and gain over holdings that have a cost basis. */
function plSum(rows) {
  const w = rows.filter(r => r.pl != null), cost = w.reduce((t, r) => t + r.cost, 0), pl = w.reduce((t, r) => t + r.pl, 0);
  return {n: w.length, cost, pl, pct: cost > 0 ? pl / cost : null, value: w.reduce((t, r) => t + r.value, 0)};
}
const plLine = x => x.pl != null ? `<small class="num ${cls(x.pl)}" style="display:block">${sEur0(x.pl)} · ${pct(x.plPct)}</small>` : "";
/** Live value of an account from its holdings; null when no price is known for any holding. */
function accLive(a) {
  if (!isLive(a)) return null;
  let v = 0, known = 0, fresh = 0;
  a.holdings.forEach(h => { const x = hVal(h); if (x.value != null) { v += x.value; known++; if (x.fresh) fresh++; } });
  return known ? {value: round2(v), complete: known === a.holdings.length, fresh: fresh === a.holdings.length && fresh > 0, anyFresh: fresh > 0} : null;
}
/** Transfers between own accounts after a date: {id: +/- amount}. Only typed (non-live) accounts are adjusted –
    live accounts already show the moved money through their positions. */
function transferAdj(after) {
  const adj = {};
  (DB.transfers || []).filter(t => !after || t.date > after).forEach(t => {
    if (t.from && !isLive(accById(t.from))) adj[t.from] = (adj[t.from] || 0) - t.amount;
    if (t.to && !isLive(accById(t.to))) adj[t.to] = (adj[t.to] || 0) + t.amount;
  });
  return adj;
}
/** Once a day: today's net worth with live prices (last valuation + live positions + transfers), kept for the 30-day line. */
/* ================= Daily net worth: recorded every day, and computed backwards from historical prices ================= */
/* DB.daily[date] = {t: total, c: {category: value}, e?: 1 (computed from history)} – old entries may be plain numbers. */
const dVal = x => x == null ? null : typeof x === "number" ? x : x.t;
const dCats = x => x && typeof x === "object" ? x.c || null : null;
const DAILY_MAX = 800;
function pruneDaily() { const D = DB.daily || {}, keys = Object.keys(D).sort(); keys.slice(0, Math.max(0, keys.length - DAILY_MAX)).forEach(k => delete D[k]); }
/** Once a day (and on every price update): today's net worth with live prices, by category. */
function recordDaily() {
  const L = latest(); if (!L) return;
  const est = liveEstimate(), values = est ? est.values : L.values, c = {};
  Object.entries(values).forEach(([id, v]) => { const a = accById(id); if (a) c[a.cat] = round2((c[a.cat] || 0) + (+v || 0)); });
  const D = DB.daily ||= {}, t = todayISO(), rec = {t: round2(Object.values(values).reduce((x, y) => x + (+y || 0), 0)), c};
  if (D[t] && dVal(D[t]) === rec.t && !D[t].e) return;
  D[t] = rec; pruneDaily(); save(false, true);
}
/** Points for the last n days (all days when n is null): daily values, valuations win on their own day. */
function dailySeries(days = 30, withCats = false) {
  const from = days == null ? "0000" : addDays(todayISO(), -days), m = {};
  Object.entries(DB.daily || {}).forEach(([d, x]) => { m[d] = {t: dVal(x), c: dCats(x)}; });
  DB.snapshots.forEach(s => { m[s.date] = {t: total(s), c: catTotals(s)}; });
  const out = Object.entries(m).filter(([d]) => d >= from).sort((a, b) => a[0].localeCompare(b[0]));
  return withCats ? out : out.map(([d, x]) => [d, x.t]);
}
/* --- price history per position (cached for a day on this device) --- */
const HIST = (() => { try { return JSON.parse(localStorage.getItem("tracky-hist") || "{}"); } catch { return {}; } })();
const histSave = () => { try { localStorage.setItem("tracky-hist", JSON.stringify(HIST)); } catch {} };
async function histCoinGecko(id, days) {
  const j = await getJSON(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart?vs_currency=eur&days=${days}&interval=daily`, {}, 12000);
  const m = {}; (j.prices || []).forEach(([t, p]) => { m[isoD(new Date(t))] = p; }); return m;
}
async function histOnvista(ref, from) {
  const snap = await getJSON(`${OV}/instruments/${ref.type}/${encodeURIComponent(ref.id)}/snapshot`, {}, 9000);
  const list = (snap.quoteList?.list || []).filter(x => x.last != null);
  const q = (snap.quote?.isoCurrency === "EUR" ? snap.quote : null) || list.find(x => x.isoCurrency === "EUR") || snap.quote || list[0];
  if (!q?.market?.idNotation && !q?.idNotation) throw new Error("no notation");
  const n = q.market?.idNotation || q.idNotation, fx = await fxToEur(q.isoCurrency || "EUR");
  const j = await getJSON(`${OV}/instruments/${ref.type}/${encodeURIComponent(ref.id)}/eod_history?idNotation=${n}&range=Y5&startDate=${from}`, {}, 12000);
  const m = {}; (j.datetimeLast || []).forEach((t, i) => { const p = j.last?.[i]; if (p != null) m[isoD(new Date(t * 1000))] = p * fx; }); return m;
}
/** Daily prices of one position since `from`: from the history source, else interpolated between known prices. */
async function priceHistory(h, from) {
  const key = hKey(h), c = HIST[key];
  if (c && c.at === todayISO() && c.from <= from) return c.m;
  let m = null;
  try {
    const days = Math.min(730, Math.ceil((parseD(todayISO()) - parseD(from)) / 864e5) + 2);
    if (h.type === "crypto" && h.src !== "dex" && !isAddr(h.symbol || "")) m = await histCoinGecko(h.symbol, days);
    else if (h.type === "wallet" && CHAINS[h.chain]?.coin) m = await histCoinGecko(CHAINS[h.chain].coin, days);
    else if (h.type === "metal" && METALS[h.symbol]) { try { m = await histOnvista({type: "PRECIOUS_METAL", id: METALS[h.symbol].ov}, from); } catch { if (METALS[h.symbol].cg) m = await histCoinGecko(METALS[h.symbol].cg, days); } }
    else if (h.type === "stock") { const ref = await ovResolve(h); if (ref) m = await histOnvista(ref, from); }
  } catch { m = null; }
  if (m && Object.keys(m).length) { HIST[key] = {at: todayISO(), from, m}; histSave(); }
  return m && Object.keys(m).length ? m : null;
}
/** Known prices from the valuations (detail) and today – used to fill gaps by straight lines. */
function knownPrices(h) {
  const k = {}, sym = h.symbol || h.chain;
  DB.snapshots.forEach(s => Object.values(s.detail || {}).forEach(dt => (dt.items || []).forEach(it => { if (it.type === h.type && it.symbol === sym && it.price != null) k[s.date] = it.price; })));
  const now = hVal(h).price; if (now != null) k[todayISO()] = now;
  return k;
}
function priceOn(series, known, day) {
  if (series) { for (let i = 0, d = day; i < 7; i++, d = addDays(d, -1)) if (series[d] != null) return series[d]; }   // weekends: last trading day
  const ks = Object.keys(known).sort(); if (!ks.length) return null;
  if (day <= ks[0]) return known[ks[0]]; if (day >= ks.at(-1)) return known[ks.at(-1)];
  const j = ks.findIndex(x => x >= day), a = ks[j - 1], b = ks[j], f = (parseD(day) - parseD(a)) / (parseD(b) - parseD(a));
  return known[a] + (known[b] - known[a]) * f;
}
/** Quantity of a position on a day: from the last valuation before it (if it lists positions), else today's. */
function qtyOn(a, h, day) {
  const sym = h.symbol || h.chain;
  for (let i = DB.snapshots.length - 1; i >= 0; i--) {
    const s = DB.snapshots[i]; if (s.date > day) continue;
    const dt = s.detail?.[a.id]; if (!dt?.items) return null;          // that valuation was typed by hand
    const it = dt.items.filter(x => x.type === h.type && x.symbol === sym); return it.length ? it.reduce((t, x) => t + (+x.qty || 0), 0) : 0;
  }
  return null;
}
let backfillBusy = false;
/** Fills every missing day since the first valuation (max. 2 years) from historical prices. Runs quietly in the background. */
async function backfillDaily(onProgress) {
  if (backfillBusy || !DB.snapshots.length) return 0; backfillBusy = true;
  try {
    const today = todayISO(), first = DB.snapshots[0].date, from = first > addDays(today, -730) ? first : addDays(today, -730), D = DB.daily ||= {};
    const days = []; for (let d = from; d < today; d = addDays(d, 1)) if (!D[d] || D[d].e) days.push(d);
    if (!days.length) return 0;
    const accs = DB.accounts.filter(a => DB.snapshots.some(s => s.values[a.id] != null) || isLive(a));
    const liveH = accs.filter(isLive).flatMap(a => a.holdings.filter(h => h.type !== "cash").map(h => ({a, h})));
    const series = {};
    for (let i = 0; i < liveH.length; i++) { const k = hKey(liveH[i].h); if (!(k in series)) { series[k] = await priceHistory(liveH[i].h, from); onProgress?.(i + 1, liveH.length); } }
    const known = Object.fromEntries(liveH.map(({h}) => [hKey(h), knownPrices(h)]));
    const tAdj = DB.transfers || [];
    let n = 0;
    for (const day of days) {
      const snap = snapAtOrBefore(day); if (!snap) continue;
      const c = {}; let t = 0;
      for (const a of accs) {
        let v = snap.values[a.id] ?? 0;
        if (isLive(a)) {
          const parts = a.holdings.map(h => { if (h.type === "cash") return null; const q = qtyOn(a, h, day) ?? (day > DB.snapshots.at(-1).date || !snap.detail?.[a.id] ? (h.type === "wallet" ? hVal(h).qty : +h.qty || 0) : null); const p = priceOn(series[hKey(h)], known[hKey(h)], day); return q != null && p != null ? q * p : null; });
          const cash = a.holdings.filter(h => h.type === "cash").reduce((x, h) => x + (hVal(h).value || 0), 0);
          if (parts.every(x => x != null) && (snap.detail?.[a.id] || day > DB.snapshots.at(-1).date)) v = parts.reduce((x, y) => x + y, 0) + cash;
        } else tAdj.filter(tr => tr.date > snap.date && tr.date <= day).forEach(tr => { if (tr.from === a.id) v -= tr.amount; if (tr.to === a.id) v += tr.amount; });
        if (!v) continue; t += v; c[a.cat] = round2((c[a.cat] || 0) + v);
      }
      D[day] = {t: round2(t), c, e: 1}; n++;
    }
    pruneDaily(); save(false, true);
    return n;
  } finally { backfillBusy = false; }
}
function liveEstimate() {
  const s = latest(); if (!s) return null;
  const values = {...s.values}; let n = 0;
  Object.entries(transferAdj(s.date)).forEach(([id, d]) => { values[id] = round2((values[id] || 0) + d); n++; });
  DB.accounts.filter(a => isLive(a) && !a.archived).forEach(a => { const l = accLive(a); if (l && l.anyFresh && l.complete) { values[a.id] = l.value; n++; } });
  return n ? {values, n} : null;
}
/** Income booked after the last valuation (salary, cashback, deals …): not in any account value yet. */
function incSince() {
  const L = latest(); if (!L) return {sum: 0, items: [], by: {}, date: null};
  const t = todayISO(), items = incomeItems().filter(x => x.date > L.date && x.date <= t && x.amount);
  return {sum: round2(items.reduce((a, x) => a + x.amount, 0)), items, by: sumBy(items, x => x.type), date: L.date};
}
const incNwOn = () => DB.income?.settings?.nwInc !== false;
/** What gets added to today's net worth for income since the last valuation (0 when switched off). */
const incAdd = () => incNwOn() ? Math.max(0, incSince().sum) : 0;
function setLiveStatus(state) {
  const dot = $("#st-live-dot"), t = $("#st-live");
  const n = allHoldings().length;
  if (!n) { dot.className = "dot"; t.textContent = "Noch keine Positionen mit Live-Kurs"; return; }
  if (state === "busy") { dot.className = "dot"; t.textContent = "Kurse werden geladen …"; return; }
  const errs = Object.keys(QERR).length;
  t.classList.toggle("click", errs > 0); t.onclick = errs ? issuesDialog : null; t.setAttribute("role", errs ? "button" : "status"); issuesBar();
  if (quotesAt) { dot.className = errs ? "dot warn" : "dot ok"; t.textContent = `Live-Kurse ${quotesAt.toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"})}` + (errs ? ` · ${errs} ohne Kurs` : ""); }
  else { dot.className = "dot warn"; t.textContent = "Live-Kurse gerade nicht erreichbar"; }
}
let onQuotes = () => {};
/** Positions without a current price (after a refresh attempt). */
const priceIssues = () => allHoldings().filter(({h}) => h.type !== "cash").map(({h, a}) => ({h, a, x: hVal(h), err: QERR[hKey(h)]})).filter(r => r.err);
const ISSUE_ROUTES = ["uebersicht", "depot", "aktien", "krypto", "konten", "bewertung"];
function issuesBar() {
  const el = $("#pi-bar"); if (!el) return;
  const list = priceIssues(), show = list.length > 0 && ISSUE_ROUTES.includes(route);
  el.hidden = !show; if (!show) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="msg" role="status"><span><b>${list.length} Position${list.length > 1 ? "en" : ""} ohne aktuellen Kurs:</b> ${esc(list.slice(0, 3).map(r => r.h.name || r.h.symbol).join(", "))}${list.length > 3 ? " …" : ""}. Gerechnet wird mit dem letzten bekannten Kurs.</span><button class="btn sm" type="button" data-issues>Ansehen & beheben</button></div>`;
}
function issuesDialog() {
  const list = priceIssues();
  const when = r => r.x.at ? `letzter Kurs ${fmtDay(isoD(new Date(r.x.at)))}` : r.x.price != null ? "nur Startwert bekannt" : "noch nie ein Kurs";
  openDlg(`<div class="dlg-h"><h2>Fehlende Kurse</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" style="display:grid;gap:10px">${list.length ? `<p class="sub" style="margin:0">Für diese Positionen hat Tracky gerade keinen aktuellen Kurs gefunden. Öffne eine Position und such sie neu (bei Aktien und ETFs am besten per ISIN oder WKN) – dann klappt es in der Regel.</p>
      <div>${list.map(r => `<div class="plat-row" data-ih="${r.h.id}" data-ia="${r.a.id}" role="button" tabindex="0"><span class="nm with-logo">${holdingLogo(r.h)}<span><b>${esc(r.h.name || r.h.symbol)}</b><small>${esc(r.a.name)} · ${esc(r.err)} · ${when(r)}</small></span></span><span class="btn sm">Beheben</span></div>`).join("")}</div>`
      : emptyAnim("check", "Alle Positionen haben einen aktuellen Kurs.", 96, false)}</div>
    <div class="dlg-f"><button class="btn" type="button" id="pi-retry">${I.refresh} Erneut laden</button><div class="r"><button class="btn primary" type="button" data-x>Schließen</button></div></div>`);
  dlg.onclose = null; playEmpties(dlg);
  const back = () => (quoteBusy || Promise.resolve()).then(() => { if (!dlg.open) issuesDialog(); });
  $$("[data-ih]", dlg).forEach(r => { const f = () => { const a = accById(r.dataset.ia); holdingDialog(a, a.holdings.find(h => h.id === r.dataset.ih), () => onQuotes(), {back}); }; r.onclick = f; r.onkeydown = e => { if (e.key === "Enter") f(); }; });
  $("#pi-retry", dlg).onclick = async e => { e.currentTarget.classList.add("spin"); await refreshQuotes(true); issuesDialog(); };
}
document.addEventListener("click", e => { if (e.target.closest("[data-issues]")) issuesDialog(); });

/* ================= Celebrations (LottieFiles) ================= */
const LOTTIE = {
  success: "https://assets-v2.lottiefiles.com/a/8f7278ec-1179-11ee-892a-a30980cd624b/WlpJ8XuJmf.json",
  confetti: "https://assets-v2.lottiefiles.com/a/4a2ea561-1688-4830-b19b-ba285d88f66f/Lf4RtqhUYH.json",
  growth: "https://assets-v2.lottiefiles.com/a/daf2afc4-118a-11ee-8fab-9704e82c9dbc/Sso2UUmiJg.json",
  delivery: "https://assets-v2.lottiefiles.com/a/35cee736-1178-11ee-9ecf-eb1d30fa2871/BJd6Zw9cu0.json",
  emptybox: "https://assets-v2.lottiefiles.com/a/7a563e80-8c34-11ef-a643-cfcc7ccc38c7/vgWZ7sszOZ.json",
  coins: "https://assets-v2.lottiefiles.com/a/8a5259e6-f264-11ee-b43b-234b1170408d/tLLJZ49Fiq.json",
  search: "https://assets-v2.lottiefiles.com/a/9c908366-116f-11ee-8e96-733183d88fb1/ZKHkR2pP6T.json",
  wallet: "https://assets-v2.lottiefiles.com/a/49402422-f487-11ee-809f-b34573ed5a0a/mOZwQcNXrk.json",
  sync: "https://assets-v2.lottiefiles.com/a/e3d4c8e0-116f-11ee-ba78-1b645940c700/6rNvF2fg0b.json",
  thumbs: "https://assets-v2.lottiefiles.com/a/33427310-1151-11ee-96e0-eb41280d6bae/HkR3eVoyxe.json",
  check: "https://assets-v2.lottiefiles.com/a/81556089-6f2e-40c0-a088-c24f68fa21b6/oDBqlaNG56.json",
  dots: "https://assets-v2.lottiefiles.com/a/ca641c6c-1165-11ee-b8c1-23e1ecec47dd/qpZrl4YWwQ.json",
  lfhero: "https://assets-v2.lottiefiles.com/a/4a61710c-086f-4f21-b377-4d377726fb71/FYewox4Tqg.json",
  scooter: "https://assets-v2.lottiefiles.com/a/263532c0-1188-11ee-b8f2-5bf3bc39f69f/IroIq6qKDe.json",
  sprun: "https://assets-v2.lottiefiles.com/a/a85c42e6-1167-11ee-a75d-6b7bf35f0253/jPcU0jbelQ.json",
  spgym: "https://assets-v2.lottiefiles.com/a/777798a8-7831-4424-9db7-f71d910e3bce/3AjBb91Zkx.json",
  sptrophy: "https://assets-v2.lottiefiles.com/a/87561f3c-a1ed-41a4-b621-e695a363a0a0/Bwjaeut2Vb.json",
  spfire: "https://assets-v2.lottiefiles.com/a/adb3e3ca-8046-415b-929f-0dd8ba469ff8/WOc8xC0eVd.json",
  spswim: "https://assets-v2.lottiefiles.com/a/462ac92a-117c-11ee-9ee7-df0f5eb780fa/Mp7yjuPVNA.json",
  spsauna: "https://assets-v2.lottiefiles.com/a/dc9b57f4-23ca-40eb-9af7-6f5ab4f3c695/0Hz8YBn9HA.json",
  spbike: "https://assets-v2.lottiefiles.com/a/6556c917-ace5-4328-946e-9cdfdb787e0a/d2RYm3x2qq.json",
  sphike: "https://assets-v2.lottiefiles.com/a/046ae3fc-116e-11ee-9897-23336632ff48/DeT0lOcSrX.json",
  spwalk: "https://assets-v2.lottiefiles.com/a/6cd1f2c4-1172-11ee-8e6d-4fb0902f9b7b/kbjbX30NRL.json",
  spyoga: "https://assets-v2.lottiefiles.com/a/2cd9edf0-4969-11ee-a4a3-7bde19ce54bd/9nffwExgqD.json",
  spbox: "https://assets-v2.lottiefiles.com/a/f077db7a-1163-11ee-b7d1-332a44be26f8/eshoYBfebV.json",
  sptennis: "https://assets-v2.lottiefiles.com/a/8804b116-1169-11ee-a25d-e369997cb3d9/3XSx0d4Lgt.json",
  spdance: "https://assets-v2.lottiefiles.com/a/fe632f4e-1183-11ee-a7c7-6f9a98682e62/YKZdDDmP0i.json",
  spski: "https://assets-v2.lottiefiles.com/a/801e654e-4ee6-11ef-b363-c7a95e56d786/xIryqMbLmd.json",
  spclimb: "https://assets-v2.lottiefiles.com/a/ec2ebf58-1185-11ee-886c-3bebb981b6b0/ESxasQ3rpp.json",
  sphiit: "https://assets-v2.lottiefiles.com/a/da5237d0-08df-4a9d-bb9c-92f69557c30f/UaLc5ewdwI.json",
  spskate: "https://assets-v2.lottiefiles.com/a/fc4aa732-1188-11ee-af37-77035b15c506/KjQvwZCjoS.json",
  spstretch: "https://assets-v2.lottiefiles.com/a/337515f2-ba01-4224-b85f-0a935192ce01/KhCoG3ZNPf.json",
  hdstocks: "https://assets-v2.lottiefiles.com/a/0316ee7e-e404-11ee-aaf2-db88b47d5cd4/kHBge3cdj8.json",
  hdcrypto: "https://assets-v2.lottiefiles.com/a/7728ac6e-1176-11ee-b9fc-9f02f7edc4c0/VTvrjyg1vP.json",
  hdgold: "https://assets-v2.lottiefiles.com/a/4aee05b8-1171-11ee-aebc-033b1299bb80/dB9p7DGESN.json",
  hdincome: "https://assets-v2.lottiefiles.com/a/4d1ef586-1185-11ee-ade0-63000bc5f04d/6wCQXB1oU1.json",
  calendar: "https://assets-v2.lottiefiles.com/a/a75b65ca-1185-11ee-8a4a-17d3e60c2471/YtGL21TRnx.json",
  bars: "https://assets-v2.lottiefiles.com/a/a6b9e008-edb4-11ef-9f57-bff47be641f9/FAz6zArZt6.json",
  rocket: "https://assets-v2.lottiefiles.com/a/e215d8a2-1172-11ee-a51d-03c397823a85/IlncaaoM2y.json",
  sprout: "https://assets-v2.lottiefiles.com/a/416c70ce-117b-11ee-b0fd-af4dc6633723/mBXUwH1ZEm.json",
};
/** Empty state with a looping animation (falls back to text only). */
const emptyAnim = (name, text, size = 130, loop = true) => `<div class="empty empty-anim" style="display:grid;justify-items:start;gap:6px;padding:16px 0"><div data-lottie="${name}" data-loop="${loop}" style="width:${size}px;height:${size}px"></div><span>${text}</span></div>`;
const playEmpties = root => root && $$("[data-lottie]", root).forEach(el => { if (!el.dataset.played) { el.dataset.played = 1; playLottie(el, el.dataset.lottie, el.dataset.loop !== "false"); } });
let lottieLib = null;
function loadLottie() {
  if (lottieLib) return lottieLib;
  lottieLib = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie_light.min.js";
    s.onload = () => window.lottie ? res(window.lottie) : rej(); s.onerror = rej; document.head.append(s);
  });
  lottieLib.catch(() => {});
  return lottieLib;
}
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
async function playLottie(el, name, loop = false) {
  if (reduced()) return false;
  try {
    const lottie = await loadLottie(), anim = lottie.loadAnimation({container: el, renderer: "svg", loop, autoplay: true, path: LOTTIE[name]});
    anim.__el = el; anim.addEventListener("DOMLoaded", () => el.classList.add("lt-on"));
    if (loop) { LOOPS.add(anim); lottieIO?.observe(el); }
    else anim.addEventListener("complete", () => setTimeout(() => { if (!el.isConnected) anim.destroy(); }, 4000));
    return true;
  } catch { return false; }
}
/* Looping animations only run while you can see them; ones from pages you left are thrown away (they used to keep
   running invisibly and pile up with every page switch). */
const LOOPS = new Set();
const lottieIO = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { LOOPS.forEach(a => { if (a.__el === e.target) e.isIntersecting && !document.hidden ? a.play() : a.pause(); }); })) : null;
function lottieSweep() {
  LOOPS.forEach(a => { if (!a.__el.isConnected) { lottieIO?.unobserve(a.__el); LOOPS.delete(a); } });
  (window.lottie?.getRegisteredAnimations() || []).forEach(a => { if (!(a.__el || a.wrapper)?.isConnected) try { a.destroy(); } catch {} });
}
document.addEventListener("visibilitychange", () => LOOPS.forEach(a => document.hidden ? a.pause() : a.play()));
async function celebrate(title, sub, big, fx = "confetti", main = "success") {
  haptic(); setTimeout(haptic, 120);
  const wrap = document.createElement("div"); wrap.className = "celebrate"; wrap.setAttribute("role", "status");
  wrap.innerHTML = `${big ? '<div class="fx"></div>' : ""}<div class="box"><div class="anim"></div><b>${esc(title)}</b>${sub ? `<span class="muted">${esc(sub)}</span>` : ""}</div>`;
  document.body.append(wrap);
  const ok = await playLottie($(".anim", wrap), main);
  if (!ok) $(".anim", wrap).innerHTML = `<svg viewBox="0 0 120 120" width="120" height="120"><circle cx="60" cy="60" r="44" fill="var(--pos-bg)"/><path d="M40 61l14 14 27-29" stroke="var(--pos)" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (big) playLottie($(".fx", wrap), fx);
  setTimeout(() => wrap.remove(), big ? 3600 : 2000);
}

/* ================= Router ================= */
let route = "uebersicht", editId = null, resizeFns = [], animateCharts = false;
/** The glass lens glides from the old tab to the new one. */
function tabLens(from) {
  const bar = $("#tabbar"), cur = $('[aria-current="page"]', bar); if (!cur || !cur.offsetWidth) return;
  const l = document.createElement("i"); l.className = "tb-lens"; l.setAttribute("aria-hidden", "true"); l._x = cur.offsetLeft; l.style.cssText = `left:${cur.offsetLeft / bar.clientWidth * 100}%;width:${cur.offsetWidth / bar.clientWidth * 100}%`; bar.prepend(l);
  if (from != null && from !== l._x && !reduced()) { $$("svg > *", cur).forEach(p => p.setAttribute("pathLength", "1")); cur.classList.add("ic-go"); }
  if (from != null && from !== l._x && !reduced()) { const d = from - l._x; l.animate([{transform: `translateX(${d}px)`}, {transform: `translateX(${d * .45}px) scale(1.18,.9)`, offset: .45}, {transform: "none"}], {duration: 380, easing: "cubic-bezier(.3,.9,.3,1)"}); }
}
function renderNav() {
  let grp = ""; const nav0 = thumbRect($("#nav"));
  const NAVV = NAV.filter(n => !n[6]);
  $("#nav").innerHTML = NAVV.map(([k, label, icon, , g]) => (g !== grp ? `<div class="nav-group">${grp = g}</div>` : "") + `<a href="#${k}" ${route === k ? 'aria-current="page"' : ""}>${icon}<span>${label}</span></a>`).join("");
  const inBar = ["uebersicht", ...barKeys()].map(k => NAV.find(n => n[0] === k));
  const lens0 = $("#tabbar .tb-lens")?._x;
  $("#tabbar").innerHTML = inBar.map(([k, , icon, short]) => `<a href="#${k}" ${route === k ? 'aria-current="page"' : ""}>${icon}<span>${short}</span></a>`).join("") +
    `<a href="#" id="tab-more" ${inBar.some(n => n[0] === route) ? "" : 'aria-current="page"'}>${I.menu}<span>Mehr</span></a>`;
  $("#tab-more").onclick = e => { e.preventDefault(); menuDialog(); };
  $$("#tabbar a").forEach(holdTab);
  tabLens(lens0); if (nav0) slideThumb($("#nav"), nav0);
  $$('#tabbar a[href^="#"]:not(#tab-more), #nav a[href^="#"]').forEach(a => a.addEventListener("click", e => {
    if (a.getAttribute("href") === "#" + route) { e.preventDefault(); if (scrollY > 0) window.scrollTo({top: 0, behavior: reduced() ? "auto" : "smooth"}); haptic(); return; }
    navTap = true; haptic();
  }));
}
const tileGrid = (tile, skip = []) => TILE_GROUPS.map(([g, ks]) => `<div class="eyebrow mnu-g">${g}</div><div class="mnu-grid">${ks.filter(k => !skip.includes(k)).map(k => tile(NAV.find(n => n[0] === k))).join("")}</div>`).join("");
const tileIn = ([k, label, icon]) => `<span class="mnu-ic" style="--tc:${TILE_C[k]}">${icon}</span><span>${label.replace(" & Einstellungen", "")}</span>`;
/** On the phone the bar itself grows into the menu (and shrinks back into the bar). */
function menuDialog() {
  const bar = $("#tabbar").getBoundingClientRect(), phone = narrow(); if (phone && !dlg.open) press = null;
  openDlg(`<div class="dlg-h"><h2>Menü</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b mnu-menu">${tileGrid(n => `<a class="mnu-tile" href="#${n[0]}" ${route === n[0] ? 'aria-current="page"' : ""}>${tileIn(n)}</a>`)}
    <button class="btn ghost sm mnu-edit" type="button" id="bar-edit">${I.pencil} Leiste anpassen</button></div>`);
  $$(".mnu-tile", dlg).forEach(a => a.onclick = () => { navTap = true; dlg.close(); });
  $("#bar-edit", dlg).onclick = () => barDialog();
  if (phone) { dlg.classList.add("navmenu"); dlg.style.setProperty("--bh", bar.height + "px"); }
}
/** Choose the three pages next to the overview: pick a place in the preview, then tap a page. */
function barDialog(slot = 0) {
  const ks = barKeys(), byK = k => NAV.find(n => n[0] === k);
  openDlg(`<div class="dlg-h"><h2>Untere Leiste</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b mnu-menu"><p class="sub" style="margin:0">Tippe oben auf einen Platz und darunter auf die Seite, die dorthin soll.</p>
      <div class="bar-prev"><span class="bp fix">${I.house}<small>Übersicht</small></span>${ks.map((k, i) => `<button class="bp" type="button" data-slot="${i}" aria-pressed="${i === slot}" aria-label="Platz ${i + 2}: ${byK(k)[1]}">${byK(k)[2]}<small>${byK(k)[3]}</small></button>`).join("")}<span class="bp fix">${I.menu}<small>Mehr</small></span></div>
      ${tileGrid(n => `<button class="mnu-tile" type="button" data-pick="${n[0]}" aria-pressed="${ks.includes(n[0])}">${tileIn(n)}</button>`, ["uebersicht"])}</div>
    <div class="dlg-f"><button class="btn ghost" type="button" id="bar-std">Standard</button><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
  const put = (L, next) => { (DB.ui ||= {}).bar = L.join(","); save(true); haptic(); renderNav(); barDialog(next); };
  $$("[data-slot]", dlg).forEach(b => b.onclick = () => barDialog(+b.dataset.slot));
  $$("[data-pick]", dlg).forEach(b => b.onclick = () => {
    const L = [...ks], k = b.dataset.pick, j = L.indexOf(k); if (j === slot) return;
    if (j >= 0) L[j] = L[slot];          // already in the bar: the two swap places
    L[slot] = k; put(L, (slot + 1) % 3);
  });
  $("#bar-std", dlg).onclick = () => put(BAR_DEF, 0);
}
const narrow = () => matchMedia("(max-width: 760px)").matches;
/* ---------- hold a tab for its shortcuts ---------- */
const HOLD = {ausgaben: ["ausgabe", "ausgabeimport"], uebersicht: ["ausgabe", "bewertung", "rueckblick", "umbuchung"], konten: ["plattform", "position", "umbuchung", "import"], aktien: ["position", "import"], krypto: ["position"], edelmetalle: ["position"], einkommen: ["gehalt", "zinsen", "cashback", "geschenk"],
  lieferando: ["order"], gutscheine: ["gutschein"], gratis: ["gratis"], planung: ["sparen"], sport: ["sport", "stoppuhr"], freunde: ["treffen"], zuletzt: ["zuletzt"], verlauf: ["bewertung", "rueckblick"], daten: ["suche", "leiste"], bewertung: ["bewertung"], mehr: ["suche", "leiste", "privat"]};
function holdMenu(a) {
  const k = a.id === "tab-more" ? "mehr" : a.getAttribute("href").slice(1);
  const all = [...quickActs(), ["ausgabeimport", I.paste, "Mehrere einfügen", "", () => spendImport(() => go(true))], ["gutschein", I.gift, "Gutschein", "", () => giftDialog(null, () => go(true))], ["suche", I.search, "Suchen", "", openSearch], ["leiste", I.pencil, "Leiste anpassen", "", () => barDialog()], ["privat", PRIV ? I.eye : I.eyeOff, PRIV ? "Beträge zeigen" : "Beträge ausblenden", "", () => $(".mobile-top [data-priv]").click()]];
  const l = (HOLD[k] || []).map(x => all.find(q => q[0] === x)).filter(Boolean); if (!l.length) return;
  plusMenu(false); $("#holdm")?.remove(); haptic();
  const b = a.getBoundingClientRect(), m = document.createElement("div"), left = b.left + b.width / 2 < innerWidth / 2;
  m.id = "holdm"; m.className = "holdm";
  m.innerHTML = `<div class="hm-l" role="menu" aria-label="Kurzbefehle" style="bottom:${innerHeight - b.top + 14}px;${left ? `left:${Math.max(12, b.left)}px` : `right:${Math.max(12, innerWidth - b.right)}px`};transform-origin:${left ? "24px" : "calc(100% - 24px)"} 100%">${l.map(x => `<button type="button" role="menuitem" data-hm="${x[0]}">${x[1]}<span>${esc(x[2])}</span></button>`).join("")}</div>`;
  const close = () => { m.remove(); document.removeEventListener("keydown", key); }, key = e => { if (e.key === "Escape") { close(); a.focus(); } };
  m.onclick = e => { const q = e.target.closest("[data-hm]"); if (!q && performance.now() - t0 < 350) return; close(); if (q) { markUsed(q.dataset.hm); l.find(x => x[0] === q.dataset.hm)[4](); } };
  const t0 = performance.now(); document.addEventListener("keydown", key); document.body.append(m); $("button", m).focus({preventScroll: true});
}
function holdTab(a) {
  let t = 0, held = false, x = 0, y = 0;
  const open = () => { t = 0; if (held) return; held = true; holdMenu(a); setTimeout(() => held = false, 900); };
  a.draggable = false;
  a.addEventListener("pointerdown", e => { if (e.button) return; held = false; x = e.clientX; y = e.clientY; clearTimeout(t); t = setTimeout(open, 420); });
  a.addEventListener("pointermove", e => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) { clearTimeout(t); t = 0; } });
  ["pointerup", "pointercancel", "pointerleave"].forEach(n => a.addEventListener(n, () => { clearTimeout(t); t = 0; }));
  a.addEventListener("contextmenu", e => { e.preventDefault(); clearTimeout(t); open(); });
  a.addEventListener("click", e => { if (held) { e.preventDefault(); e.stopImmediatePropagation(); held = false; } }, true);
}
window.addEventListener("hashchange", () => { $("#holdm")?.remove(); drawer(false); });
/* ---------- drawer: tap the logo, or swipe right on the first tab; the page is pushed aside ---------- */
function drawer(on) {
  const b = document.body; if (b.classList.contains("drawer") === on) return;
  if (on && !narrow()) return;
  b.classList.toggle("drawer", on); $("main").inert = on; $("#scrim").hidden = !on;
  if (on) { haptic(); $(".side .nav a[aria-current], .side .nav a")?.focus({preventScroll: true}); }
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("drawer")) { drawer(false); $(".mobile-top .brand").focus(); } });
document.addEventListener("DOMContentLoaded", navShell); if (document.readyState !== "loading") navShell();
function navShell() {
  if (navShell.done || !$("#scrim")) return; navShell.done = true;
  $("#scrim").onclick = () => drawer(false);
  $(".mobile-top .brand").addEventListener("click", e => { if (narrow()) { e.preventDefault(); drawer(true); } });
  $(".side .search-btn").addEventListener("click", () => drawer(false)); $(".side .brand").addEventListener("click", () => drawer(false));
  matchMedia("(max-width: 760px)").addEventListener("change", () => drawer(false));
}
/* ---------- swipe the page: next or previous tab; on every other page a swipe to the right goes back ---------- */
let swipeIn = 0;
const trail = [];
function swipeTarget(dx) {
  const bar = ["uebersicht", ...barKeys()], i = bar.indexOf(route);
  if (i < 0) return dx > 0 ? {to: trail.at(-1) || "uebersicht", back: true} : null;
  if (dx > 0) return i ? {to: bar[i - 1]} : {drawer: true};
  return bar[i + 1] ? {to: bar[i + 1]} : null;
}
(function pageSwipe() {
  if (!("ontouchstart" in window)) return;
  let g = null;
  // things that need the sideways finger themselves
  const taken = el => { for (; el && el !== document.body; el = el.parentElement) {
    if (el.matches("input, textarea, select, .swipe, .slide, .chart, .hero-chart, .cv-chart, [data-noswipe]")) return true;
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; } return false; };
  document.addEventListener("touchstart", e => {
    const t = e.touches[0], open = document.body.classList.contains("drawer");
    // the outermost edge belongs to the system's own back gesture
    g = e.touches.length === 1 && narrow() && !dlg.open && !$("#holdm, #pmenu, .story") && !document.body.classList.contains("locked") && (open || (t.clientX > 20 && e.target.closest("main") && !taken(e.target))) ? {x: t.clientX, y: t.clientY, t: performance.now(), open, ax: null, dx: 0} : null;
  }, {passive: true});
  document.addEventListener("touchmove", e => {
    if (!g) return; if (e.touches.length > 1) { reset(); g = null; return; }
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.ax) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; g.ax = Math.abs(dx) > Math.abs(dy) * 1.6 ? "x" : "y"; }
    if (g.ax !== "x") { g = null; return; }
    g.dx = dx; if (g.open) return;
    const to = swipeTarget(dx), v = $("#view"); v.style.transition = "none"; v.style.transform = `translateX(${to ? (to.drawer ? dx * .35 : dx * .8) : dx * .18}px)`; v.style.opacity = to && !to.drawer ? Math.max(.35, 1 - Math.abs(dx) / 420) : 1;
  }, {passive: true});
  const reset = () => { const v = $("#view"); if (!v.style.transform) return; v.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s"; v.style.transform = "none"; v.style.opacity = ""; setTimeout(() => { v.style.transition = v.style.transform = ""; }, 230); };
  document.addEventListener("touchend", () => {
    if (!g || g.ax !== "x") { g = null; return; }
    const {dx, t, open} = g, fast = Math.abs(dx) / (performance.now() - t) > .5 && Math.abs(dx) > 40; g = null;
    if (open) { if (dx < -40) drawer(false); return; }
    const to = swipeTarget(dx);
    if (!to || !(Math.abs(dx) > 90 || fast)) return reset();
    if (to.drawer) { reset(); return drawer(true); }
    const v = $("#view"); v.style.transition = v.style.transform = v.style.opacity = "";
    haptic(); navTap = true; swipeIn = dx < 0 ? 1 : -1; location.hash = "#" + to.to;
  });
  document.addEventListener("touchcancel", () => { if (g) reset(); g = null; });
})();
/* ---------- keyboard: sheets sit on top of it, and the field you type in stays visible ---------- */
function kbFit() {
  const vv = window.visualViewport; if (!vv) return;
  const kb = Math.round(innerHeight - vv.height * vv.scale - (vv.scale > 1.01 ? 0 : vv.offsetTop)), on = narrow() && vv.scale < 1.01 && kb > 120 && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  document.body.classList.toggle("kb", on); document.documentElement.style.setProperty("--kb", (on ? kb : 0) + "px");
  if (on && dlg.contains(document.activeElement)) requestAnimationFrame(() => document.activeElement?.scrollIntoView?.({block: "nearest"}));
}
window.visualViewport?.addEventListener("resize", kbFit); window.visualViewport?.addEventListener("scroll", kbFit);
document.addEventListener("focusout", () => setTimeout(kbFit, 60));
/* Native-app navigation: every tab keeps its scroll position (like Trade Republic), the top bar turns into frosted glass
   with the page title (on the overview: your net worth) once the big heading has scrolled away. */
let navTap = false;
const scrollMem = {};
function topBar() {
  const bar = $(".mobile-top"), mt = $("#mt-title"); if (!bar || !mt || getComputedStyle(bar).display === "none") return;
  const anchor = $("#view .head h1") || $("#view .hero-total"), edge = bar.getBoundingClientRect().bottom;
  const show = !!anchor && anchor.getBoundingClientRect().bottom < edge - 4;
  document.body.classList.toggle("mt-scrolled", scrollY > 6);
  document.body.classList.toggle("mt-show", show);
  if (show) {
    const t = route === "uebersicht" && latest() ? (PRIV ? "Nettovermögen" : eur0(total(latest()))) : (NAV.find(n => n[0] === route)?.[1] || "");
    if (mt.textContent !== t) mt.textContent = t;
  }
}
/** The plus button steps aside while you scroll down and returns as soon as you scroll up (rubber-banding does not count). */
let fabY = 0;
function fabScroll(reset) {
  const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight)), d = y - fabY;
  if (reset || y < 24 || d < -8) document.body.classList.remove("fab-off"); else if (d > 8) document.body.classList.add("fab-off"); else return;
  fabY = y;
}
let topBarRaf = 0;
window.addEventListener("scroll", () => { if (!topBarRaf) topBarRaf = requestAnimationFrame(() => { topBarRaf = 0; topBar(); fabScroll(); }); }, {passive: true});
const VIEWS = {};
document.addEventListener("click", e => { const b = e.target.closest?.('.seg button[aria-pressed="false"], .seg button:not([aria-pressed]), [role="radio"][aria-checked="false"], .sp-chips button'); if (b && !b.closest("#hero-rng")) haptic(); }, true);
/** Swipe a row to the left to remove it (touch). A slight swipe springs back; taps keep working. */
function swipeRow(el, onRemove) {
  if (!("ontouchstart" in window) || el.dataset.swipe) return;
  el.dataset.swipe = 1; el.classList.add("swipe");
  let x0 = null, y0 = 0, dx = 0, axis = null, moved = false;
  el.addEventListener("touchstart", e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; axis = null; moved = false; el.style.transition = "none"; }, {passive: true});
  el.addEventListener("touchmove", e => {
    if (x0 == null) return;
    const t = e.touches[0], ddx = t.clientX - x0, ddy = t.clientY - y0;
    if (!axis && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) axis = Math.abs(ddx) > Math.abs(ddy) * 1.2 ? "x" : "y";
    if (axis !== "x") return;
    moved = true; el.classList.add("swiping"); dx = Math.min(0, ddx); el.style.transform = `translateX(${dx}px)`;
    if ((dx < -90) !== el.classList.contains("swipe-armed")) { el.classList.toggle("swipe-armed", dx < -90); haptic(); }
  }, {passive: true});
  el.addEventListener("touchend", () => {
    if (x0 == null) return; x0 = null; el.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1)";
    if (axis === "x" && dx < -90) { el.style.transform = "translateX(-110%)"; setTimeout(onRemove, 180); }
    else { el.style.transform = ""; el.classList.remove("swipe-armed"); setTimeout(() => { if (x0 == null) el.classList.remove("swiping"); }, 240); }
  });
  el.addEventListener("click", e => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
}
/** Pull down at the top of a page to reload prices. */
(function pullToRefresh() {
  if (!("ontouchstart" in window)) return;
  const ind = document.createElement("div"); ind.className = "ptr"; ind.setAttribute("aria-hidden", "true");
  ind.innerHTML = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>`;
  document.addEventListener("DOMContentLoaded", () => document.body.append(ind));
  let y0 = null, dy = 0;
  const ok = () => ["uebersicht", "konten", "aktien", "krypto", "edelmetalle", "depot"].includes(route) && !dlg.open && window.scrollY <= 0 && !document.body.classList.contains("locked");
  document.addEventListener("touchstart", e => { y0 = ok() ? e.touches[0].clientY : null; dy = 0; }, {passive: true});
  document.addEventListener("touchmove", e => {
    if (y0 == null) return; dy = e.touches[0].clientY - y0;
    if (dy <= 0 || window.scrollY > 0) { ind.style.opacity = 0; return; }
    const p = Math.min(1, dy / 90);
    ind.style.opacity = p; ind.style.transform = `translate(-50%, ${Math.min(dy, 110) * .6}px) rotate(${p * 270}deg)`;
    if ((p >= 1) !== ind.classList.contains("armed")) { ind.classList.toggle("armed", p >= 1); if (p >= 1) haptic(); }
  }, {passive: true});
  document.addEventListener("touchend", async () => {
    if (y0 == null) return; y0 = null;
    if (dy >= 90 && window.scrollY <= 0) { ind.classList.add("spin"); ind.style.opacity = 1; await refreshQuotes(false); ind.classList.remove("spin"); }
    ind.style.opacity = 0; ind.style.transform = "translate(-50%, 0)"; ind.classList.remove("armed");
  });
})();
/* ---------- one tap: recurring income that hasn't been booked this month ---------- */
/** Salary, interest, cashback … that came last month (and the month before, or is salary/interest) but not yet this month. */
function incDue(M = todayISO().slice(0, 7)) {
  const P1 = shiftMonth(M, -1), P2 = shiftMonth(M, -2), by = new Map();
  DB.income.entries.forEach(e => {
    if (!INC_TYPES[e.type] || ONE_OFF.has(e.type) || /^Bonus:/.test(e.note || "")) return;
    const k = e.type + "|" + (e.source || "").trim().toLowerCase(), r = by.get(k) || {type: e.type, source: (e.source || "").trim(), months: new Set(), last: null};
    r.months.add(monthOf(e.date)); if (!r.last || e.date > r.last.date) r.last = e; by.set(k, r);
  });
  return [...by.values()].filter(r => !r.months.has(M) && r.months.has(P1) && (r.months.has(P2) || ["gehalt", "zinsen"].includes(r.type)) && r.last.amount > 0)
    .map(r => ({type: r.type, source: r.source, amount: r.last.amount, day: +r.last.date.slice(8, 10)}))
    .sort((a, b) => a.day - b.day).slice(0, 8);
}
function incDueRows(list) {
  const t = +todayISO().slice(8, 10);
  return list.map((r, i) => `<div class="qd-row" data-qd="${i}">${r.type === "gehalt" || !r.source ? typeIc(r.type) : sourceLogo(r.source)}
    <span class="qd-t"><b>${esc(r.source || INC_TYPES[r.type].label)}</b><small>${INC_TYPES[r.type].label} · ${r.day <= t ? "fällig seit ~" + r.day + "." : "kommt ~" + r.day + "."}</small></span>
    <button class="btn sm primary qd-add" type="button" data-qd-add="${i}" aria-label="${esc(r.source || INC_TYPES[r.type].label)} mit dem letzten Betrag buchen"><span class="num">+${eur(r.amount)}</span></button>
    <button class="btn sm ghost icon" type="button" data-qd-edit="${i}" aria-label="Anderen Betrag eintragen" title="Anderer Betrag oder Datum">${I.pencil}</button></div>`).join("");
}
/** Book a recurring entry with last month's amount, dated today – with undo. */
function incQuickAdd(r, done) {
  const rec = {id: "i" + uid(), type: r.type, date: todayISO(), amount: round2(r.amount), source: r.source, note: ""};
  DB.income.entries.push(rec); rememberSource(r.type, r.source); incMonth = monthOf(rec.date); save(true); haptic(); done();
  toast(`${INC_TYPES[r.type].label}${r.source ? " von " + r.source : ""} gebucht · ${eur(rec.amount)}`, {undo: () => { DB.income.entries = DB.income.entries.filter(e => e !== rec); save(true); done(); }});
}
/** Draw the list into el; re-draws itself after each booking (several in a row, one tap each). */
function drawIncDue(el, done, wrap = h => h) {
  if (!el) return;
  const list = incDue();
  el.innerHTML = list.length ? wrap(incDueRows(list)) : "";
  el.hidden = !list.length;
  $$("[data-qd-add]", el).forEach(b => b.onclick = () => incQuickAdd(list[+b.dataset.qdAdd], () => { done(); drawIncDue(el, done, wrap); }));
  $$("[data-qd-edit]", el).forEach(b => b.onclick = () => { const r = list[+b.dataset.qdEdit]; entryDialog(r.type, null, done, {source: r.source, amount: r.amount}); });
}
/* Recently used comes first when entering things: the later of the last tap (this device) and the newest entry of that kind. */
const markUsed = k => store.set("used", {...store.get("used", {}), [k]: new Date().toISOString()});
function usedAt() {
  const t = todayISO(), at = {}, put = (k, d) => { if (d && d <= t && d > (at[k] || "")) at[k] = d; }, all = (k, l) => (l || []).forEach(x => put(k, x.date));
  DB.income.entries.forEach(e => { if (!/^Bonus:/.test(e.note || "")) put(e.type, e.date); });
  DB.income.deals.forEach(d => put("deal", d.sellDate || d.buyDate));
  all("order", DB.income.orders); all("gratis", DB.freebies); all("ausgabe", DB.spends); all("sparen", DB.plan.saves); all("sport", spSessions()); all("treffen", DB.meets); all("umbuchung", DB.transfers); all("bewertung", DB.snapshots); (DB.lasts || []).forEach(x => all("zuletzt", x.log));
  Object.entries(store.get("used", {})).forEach(([k, d]) => { if (d > (at[k] || "")) at[k] = d; });
  return at;
}
/** Sorts [key, …] rows by last use; never used ones keep their order at the end. */
const byUsed = (rows, key = r => r[0]) => { const at = usedAt(); return [...rows].sort((a, b) => (at[key(b)] || "").localeCompare(at[key(a)] || "")); };
/** Quick actions behind the floating + button (phone). */
const quickActs = () => [
    ["ausgabe", I.receipt, "Ausgabe", "Betrag, Kategorie, fertig", () => spendDialog(null, () => go(true))],
    ["bewertung", I.plusCircle, "Neue Bewertung", "Monatsabschluss", () => { dlg.close(); location.hash = "#bewertung"; }],
    ["gehalt", I.briefcase, "Gehalt", DB.income.settings.employer || "Einkommen", () => entryDialog("gehalt", null, () => go(true))],
    ["zinsen", I.landmark, "Zinsen", "Einkommen", () => entryDialog("zinsen", null, () => go(true))],
    ["dividende", I.trendingUp, "Dividende", "Aktien & ETFs", () => entryDialog("dividende", null, () => go(true))],
    ["cashback", I.percent, "Cashback", "Einkommen", () => entryDialog("cashback", null, () => go(true))],
    ["geschenk", I.gift, "Geschenk", "Geld geschenkt bekommen", () => entryDialog("geschenk", null, () => go(true))],
    ["sonstiges", I.coins, "Sonstiges", "Bonus, Verkauf …", () => entryDialog("sonstiges", null, () => go(true))],
    ["sparen", SAVE_IC, "Gespart", "Für dein Monatsziel", () => saveAddDialog(() => go(true))],
    ["gratis", I.sparkles, "Gratis", "Kaffee, Essen, Probe …", () => freeDialog(null, () => go(true))],
    ["treffen", I.users, "Treffen", "Freunde gesehen", () => meetDialog(null, () => go(true))],
    ["zuletzt", I.clock, "Zuletzt", "Friseur, Zahnarzt …", () => { dlg.close(); location.hash = "#zuletzt"; }],
    ["order", lfIcon(), "Lieferando", "Gruppenbestellung", () => orderDialog(null, () => go(true))],
    ["sport", SPI.run, "Sport", "Lauf, Gym, Schwimmen, Sauna", () => sportDialog(spSessions()[0]?.type || "run", null)],
    ["stoppuhr", SPI.timer, spTimer() ? "Training beenden" : "Stoppuhr", spTimer() ? "Dauer eintragen" : "Training starten", () => spTimer() ? spTimerStop() : spTimerDialog()],
    ["position", I.trendingUp, "Position", "Aktie, Krypto, Gold …", () => holdingDialog(null, null, () => go(true))],
    ["plattform", I.wallet, "Plattform", "Neue Plattform anlegen", () => accountDialog(null, a => { go(true); if (a) platformDialog(platKey(a), () => go(true), a.id); })],
    ["import", I.paste, "Depot einfügen", "Bestandsliste", () => importDepotDialog(() => go(true))],
    ["rueckblick", I.play, "Monatsrückblick", "Zum Durchtippen", () => { dlg.close(); setTimeout(() => openRecap(), 60); }],
    ["umbuchung", I.swap, "Umbuchung", "Geld zwischen Konten", () => transferDialog({}, () => go(true))],
  ];
/** The plus unfolds into what you used last; everything else is one tap further. */
function plusMenu(open) {
  const fab = $("#fab"), old = $("#pmenu"), was = fab.getAttribute("aria-expanded") === "true";
  if (open === false || (open == null && was)) { fab.setAttribute("aria-expanded", "false"); document.body.classList.remove("pm-on"); if (old) { old.id = ""; old.classList.add("out"); setTimeout(() => old.remove(), reduced() ? 0 : 160); } return; }
  if (was) return;
  const all = quickActs(), at = usedAt(), l = [...byUsed(all.filter(a => at[a[0]])), ...all.filter(a => !at[a[0]])].slice(0, 4), due = incDue().length;
  const m = document.createElement("div"); m.id = "pmenu"; m.className = "pmenu";
  m.innerHTML = `<div class="pm-l" role="group" aria-label="Schnell erfassen">${l.map(([k, ic, t], i) => `<button type="button" data-pm="${k}" style="--i:${i}"><b>${esc(t)}</b><span class="pm-i">${ic}</span></button>`).join("")}
    <button type="button" data-pm-all style="--i:${l.length}"><b>Alles anzeigen${due ? ` <em>${due} offen</em>` : ""}</b><span class="pm-i">${I.menu || "<i class='pm-d'></i>"}</span></button></div>`;
  fab.before(m); fab.setAttribute("aria-expanded", "true"); document.body.classList.add("pm-on"); haptic();
  m.onclick = e => { if (e.target === m || e.target.classList.contains("pm-l")) return plusMenu(false);
    const b = e.target.closest("button"); if (!b) return; plusMenu(false);
    if (b.dataset.pm) { markUsed(b.dataset.pm); l.find(a => a[0] === b.dataset.pm)[4](); } else quickDialog(); };
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("pm-on")) { plusMenu(false); $("#fab").focus(); } });
window.addEventListener("hashchange", () => plusMenu(false));
function quickDialog() {
  const acts = quickActs();
  // four most recent on top; the rest keeps its fixed order, so nothing jumps around
  const at = usedAt(), top = byUsed(acts.filter(a => at[a[0]])).slice(0, 4);
  const grid = l => `<div class="qa-grid">${l.map(([k, ic, l, sub]) => `<button type="button" data-qa="${k}"><span class="qi">${ic}</span><b>${esc(l)}</b><small>${esc(sub)}</small></button>`).join("")}</div>`;
  openDlg(`<div class="dlg-h"><h2>Schnell erfassen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="qd" id="qa-due" hidden></div>${top.length ? `<div class="eyebrow">Zuletzt benutzt</div>${grid(top)}<div class="eyebrow">Alles andere</div>` : ""}${grid(acts.filter(a => !top.includes(a)))}</div>`);
  $$("[data-qa]", dlg).forEach(b => b.onclick = () => { markUsed(b.dataset.qa); acts.find(x => x[0] === b.dataset.qa)[4](); });
  drawIncDue($("#qa-due", dlg), () => go(true), h => `<div class="eyebrow qd-h">Diesen Monat noch offen · ein Tipp bucht den letzten Betrag</div>${h}`);
}
/* ================= Monthly recap: story-style, tap through ================= */
const recapMonths = () => [...new Set(DB.snapshots.map(x => monthOf(x.date)))].sort();
/** The month to offer: the last finished month with a valuation (else the latest one). */
const recapDefault = () => { const ms = recapMonths(), cur = todayISO().slice(0, 7); return ms.filter(m => m < cur).at(-1) || ms.at(-1) || null; };
const monthEnd = M => { const [y, m] = M.split("-").map(Number); return `${M}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`; };
const prevMonth = M => { const [y, m] = M.split("-").map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
/* Periods: "2026-10" = a month, "2026" = a whole year. */
const isYearP = P => /^\d{4}$/.test(P);
const recapYears = () => [...new Set(DB.snapshots.map(x => x.date.slice(0, 4)))].sort();
const periodName = (P, form = "long") => isYearP(P) ? P : parseD(P + "-01").toLocaleDateString(LOCALE, {month: form});
/** Change of net worth per month: [{m, d, t}] (needs a valuation in the month and one before). */
function monthChanges() {
  return recapMonths().map(m => { const s1 = snapAtOrBefore(monthEnd(m)), s0 = snapAtOrBefore(monthEnd(prevMonth(m))); return s0 ? {m, d: total(s1) - total(s0), t: total(s1)} : null; }).filter(Boolean);
}
function recapData(P) {
  const Y = isYearP(P), inP = d => Y ? d.slice(0, 4) === P : monthOf(d) === P;
  const end = Y ? `${P}-12-31` : monthEnd(P), prevEnd = Y ? `${+P - 1}-12-31` : monthEnd(prevMonth(P));
  const s1 = snapAtOrBefore(end); if (!s1 || !inP(s1.date)) return null;
  let s0 = snapAtOrBefore(prevEnd);
  if (!s0 && Y) { const first = DB.snapshots.find(x => inP(x.date)); if (first !== s1) s0 = first; }   // first year: since the first valuation
  const t1 = total(s1), t0 = s0 ? total(s0) : null, d = t0 != null ? t1 - t0 : null;
  const days = s0 ? Math.max(1, Math.round((parseD(s1.date) - parseD(s0.date)) / 864e5)) : 30;
  const c1 = catTotals(s1), c0 = s0 ? catTotals(s0) : {};
  const cats = DB.categories.map(c => ({key: c.key, label: c.label, v: c1[c.key] || 0, d: (c1[c.key] || 0) - (c0[c.key] || 0)})).filter(c => Math.abs(c.d) >= 1).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 6);
  const pm = new Map();
  DB.accounts.forEach(a => { const k = platKey(a), x = pm.get(k) || {k, name: a.provider || a.name, d: 0, v: 0}; x.v += s1.values[a.id] || 0; x.d += (s1.values[a.id] || 0) - (s0?.values[a.id] || 0); pm.set(k, x); });
  const plats = [...pm.values()].filter(x => Math.abs(x.d) >= 1).sort((a, b) => b.d - a.d);
  // allocation over the asset categories (debts left out)
  const pos1 = DB.categories.reduce((t, c) => t + Math.max(0, c1[c.key] || 0), 0), pos0 = DB.categories.reduce((t, c) => t + Math.max(0, c0[c.key] || 0), 0);
  const alloc = pos1 > 0 ? DB.categories.map(c => ({key: c.key, label: c.label, v: Math.max(0, c1[c.key] || 0), sh: Math.max(0, c1[c.key] || 0) / pos1, sh0: s0 && pos0 > 0 ? Math.max(0, c0[c.key] || 0) / pos0 : null}))
    .filter(x => x.sh > 0.0005 || (x.sh0 || 0) > 0.0005).map(x => ({...x, pp: x.sh0 != null ? x.sh - x.sh0 : null})).sort((a, b) => b.sh - a.sh) : [];
  const shift = alloc.filter(x => x.pp != null).sort((a, b) => Math.abs(b.pp) - Math.abs(a.pp))[0];
  // positions: from the price details stored with each valuation
  const posMap = snap => { const m = new Map(); Object.values(snap?.detail || {}).forEach(dt => (dt.items || []).forEach(it => { if (it.price == null || !it.symbol) return; const k = it.type + ":" + it.symbol, x = m.get(k) || {type: it.type, symbol: it.symbol, qty: 0, price: it.price}; x.qty += +it.qty || 0; x.price = it.price; m.set(k, x); })); return m; };
  const p1 = posMap(s1), p0 = posMap(s0);
  const allPos = [...p1.entries()].map(([k, x]) => { const o = p0.get(k), v1 = x.qty * x.price, v0 = o ? o.qty * o.price : 0;
    const h = allHoldings(true).find(z => z.h.type === x.type && (z.h.symbol || z.h.chain) === x.symbol)?.h || {type: x.type, symbol: x.symbol, name: x.symbol};
    return {k, h, name: h.name || x.symbol, d: v1 - v0, v: v1, pct: o && o.price ? x.price / o.price - 1 : null, isNew: !o}; });
  const positions = allPos.filter(x => Math.abs(x.d) >= 1), topPos = [...allPos].sort((a, b) => b.v - a.v)[0] || null;
  const posUp = positions.filter(x => x.d > 0).sort((a, b) => b.d - a.d), posDown = positions.filter(x => x.d < 0).sort((a, b) => a.d - b.d);
  const inc = incomeItems().filter(x => inP(x.date) && x.amount), byT = {};
  inc.forEach(x => byT[x.type] = (byT[x.type] || 0) + x.amount);
  const income = Object.entries(byT).filter(([, v]) => Math.abs(v) >= .01).map(([t, v]) => ({t, v})).sort((a, b) => b.v - a.v), incSum = income.reduce((t, x) => t + x.v, 0);
  const orders = DB.income.orders.filter(o => inP(o.date)), st = lfStats(orders);
  const free = orders.reduce((t, o) => t + freeFood(orderCalc(o)).free, 0);
  const before = DB.snapshots.filter(x => x.date < s1.date), athBefore = before.length ? Math.max(...before.map(total)) : -Infinity;
  const ms = (DB.plan?.milestones || []).filter(m => t0 != null && t0 < m && t1 >= m);
  // ranking: months of the year, or the last 12 months
  const mc = monthChanges(), series = Y ? mc.filter(x => x.m.startsWith(P)) : mc.filter(x => x.m <= P).slice(-12);
  const cur = !Y && mc.find(x => x.m === P), rank = cur ? [...mc].sort((a, b) => b.d - a.d).indexOf(cur) + 1 : null;
  const sinceBetter = cur ? [...mc.filter(x => x.m < P)].reverse().find(x => x.d > cur.d) : null;
  const bestM = Y && series.length ? [...series].sort((a, b) => b.d - a.d)[0] : null;
  // goal: next milestone and when, at the current pace
  const mls = [...(DB.plan?.milestones || [])].sort((a, b) => a - b), next = mls.find(m => m > t1), prevM = [...mls].reverse().find(m => m <= t1) || 0;
  const pace = growthStats()?.perMonth, eta = next && pace > 0 ? Math.ceil((next - t1) / pace) : null;
  return {P, Y, s0, s1, t0, t1, d, pct: t0 ? d / t0 : null, perDay: d != null ? d / days : null, cats, plats, posUp, posDown, income, incSum, orders, st, free,
    ath: before.length > 0 && t1 > athBefore, milestone: ms.at(-1), series, rank, nMonths: mc.length, cur, sinceBetter, bestM,
    keep: incSum > 0 && d != null ? d / incSum : null, topPos, alloc, shift: shift && Math.abs(shift.pp) >= 0.001 ? shift : null, next, prevM, eta, etaLabel: eta ? monthLabel(addMonths(s1.date, eta).slice(0, 7)) : null};
}
/** Highlights for the last slide and the share image; without amounts only percentages and names. */
const ppTxt = x => (x > 0.0005 ? "+" : x < -0.0005 ? "−" : "±") + Math.abs(x * 100).toLocaleString(LOCALE, {minimumFractionDigits: 1, maximumFractionDigits: 1}) + " Pp";
function recapHighlights(R, amounts = true) {
  const top = R.posUp.find(x => x.pct != null && x.pct > 0);
  return [R.d != null && (amounts ? `${R.d >= 0 ? "📈" : "📉"} Vermögen ${sEur0(R.d)} (${pct(R.pct)})` : `${R.d >= 0 ? "📈" : "📉"} Vermögen ${pct(R.pct)}`),
    R.ath && "🏆 Neues Allzeithoch",
    R.milestone && (amounts ? `🎯 ${eur0(R.milestone)} geknackt` : "🎯 Meilenstein geknackt"),
    !R.Y && R.cur && R.cur.d > 0 && R.sinceBetter === undefined && R.series.length > 2 && "🏅 Bester Monat bisher",
    R.plats[0]?.d > 0 && (amounts ? `🥇 ${R.plats[0].name} ${sEur0(R.plats[0].d)}` : `🥇 Stärkste Plattform: ${R.plats[0].name}`),
    top && `🚀 ${top.name} ${pct(top.pct)}`,
    R.shift && `🧩 ${R.shift.label} jetzt ${fmtPs.format(R.shift.sh)} (${ppTxt(R.shift.pp)})`,
    R.incSum > 0 && (amounts ? `💶 Einkommen ${eur0(R.incSum)}` : R.keep != null && R.keep > 0 ? `💶 Sparquote ${fmtPs.format(Math.min(R.keep, 9.99))}` : ""),
    `${moneyType(R).e} Geld-Typ: ${moneyType(R).n}`,
    R.st && (amounts && R.free > .005 ? `🍕 ${eur0(R.free)} gratis gegessen` : `🍕 ${R.st.count} Lieferando-Bestellung${R.st.count === 1 ? "" : "en"}`)].filter(Boolean);
}
/* ---------- Wrapped-2026-style extras: money type, receipt, trading card, time machine, twin month, investing age, book title ---------- */
const shareOf = (R, keys, prev) => R.alloc.filter(a => keys.includes(a.key)).reduce((t, a) => t + ((prev ? a.sh0 : a.sh) || 0), 0);
const MONEY_TYPES = [
  {k: "krypto", e: "🚀", n: "Krypto-Abenteurer", t: "Du magst es, wenn es schwankt – und hältst durch."},
  {k: "gold", e: "🪙", n: "Goldhamster", t: "Krisenfest: Edelmetall gibt dir Ruhe."},
  {k: "fuchs", e: "🦊", n: "Sparfuchs", t: "Von jedem Euro bleibt bei dir richtig viel hängen."},
  {k: "markt", e: "📈", n: "Marktmacher", t: "Dein Geld arbeitet an der Börse."},
  {k: "safe", e: "🛡️", n: "Sicherheits-Liebhaber", t: "Lieber verfügbar als verzockt."},
  {k: "mix", e: "⚖️", n: "Allrounder", t: "Schön verteilt – von allem etwas."},
];
function moneyType(R) {
  const cr = shareOf(R, ["krypto"]), mt = shareOf(R, ["edelmetalle"]), risk = shareOf(R, ["wertpapiere", "krypto"]), cash = shareOf(R, ["liquiditaet", "bargeld", "guthaben"]);
  const pick = cr >= .25 ? ["krypto", `${fmtPs.format(cr)} deines Vermögens sind Krypto.`] : mt >= .2 ? ["gold", `${fmtPs.format(mt)} stecken in Edelmetallen.`]
    : R.keep != null && R.keep >= .5 ? ["fuchs", `Sparquote ${fmtPs.format(Math.min(R.keep, 9.99))}.`] : risk >= .55 ? ["markt", `${fmtPs.format(risk)} in Aktien, ETFs und Krypto.`]
    : cash >= .5 ? ["safe", `${fmtPs.format(cash)} liegen auf Konten und als Guthaben.`] : ["mix", `Kein Bereich hat mehr als ${fmtPs.format(Math.max(...R.alloc.map(a => a.sh), 0))}.`];
  return {...MONEY_TYPES.find(x => x.k === pick[0]), why: pick[1]};
}
/** 110 minus the share in shares & crypto – the old rule of thumb, turned around. */
const investAge = sh => Math.max(18, Math.min(95, Math.round(110 - sh * 100)));
const rarity = sh => sh >= .3 ? ["Legendär", "#F59E0B"] : sh >= .15 ? ["Episch", "#A855F7"] : sh >= .05 ? ["Selten", "#3B82F6"] : ["Gewöhnlich", "#94A3B8"];
function bookTitle(R, mt) {
  const top = R.alloc[0]?.key, A = {wertpapiere: "Aktien", krypto: "Krypto", edelmetalle: "Gold", liquiditaet: "Tagesgeld", bargeld: "Bargeld", guthaben: "Gutscheine", sachwerte: "Sachwerte"}[top] || "Zahlen";
  const B = {krypto: "Mut", gold: "Glanz", fuchs: "Disziplin", markt: "Geduld", safe: "Gelassenheit", mix: "Balance"}[mt.k];
  const C = R.free > 20 ? "Gratis-Pizza" : R.incSum > 0 ? "ein Gehalt" : R.d > 0 ? "ein bisschen Glück" : "ein langer Atem";
  return `${A}, ${B} und ${C}`;
}
function wrappedSlides(R) {
  const S = [], name = periodName(R.P), mt = moneyType(R);
  // receipt
  if (R.t0 != null) {
    const market = R.d - R.incSum, line = (l, v, cls_ = "") => `<div class="rc-l ${cls_}"><span>${l}</span><span class="num">${v}</span></div>`;
    S.push({bg: "receipt", html: `<div class="st-top st-in" style="--d:.1s">Dein Kassenbon</div>
      <div class="rc st-in" style="--d:.25s"><div class="rc-h"><b>TRACKY</b><span>${esc(R.Y ? "Jahr " + R.P : name + " " + R.P.slice(0, 4))}</span><span>Bon Nr. ${esc(R.P.replace("-", ""))}</span></div>
        ${line(`Vermögen ${fmtDate(R.s0.date)}`, eur(R.t0))}
        ${R.incSum ? line("+ Einkommen", sEur(R.incSum)) : ""}
        ${line(R.incSum ? "± Märkte, Ausgaben & Rest" : "± Märkte & Rest", sEur(market), market >= 0 ? "pos" : "neg")}
        ${R.free > .005 ? line("Gratis gegessen 🍕", "(" + eur(R.free) + ")", "muted") : ""}
        <div class="rc-sep"></div>${line(`SUMME ${fmtDate(R.s1.date)}`, eur(R.t1), "tot")}
        ${line("Veränderung", `${sEur(R.d)} · ${pct(R.pct)}`, R.d >= 0 ? "pos" : "neg")}
        <div class="rc-bar" aria-hidden="true"></div><div class="rc-f">Danke für deinen Einkauf am Kapitalmarkt 😄</div></div>`});
  }
  // money type
  S.push({bg: "type", html: `<div class="st-top st-in" style="--d:.1s">Dein Geld-Typ</div>
    <div class="st-emoji st-in" style="--d:.2s">${mt.e}</div><h2 class="st-h st-in" style="--d:.3s">${esc(mt.n)}</h2>
    <p class="st-lead st-in" style="--d:.5s">${esc(mt.t)} <b>${esc(mt.why)}</b></p>
    <div class="mt-grid st-in" style="--d:.8s">${MONEY_TYPES.map(x => `<span class="${x.k === mt.k ? "on" : ""}">${x.e} ${esc(x.n)}</span>`).join("")}</div>`});
  // trading card of the biggest position (else platform)
  const tp = R.topPos, plat = R.plats.slice().sort((a, b) => b.v - a.v)[0];
  if (tp || plat) {
    const nm = tp ? tp.name : plat.name, val = tp ? tp.v : plat.v, dv = tp ? tp.d : plat.d, sh = R.t1 > 0 ? val / R.t1 : 0, [rr, rc] = rarity(sh);
    const logo = tp ? holdingLogo(tp.h, "lg") : platLogo(platByKey(plat.k) || {name: plat.name, accs: []}, "lg");
    S.push({bg: "card", html: `<div class="st-top st-in" style="--d:.1s">Deine Sammelkarte</div>
      <div class="tc st-in" style="--d:.25s;--rc:${rc}"><div class="tc-in"><div class="tc-top"><span class="tc-r">${rr}</span><span class="tc-n">#1</span></div>
        <div class="tc-logo">${logo}</div><b class="tc-name">${esc(nm)}</b><span class="tc-sub">${tp ? "Größte Position" : "Größte Plattform"}</span>
        <div class="tc-stats"><div><small>Wert</small><b class="num">${eur0(val)}</b></div><div><small>${R.Y ? "Im Jahr" : "Im Monat"}</small><b class="num ${cls(dv)}">${sEur0(dv)}</b></div><div><small>Anteil</small><b class="num">${fmtPs.format(sh)}</b></div></div></div></div>`});
  }
  // time machine
  const yAgo = snapAtOrBefore(addMonths(R.s1.date, -12)), first = DB.snapshots[0];
  if (first && first !== R.s1) {
    const stops = [[first, "Erste Bewertung"], ...(yAgo && yAgo !== first && yAgo !== R.s1 ? [[yAgo, "Vor einem Jahr"]] : []), [R.s1, "Jetzt"]];
    S.push({bg: "time", html: `<div class="st-top st-in" style="--d:.1s">Zeitmaschine</div>
      <h2 class="st-h st-in" style="--d:.2s">${sEur0(R.t1 - total(first))} seit dem Start</h2>
      <div class="tm-line">${stops.map(([sn, l], i) => `<div class="tm-stop st-in" style="--d:${.4 + i * .25}s"><span class="dot"></span><div><small>${l} · ${fmtDate(sn.date)}</small><b class="num">${eur0(total(sn))}</b>${i ? `<span class="num ${cls(total(sn) - total(stops[i - 1][0]))}">${sEur0(total(sn) - total(stops[i - 1][0]))}</span>` : ""}</div></div>`).join("")}</div>`});
  }
  // twin month (month recaps)
  if (!R.Y && R.cur && R.t0) {
    const pc = x => x.d / ((x.t - x.d) || 1), me = pc(R.cur), twin = monthChanges().filter(x => x.m !== R.P).sort((a, b) => Math.abs(pc(a) - me) - Math.abs(pc(b) - me))[0];
    if (twin) S.push({bg: "twin", html: `<div class="st-top st-in" style="--d:.1s">Dein Zwillingsmonat</div>
      <div class="tw st-in" style="--d:.3s"><div><small>${esc(monthLabel(R.P))}</small><b class="num">${pct(me)}</b></div><span class="tw-eq">≈</span><div><small>${esc(monthLabel(twin.m))}</small><b class="num">${pct(pc(twin))}</b></div></div>
      <p class="st-lead st-in" style="--d:.7s">Kein Monat war diesem so ähnlich wie der ${esc(monthLabel(twin.m))}: ${sEur0(twin.d)} damals, ${sEur0(R.d)} jetzt.</p>`});
  }
  // investing age with a guess (year recaps, needs last year)
  if (R.Y) {
    const now = investAge(shareOf(R, ["wertpapiere", "krypto"])), had = R.alloc.some(a => a.sh0 != null) ? investAge(shareOf(R, ["wertpapiere", "krypto"], true)) : null;
    if (had != null) S.push({bg: "age", html: `<div class="st-top st-in" style="--d:.1s">Dein Anlage-Alter</div>
      <h2 class="st-h st-in" style="--d:.2s">Mutiger oder vorsichtiger als im Jahr davor?</h2>
      <div class="ag-q st-in" style="--d:.4s"><button type="button" class="st-btn" data-guess="mutiger">🔥 Mutiger</button><button type="button" class="st-btn" data-guess="vorsichtiger">🧊 Vorsichtiger</button></div>
      <div class="ag-a" data-age-now="${now}" data-age-had="${had}" hidden><div class="ag-n num">${now}</div><p class="st-lead" data-age-txt></p></div>
      <p class="hint st-in" style="--d:.6s;color:rgba(255,255,255,.7);margin:0">Faustregel: 110 minus dein Anteil in Aktien & Krypto. Jünger = mutiger.</p>`});
    S.push({bg: "book", html: `<div class="st-top st-in" style="--d:.1s">Dein Jahr als Buch</div>
      <div class="bk st-in" style="--d:.3s"><div class="bk-c"><small>TRACKY VERLAG · ${esc(R.P)}</small><b>${esc(bookTitle(R, mt))}</b><span>Ein Finanzroman in ${R.series.length || 12} Kapiteln</span><i>${mt.e}</i></div></div>
      <p class="st-lead st-in" style="--d:.8s">Hauptfigur: <b>${esc(mt.n)}</b>. Wendepunkt: ${R.bestM ? `<b>${esc(periodName(R.bestM.m))}</b>` : "dein erster Monatsabschluss"}.</p>`});
  }
  return S;
}
function recapSlides(R) {
  const name = periodName(R.P), sub = R.Y ? "Dein Jahr" : R.P.slice(0, 4), inThe = R.Y ? `in ${R.P}` : `im ${name}`;
  const cnt = (v, f = "eur", cls_ = "") => `<span class="num st-count ${cls_}" data-count="${v}" data-f="${f}">${f === "eur" ? eur(0) : f === "seur" ? sEur(0) : "0"}</span>`;
  const bar = (label, v, max, color, i, right) => `<div class="st-bar st-in" style="--d:${.35 + i * .12}s"><div class="l"><span>${label}</span><b class="num ${right ? cls(v) : ""}">${right ? sEur0(v) : eur0(v)}</b></div><div class="t"><span style="--w:${Math.max(4, Math.abs(v) / (max || 1) * 100)}%;background:${color}"></span></div></div>`;
  const ring = (p, label) => `<div class="st-ring st-in" style="--d:.3s"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" pathLength="100" class="bg"/><circle cx="60" cy="60" r="52" pathLength="100" class="fg" style="--p:${Math.max(0, Math.min(1, p)) * 100}"/></svg><b>${label}</b></div>`;
  const S = [];
  const chips = [...recapMonths().slice(-6).map(m => [m, periodName(m, "short")]), ...recapYears().slice(-2).map(y => [y, "Jahr " + y])];
  S.push({bg: R.Y ? "year" : "intro", lottie: "growth", loop: true, html: `<div class="st-top st-in" style="--d:.1s">${R.Y ? "Dein Jahresrückblick" : "Dein Rückblick"}</div>
    <h1 class="st-hero st-in" style="--d:.25s">${esc(name)}<small>${esc(R.Y ? "Das war dein Jahr" : sub)}</small></h1>
    <div class="st-anim" data-anim></div>
    <p class="st-in st-lead" style="--d:.6s">Tippe rechts für weiter, links für zurück. Gedrückt halten pausiert.</p>
    <div class="st-months st-in" style="--d:.8s">${chips.map(([k, l]) => `<button type="button" data-month="${k}" class="${k === R.P ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`});
  S.push({bg: R.d == null || R.d >= 0 ? "up" : "down", html: `<div class="st-top st-in" style="--d:.1s">Dein Nettovermögen Ende ${esc(name)}</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(R.t1)}</div>
    ${R.d != null ? `<div class="st-chip st-in" style="--d:.7s">${sEur(R.d)} · ${pct(R.pct)}</div>
    <p class="st-lead st-in" style="--d:1s">${R.d >= 0 ? `Das sind <b>${sEur(R.perDay)}</b> pro Tag. ${R.d > 0 ? "Stark! 💪" : ""}` : `Ein Rücksetzer von <b>${eur(-R.d)}</b> – passiert. Der Trend zählt.`}</p>` : `<p class="st-lead st-in" style="--d:.7s">Deine erste Bewertung – ab jetzt siehst du hier, wie es sich entwickelt.</p>`}`});
  if (R.ath || R.milestone) S.push({bg: "gold", fx: true, html: `<div class="st-top st-in" style="--d:.1s">${R.ath ? "Rekord" : "Meilenstein"}</div>
    <div class="st-emoji st-in" style="--d:.2s">🏆</div>
    <h2 class="st-h st-in" style="--d:.35s">${R.milestone ? `${eur0(R.milestone)} geknackt!` : "Neues Allzeithoch!"}</h2>
    <p class="st-lead st-in" style="--d:.6s">${R.ath ? `So viel Vermögen hattest du noch nie: <b>${eur0(R.t1)}</b>.` : `Du liegst jetzt bei <b>${eur0(R.t1)}</b>.`}</p>`});
  if (R.series.length > 1) {
    const mx = Math.max(...R.series.map(x => Math.abs(x.d)), 1), hasNeg = R.series.some(x => x.d < 0), posShare = hasNeg ? Math.max(...R.series.map(x => Math.max(0, x.d))) / (Math.max(...R.series.map(x => Math.max(0, x.d))) + Math.max(...R.series.map(x => Math.max(0, -x.d))) || 1) : 1;
    const hl = R.Y ? R.bestM?.m : R.P;
    const head = R.Y ? `Bester Monat: ${esc(periodName(R.bestM.m))}` : R.cur?.d > 0 && R.sinceBetter === undefined ? "Dein bester Monat bisher!" : R.sinceBetter && R.sinceBetter.m < prevMonth(prevMonth(R.P)) ? `Dein bester Monat seit ${esc(monthLabel(R.sinceBetter.m))}` : R.cur?.d >= 0 ? `Platz ${R.rank} von ${R.nMonths} Monaten` : "Ein schwächerer Monat";
    S.push({bg: "rank", html: `<div class="st-top st-in" style="--d:.1s">${R.Y ? "Monat für Monat" : "Im Vergleich"}</div>
      <h2 class="st-h st-in" style="--d:.2s">${head}</h2>
      ${R.Y && R.bestM ? `<p class="st-lead st-in" style="--d:.35s"><b>${sEur0(R.bestM.d)}</b> in einem Monat.</p>` : ""}
      <div class="st-cols st-in" style="--d:.4s;--pos:${posShare}">${R.series.map((x, i) => `<div class="c ${x.m === hl ? "cur" : ""}"><div class="up">${x.d > 0 ? `<span style="--h:${x.d / mx * 100}%;--i:${i}"></span>` : ""}</div><div class="dn">${x.d < 0 ? `<span style="--h:${-x.d / mx * 100}%;--i:${i}"></span>` : ""}</div><small>${esc(periodName(x.m, "narrow"))}</small></div>`).join("")}</div>`});
  }
  if (R.cats.length) { const mx = Math.max(...R.cats.map(c => Math.abs(c.d))); S.push({bg: "cats", html: `<div class="st-top st-in" style="--d:.1s">Wo sich etwas bewegt hat</div>
    <h2 class="st-h st-in" style="--d:.2s">${R.cats[0].d >= 0 ? `${esc(R.cats[0].label)} hat am meisten zugelegt` : `${esc(R.cats[0].label)} hat am meisten nachgegeben`}</h2>
    <div class="st-bars">${R.cats.map((c, i) => bar(esc(c.label), c.d, mx, c.d >= 0 ? catColor(c.key) : "var(--st-neg)", i, true)).join("")}</div>`}); }
  if (R.alloc.length > 1) {
    let acc = 0;
    const segs = R.alloc.map((x, i) => { const seg = `<circle cx="60" cy="60" r="46" pathLength="100" style="stroke:${catColor(x.key)};--len:${Math.max(0, x.sh * 100 - .6)};--off:${-acc};--i:${i}"/>`; acc += x.sh * 100; return seg; }).join("");
    const stack = (key, lbl) => `<div class="st-stack"><span class="lbl">${lbl}</span><div class="t">${R.alloc.map((x, i) => (x[key] || 0) > 0 ? `<span style="--w:${x[key] * 100}%;background:${catColor(x.key)};--i:${i}"></span>` : "").join("")}</div></div>`;
    const top = R.alloc[0];
    S.push({bg: "alloc", html: `<div class="st-top st-in" style="--d:.1s">Deine Aufteilung</div>
      <h2 class="st-h st-in" style="--d:.2s">${R.shift ? `${esc(R.shift.label)} ${R.shift.pp > 0 ? "hat an Gewicht gewonnen" : "hat an Gewicht verloren"}` : `${esc(top.label)} ist dein größter Bereich`}</h2>
      <div class="st-alloc st-in" style="--d:.3s"><div class="st-donut"><svg viewBox="0 0 120 120" aria-hidden="true">${segs}</svg><span><b>${Math.round(top.sh * 100)} %</b><small>${esc(top.label)}</small></span></div>
        <div class="st-legend">${R.alloc.slice(0, 6).map((x, i) => `<div class="st-in" style="--d:${.45 + i * .08}s"><i style="background:${catColor(x.key)}"></i><span>${esc(x.label)}</span><b class="num">${fmtPs.format(x.sh)}</b>${x.pp != null ? `<small class="num ${Math.abs(x.pp) < .0005 ? "" : x.pp > 0 ? "pos" : "neg"}">${ppTxt(x.pp)}</small>` : ""}</div>`).join("")}</div></div>
      ${R.alloc.some(x => x.sh0 != null) ? `<div class="st-in" style="--d:.9s;display:grid;gap:8px">${stack("sh0", R.s0 ? fmtDate(R.s0.date) : "Vorher")}${stack("sh", fmtDate(R.s1.date))}</div>` : ""}`});
  }
  if (R.posUp.length || R.posDown.length) {
    const row = (x, i) => `<div class="st-pos st-in" style="--d:${.3 + i * .12}s">${holdingLogo(x.h)}<span class="n"><b>${esc(x.name)}</b><small>${x.isNew ? "neu dazu" : x.pct != null ? `Kurs ${pct(x.pct)}` : ""}</small></span><b class="num ${cls(x.d)}">${sEur0(x.d)}</b></div>`;
    S.push({bg: "pos", html: `<div class="st-top st-in" style="--d:.1s">Deine Positionen</div>
      <h2 class="st-h st-in" style="--d:.2s">${R.posUp[0] ? `${esc(R.posUp[0].name)} war dein Zugpferd` : "Ein Monat zum Durchatmen"}</h2>
      <div class="st-poslist">${[...R.posUp.slice(0, 3), ...R.posDown.slice(0, 2)].map(row).join("")}</div>
      <p class="hint st-in" style="--d:1s;color:rgba(255,255,255,.7);margin:0">Wertänderung inklusive Käufen und Verkäufen, aus deinen Live-Positionen.</p>`});
  }
  if (R.plats.length) { const best = R.plats[0], worst = R.plats.at(-1), pl = k => platLogo(platByKey(k) || {name: k, accs: []}, "lg");
    S.push({bg: "plats", html: `<div class="st-top st-in" style="--d:.1s">Deine Plattformen</div>
    ${best.d > 0 ? `<div class="st-card st-in" style="--d:.25s"><span class="eb">${R.Y ? "Gewinner des Jahres" : "Gewinner des Monats"}</span><div class="row">${pl(best.k)}<b>${esc(best.name)}</b><span class="num pos">${sEur0(best.d)}</span></div></div>` : ""}
    ${worst.d < 0 ? `<div class="st-card st-in" style="--d:.5s"><span class="eb">Am meisten verloren</span><div class="row">${pl(worst.k)}<b>${esc(worst.name)}</b><span class="num neg">${sEur0(worst.d)}</span></div></div>` : ""}
    <p class="st-lead st-in" style="--d:.8s">${R.plats.filter(x => x.d > 0).length} von ${R.plats.length} Plattformen mit Bewegung sind gewachsen.</p>`}); }
  if (R.income.length) { const mx = Math.max(...R.income.map(x => Math.abs(x.v))); S.push({bg: "income", html: `<div class="st-top st-in" style="--d:.1s">Dein Einkommen ${inThe}</div>
    <div class="st-emoji st-in" style="--d:.15s">💶</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(R.incSum)}</div>
    <div class="st-bars">${R.income.map((x, i) => bar(esc(INC_TYPES[x.t]?.label || x.t), x.v, mx, INC_TYPES[x.t]?.color || "#fff", i)).join("")}</div>`}); }
  if (R.keep != null) S.push({bg: "save", html: `<div class="st-top st-in" style="--d:.1s">Sparquote</div>
    ${ring(R.keep, fmtPs.format(Math.max(-9.99, Math.min(R.keep, 9.99))))}
    <p class="st-lead st-in" style="--d:.8s">${R.keep >= 1 ? `Dein Vermögen ist stärker gewachsen als dein Einkommen – deine Anlagen haben mitgearbeitet. 🚀` : R.keep > 0 ? `Von <b>${eur0(R.incSum)}</b> Einkommen ist dein Vermögen um <b>${eur0(R.d)}</b> gewachsen.` : `Diesmal ist dein Vermögen trotz Einkommen gesunken – Ausgaben oder Kursverluste.`}</p>`});
  if (R.st) S.push({bg: "food", lottie: "delivery", html: `<div class="st-top st-in" style="--d:.1s">Lieferando</div>
    <div class="st-anim sm" data-anim></div>
    <h2 class="st-h st-in" style="--d:.25s">${R.st.count} Bestellung${R.st.count === 1 ? "" : "en"}</h2>
    ${R.free > .005 ? `<p class="st-lead st-in" style="--d:.45s">Davon hast du Essen im Wert von</p><div class="st-big st-in" style="--d:.55s">${cnt(R.free)}</div><p class="st-lead st-in" style="--d:.8s">gratis gegessen. 🍕</p>` : ""}
    <div class="st-card st-in" style="--d:1s"><span class="eb">Lieblingsrestaurant</span><div class="row">${restLogo(R.st.restaurants[0].name)}<b>${esc(R.st.restaurants[0].name)}</b><span class="num">${R.st.restaurants[0].n}×</span></div></div>`});
  if (R.next) S.push({bg: "goal", html: `<div class="st-top st-in" style="--d:.1s">Nächstes Ziel</div>
    <h2 class="st-h st-in" style="--d:.2s">${eur0(R.next)}</h2>
    ${ring((R.t1 - R.prevM) / (R.next - R.prevM), fmtPs.format((R.t1 - R.prevM) / (R.next - R.prevM)))}
    <p class="st-lead st-in" style="--d:.8s">Noch <b>${eur0(R.next - R.t1)}</b>.${R.etaLabel ? ` In deinem Tempo bist du etwa im <b>${esc(R.etaLabel)}</b> dort.` : ""}</p>`});
  S.push(...wrappedSlides(R));
  const hl = recapHighlights(R, true);
  S.push({bg: "outro", html: `<div class="st-top st-in" style="--d:.1s">Das war ${R.Y ? "dein Jahr" : "dein " + esc(name)}</div>
    <div class="st-list">${hl.map((x, i) => `<div class="st-in" style="--d:${.25 + i * .12}s">${esc(x)}</div>`).join("")}</div>
    <div class="st-actions st-in" style="--d:${.4 + hl.length * .12}s"><button class="st-btn" type="button" data-share>Als Bild teilen</button><button class="st-btn" type="button" data-again>Nochmal</button><button class="st-btn primary" type="button" data-close>Fertig</button></div>
    <label class="st-amt st-in" style="--d:${.5 + hl.length * .12}s"><input type="checkbox" data-amounts> Beträge im Bild zeigen</label>`});
  return S;
}
/** Shareable story image (1080×1920); without amounts by default. */
async function recapShareImage(R, amounts) {
  const W = 1080, H = 1920, cv = Object.assign(document.createElement("canvas"), {width: W, height: H}), g = cv.getContext("2d");
  try { await Promise.all(["600 30px Inter", "800 30px Inter"].map(f => document.fonts.load(f))); } catch {}
  const F = (w, sz) => `${w} ${sz}px Inter, system-ui, -apple-system, sans-serif`;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = "#0C3B2E"; g.fillRect(0, 0, W, H);
  rr(80, 110, 72, 72, 18); g.fillStyle = "rgba(255,255,255,.14)"; g.fill();
  g.strokeStyle = "#34D399"; g.lineWidth = 7; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  [[17, 49], [30, 34], [39, 42], [55, 24]].forEach(([x, y], i) => i ? g.lineTo(80 + x, 110 + y) : g.moveTo(80 + x, 110 + y)); g.stroke();
  g.fillStyle = "#fff"; g.font = F(800, 44); g.fillText("Tracky", 172, 162);
  g.fillStyle = "rgba(255,255,255,.8)"; g.font = F(700, 34); g.fillText(R.Y ? "Mein Jahresrückblick" : "Mein Rückblick", 80, 360);
  g.fillStyle = "#fff"; g.font = F(800, R.Y ? 210 : 170); g.fillText(periodName(R.P), 72, R.Y ? 560 : 540);
  if (!R.Y) { g.fillStyle = "rgba(255,255,255,.7)"; g.font = F(600, 64); g.fillText(R.P.slice(0, 4), 80, 630); }
  const hl = recapHighlights(R, amounts).slice(0, 7);
  hl.forEach((t, i) => { const y = 740 + i * 150; rr(72, y, W - 144, 124, 30); g.fillStyle = "rgba(255,255,255,.13)"; g.fill(); g.fillStyle = "#fff"; g.font = F(700, 46);
    let txt = t; while (g.measureText(txt).width > W - 220 && txt.length > 4) txt = txt.slice(0, -2); g.fillText(txt === t ? t : txt + "…", 112, y + 78); });
  g.fillStyle = "rgba(255,255,255,.6)"; g.font = F(600, 30); g.fillText("erstellt mit Tracky", 80, H - 90);
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const file = new File([blob], `tracky-rueckblick-${R.P}.png`, {type: "image/png"});
  try { if (navigator.canShare?.({files: [file]})) { await navigator.share({files: [file], title: "Mein Rückblick"}); return "shared"; } } catch (e) { if (e?.name === "AbortError") return "aborted"; }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {href: url, download: file.name}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Bild gespeichert");
  return "saved";
}
/** Story player: full screen, tap right/left, hold to pause, swipe down to close.
    slides: [{bg, html, lottie?, loop?, fx?}]; opts.bind(slideEl, api) wires slide-specific buttons. */
function openStory(S, opts = {}) {
  $("#story")?.remove();
  const DUR = opts.duration || 7000;
  const el = document.createElement("div");
  el.id = "story"; el.className = "story" + (opts.cls ? " " + opts.cls : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", opts.label || "Story");
  el.innerHTML = `<div class="st-frame"><div class="st-prog">${S.map(() => '<span><i></i></span>').join("")}</div>
    <button class="st-x" type="button" data-close aria-label="Schließen">${I.x}</button>
    <div class="st-slide" aria-live="polite"></div>
    <button class="st-nav prev" type="button" aria-label="Zurück"></button><button class="st-nav next" type="button" aria-label="Weiter"></button></div>`;
  document.body.append(el); document.body.classList.add("story-open");
  const prevFocus = document.activeElement;
  let i = 0, t0 = 0, paused = false, pausedAt = 0, raf = 0;
  const bars = $$(".st-prog i", el), slide = $(".st-slide", el), frame = $(".st-frame", el);
  const countUp = root => $$("[data-count]", root).forEach(c => {
    const v = +c.dataset.count, f = c.dataset.f, fmt = x => f === "eur" ? eur(x) : f === "seur" ? sEur(x) : Math.round(x).toLocaleString(LOCALE);
    if (reduced()) { c.textContent = fmt(v); return; }
    const s0 = performance.now(), delay = parseFloat(getComputedStyle(c.closest(".st-in") || c).animationDelay) * 1000 || 0;
    const step = t => { const k = Math.min(1, Math.max(0, (t - s0 - delay) / 1100)), e = 1 - Math.pow(1 - k, 3); c.textContent = fmt(v * e); if (k < 1 && c.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  const api = {
    get index() { return i; },
    pause(on) { if (on && !paused) { paused = true; pausedAt = performance.now(); } else if (!on && paused) { paused = false; t0 += performance.now() - pausedAt; } },
    show: n => show(n), close: q => close(q),
  };
  const show = n => {
    i = Math.max(0, Math.min(S.length - 1, n));
    const sl = S[i]; frame.dataset.bg = sl.bg;
    slide.innerHTML = `<div class="st-body">${sl.html}</div>${sl.fx ? '<div class="st-fx" data-fx></div>' : ""}`;
    bars.forEach((b, j) => { b.style.transition = "none"; b.style.width = j < i ? "100%" : "0%"; });
    countUp(slide);
    if (sl.lottie) { const a = $("[data-anim]", slide); if (a) playLottie(a, sl.lottie, !!sl.loop); }
    if (sl.fx) playLottie($("[data-fx]", slide), "confetti");
    $("[data-again]", slide)?.addEventListener("click", e => { e.stopPropagation(); show(0); });
    $$("[data-close]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); close(); });
    opts.bind?.(slide, api);
    if (n > 0) navigator.vibrate?.(6);
    t0 = performance.now(); paused = false; pausedAt = 0;
  };
  const tick = t => {
    if (!el.isConnected) return;
    if (!paused && i < S.length - 1) {
      const k = Math.min(1, (t - t0) / DUR); bars[i].style.width = k * 100 + "%";
      if (k >= 1) show(i + 1);
    } else if (i === S.length - 1) bars[i].style.width = "100%";
    raf = requestAnimationFrame(tick);
  };
  const close = quiet => { cancelAnimationFrame(raf); document.removeEventListener("keydown", onKey, true); el.classList.add("closing"); document.body.classList.remove("story-open"); setTimeout(() => el.remove(), quiet ? 0 : 220); if (!quiet) prevFocus?.focus?.(); opts.onClose?.(); };
  const onKey = e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); i < S.length - 1 ? show(i + 1) : close(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1); }
  };
  document.addEventListener("keydown", onKey, true);
  $(".st-x", el).onclick = () => close();
  $(".st-nav.next", el).onclick = () => i < S.length - 1 ? show(i + 1) : close();
  $(".st-nav.prev", el).onclick = () => show(i - 1);
  let hold = null, y0 = null, suppress = false;
  frame.addEventListener("pointerdown", e => { y0 = e.clientY; hold = setTimeout(() => { api.pause(true); frame.classList.add("paused"); }, 180); });
  const up = e => { clearTimeout(hold); if (frame.classList.contains("paused")) { api.pause(false); frame.classList.remove("paused"); suppress = true; setTimeout(() => suppress = false, 50); } if (y0 != null && e.clientY - y0 > 110) close(); y0 = null; };
  frame.addEventListener("pointerup", up); frame.addEventListener("pointercancel", up);
  $$(".st-nav", el).forEach(b => b.addEventListener("click", e => { if (suppress) e.stopImmediatePropagation(); }, true));
  show(0); $(".st-x", el).focus({preventScroll: true}); raf = requestAnimationFrame(tick);
  return el;
}
function openRecap(M = recapDefault()) {
  const R = M && recapData(M); if (!R) { toast("Für diesen Zeitraum gibt es noch keine Bewertung."); return; }
  if (R.Y) { if (store.get("recap-seen-y", "") < M) store.set("recap-seen-y", M); } else if (store.get("recap-seen", "") < M) store.set("recap-seen", M);
  return openStory(recapSlides(R), {label: R.Y ? "Jahresrückblick" : "Monatsrückblick", bind: (slide, api) => {
    $$("[data-month]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); api.close(true); openRecap(b.dataset.month); });
    $("[data-amounts]", slide)?.addEventListener("click", e => e.stopPropagation());
    $$("[data-guess]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); api.pause(true);
      const a = $(".ag-a", slide), now = +a.dataset.ageNow, had = +a.dataset.ageHad, truth = now < had ? "mutiger" : now > had ? "vorsichtiger" : "gleich";
      a.hidden = false; $(".ag-q", slide).hidden = true;
      $("[data-age-txt]", a).innerHTML = `${truth === b.dataset.guess ? "Richtig getippt! 🎯" : truth === "gleich" ? "Fast – es ist gleich geblieben." : "Knapp daneben."} Dein Depot ist jetzt <b>${now}</b> Jahre alt, im Jahr davor <b>${had}</b>.`;
      setTimeout(() => api.pause(false), 2500); });
    $("[data-share]", slide)?.addEventListener("click", async e => { e.stopPropagation(); const b = e.currentTarget; b.textContent = "Bild wird erstellt …"; api.pause(true); await recapShareImage(R, $("[data-amounts]", slide)?.checked); api.pause(false); if (b.isConnected) b.textContent = "Als Bild teilen"; });
  }});
}
/* ---------- Lieferando story: shareable with colleagues; profit and free food only on a private slide ---------- */
const lfPeriodOrders = P => DB.income.orders.filter(o => P === "all" || (/^\d{4}$/.test(P) ? o.date.slice(0, 4) === P : monthOf(o.date) === P));
const lfPeriodLabel = P => P === "all" ? "Gesamt" : /^\d{4}$/.test(P) ? P : monthLabel(P).split(" ")[0];
/** Chips on the first slide: the last months with orders, every year, everything. */
const lfPeriodChips = () => { const ms = [...new Set(DB.income.orders.map(o => monthOf(o.date)))].sort(), ys = [...new Set(ms.map(m => m.slice(0, 4)))];
  return [...ms.slice(-4).map(m => [m, parseD(m + "-01").toLocaleDateString(LOCALE, {month: "short"})]), ...ys.map(y => [y, "Jahr " + y]), ["all", "Gesamt"]]; };
/* Lieferando story extras (2026 style). Team view: never profit or free food. */
const LF_TYPES = [
  {k: "stamm", e: "🏠", n: "Stammgäste", t: "Ihr wisst, was ihr wollt – und wo es das gibt."},
  {k: "entdecker", e: "🧭", n: "Entdecker", t: "Jedes Mal ein neues Restaurant? Gern!"},
  {k: "team", e: "👥", n: "Teamplayer", t: "Allein bestellen? Gibt's bei euch nicht."},
  {k: "gourmet", e: "🍷", n: "Gourmets", t: "Wenn schon, dann richtig."},
  {k: "spar", e: "🏷️", n: "Schnäppchenjäger", t: "Satt werden zum kleinen Preis."},
  {k: "alles", e: "🍽️", n: "Allesesser", t: "Von allem ein bisschen – Hauptsache lecker."},
];
function lfType(st) {
  const top = st.restaurants[0], share = top.n / st.count, distinct = st.restaurants.length, perHead = st.avg / Math.max(1, st.persons);
  const k = st.count >= 3 && share >= .5 ? ["stamm", `${top.name} bei ${Math.round(share * 100)} % der Bestellungen.`]
    : st.count >= 4 && distinct / st.count >= .7 ? ["entdecker", `${distinct} verschiedene Restaurants bei ${st.count} Bestellungen.`]
    : st.persons >= 3.5 ? ["team", `Im Schnitt ${st.persons.toLocaleString(LOCALE, {maximumFractionDigits: 1})} Leute pro Bestellung.`]
    : perHead >= 17 ? ["gourmet", `Rund ${eur(perHead)} pro Person.`]
    : perHead <= 11 ? ["spar", `Nur rund ${eur(perHead)} pro Person.`] : ["alles", `${distinct} Restaurants, ${st.count} Bestellungen.`];
  return {...LF_TYPES.find(x => x.k === k[0]), why: k[1]};
}
function lfWrapped(st, orders, team, label, profit, free) {
  const S = [], ty = lfType(st);
  // receipt
  const line = (l, v, c = "") => `<div class="rc-l ${c}"><span>${l}</span><span class="num">${v}</span></div>`;
  S.push({bg: "lfr", html: `<div class="st-top st-in" style="--d:.1s">Euer Bestell-Bon</div>
    <div class="rc st-in" style="--d:.25s"><div class="rc-h"><b>LIEFERANDO</b><span>${esc(label)}</span><span>${st.count} Bestellung${st.count === 1 ? "" : "en"}</span></div>
      ${st.restaurants.slice(0, 6).map(r => line(`${r.n}× ${esc(r.name.slice(0, 20))}`, eur(r.sum))).join("")}
      ${st.restaurants.length > 6 ? line(`+ ${st.restaurants.length - 6} weitere`, eur(st.restaurants.slice(6).reduce((t, r) => t + r.sum, 0)), "muted") : ""}
      <div class="rc-sep"></div>${line("davon Gebühren", eur(st.fees), "muted")}${line("SUMME", eur(st.sum), "tot")}
      ${!team ? `<div class="rc-sep"></div>${line("Dein Gewinn 🔒", sEur(profit), "pos")}${free > .005 ? line("Gratis gegessen 🔒", eur(free), "pos") : ""}` : ""}
      <div class="rc-bar" aria-hidden="true"></div><div class="rc-f">Guten Appetit! 🍕</div></div>`});
  // type
  S.push({bg: "lfp2", html: `<div class="st-top st-in" style="--d:.1s">Euer Bestell-Typ</div>
    <div class="st-emoji st-in" style="--d:.2s">${ty.e}</div><h2 class="st-h st-in" style="--d:.3s">${esc(ty.n)}</h2>
    <p class="st-lead st-in" style="--d:.5s">${esc(ty.t)} <b>${esc(ty.why)}</b></p>
    <div class="mt-grid lf st-in" style="--d:.8s">${LF_TYPES.map(x => `<span class="${x.k === ty.k ? "on" : ""}">${x.e} ${esc(x.n)}</span>`).join("")}</div>`});
  // trading card of the favourite restaurant
  const top = st.restaurants[0], sh = top.n / st.count, [rr, rc] = rarity(sh);
  S.push({bg: "lfc", html: `<div class="st-top st-in" style="--d:.1s">Eure Sammelkarte</div>
    <div class="tc st-in" style="--d:.25s;--rc:${rc}"><div class="tc-in"><div class="tc-top"><span class="tc-r">${rr}</span><span class="tc-n">#1</span></div>
      <div class="tc-logo">${restLogo(top.name, "lg")}</div><b class="tc-name">${esc(top.name)}</b><span class="tc-sub">Lieblingsrestaurant</span>
      <div class="tc-stats"><div><small>Bestellt</small><b class="num">${top.n}×</b></div><div><small>Summe</small><b class="num">${eur0(top.sum)}</b></div><div><small>Anteil</small><b class="num">${fmtPs.format(sh)}</b></div></div></div></div>`});
  // quiz: which restaurant was number 1?
  if (st.restaurants.length >= 3) {
    const opts = st.restaurants.slice(0, 3).map(r => r.name), order = [1, 0, 2].map(i => opts[i]);   // fixed shuffle: the winner is not first
    S.push({bg: "lfq", html: `<div class="st-top st-in" style="--d:.1s">Quiz</div><h2 class="st-h st-in" style="--d:.2s">Welches Restaurant war die Nummer 1?</h2>
      <div class="lq st-in" style="--d:.4s">${order.map(n => `<button type="button" class="st-btn" data-lfq="${esc(n)}" data-right="${n === opts[0] ? 1 : 0}">${restLogo(n)} ${esc(n)}</button>`).join("")}</div>
      <p class="st-lead lq-a" hidden></p>`});
  }
  // inseparable duo
  const pairs = {};
  orders.forEach(o => { const cs = [...new Set((o.participants || []).map(z => z.code))].sort(); for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const k = cs[i] + "+" + cs[j]; pairs[k] = (pairs[k] || 0) + 1; } });
  const duo = Object.entries(pairs).sort((a, b) => b[1] - a[1])[0];
  if (duo && duo[1] >= 2) { const [a, b] = duo[0].split("+");
    S.push({bg: "lfd", html: `<div class="st-top st-in" style="--d:.1s">Das unzertrennliche Duo</div>
      <div class="tw st-in" style="--d:.3s"><div><b class="code st-code" style="font-size:22px!important">${esc(a)}</b></div><span class="tw-eq">🤝</span><div><b class="code st-code" style="font-size:22px!important">${esc(b)}</b></div></div>
      <p class="st-lead st-in" style="--d:.6s"><b>${duo[1]}×</b> zusammen bestellt – öfter als alle anderen.</p>`}); }
  // since the first order
  const first = DB.income.orders.slice().sort((x, y) => x.date.localeCompare(y.date))[0];
  if (first) S.push({bg: "lft", html: `<div class="st-top st-in" style="--d:.1s">Zeitmaschine</div>
    <h2 class="st-h st-in" style="--d:.2s">${DB.income.orders.length} Bestellungen seit dem ${fmtDate(first.date)}</h2>
    <div class="tm-line"><div class="tm-stop st-in" style="--d:.4s"><span class="dot"></span><div><small>Die allererste · ${fmtDate(first.date)}</small><b>${esc(first.restaurant || "Lieferando")}</b></div></div>
      <div class="tm-stop st-in" style="--d:.65s"><span class="dot"></span><div><small>${esc(label)}</small><b class="num">${st.count} Bestellung${st.count === 1 ? "" : "en"}</b></div></div></div>`});
  // the saga as a book
  const day = WEEKDAYS[st.topDay].replace(/^(\w)/, c => c) + "e";
  S.push({bg: "lfb", html: `<div class="st-top st-in" style="--d:.1s">Eure Saga</div>
    <div class="bk st-in" style="--d:.3s"><div class="bk-c lf"><small>LIEFERANDO-SAGA · ${esc(label)}</small><b>${esc(top.name)}, ${esc(day)} und ${st.persons >= 3 ? "ein volles Büro" : "gute Gesellschaft"}</b><span>${st.count} Kapitel</span><i>${ty.e}</i></div></div>`});
  return S;
}
function lfStorySlides(orders, label, team, P) {
  const st = lfStats(orders); if (!st) return null;
  const cs = orders.map(orderCalc), profit = cs.reduce((t, c) => t + c.profit, 0), free = orders.reduce((t, o) => t + freeFood(orderCalc(o)).free, 0);
  const cnt = (v, f = "eur") => `<span class="num" data-count="${v}" data-f="${f}">${f === "n" ? "0" : eur(0)}</span>`;
  const S = [];
  S.push({bg: "lf1", lottie: "lfhero", loop: true, html: `<div class="st-top st-in" style="--d:.1s">Deine Lieferando-Story</div>
    <h1 class="st-hero st-in" style="--d:.25s">${esc(label)}<small>${st.count} Bestellung${st.count === 1 ? "" : "en"}</small></h1>
    <div class="st-anim lf" data-anim></div>
    ${P ? `<div class="st-months st-in" style="--d:.5s">${lfPeriodChips().map(([k, l]) => `<button type="button" data-lfp="${k}" class="${k === P ? "on" : ""}">${esc(l)}</button>`).join("")}</div>` : ""}
    <p class="st-lead st-in" style="--d:.6s">Tippe dich durch – am Ende kannst du sie als Bild mit deinen Kollegen teilen.</p>`});
  S.push({bg: "lf2", html: `<div class="st-top st-in" style="--d:.1s">Zusammen bestellt</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(st.sum)}</div>
    <p class="st-lead st-in" style="--d:.6s">in <b>${st.count}</b> Bestellung${st.count === 1 ? "" : "en"} · Ø <b>${eur(st.avg)}</b> · Ø <b>${st.persons.toLocaleString(LOCALE, {maximumFractionDigits: 1})}</b> Personen</p>
    <div class="st-card st-in" style="--d:.9s"><span class="eb">Liefer- und Servicegebühren</span><div class="row"><b>insgesamt</b><span class="num">${eur(st.fees)}</span></div></div>`});
  const mR = Math.max(...st.restaurants.map(r => r.n));
  S.push({bg: "lf3", html: `<div class="st-top st-in" style="--d:.1s">Lieblingsrestaurants</div>
    <h2 class="st-h st-in" style="--d:.2s">${esc(st.restaurants[0].name)} ist die Nummer 1</h2>
    <div class="st-poslist">${st.restaurants.slice(0, 5).map((r, i) => `<div class="st-pos st-in" style="--d:${.35 + i * .12}s"><span class="st-rank">${i + 1}</span>${restLogo(r.name)}<span class="n"><b>${esc(r.name)}</b><span class="st-mini"><i style="--w:${r.n / mR * 100}%"></i></span></span><b class="num">${r.n}×</b></div>`).join("")}</div>`});
  if (st.people.length) { const mP = Math.max(...st.people.map(p => p.n));
    S.push({bg: "lf4", html: `<div class="st-top st-in" style="--d:.1s">Deine Mitbesteller</div>
    <h2 class="st-h st-in" style="--d:.2s"><span class="code st-code">${esc(st.people[0].code)}</span> war am öftesten dabei</h2>
    <div class="st-poslist">${st.people.slice(0, 5).map((p, i) => `<div class="st-pos st-in" style="--d:${.35 + i * .12}s"><span class="st-rank">${i + 1}</span><span class="code st-code">${esc(p.code)}</span><span class="n"><span class="st-mini"><i style="--w:${p.n / mP * 100}%"></i></span></span><b class="num">${p.n}×</b></div>`).join("")}</div>
    ${st.eater ? `<p class="st-lead st-in" style="--d:1s">Größter Hunger: <b>${esc(st.eater.code)}</b> mit Ø ${eur(st.eater.avg)} pro Bestellung 🍔</p>` : ""}`}); }
  const days = [1, 2, 3, 4, 5, ...[6, 0].filter(d => st.weekdays[d])], mW = Math.max(...st.weekdays, 1);
  S.push({bg: "lf5", html: `<div class="st-top st-in" style="--d:.1s">Wann ihr bestellt</div>
    <h2 class="st-h st-in" style="--d:.2s">${WEEKDAYS[st.topDay]} ist Lieferando-Tag</h2>
    <div class="st-cols st-in" style="--d:.4s;--pos:1">${days.map((d, i) => `<div class="c ${d === st.topDay ? "cur" : ""}"><div class="up">${st.weekdays[d] ? `<span style="--h:${st.weekdays[d] / mW * 100}%;--i:${i}"></span>` : ""}</div><div class="dn"></div><small>${WEEKDAYS[d].slice(0, 2)}</small></div>`).join("")}</div>`});
  S.push({bg: "lf6", html: `<div class="st-top st-in" style="--d:.1s">Rekorde</div>
    <div class="st-card st-in" style="--d:.25s"><span class="eb">Größte Bestellung</span><div class="row">${restLogo(st.max.o.restaurant || "Lieferando")}<b>${esc(st.max.o.restaurant || "Lieferando")}</b><span class="num">${eur(st.max.c.B)}</span></div><small style="opacity:.75">${fmtDate(st.max.o.date)} · ${(st.max.o.participants || []).length + 1} Personen</small></div>
    <div class="st-card st-in" style="--d:.5s"><span class="eb">Kleinste Bestellung</span><div class="row">${restLogo(st.min.o.restaurant || "Lieferando")}<b>${esc(st.min.o.restaurant || "Lieferando")}</b><span class="num">${eur(st.min.c.B)}</span></div><small style="opacity:.75">${fmtDate(st.min.o.date)}</small></div>
    ${st.bigGroup && (st.bigGroup.o.participants || []).length > 1 ? `<p class="st-lead st-in" style="--d:.8s">Größte Runde: <b>${(st.bigGroup.o.participants || []).length + 1} Personen</b> bei ${esc(st.bigGroup.o.restaurant || "Lieferando")}.</p>` : ""}`});
  if (!team) S.push({bg: "lfp", html: `<div class="st-top st-in" style="--d:.1s">🔒 Nur für dich</div>
    <h2 class="st-h st-in" style="--d:.2s">Dein Gewinn</h2>
    <div class="st-big st-in" style="--d:.3s">${cnt(profit)}</div>
    ${free > .005 ? `<p class="st-lead st-in" style="--d:.7s">Und Essen im Wert von <b>${eur(free)}</b> hast du gratis gegessen. 🍕</p>` : ""}
    <p class="hint st-in" style="--d:1s;color:rgba(255,255,255,.7);margin:0">Diese Folie kommt nicht ins geteilte Bild.</p>`});
  S.push(...lfWrapped(st, orders, team, label, profit, free));
  S.push({bg: "lf1", html: `<div class="st-top st-in" style="--d:.1s">Das war ${esc(label)}</div>
    <div class="st-list">${[`🛵 ${st.count} Bestellungen`, `🏆 ${st.restaurants[0].name}`, st.people[0] && `🙋 ${st.people[0].code} ${st.people[0].n}× dabei`, `📅 ${WEEKDAYS[st.topDay]}`].filter(Boolean).map((x, i) => `<div class="st-in" style="--d:${.25 + i * .12}s">${esc(x)}</div>`).join("")}</div>
    <div class="st-actions st-in" style="--d:.9s"><button class="st-btn" type="button" data-lfshare>Mit Kollegen teilen</button><button class="st-btn" type="button" data-again>Nochmal</button><button class="st-btn primary" type="button" data-close>Fertig</button></div>
    ${team ? "" : `<p class="hint st-in" style="--d:1.1s;color:rgba(255,255,255,.7);margin:0">Das Bild zeigt nur Bestellungen, Restaurants und Kürzel – keinen Gewinn.</p>`}`});
  return {S, st};
}
function openLfStory(orders, label, team, P) {
  const r = lfStorySlides(orders, label, team, P); if (!r) { toast("Noch keine Bestellungen in diesem Zeitraum."); return; }
  return openStory(r.S, {label: "Lieferando-Story", cls: "lf", bind: (slide, api) => {
    $$("[data-lfq]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); api.pause(true);
      const right = $$("[data-lfq]", slide).find(x => x.dataset.right === "1"), ok = b.dataset.right === "1";
      $$("[data-lfq]", slide).forEach(x => { x.disabled = true; x.classList.toggle("right", x === right); x.classList.toggle("wrong", x === b && !ok); });
      const a = $(".lq-a", slide); a.hidden = false; a.innerHTML = ok ? "Richtig! 🎯" : `Fast – es war <b>${esc(right.dataset.lfq)}</b>.`;
      setTimeout(() => api.pause(false), 2200); });
    $$("[data-lfp]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.lfp; api.close(true); openLfStory(lfPeriodOrders(k), lfPeriodLabel(k), team, k); });
    $("[data-lfshare]", slide)?.addEventListener("click", async e => { e.stopPropagation(); api.pause(true); await shareStatsImage(r.st, label); api.pause(false); });
  }});
}
/** Übersicht: banner when a new recap is ready, otherwise nothing. */
const recapNew = () => {
  const today = todayISO(), ly = String(+today.slice(0, 4) - 1);
  // January: last year's recap first
  if (today.slice(5, 7) === "01" && recapYears().includes(ly) && store.get("recap-seen-y", "") < ly && recapData(ly)) return {p: ly, title: `Dein Jahresrückblick ${ly} ist da`};
  const M = recapDefault(); if (!M || M >= today.slice(0, 7) || store.get("recap-seen", "") >= M || !recapData(M)) return null;
  return {p: M, title: `Dein ${parseD(M + "-01").toLocaleDateString(LOCALE, {month: "long"})}-Rückblick ist da`};
};
/* Inline position editor: switch a category to "Live" and add positions right there – search, pick, type the quantity. */
const LIVE_PENDING = new Set();   // categories switched to Live that have no position yet (this session)
function posEditor(a, prevAmt, addOnly) {
  const type = AUTO_TYPE[a.cat] || "crypto", ph = {crypto: "z. B. Bitcoin, Ethereum, USDC", stock: "z. B. MSCI World, Apple, IE00B4L5Y983", metal: "z. B. Gold, Silber"}[type];
  const row = h => { const x = hVal(h); return `<div class="ih-row" data-ihh="${h.id}">${holdingLogo(h)}<span class="ih-nm"><b>${esc(h.name || h.symbol)}</b><small class="num" data-ihp>${x.price != null ? fmtPx(x.price) + " €" + (h.type === "metal" ? " je oz" : "") : "Kurs wird geladen …"}</small></span>
      ${h.type === "wallet" || h.type === "cash" ? `<span></span>` : `<input class="input n ih-q" inputmode="decimal" enterkeyhint="done" data-ihq value="${h.qty ? fmtQ.format(h.qty) : ""}" placeholder="Menge" aria-label="Menge ${esc(h.name || h.symbol)}">`}
      <span class="num ih-v" data-ihv>${x.value != null && x.qty ? eur(x.value) : "–"}</span>
      <button class="btn ghost sm icon" type="button" data-ihx aria-label="${esc(h.name || h.symbol)} entfernen" title="Entfernen">${I.x}</button>
      ${!h.qty && prevAmt > 0 && a.holdings.length === 1 && x.price ? `<button class="btn sm ih-calc" type="button" data-ihcalc>Menge aus bisherigem Betrag ${eur0(prevAmt)} berechnen</button>` : ""}</div>`; };
  return `<div class="ih${addOnly ? " ih-only" : ""}" data-ih="${a.id}">
    ${(addOnly ? a.holdings.filter(h => !h.qty && h.type !== "wallet" && h.type !== "cash") : a.holdings).map(row).join("")}
    <div class="ih-add field"><input class="input" data-ihs autocomplete="off" placeholder="+ ${addOnly ? "Weitere Position" : "Position suchen"}: ${ph}" aria-label="Position hinzufügen bei ${esc(a.name)} ${esc(catLabel(a.cat))}"><div class="results" data-ihr hidden></div></div>
    ${!a.holdings.length && prevAmt > 0 ? `<p class="hint" style="margin:0">Bisher als Betrag eingetragen: <b class="num">${eur(prevAmt)}</b>. Wähle die Position, dann rechnet Tracky die Menge auf Wunsch daraus aus.</p>` : ""}
  </div>`;
}
/** Wire up an editor rendered by posEditor. onValue: a quantity changed (keep focus); redraw: positions added or removed. */
function bindPosEditor(root, a, {onValue, redraw, prevAmt}) {
  const el = $(`[data-ih="${a.id}"]`, root); if (!el) return;
  const type = AUTO_TYPE[a.cat] || "crypto";
  const focusQty = id => setTimeout(() => { const i = $(`[data-ih="${a.id}"] [data-ihh="${id}"] [data-ihq]`, root); i?.focus(); i?.scrollIntoView({block: "center", behavior: reduced() ? "auto" : "smooth"}); }, 40);
  const afterAdd = h => { LIVE_PENDING.delete(a.id); delete a.manual; save(true); redraw(); focusQty(h.id); refreshQuotes(true).then(() => {
    const r = $(`[data-ih="${a.id}"] [data-ihh="${h.id}"]`, root); if (!r) return;   // update in place – never disturb typing
    const x = hVal(h); $("[data-ihp]", r).textContent = x.price != null ? fmtPx(x.price) + " €" + (h.type === "metal" ? " je oz" : "") : "Kein Kurs gefunden";
    $("[data-ihv]", r).textContent = x.value != null && x.qty ? eur(x.value) : "–";
    if (!h.qty && prevAmt > 0 && a.holdings.length === 1 && x.price && !$("[data-ihcalc]", r)) { r.insertAdjacentHTML("beforeend", `<button class="btn sm ih-calc" type="button" data-ihcalc>Menge aus bisherigem Betrag ${eur0(prevAmt)} berechnen</button>`);
      $("[data-ihcalc]", r).onclick = () => { h.qty = +(prevAmt / x.price).toPrecision(8); save(true); $("[data-ihq]", r).value = fmtQ.format(h.qty); $("[data-ihv]", r).textContent = eur(h.qty * x.price); $("[data-ihcalc]", r).remove(); onValue(); }; }
    onValue();
  }); };
  $$("[data-ihh]", el).forEach(r => {
    const h = a.holdings.find(x => x.id === r.dataset.ihh); if (!h) return;
    const q = $("[data-ihq]", r);
    q?.addEventListener("input", () => {
      const n = parseNum(q.value); q.setAttribute("aria-invalid", q.value.trim() !== "" && !okNum(n));
      h.qty = okNum(n) && n > 0 ? n : null; save();
      const x = hVal(h); $("[data-ihv]", r).textContent = x.value != null && x.qty ? eur(x.value) : "–";
      $("[data-ihcalc]", r)?.remove(); onValue();
    });
    q?.addEventListener("focus", () => q.select());
    q?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); q.blur(); } });
    q?.addEventListener("blur", () => { const n = parseNum(q.value); if (okNum(n) && n > 0) q.value = fmtQ.format(n); });
    $("[data-ihcalc]", r)?.addEventListener("click", () => { const x = hVal(h); if (!x.price) return; h.qty = +(prevAmt / x.price).toPrecision(8); save(true); q.value = fmtQ.format(h.qty); $("[data-ihv]", r).textContent = eur(h.qty * x.price); $("[data-ihcalc]", r).remove(); onValue(); });
    $("[data-ihx]", r).addEventListener("click", () => { removeWithUndo(a.holdings, h, `${h.name || h.symbol} entfernt`, () => { onValue(); redraw(); }); if (!a.holdings.length) LIVE_PENDING.add(a.id); onValue(); redraw(); });
  });
  const inp = $("[data-ihs]", el), res = $("[data-ihr]", el);
  const pick = item => { const h = {id: "h" + uid(), qty: null, ...item}; a.holdings.push(h); inp.value = ""; res.hidden = true; afterAdd(h); };
  const run = debounce(async q => {
    if (q.length < 2 && type !== "metal") { res.hidden = true; return; }
    if (type === "metal") {
      const list = Object.entries(METALS).filter(([k, m]) => !q || m.name.toLowerCase().includes(q.toLowerCase()) || k.toLowerCase().includes(q.toLowerCase()));
      res.hidden = !list.length;
      res.innerHTML = list.map(([k, m]) => `<button type="button" data-k="${k}"><span class="with-logo">${holdingLogo({type: "metal", symbol: k})}<span><b>${esc(m.name)}</b><br><small>Menge in Feinunzen</small></span></span></button>`).join("");
      $$("button", res).forEach(b => b.onclick = () => pick({type: "metal", symbol: b.dataset.k, name: METALS[b.dataset.k].name}));
      return;
    }
    res.hidden = false; res.innerHTML = '<div style="padding:6px 10px;display:flex;align-items:center;gap:8px" class="muted"><span data-lottie="dots" style="width:44px;height:22px"></span>Suche …</div>'; playEmpties(res);
    try {
      const list = await MARKET.search(q, type); if (!inp.isConnected || inp.value.trim() !== q) return;
      res.innerHTML = list.length ? list.map((x, i) => `<button type="button" data-i="${i}"><span class="with-logo">${type === "crypto" ? logoBox(x.logo, x.name, "", true) : holdingLogo({type: "stock", symbol: x.symbol, name: x.name})}<span><b>${esc(x.name)}</b><br><small>${esc([x.ticker, x.type, x.exchange].filter(Boolean).join(" · "))}</small></span></span></button>`).join("") : '<div style="padding:10px" class="muted">Keine Treffer. Versuch es mit Kürzel, ISIN oder WKN.</div>';
      $$("button", res).forEach(b => b.onclick = () => { const x = list[+b.dataset.i];
        pick({type, symbol: x.symbol, name: x.name, logo: x.logo || "", ...(type === "crypto" ? {src: x.src === "dex" ? "dex" : "cg"} : {}), ...(x.ov ? {ov: x.ov} : {}), ...(x.ticker && type === "stock" ? {ticker: x.ticker} : {}), isin: x.isin || (isIsin(q) ? q : "")}); });
    } catch { res.innerHTML = '<div style="padding:10px" class="neg">Suche gerade nicht erreichbar.</div>'; }
  }, 300);
  inp.addEventListener("input", () => run(inp.value.trim()));
  if (type === "metal") inp.addEventListener("focus", () => run(inp.value.trim()));
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("button", res)?.click(); } if (e.key === "Escape" && !res.hidden) { e.stopPropagation(); e.preventDefault(); res.hidden = true; } });
}
/* Overview layout: the blocks below the hero can be hidden and reordered (synced with the data). */
const OV_BLOCKS = [["kpis", "Kennzahlen", "Seit Stichtag, Jahresbeginn, 12 Monate, Ø pro Monat"], ["save", "Sparziel des Monats", "Wie viel du diesen Monat zurückgelegt hast"], ["goal", "Vermögensziele", "Fortschritt und ob du auf Kurs bist"], ["locks", "Haltefristen & Boni", "Wie lange du Geld oder Token noch halten musst"], ["movers", "Heute live", "Größte Gewinner und Verlierer deiner Live-Positionen"], ["month", "Dieser Monat", "Einkommen, Lieferando, letzte Bewertung"],
  ["chart", "Entwicklung & Aufteilung", "Verlauf und Verteilung"], ["periods", "Zeitraumvergleich & Struktur", "Tabellen"], ["providers", "Anbieter & Veränderungen", "Nach Plattform, größte Bewegungen"], ["sport", "Sport", "Wochenziel, Serie, Stoppuhr"]];
const ovLayout = () => {
  const saved = (DB.ui ||= {}).ov || [], L = saved.filter(x => OV_BLOCKS.some(b => b[0] === x.k)).map(x => ({...x}));
  OV_BLOCKS.forEach((b, i) => { if (L.some(x => x.k === b[0])) return; const prev = OV_BLOCKS.slice(0, i).map(z => z[0]).reverse().find(k => L.some(x => x.k === k)); L.splice(prev ? L.findIndex(x => x.k === prev) + 1 : 0, 0, {k: b[0], on: true}); });
  return L;
};
/** Today's movers among live positions: same security on several platforms counts once. */
function todayMovers() {
  const by = new Map();
  allHoldings().filter(({a}) => isLive(a)).forEach(({h, a}) => {
    const x = hVal(h); if (x.value == null || x.change == null || !x.fresh || !x.qty) return;
    const k = hKey(h), d = x.value - x.value / (1 + x.change);
    const q = QUOTES[k], m = by.get(k) || {h, name: h.name || h.symbol, value: 0, delta: 0, change: x.change, plats: new Set(), price: x.price, ccy: q?.currency, native: q?.price};
    m.value += x.value; m.delta += d; m.plats.add(a.provider || a.name); by.set(k, m);
  });
  const all = [...by.values()], tot = all.reduce((t, m) => t + m.delta, 0), val = all.reduce((t, m) => t + m.value, 0);
  return {all, tot, val, up: all.filter(m => m.delta > 0.005).sort((x, y) => y.delta - x.delta), down: all.filter(m => m.delta < -0.005).sort((x, y) => x.delta - y.delta)};
}
/** Live price of one unit: "64,12 €", for foreign listings also the original ("69,80 $"), for metals per ounce. */
const CCY_SIGN = {USD: "$", GBP: "£", CHF: "CHF", JPY: "¥"};
function moverPx(m) {
  if (m.price == null) return "";
  const per = m.h.type === "metal" ? " je oz" : "", fx = m.ccy && m.ccy !== "EUR" && m.native > 0 && m.h.type !== "metal" ? ` (${fmtPx(m.native)} ${CCY_SIGN[m.ccy] || m.ccy})` : "";
  return `${fmtPx(m.price)} €${per}${fx}`;
}
function paintMovers() {
  const el = $("#ov-movers"); if (!el) return;
  const M = todayMovers(), n = 4;
  if (!allHoldings().some(({a}) => isLive(a))) { el.innerHTML = `<div class="card-h"><h2>Heute live</h2></div><div class="card-b"><p class="sub" style="margin:0">Sobald du Positionen mit Live-Kurs erfasst hast (Aktien, ETFs, Krypto, Gold), siehst du hier täglich deine größten Gewinner und Verlierer.</p></div>`; return; }
  const row = m => `<div class="mv-row"><span class="nm with-logo">${holdingLogo(m.h)}<span><b>${esc(m.name)}</b><small><span class="mv-px px num" title="Live-Kurs">${moverPx(m)}</span> · ${esc([...m.plats].join(", "))} · ${eur0(m.value)}</small></span></span>
      <span class="r"><b class="num ${cls(m.delta)}">${sEur(m.delta)}</b><small class="num ${cls(m.change)}">${pct(m.change)}</small></span></div>`;
  const col = (title, list, empty) => `<div class="mv-col"><div class="eyebrow">${title}</div>${list.length ? list.slice(0, n).map(row).join("") : `<p class="muted" style="margin:8px 0 0;font-size:13px">${empty}</p>`}</div>`;
  el.innerHTML = `<div class="card-h"><h2 class="inl" style="gap:8px"><span class="live-dot" aria-hidden="true"></span>Heute live</h2>
      <span class="inl" style="gap:10px"><span class="num ${cls(M.tot)}" data-mv-tot style="font-weight:700">${M.all.length ? sEur(M.tot) + " · " + pct(M.val - M.tot ? M.tot / (M.val - M.tot) : 0) : ""}</span><span class="muted" style="font-size:12.5px">${quotesAt ? "Stand " + quotesAt.toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"}) : "Kurse werden geladen …"}</span></span></div>
    <div class="card-b">${M.all.length ? `<div class="mv-grid">${col("Größte Gewinner", M.up, "Heute noch keine Gewinner.")}${col("Größte Verlierer", M.down, "Heute noch keine Verlierer.")}</div>
      <p class="hint" style="margin:12px 0 0">${M.up.length} im Plus, ${M.down.length} im Minus · Veränderung seit gestern (Börsen) bzw. 24 Stunden (Krypto) · aktualisiert sich alle 5 Minuten</p>`
      : `<p class="sub" style="margin:0">${quotesAt ? "Für deine Positionen gibt es gerade keine Tagesveränderung." : "Die Live-Kurse werden geladen …"}</p>`}</div>`;
}
function applyOvLayout(v) {
  const secs = [...v.querySelectorAll(":scope > section:not(.hero)")];
  if (secs.length !== OV_BLOCKS.length) return;
  secs.forEach((el, i) => el.dataset.ov = OV_BLOCKS[i][0]);
  let tail = $(".ov-custom", v);
  if (!tail) { v.insertAdjacentHTML("beforeend", `<div class="ov-custom"><button class="btn ghost sm" type="button" id="ov-custom">${I.pencil} Anpassen</button></div>`); tail = $(".ov-custom", v); $("#ov-custom", v).onclick = () => ovDialog(v); }
  ovLayout().forEach(x => { const el = $(`:scope > section[data-ov="${x.k}"]`, v); if (el) { v.insertBefore(el, tail); el.hidden = !x.on; } });
  resizeFns.forEach(f => f());
}
function ovDialog(v) {
  const draw = () => {
    const L = ovLayout();
    openDlg(`<div class="dlg-h"><h2>Übersicht anpassen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b" style="gap:0"><p class="sub" style="margin:0 0 8px">Blöcke ein- oder ausblenden und durch Ziehen oder mit den Pfeilen sortieren. Gilt auf allen deinen Geräten.</p>
      ${L.map((x, i) => { const b = OV_BLOCKS.find(z => z[0] === x.k); return `<div class="plat-row mv-row" data-mv="${x.k}" style="cursor:default">${GRIP}<span class="nm"><b>${b[1]}</b><small>${b[2]}</small></span>
        <span class="inl" style="gap:4px;flex:none"><button class="btn ghost sm icon" type="button" data-up="${i}" ${i === 0 ? "disabled" : ""} aria-label="${b[1]} nach oben">↑</button><button class="btn ghost sm icon" type="button" data-down="${i}" ${i === L.length - 1 ? "disabled" : ""} aria-label="${b[1]} nach unten">↓</button>
        <label class="switch" style="margin-left:6px"><input type="checkbox" role="switch" data-on="${i}" ${x.on ? "checked" : ""} aria-label="${b[1]} anzeigen"><span></span></label></span></div>`; }).join("")}
      </div>
      <div class="dlg-f"><button class="btn ghost" type="button" id="ov-reset">Standard</button><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
    const put = L2 => { DB.ui.ov = L2; save(true); applyOvLayout(v); };
    dragRows($(".dlg-b", dlg), (a, b) => { put(moved(ovLayout(), a, b)); draw(); });
    $$("[data-on]", dlg).forEach(c => c.onchange = () => { const L2 = ovLayout(); L2[+c.dataset.on].on = c.checked; put(L2); });
    $$("[data-up]", dlg).forEach(b => b.onclick = () => { const L2 = ovLayout(), i = +b.dataset.up; [L2[i - 1], L2[i]] = [L2[i], L2[i - 1]]; rowsMove({root: dlg}); put(L2); draw(); });
    $$("[data-down]", dlg).forEach(b => b.onclick = () => { const L2 = ovLayout(), i = +b.dataset.down; [L2[i + 1], L2[i]] = [L2[i], L2[i + 1]]; rowsMove({root: dlg}); put(L2); draw(); });
    $("#ov-reset", dlg).onclick = () => { put([]); draw(); };
  };
  draw();
}
/** Ziele & Planung opens on "Ziele"; links can ask for another tab first. */
const PLAN_TABS = [["ziele", "Ziele"], ["freiheit", "Freiheit"], ["planung", "Planung"]];
let planTab = "ziele", planNext = null;
const openPlan = t => { planTab = planNext = t; if (route === "planung") go(true); else location.hash = "#planung"; };
document.addEventListener("click", e => { const a = e.target.closest?.("a[data-ptab]"); if (a) planNext = a.dataset.ptab; }, true);
/** Phone: actions marked data-more leave the header and live behind a ⋯ button (one tap away, less clutter). */
function overflowMenu(v) {
  const acts = $(".head .actions", v) || $(".head", v); if (!acts || !$("[data-more]", v)) return;
  acts.insertAdjacentHTML("beforeend", `<button class="btn icon sec-more" type="button" aria-label="Weitere Aktionen" aria-haspopup="dialog" title="Weitere Aktionen"><b style="font-size:18px;line-height:1">⋯</b></button>`);
  $(".sec-more", acts).onclick = () => {
    const items = $$("[data-more]", v);
    openDlg(`<div class="dlg-h"><h2>Weitere Aktionen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><div class="sec-list">${items.map((el, i) => `<button type="button" data-si="${i}">${el.querySelector("svg")?.outerHTML || ""}<span>${esc(el.dataset.more || el.textContent.trim())}</span></button>`).join("")}</div></div>`);
    $$("[data-si]", dlg).forEach(b => b.onclick = () => { const el = items[+b.dataset.si]; dlg.close(); setTimeout(() => el.click(), 0); });
  };
}
/** Long page introductions fold away behind a small ⓘ next to the title (remembered per page). */
function collapseIntro(v) {
  const p = $(".head > div > p", v), h1 = p?.parentElement.querySelector("h1");
  if (!p || !h1 || p.textContent.trim().length < 70 || $(".info-btn", h1)) return;
  const k = "intro-" + route, open = !!store.get(k, false);
  p.id = "intro-" + route; p.hidden = !open;
  h1.insertAdjacentHTML("beforeend", `<button class="info-btn" type="button" aria-controls="${p.id}" aria-expanded="${open}" aria-label="Erklärung ${open ? "ausblenden" : "anzeigen"}" title="Erklärung">i</button>`);
  const b = $(".info-btn", h1);
  b.onclick = () => { const o = p._grow ? p._open !== true : p.hidden; if (reduced()) p.hidden = !o; else if (o) { const h = p.hidden ? 0 : p.getBoundingClientRect().height; p._grow?.cancel(); p.hidden = false; const to = p.getBoundingClientRect().height; p._open = true; p.style.overflow = "hidden"; p._grow = p.animate([{height: h + "px", opacity: h / to}, {height: to + "px", opacity: 1}], {duration: 240, easing: EASE}); p._grow.onfinish = () => { p._grow = null; p.style.overflow = ""; }; } else growHeight(p, 0, () => { p.hidden = true; }); b.setAttribute("aria-expanded", o); b.setAttribute("aria-label", `Erklärung ${o ? "ausblenden" : "anzeigen"}`); store.set(k, o); };
}
function go(keep) {
  if (DB && applyBankLink()) keep = false;
  const h = location.hash.replace("#", ""), prev = route;
  route = NAV.some(n => n[0] === h) ? h : "uebersicht";
  let dir = swipeIn; if (prev !== route) { scrollMem[prev] = scrollY; const back = trail.at(-1) === route; dir ||= back ? -.5 : .5; if (back) trail.pop(); else if (NAV.some(n => n[0] === prev)) trail.push(prev); if (trail.length > 30) trail.shift(); }
  if (planNext || prev !== route) planTab = planNext || "ziele"; planNext = null;
  if (route !== "bewertung") editId = null;
  if (typeof dirtyView !== "undefined") dirtyView = false;
  document.body.classList.remove("v-guided");
  $("#fab").hidden = h === "bewertung";
  document.body.classList.toggle("t-lf", route === "lieferando"); document.body.classList.toggle("t-sp", route === "sport");
  if (dlg.open) dlg.close();
  renderNav(); onQuotes = () => {}; resizeFns = [];
  const v = $("#view"); v.innerHTML = "";
  animateCharts = !reduced() && !keep; clearTimeout(go.t); go.t = setTimeout(() => animateCharts = false, 900);
  VIEWS[route](v);
  collapseIntro(v);
  overflowMenu(v);
  if (route === "uebersicht") applyOvLayout(v);
  issuesBar(); lottieSweep();
  if (!keep && !reduced()) v.animate?.([{opacity: 0, transform: dir ? `translateX(${dir * 70}px)` : "translateY(6px)"}, {opacity: 1, transform: "none"}], {duration: 240, easing: "cubic-bezier(.2,.7,.2,1)"});   // no forced layout, unlike re-adding a CSS class
  paintPriv();
  $$("[data-search]").forEach(b => b.onclick = openSearch);
  if (!keep) window.scrollTo({top: navTap ? scrollMem[route] || 0 : 0, behavior: "instant"});
  navTap = false; swipeIn = 0;
  topBar(); fabScroll(true);
}
window.addEventListener("hashchange", () => go());

/* ================= Quick search (Strg/⌘ + K, "/") ================= */
const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");
function searchItems() {
  const out = [], add = (group, label, sub, icon, run, keys = "", low = false) => out.push({group, label, sub, icon, run, low, lab: norm(label), hay: norm(label + " " + sub + " " + keys)});
  const after = fn => () => { dlg.close(); setTimeout(fn, 30); };
  const nav = k => after(() => { location.hash = "#" + k; if (route === k) go(); });
  // actions
  add("Aktionen", "Ausgabe eintragen", "Betrag und Kategorie", I.receipt, after(() => spendDialog(null, () => go(true))), "ausgeben bezahlt einkauf supermarkt geld kosten");
  add("Aktionen", "Ausgaben einfügen", "Mehrere Zeilen oder CSV der Bank", I.paste, after(() => spendImport(() => go(true))), "import kontoauszug umsätze csv");
  add("Aktionen", "Lieferando-Bestellung erfassen", "Neue Gruppenbestellung", lfIcon(), after(() => orderDialog(null, () => go())), "essen bestellen");
  add("Aktionen", "Gehalt erfassen", DB.income.settings.employer || "Einkommen", I.briefcase, after(() => entryDialog("gehalt", null, () => go())), "lohn");
  add("Aktionen", "Cashback erfassen", "Einkommen", I.percent, after(() => entryDialog("cashback", null, () => go())));
  add("Aktionen", "Zinsen erfassen", "Einkommen", I.landmark, after(() => entryDialog("zinsen", null, () => go())));
  add("Aktionen", "Dividende erfassen", "Einkommen", I.trendingUp, after(() => entryDialog("dividende", null, () => go())), "ausschüttung aktie etf");
  add("Aktionen", "Geschenk erfassen", "Einkommen", I.gift, after(() => entryDialog("geschenk", null, () => go())), "geld geschenkt bekommen geburtstag weihnachten");
  add("Aktionen", "Lauf erfassen", "Sport", SPI.run, after(() => sportDialog("run", null)), "laufen joggen run");
  add("Aktionen", "Gym-Einheit erfassen", "Sport", SPI.gym, after(() => sportDialog("gym", null)), "fitness training krafttraining");
  add("Aktionen", "Schwimmen erfassen", "Sport", SPI.swim, after(() => sportDialog("swim", null)), "schwimmbad bahnen pool");
  add("Aktionen", "Sauna erfassen", "Sport", SPI.sauna, after(() => sportDialog("sauna", null)), "therme wellness aufguss");
  add("Aktionen", "Myclubs-Einheit erfassen", "Sport", SPI.other, after(() => sportDialog("other", null)), "yoga boxen kurs");
  add("Aktionen", "Sport-Story ansehen", "Sport", SPI.pulse, after(() => openSportStory()), "rückblick wrapped");
  add("Aktionen", spTimer() ? "Stoppuhr beenden" : "Stoppuhr starten", "Sport", SPI.timer, after(() => spTimer() ? spTimerStop() : spTimerDialog()), "timer training zeit messen");
  add("Aktionen", "Sport-Abo eintragen", "Sport", SPI.euro, after(() => subDialog(null)), "myclubs fitnessstudio kosten preis besuch");
  add("Aktionen", "Laufschuh hinzufügen", "Sport", SPI.shoe, after(() => shoeDialog(null)), "schuhe kilometer");
  add("Aktionen", "Wettkampf eintragen", "Sport", SPI.flag, after(() => raceDialog(null)), "lauf rennen marathon halbmarathon zielzeit");
  add("Aktionen", "Monats-Challenge setzen", "Sport", SPI.bolt, after(() => challengeDialog(null)), "ziel monat");
  add("Aktionen", "Deal anlegen", "Willhaben & Co.", I.tag, after(() => dealDialog(null, () => go())), "willhaben verkauf");
  add("Aktionen", "Monat erfassen", "Gehalt, Zinsen und Cashback auf einmal", I.calendarDays, after(() => monthDialog(() => go())));
  add("Aktionen", "Haltefrist oder Bonus eintragen", "Geld oder Token eine Zeit lang halten", I.lockIc, after(() => lockDialog(null, () => { openPlan("ziele"); })), "haltefrist bonus sperrfrist vesting lock robinhood token halten");
  lasts().forEach(x => add("Zuletzt", x.name, x.log.length ? `Zuletzt ${agoTxt(lastInfo(x).days)}` : "Noch kein Datum", `<span>${lastIc(x.icon)}</span>`, after(() => lastDialog(x, () => go(true))), "wie lang her termin"));
  add("Aktionen", "Etwas Gutes lesen", "Deine Karte für heute", I.sun, after(() => { location.hash = "#gutes"; }), "positiv glücklich motivation mut aufmuntern gutes");
  add("Aktionen", "Treffen eintragen", "Wen du getroffen hast", I.users, after(() => meetDialog(null, () => go(true))), "freunde verabredung gesehen");
  friendStats().forEach(f => add("Freunde", f.name, f.last ? `Zuletzt ${agoTxt(-daysUntil(f.last))}` : "geplant", I.user, after(() => friendDialog(f.name, () => go(true))), "treffen gesehen"));
  add("Aktionen", "Fürs Sparziel eintragen", "Betrag, den du zurückgelegt hast", SAVE_IC, after(() => saveAddDialog(() => go(true))), "sparen gespart monatsziel sparziel");
  add("Aktionen", "Untere Leiste anpassen", "Welche Seiten am Handy unten stehen", I.menu, after(() => barDialog()), "navigation tabs menü");
  [["Finanzielle Freiheit", "freiheit", "fire rente entnahme"], ["Prognose & Budget", "planung", "vorschau"], ["Soll-Aufteilung", "planung", "allokation ziel prozent"], ["Einzahlungen & echte Rendite", "planung", "xirr"], ["Meilensteine", "ziele", ""]].forEach(([l, t, k]) => add("Seiten", l, "Ziele & Planung", I.target, after(() => openPlan(t)), k));
  add("Aktionen", "Vermögensziel setzen", "z. B. 1 Million mit 40", I.target, after(() => goalDialog(null, {}, () => { openPlan("ziele"); })), "ziel million sparziel planung");
  add("Aktionen", "Neue Bewertung", "Vermögen zum Stichtag erfassen", I.plusCircle, nav("bewertung"), "stichtag");
  add("Aktionen", "Position hinzufügen", "Aktie, ETF, Krypto, Edelmetall, Wallet", I.plus, after(() => holdingDialog(null, null, () => go())), "aktie etf coin depot");
  add("Aktionen", "Depot einfügen", "Bestandsliste aus dem Onlinebanking", I.paste, after(() => importDepotDialog(() => go())), "flatex import");
  add("Aktionen", "Kurse aktualisieren", "Live-Kurse neu laden", I.refresh, after(() => refreshQuotes(false)));
  add("Aktionen", PRIV ? "Beträge einblenden" : "Beträge ausblenden", "Privatmodus", PRIV ? I.eye : I.eyeOff, after(togglePriv), "privat verstecken");
  add("Aktionen", "Backup herunterladen", "Daten sichern", I.download, after(() => { download(`tracky-backup-${todayISO()}.json`, JSON.stringify(DB, null, 1), "application/json"); store.set("last-backup", new Date().toISOString()); setStoreStatus(); }));
  if (Sync.on()) add("Aktionen", "Jetzt synchronisieren", "Sync zwischen Geräten", I.refresh, after(() => { Sync.state.dirty ? Sync.push() : Sync.pull(); toast("Wird synchronisiert …"); }));
  add("Aktionen", "Dunkles Design", "Darstellung", I.moon, after(() => { theme = "dark"; store.set("theme", theme); applyTheme(); }), "dark mode");
  add("Aktionen", "Helles Design", "Darstellung", I.sun, after(() => { theme = "light"; store.set("theme", theme); applyTheme(); }), "light mode");
  // pages
  NAV.filter(n => !n[6]).forEach(([k, label, icon]) => add("Seiten", label, "Seite öffnen", icon, nav(k)));
  // accounts and positions
  const L = latest();
  platforms().filter(p => p.accs.length > 1 || investPlatforms().includes(p)).forEach(p => add("Plattformen", p.name, `${p.accs.map(a => catLabel(a.cat)).join(", ")} · Positionen erfassen`, platLogo(p, "sm"), after(() => platformDialog(p.key)), "plattform positionen"));
  DB.accounts.forEach(a => add("Konten", a.name, `${catLabel(a.cat)}${a.archived ? " · archiviert" : ""}${L?.values[a.id] != null ? " · " + eur0(L.values[a.id]) : ""}`, accLogo(a, "sm"), after(() => platformDialog(platKey(a), () => go(true), a.id)), a.provider || "", !!a.archived));
  DB.accounts.forEach(a => a.holdings.forEach(h => add("Positionen", h.name || h.symbol, `${a.name}${h.symbol ? " · " + (isAddr(h.symbol) ? h.symbol.slice(0, 8) + "…" : h.symbol) : ""}`, holdingLogo(h, "sm"), after(() => holdingDialog(a, h, () => go())), (h.isin || "") + " " + (h.symbol || ""))));
  // Lieferando
  knownRestaurants().forEach(r => add("Restaurants", r.name, `Neue Bestellung · ${r.n}× bestellt`, restLogo(r.name), after(() => { orderDialog(null, () => go()); const i = $("#o-r", dlg); if (i) { i.value = r.name; $("#o-e", dlg)?.focus(); } })));
  const debts = Object.fromEntries(openDebts().map(d => [d.code, d.sum]));
  [...new Set(DB.income.orders.flatMap(o => (o.participants || []).map(z => z.code)))].forEach(c => add("Kollegen", c, debts[c] ? `offen ${eur(debts[c])}` : "alles bezahlt", `<span class="code">${esc(c)}</span>`, nav("lieferando"), "kollege mitbesteller"));
  // income sources
  ["zinsen", "cashback"].forEach(ty => knownSources(ty).forEach(r => add("Einkommensquellen", r.name, `${INC_TYPES[ty].label} erfassen`, sourceLogo(r.name), after(() => { entryDialog(ty, null, () => go()); const i = $("#e-s", dlg); if (i) { i.value = r.name; i.dispatchEvent(new Event("input")); $("#e-a", dlg).focus(); } }))));
  return out;
}
function openSearch() {
  const items = searchItems();
  openDlg(`<div class="dlg-b" style="padding:14px 14px 6px"><div class="search-field">${I.search}<input class="input" id="q-in" placeholder="Suchen" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Suchen" role="combobox" aria-controls="q-res" aria-expanded="true"><kbd>Esc</kbd></div></div>
    <div id="q-res" class="q-res" role="listbox"></div>`, true);
  dlg.classList.add("palette");
  let sel = 0, shown = [];
  const draw = () => {
    const toks = norm($("#q-in", dlg).value).split(/\s+/).filter(Boolean);
    const score = it => (it.lab.startsWith(toks[0]) ? 4 : 0) + (it.lab.split(/\s+/).some(w => w.startsWith(toks[0])) ? 2 : 0) + (it.lab.includes(toks[0]) ? 1 : 0) - (it.low ? 5 : 0);
    shown = toks.length ? items.filter(it => toks.every(t => it.hay.includes(t))).map((it, i) => ({it, i, sc: score(it)})).sort((a, b) => b.sc - a.sc || a.i - b.i).map(x => x.it).slice(0, 40) : items.filter(it => it.group === "Aktionen" || it.group === "Seiten");
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    let g = "";
    $("#q-res", dlg).innerHTML = shown.length ? shown.map((it, i) => (it.group !== g ? `<div class="q-group">${g = it.group}</div>` : "") +
      `<button type="button" class="q-item" role="option" data-i="${i}" aria-selected="${i === sel}" tabindex="-1"><span class="q-ic">${it.icon}</span><span class="q-txt"><b>${esc(it.label)}</b><small>${esc(it.sub)}</small></span></button>`).join("")
      : emptyAnim("search", "Nichts gefunden.", 110);
    playEmpties($("#q-res", dlg));
    $$(".q-item", dlg).forEach(b => { b.onclick = () => shown[+b.dataset.i]?.run(); b.onmousemove = () => { if (sel !== +b.dataset.i) { sel = +b.dataset.i; paintSel(); } }; });
  };
  const paintSel = () => $$(".q-item", dlg).forEach(b => b.setAttribute("aria-selected", +b.dataset.i === sel));
  const inp = $("#q-in", dlg);
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); paintSel(); $(`.q-item[data-i="${sel}"]`, dlg)?.scrollIntoView({block: "nearest"}); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); paintSel(); $(`.q-item[data-i="${sel}"]`, dlg)?.scrollIntoView({block: "nearest"}); }
    else if (e.key === "Enter") { e.preventDefault(); shown[sel]?.run(); }
  };
  dlg.addEventListener("close", () => dlg.classList.remove("palette"), {once: true});
  draw(); inp.focus();
}
document.addEventListener("focusin", e => {
  const t = e.target;
  if (t.matches?.('input.n, input[inputmode="decimal"], input[inputmode="numeric"]') && t.value) setTimeout(() => { try { if (document.activeElement === t) t.select(); } catch {} }, 0);
});
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openSearch(); }
  else if (e.key === "/" && !typing && !dlg.open) { e.preventDefault(); openSearch(); }
});
let rzT; window.addEventListener("resize", () => { clearTimeout(rzT); rzT = setTimeout(() => resizeFns.forEach(f => f()), 120); });

/* ================= Charts ================= */
function niceTicks(min, max, count = 5) {
  if (min === max) { min -= 1; max += 1; }
  const step0 = (max - min) / count, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
  const t = []; for (let v = Math.floor(min / step) * step; v <= Math.ceil(max / step) * step + step / 2; v += step) t.push(Math.round(v / step) * step);
  return t;
}
function timeTicks(x0, x1, maxTicks) {
  const months = (x1.getFullYear() - x0.getFullYear()) * 12 + x1.getMonth() - x0.getMonth();
  const stepM = [1, 2, 3, 6, 12, 24, 36, 60].find(s => months / s <= maxTicks) || 120;
  const t = []; let d = new Date(x0.getFullYear(), Math.ceil(x0.getMonth() / stepM) * stepM, 1);
  if (stepM >= 12) d = new Date(Math.ceil((x0.getFullYear() + (x0.getMonth() ? 1 : 0)) / (stepM / 12)) * (stepM / 12), 0, 1);
  while (d < x0) d = new Date(d.getFullYear(), d.getMonth() + stepM, 1);
  while (d <= x1) { t.push(new Date(d)); d = new Date(d.getFullYear(), d.getMonth() + stepM, 1); }
  return {t, yearly: stepM >= 12};
}
/** Line/area chart. series: [{key,label,color,values:[number|null],dash?}], dates: ISO strings. */
function lineChart(el, {dates, series, area = false, zoom = false, tipTitle, tipTotal, marks}) {
  el.innerHTML = ""; el.classList.add("chart");
  if (!dates.length) { el.innerHTML = '<div class="empty">Noch keine Daten.</div>'; return; }
  const W = el.clientWidth || 600, H = el.clientHeight || 300, m = {t: 12, r: 14, b: 26, l: 58};
  const xs = dates.map(parseD);
  const x0 = xs[0], x1 = xs.length > 1 ? xs.at(-1) : new Date(+xs[0] + 864e5 * 30);
  const all = series.flatMap(s => s.values.filter(v => v != null));
  let ymin = Math.min(...all), ymax = Math.max(...all);
  if (area && !zoom) ymin = Math.min(0, ymin);
  else {   /* zoom: the axis follows the values, so daily moves stay visible */ const span = (ymax - ymin) || Math.abs(ymax) || 1, lo = ymin; ymax += span * .06; ymin = lo >= 0 ? Math.max(0, lo - span * .06) : lo - span * .03; }
  const yt = niceTicks(ymin, ymax, H < 260 ? 4 : 5), y0 = yt[0], y1 = yt.at(-1);
  const X = d => m.l + (W - m.l - m.r) * ((d - x0) / ((x1 - x0) || 1));
  const Y = v => m.t + (H - m.t - m.b) * (1 - (v - y0) / ((y1 - y0) || 1));
  const {t: xt, yearly} = timeTicks(x0, x1, Math.max(2, Math.floor((W - m.l) / 80)));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagramm">`;
  s += `<g class="grid">${yt.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"${v === 0 && y0 < 0 ? ' style="stroke:var(--line-2)"' : ""}/>`).join("")}</g>`;
  s += `<g class="axis">${yt.map(v => `<text x="${m.l - 10}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join("")}`;
  s += xt.map(d => `<text x="${X(d)}" y="${H - 6}" text-anchor="middle">${yearly ? d.getFullYear() : d.toLocaleDateString(LOCALE, {month: "short"}).replace(".", "") + (d.getMonth() === 0 || xt.length < 7 ? " " + String(d.getFullYear()).slice(2) : "")}</text>`).join("") + "</g>";
  (marks || []).forEach(mk => { const xx = X(parseD(mk.date)); if (xx < m.l - 1 || xx > W - m.r + 1) return; const left = xx > m.l + (W - m.l - m.r) * .45;
    s += `<g class="mark"><line x1="${xx}" x2="${xx}" y1="${m.t}" y2="${H - m.b}"/><text x="${left ? xx - 6 : xx + 6}" y="${m.t + 11}" text-anchor="${left ? "end" : "start"}">${esc(mk.label)}</text></g>`; });
  series.forEach(se => {
    const pts = se.values.map((v, i) => v == null ? null : [X(xs[i]), Y(v)]);
    let d = "", on = false;
    pts.forEach(p => { if (!p) { on = false; return; } d += (on ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1); on = true; });
    const valid = pts.filter(Boolean);
    if (area && valid.length) {
      const gid = "g" + uid(), base = Y(Math.max(0, y0));
      s += `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${se.color}" stop-opacity=".11"/><stop offset="1" stop-color="${se.color}" stop-opacity=".11"/></linearGradient></defs>`;
      s += `<path d="${d}L${valid.at(-1)[0]},${base}L${valid[0][0]},${base}Z" fill="url(#${gid})" stroke="none"/>`;
    }
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.w || 2}" stroke-linejoin="round" stroke-linecap="round"${se.dash ? ` stroke-dasharray="${se.dash === true ? "5 4" : se.dash}"` : animateCharts ? ' pathLength="1" class="draw"' : ""}/>`;
    if (valid.length && series.length === 1) s += `<circle cx="${valid.at(-1)[0]}" cy="${valid.at(-1)[1]}" r="4.5" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`;
  });
  s += `<g class="hov" style="display:none"><line y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-3)" stroke-dasharray="3 3" stroke-width="1"/>${series.map(se => `<circle r="4.5" fill="${se.color}" stroke="var(--surface)" stroke-width="2"/>`).join("")}</g>`;
  s += `<rect class="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" stroke="none"/></svg>`;
  el.innerHTML = s;
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; el.append(tip);
  const hov = $(".hov", el), hit = $(".hit", el), sv = $("svg", el);
  const show = cx0 => {
    const r = sv.getBoundingClientRect(), px = (cx0 - r.left) * (W / r.width);
    let bi = 0, bd = Infinity; xs.forEach((d, i) => { const dd = Math.abs(X(d) - px); if (dd < bd) { bd = dd; bi = i; } });
    const cx = X(xs[bi]);
    hov.style.display = ""; $("line", hov).setAttribute("x1", cx); $("line", hov).setAttribute("x2", cx);
    $$("circle", hov).forEach((c, i) => { const v = series[i].values[bi]; c.style.display = v == null ? "none" : ""; if (v != null) { c.setAttribute("cx", cx); c.setAttribute("cy", Y(v)); } });
    const rows = series.map(se => ({se, v: se.values[bi], p: bi > 0 ? se.values[bi - 1] : null})).filter(o => o.v != null).sort((a, b) => b.v - a.v);
    tip.innerHTML = `<div class="t">${tipTitle ? tipTitle(dates[bi], bi) : fmtDateL(dates[bi])}</div>` +
      rows.map(({se, v, p}) => `<div class="r"><span>${series.length > 1 ? `<i class="sw" style="background:${se.color}"></i>` : ""}${esc(se.label)}</span><b class="num">${eur0(v)}</b></div>` + (series.length === 1 && p != null ? `<div class="r"><span>Veränderung</span><span class="num ${cls(v - p)}">${sEur0(v - p)}</span></div>` : "")).join("") +
      (tipTotal && series.length > 1 ? `<div class="r" style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px"><span>Gesamt</span><b class="num">${eur0(rows.reduce((a, o) => a + o.v, 0))}</b></div>` : "");
    tip.hidden = false;
    const tw = tip.offsetWidth, left = (cx / W) * r.width;
    tip.style.left = Math.min(Math.max(0, left + 14 + tw > r.width ? left - tw - 14 : left + 14), r.width - tw) + "px";
    tip.style.top = "8px";
  };
  hit.addEventListener("pointermove", e => show(e.clientX));
  hit.addEventListener("pointerdown", e => show(e.clientX));
  hit.addEventListener("pointerleave", () => { hov.style.display = "none"; tip.hidden = true; });
}
function sparkline(values, color, w = 64, h = 14) {
  const v = values.filter(x => x != null); if (v.length < 2) return `<svg width="${w}" height="${h}" class="spark" aria-hidden="true"></svg>`;
  const mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const pts = v.map((x, i) => [(i / (v.length - 1)) * (w - 4) + 2, h - 2 - ((x - mn) / r) * (h - 4)]);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="spark" style="display:inline-block;vertical-align:middle" aria-hidden="true"><path d="${pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("")}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* ================= View: Übersicht ================= */
/* Übersicht hero, Trade-Republic style: a real chart under the big number. Pick a range, drag a finger (or the mouse)
   across it and the big number shows the value of that day; let go and it springs back to today. */
const HERO_RANGES = [["7", "1W"], ["30", "1M"], ["182", "6M"], ["365", "1J"], ["all", "Max"]];
const HERO_RANGE_L = {"7": "1 Woche", "30": "1 Monat", "182": "6 Monate", "365": "1 Jahr", all: "seit Beginn"};
function heroSeries(range) {
  const days = range === "all" ? null : +range;
  let pts = dailySeries(days);
  if (days != null) {   // the line starts at the range start: borrow the valuation before it
    const from = addDays(todayISO(), -days), before = snapAtOrBefore(from);
    if (before && (!pts.length || pts[0][0] > from)) pts.unshift([from, total(before)]);
  }
  if (pts.length < 2) pts = DB.snapshots.slice(-2).map(s => [s.date, total(s)]);
  return pts;
}
function heroChart(tot) {
  const box = $("#hero-chart"); if (!box) return;
  let range = store.get("hero-range", "365"); if (!HERO_RANGE_L[range]) range = "365";
  const dl = $("#hero-dl"), dt = $("#hero-dt"), num = $("#hero-total");
  let pts = [], W = 0, H = 0, X, Y, idx = -1, lastHap = 0;
  const label = (a, b) => { const d = b - a, up = d >= 0; dl.hidden = false; dl.className = "chip " + (Math.abs(d) < .5 ? "" : up ? "pos" : "neg"); dl.innerHTML = `${Math.abs(d) < .5 ? "" : up ? "▲ " : "▼ "}${sEur0(d)} · ${pct(a ? b / a - 1 : 0)}`; };
  const rest = () => {
    idx = -1; box.classList.remove("scrub"); num.classList.remove("scrubbing"); box.parentElement.classList.remove("scrubbing"); num.innerHTML = heroHTML(tot);
    if (pts.length > 1) { label(pts[0][1], pts.at(-1)[1]); dt.textContent = HERO_RANGE_L[range]; } else { dl.hidden = true; dt.textContent = ""; }
  };
  const draw = () => {
    pts = heroSeries(range);
    $$("#hero-rng button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === range));
    W = box.clientWidth || 600; H = box.clientHeight || 160;
    if (pts.length < 2) { box.innerHTML = ""; rest(); return; }
    const t0 = +parseD(pts[0][0]), t1 = +parseD(pts.at(-1)[0]) || t0 + 1, vs = pts.map(p => p[1]);
    const lo = Math.min(...vs), hi = Math.max(...vs), sp = (hi - lo) || Math.abs(hi) * .02 || 1;
    X = d => ((+parseD(d) - t0) / ((t1 - t0) || 1)) * (W - 12) + 6;
    Y = v => 30 + (1 - (v - lo) / sp) * (H - 44);
    const up = vs.at(-1) >= vs[0], c = up ? "#34D399" : "#F87171", c2 = up ? "#D1FAE5" : "#FEE2E2", gid = "hc" + uid();
    const line = pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("");
    const last = pts.at(-1), base = Y(vs[0]);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".11"/><stop offset="1" stop-color="${c}" stop-opacity=".11"/></linearGradient></defs>
      <line class="hc-base" x1="0" x2="${W}" y1="${base}" y2="${base}"/>
      <path class="hc-area" d="${line}L${X(last[0])} ${H}L${X(pts[0][0])} ${H}Z" fill="url(#${gid})"/>
      <path class="hc-line" d="${line}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/>
      <circle class="hc-pulse" cx="${X(last[0])}" cy="${Y(last[1])}" r="5" fill="${c}"/><circle class="hc-now" cx="${X(last[0])}" cy="${Y(last[1])}" r="4.5" fill="${c2}" stroke="${c}" stroke-width="2"/>
      <g class="hc-hov"><line y1="24" y2="${H}"/><circle r="6.5" fill="${c2}" stroke="${c}" stroke-width="3"/></g></svg><div class="hc-date" aria-hidden="true"></div>`;
    rest();
  };
  const at = clientX => {
    if (pts.length < 2) return;
    const r = box.getBoundingClientRect(), px = (clientX - r.left) * (W / (r.width || W));
    let bi = 0, bd = Infinity; pts.forEach((p, i) => { const d = Math.abs(X(p[0]) - px); if (d < bd) { bd = d; bi = i; } });
    if (bi === idx) return; idx = bi;
    const [d, v] = pts[bi], hov = $(".hc-hov", box), x = X(d);
    box.classList.add("scrub"); num.classList.add("scrubbing"); box.parentElement.classList.add("scrubbing");
    $("line", hov).setAttribute("x1", x); $("line", hov).setAttribute("x2", x);
    $("circle", hov).setAttribute("cx", x); $("circle", hov).setAttribute("cy", Y(v));
    const tag = $(".hc-date", box); tag.textContent = fmtDateL(d); tag.style.left = (Math.min(Math.max(x, 64), W - 64) / W * 100) + "%";
    num.innerHTML = heroHTML(v); label(pts[0][1], v); dt.textContent = "bis " + fmtDate(d);
    const now = performance.now(); if (now - lastHap > 45) { lastHap = now; haptic(); }
  };
  box.onpointerdown = e => { if (e.pointerType !== "mouse") { try { box.setPointerCapture(e.pointerId); } catch {} } at(e.clientX); };
  box.onpointermove = e => { if (e.pointerType === "mouse" || box.classList.contains("scrub")) at(e.clientX); };
  box.onpointerup = box.onpointercancel = e => { if (e.pointerType !== "mouse") rest(); };
  box.onpointerleave = e => { if (e.pointerType === "mouse") rest(); };
  box.onlostpointercapture = () => rest();
  $$("#hero-rng button").forEach(b => b.onclick = () => { if (range === b.dataset.v) return; range = b.dataset.v; store.set("hero-range", range); haptic(); draw(); });
  draw(); resizeFns.push(() => { if (box.isConnected) draw(); });
}
/** Overview key figure: animated icon, colour, value and a small chart of the period behind it. */
function kpiX(l, val, d, icon, anim, c, delta, series, bars) {
  const tone = delta > 0.5 ? "up" : delta < -0.5 ? "down" : "flat";
  return `<div class="kpi kx kx-${tone}" style="--kc:${c}"><div class="kh"><span class="kic kx-ic"><span class="kx-l" data-lottie="${anim}" data-loop="false" aria-hidden="true"><span class="lt-fb">${icon}</span></span></span><span class="eyebrow">${l}</span></div>
    <div class="v num">${val}</div><div class="d num">${d}</div>${kxSpark(series, bars)}</div>`;
}
function kxSpark(vals, bars) {
  const V = (vals || []).filter(x => Number.isFinite(x)); if (V.length < 2) return "";
  if (bars) {
    // gain per month as bars; the zero line sits as low as the losses allow
    const D = V.slice(1).map((x, i) => x - V[i]), hi = Math.max(0, ...D), lo = Math.min(0, ...D), r = hi - lo || 1, base = 3 + hi / r * 25, w = 100 / D.length;
    return `<svg class="kx-sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1="${base.toFixed(2)}" y2="${base.toFixed(2)}" class="kx-base"/>${D.map((x, i) => { const h = Math.max(.8, Math.abs(x) / r * 25); return `<rect x="${(i * w + w * .26).toFixed(2)}" width="${(w * .48).toFixed(2)}" y="${(x >= 0 ? base - h : base).toFixed(2)}" height="${h.toFixed(2)}" class="${x >= 0 ? "p" : "n"}"/>`; }).join("")}</svg>`;
  }
  const lo = Math.min(...V), hi = Math.max(...V), r = hi - lo || 1, X = i => i / (V.length - 1) * 100, Y = v => 27 - (v - lo) / r * 23;
  const line = V.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(2)} ${Y(v).toFixed(2)}`).join(" "), id = "kx" + Math.random().toString(36).slice(2, 7);
  return `<svg class="kx-sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--kc)" stop-opacity=".11"/><stop offset="1" stop-color="var(--kc)" stop-opacity=".11"/></linearGradient></defs>
    <path d="${line} L100 30 L0 30 Z" fill="url(#${id})"/><path d="${line}" fill="none" stroke="var(--kc)" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
/** Last valuation older than 30 days: say so loudly – the numbers are out of date. "Später" hides it for three days. */
const staleSnoozed = L => { const s = store.get("stale-snooze", null); return !!s && s.d === L.date && Date.now() < s.until; };
/** Everything the overview wants to tell you shares one slim line below the net worth; "+2" unfolds the others. */
function ovNotes(el, L, days, open = false) {
  if (!el) return;
  const N = [], add = (ic, title, sub, attrs, tone = "", extra = "") => N.push({ic, title, sub, attrs, tone, extra});
  if (backupDue()) add(I.database, "Kein aktuelles Backup", "Daten liegen nur auf diesem Gerät", 'href="#daten"', "warn");
  if (days > 30 && !staleSnoozed(L)) add(I.calendar, `Letzte Bewertung ist ${days} Tage alt`, "Jetzt bewerten", 'href="#bewertung" id="ov-stale"', days > 60 ? "hot" : "warn", `<button class="btn ghost sm icon" type="button" id="stale-later" aria-label="In drei Tagen wieder erinnern" title="Später">${I.x}</button>`);
  const hc = healthIssues().filter(x => x.sev === "warn" && ![I.calendar, I.database].includes(x.icon));   // those two have their own line
  if (hc.length) add(hc[0].icon, hc.length > 1 ? `${hc.length} Hinweise` : hc[0].title, hc.length > 1 ? hc.map(x => x.title).join(" · ") : hc[0].detail, 'data-hcopen id="hc-open"', "warn");
  const du = lasts().filter(x => lastInfo(x).st === "over");
  if (du.length) add(du.length > 1 ? I.bell : I.clock, du.length > 1 ? `${du.length} Dinge sind wieder fällig` : `${du[0].name} ist wieder fällig`, du.length > 1 ? du.map(x => x.name).join(" · ") : `Zuletzt ${agoTxt(lastInfo(du[0]).days)}`, 'href="#zuletzt"', "warn");
  const rc = recapNew(); if (rc) add(I.play, rc.title, "Zum Durchtippen", `data-recap="${rc.p}"`, "recap");
  el.innerHTML = N.map((n, i) => { const tag = n.attrs.startsWith("href") ? "a" : "button"; return `<div class="on-row ${n.tone}" ${i && !open ? "hidden" : ""}><${tag} class="on-main" ${tag === "button" ? 'type="button"' : ""} ${n.attrs}><span class="on-ic" aria-hidden="true">${n.ic}</span><span class="on-t"><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></span></${tag}>${n.extra}${!i && N.length > 1 ? `<button class="on-more" type="button" aria-expanded="${open}" aria-label="${open ? "Weitere Hinweise einklappen" : `${N.length - 1} weitere Hinweise anzeigen`}">${open ? "" : "+" + (N.length - 1)}${I.chev}</button>` : ""}</div>`; }).join("");
  const again = o => ovNotes(el, L, days, o);
  const mo = $(".on-more", el); if (mo) mo.onclick = () => { again(!open); $(".on-more", el)?.focus({preventScroll: true}); };
  const hb = $("[data-hcopen]", el); if (hb) hb.onclick = healthDialog;
  const rb = $("[data-recap]", el); if (rb) rb.onclick = () => { openRecap(rb.dataset.recap); again(open); };
  const lb = $("#stale-later", el); if (lb) lb.onclick = () => { store.set("stale-snooze", {d: L.date, until: Date.now() + 3 * 864e5}); go(true); toast("Ich erinnere dich in drei Tagen wieder"); };
}
/** Phone: detail cards start folded with their key figure in the header (remembered on this device). */
function foldCards(v) {
  $$("[data-fold]", v).forEach(c => {
    const h = $(".card-h", c), k = c.dataset.fold, h2 = $("h2", h);
    h2.insertAdjacentHTML("afterend", `<span class="fold-s num">${esc(c.dataset.sum || "")}</span><button class="fold-b" type="button">${I.chev}</button>`);
    const b = $(".fold-b", h), set = o => { c.classList.toggle("open", o); b.setAttribute("aria-expanded", o); b.setAttribute("aria-label", `${h2.textContent} ${o ? "einklappen" : "aufklappen"}`); };
    set(!!store.get("ov-fold", {})[k]);
    h.addEventListener("click", e => {
      if (getComputedStyle(b).display === "none" || (e.target.closest("button,a,.seg") && !e.target.closest(".fold-b"))) return;
      const o = !c.classList.contains("open"); set(o); store.set("ov-fold", {...store.get("ov-fold", {}), [k]: o}); haptic(); if (o) resizeFns.forEach(f => f());
    });
  });
}
VIEWS.uebersicht = v => {
  const S = DB.snapshots;
  if (!S.length) {
    v.innerHTML = `<div class="head"><div><h1>Willkommen bei Tracky</h1><p>Dein Vermögen. Immer im Blick. Hast du schon Daten, zum Beispiel die Datei <b>meine-daten.json</b> oder ein Backup? Dann importiere sie. Sonst lege los mit deiner ersten Bewertung.</p></div></div>
      <div class="card empty" style="display:grid;gap:12px;justify-items:center"><div id="welcome-anim" style="width:160px;height:160px"></div><p style="margin:0">Noch keine Bewertung vorhanden.</p>
        <div class="actions" style="justify-content:center"><button class="btn primary" type="button" id="ov-imp">${I.upload} Daten importieren</button><a class="btn" href="#bewertung">${I.plusCircle} Erste Bewertung erfassen</a></div></div>`;
    $("#ov-imp").onclick = () => $("#file-in").click();
    playLottie($("#welcome-anim"), "growth", true);
    return;
  }
  const L = latest(), P = S.at(-2), tot = total(L), ptot = total(P);
  const G = growthStats(), H = ath();
  const ytdBase = [...S].reverse().find(s => s.date < L.date.slice(0, 4) + "-01-01");
  const y1 = snapAtOrBefore(addMonths(L.date, -12));
  const ct = catTotals(L), pct_ = catTotals(P);
  const {a: assets, l: liab} = assetsLiab(L);
  const isAth = tot >= H.v - 0.005;
  const hasLive = allHoldings().length > 0;

  const staleDays = Math.floor((Date.now() - parseD(L.date)) / 864e5);
  v.innerHTML = `
    <section class="hero hero-ov">
      <div class="hero-top">
        <div class="eyebrow" id="hero-eb">Nettovermögen am ${fmtDateL(L.date)}${staleDays > 30 && staleSnoozed(L) ? ` <a class="hero-stale" href="#bewertung" title="Letzte Bewertung ist ${staleDays} Tage alt">${staleDays} Tage alt</a>` : ""}</div>
        <div class="hero-row"><div class="hero-total num" id="hero-total">${heroHTML(tot)}</div>${privBtn()}</div>
        <div class="hero-meta">
          <span class="chip" id="hero-dl"></span><span id="hero-dt"></span>
          <span class="chip ${isAth ? "pos" : ""} hero-ath">${isAth ? I.trophy + " Allzeithoch" : `${pct(tot / H.v - 1)} unter dem Hoch vom ${fmtDate(H.d)}`}</span>
          <span id="live-chip"></span>
        </div>
      </div>
      <div class="hero-chart" id="hero-chart" role="img" aria-label="Verlauf des Nettovermögens – zum Ansehen mit dem Finger darüberziehen"></div>
      <div class="seg hero-rng" id="hero-rng" role="group" aria-label="Zeitraum">${HERO_RANGES.map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join("")}</div>
      <div class="actions hero-act">
        ${hasLive ? `<button class="btn icon" id="btn-q" type="button" data-refresh aria-label="Kurse aktualisieren" title="Kurse aktualisieren">${I.refresh}</button>` : ""}
        ${recapDefault() ? `<button class="btn" type="button" id="ov-recap" title="Monatsrückblick">${I.play} Rückblick</button>` : ""}
        <a class="btn primary" href="#bewertung">${I.plusCircle} Neue Bewertung</a>
      </div>
    </section>
    <div class="ov-notes" id="ov-notes"></div><div id="ov-nm"></div>
    <section class="kpis kx-row" id="ov-kpis">
      ${kpiX("Seit letztem Stichtag", P ? sEur0(tot - ptot) : "–", P ? `<span class="${cls(tot - ptot)}">${pct(tot / ptot - 1)}</span> <span class="muted">ggü. ${fmtDate(P.date)}</span>` : "", I.trendingUp, "sprout", "#10B981", P ? tot - ptot : 0, S.slice(-8).map(total))}
      ${kpiX("Seit Jahresbeginn", ytdBase ? sEur0(tot - total(ytdBase)) : "–", ytdBase ? `<span class="${cls(tot - total(ytdBase))}">${pct(tot / total(ytdBase) - 1)}</span> <span class="muted">ggü. ${fmtDate(ytdBase.date)}</span>` : '<span class="muted">kein Vorjahreswert</span>', I.calendar, "calendar", "#0EA5E9", ytdBase ? tot - total(ytdBase) : 0, ytdBase ? S.filter(s => s.date >= ytdBase.date).map(total) : [])}
      ${kpiX("12 Monate", y1 ? sEur0(tot - total(y1)) : "–", y1 ? `<span class="${cls(tot - total(y1))}">${pct(tot / total(y1) - 1)}</span> <span class="muted">ggü. ${fmtDate(y1.date)}</span>` : '<span class="muted">noch kein Jahr erfasst</span>', I.chartColumn, "bars", "#8B5CF6", y1 ? tot - total(y1) : 0, y1 ? S.filter(s => s.date >= y1.date).map(total) : [])}
      ${kpiX("Ø Zuwachs pro Monat", G ? sEur0(G.perMonth) : "–", G ? `<span class="muted">Wachstum ${pct(G.cagr).replace("+", "")} p. a. seit ${fmtDate(S[0].date)}</span>` : "", I.layers, "rocket", "#F59E0B", G ? G.perMonth : 0, S.slice(-13).map(total), true)}
    </section>
    <section class="card ov-save" id="ov-save"></section>
    <section class="card ov-goal" id="ov-goal"></section>
    <section class="card ov-locks" id="ov-locks"></section>
    <section class="card" id="ov-movers"></section>
    <section class="kpis three" id="ov-month"></section>
    <section class="grid-2">
      <div class="card ov-dev" data-fold="dev" data-sum="nach Kategorien">
        <div class="card-h"><h2>Entwicklung</h2>
          <div class="actions">
            <div class="seg" id="seg-mode"><button type="button" data-v="total">Gesamt</button><button type="button" data-v="cats">Kategorien</button></div>
            <div class="seg" id="seg-range"><button type="button" data-v="30d">30 T</button><button type="button" data-v="12">1 J</button><button type="button" data-v="36">3 J</button><button type="button" data-v="all">Alle</button></div>
          </div>
        </div>
        <div class="card-b"><div id="ch-main" class="chart"></div></div>
        <div class="legend" id="legend" hidden></div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Aufteilung</h2><span class="muted" style="font-size:12.5px">Δ seit ${P ? fmtDate(P.date) : "–"}</span></div>
        <div class="card-b"><div class="donut-wrap"><div class="donut" id="donut"></div><div id="alloc"></div></div></div>
      </div>
    </section>
    <section class="grid-2e">
      <div class="card" data-fold="periods" data-sum="${y1 ? "12 Monate " + sEur0(tot - total(y1)) : P ? "zuletzt " + sEur0(tot - ptot) : ""}">
        <div class="card-h"><h2>Zeitraumvergleich</h2></div>
        <div class="tbl-wrap"><table id="periods"></table></div>
      </div>
      <div class="card" data-fold="struct" data-sum="${fmtPs.format(assets ? -liab / assets : 0)} Schulden">
        <div class="card-h"><h2>Vermögensstruktur</h2></div>
        <div class="card-b struct">
          <div class="r"><span>Vermögenswerte</span><b class="num">${eur(assets)}</b></div>
          <div class="r"><span>Verbindlichkeiten</span><b class="num neg">${eur(liab)}</b></div>
          <div class="r total"><span>Nettovermögen</span><span class="num">${eur(tot)}</span></div>
          <div class="r"><span>Schuldenquote</span><span class="num">${fmtPs.format(assets ? -liab / assets : 0)}</span></div>
          <div class="progress" title="Anteil der Verbindlichkeiten an den Vermögenswerten"><span style="width:${Math.min(100, assets ? -liab / assets * 100 : 0)}%;background:var(--neg)"></span></div>
        </div>
      </div>
    </section>
    <section class="grid-2e">
      <div class="card" data-fold="prov">
        <div class="card-h"><h2>Nach Anbieter</h2><button class="btn ghost sm" type="button" id="prov-all">Alle anzeigen</button></div>
        <div class="card-b" id="prov"></div>
      </div>
      <div class="card" data-fold="chg">
        <div class="card-h"><h2>Größte Veränderungen</h2><span class="muted" style="font-size:12.5px">seit ${P ? fmtDate(P.date) : "–"}</span></div>
        <div class="card-b"><div id="movers"></div></div>
      </div>
    </section>
    <section class="card ov-sport" id="ov-sport"></section>`;
  spOvCard($("#ov-sport")); drawSave($("#ov-save")); ovGoalCard($("#ov-goal")); ovLocksCard($("#ov-locks")); playEmpties(v); ovNotes($("#ov-notes"), L, staleDays);

  // this month: income, open Lieferando money, valuation reminder
  {
    const M = todayISO().slice(0, 7), prevM = shiftMonth(M, -1), items = incomeItems();
    const inc = items.filter(x => monthOf(x.date) === M).reduce((t, x) => t + x.amount, 0), incP = items.filter(x => monthOf(x.date) === prevM).reduce((t, x) => t + x.amount, 0);
    const debts = openDebts(), open = debts.reduce((t, d) => t + d.sum, 0);
    const days = Math.floor((Date.now() - parseD(L.date)) / 864e5), due = days > 30 && staleSnoozed(L);
    const card = (href, html) => `<a class="kpi kpi-link" href="${href}">${html}</a>`;
    $("#ov-month").innerHTML =
      card("#einkommen", kpi(`Einkommen ${monthLabel(M).split(" ")[0]}`, eur0(inc), incP ? `<span class="${cls(inc - incP)}">${sEur0(inc - incP)}</span> <span class="muted">ggü. Vormonat</span>` : '<span class="muted">zum Einkommen</span>', I.banknote).replace(/^<div class="kpi">|<\/div>$/g, "")) +
      card("#lieferando", kpi("Lieferando offen", eur(open), open ? `<span class="muted">${debts.map(d => d.code).slice(0, 4).join(", ")}${debts.length > 4 ? " …" : ""}</span>` : '<span class="pos">alle haben bezahlt</span>', lfIcon()).replace(/^<div class="kpi">|<\/div>$/g, "")) +
      `<a class="kpi kpi-link${due ? " kpi-due" : ""}" href="#bewertung">` + (kpi("Letzte Bewertung", days === 0 ? "heute" : `vor ${days} Tag${days === 1 ? "" : "en"}`, due ? '<span class="chip warn">Zeit für eine neue Bewertung</span>' : `<span class="muted">${fmtDate(L.date)}</span>`, I.history).replace(/^<div class="kpi">|<\/div>$/g, "")) + "</a>";
  }

  // allocation: donut of asset categories + legend with amount, share and change
  const cats = DB.categories.map(c => ({...c, v: ct[c.key] || 0, p: pct_[c.key] || 0})).filter(c => c.v || c.p).sort((a, b) => b.v - a.v);
  const ord = k => { const i = DONUT_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  const ring = cats.filter(c => c.v > 0).sort((a, b) => ord(a.key) - ord(b.key));
  const recent = S.slice(-12);
  const R = 70, SW = 20, C = 2 * Math.PI * R, GAP = ring.length > 1 ? 3 : 0;
  let off = 0;
  $("#donut").innerHTML = `<svg viewBox="0 0 180 180" role="img" aria-label="Aufteilung der Vermögenswerte"><circle cx="90" cy="90" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="${SW}"/>${ring.map(c => {
      const len = c.v / assets * C;
      const seg = `<circle data-k="${c.key}" cx="90" cy="90" r="${R}" fill="none" stroke="${catColor(c.key)}" stroke-width="${SW}" stroke-dasharray="${Math.max(0.01, len - GAP)} ${C}" stroke-dashoffset="${-off}" style="transition:opacity .15s;cursor:pointer"><title>${esc(c.label)}: ${eur0(c.v)} (${fmtPs.format(c.v / assets)})</title></circle>`;
      off += len; return seg; }).join("")}</svg><div class="center"><b class="num" id="dn-v">${eur0(assets)}</b><span id="dn-l">Vermögenswerte</span></div>`;
  $("#alloc").innerHTML = cats.map(c => `<div class="alloc-row" data-cat="${c.key}">${catChip(c.key, "sm")}<span class="nm">${esc(c.label)}</span><span class="val num">${eur0(c.v)}</span>
      <span class="meta"><span class="inl" style="gap:8px"><span class="num" style="min-width:42px">${c.v > 0 ? fmtPs.format(c.v / assets) : "Schuld"}</span>${sparkline(recent.map(s => catTotals(s)[c.key]), catColor(c.key))}</span><span class="num ${cls(c.v - c.p)}">${sEur0(c.v - c.p)}</span></span></div>`).join("") +
    `<p class="hint" style="margin:10px 0 0">Anteile an den Vermögenswerten (${eur0(assets)}).</p>`;
  const focus = k => {
    $$("#donut circle[data-k]").forEach(el => el.style.opacity = !k || el.dataset.k === k ? 1 : .25);
    $$("#alloc .alloc-row").forEach(el => el.classList.toggle("dim", !!k && el.dataset.cat !== k));
    const c = cats.find(x => x.key === k);
    $("#dn-v").textContent = c ? eur0(c.v) : eur0(assets);
    $("#dn-l").textContent = c ? `${c.label} · ${c.v > 0 ? fmtPs.format(c.v / assets) : "Schuld"}` : "Vermögenswerte";
  };
  let tapped = null; const tap = k => { tapped = tapped === k ? null : k; focus(tapped); };
  $$("#donut circle[data-k]").forEach(el => { el.onmouseenter = () => focus(el.dataset.k); el.onmouseleave = () => focus(tapped); el.onclick = () => tap(el.dataset.k); });
  $$("#alloc .alloc-row").forEach(el => { el.onmouseenter = () => focus(el.dataset.cat); el.onmouseleave = () => focus(tapped); el.onclick = () => tap(el.dataset.cat); });

  // periods
  const per = [["Letzte Erfassung", P], ["1 Monat", snapAtOrBefore(addMonths(L.date, -1))], ["3 Monate", snapAtOrBefore(addMonths(L.date, -3))], ["6 Monate", snapAtOrBefore(addMonths(L.date, -6))], ["12 Monate", y1], ["3 Jahre", snapAtOrBefore(addMonths(L.date, -36))], ["5 Jahre", snapAtOrBefore(addMonths(L.date, -60))], ["Jahresbeginn", ytdBase], ["Erste Erfassung", S[0]]];
  $("#periods").innerHTML = `<thead><tr><th>Zeitraum</th><th class="hide-sm">Stichtag</th><th class="n">Vermögen</th><th class="n">Δ</th><th class="n hide-sm">Δ %</th></tr></thead><tbody>` +
    per.filter(x => x[1]).map(([l, s]) => `<tr><td>${l}<small class="show-sm muted num">${fmtDate(s.date)}</small></td><td class="muted num hide-sm">${fmtDate(s.date)}</td><td class="n">${eur0(total(s))}</td><td class="n ${cls(tot - total(s))}">${sEur0(tot - total(s))}<small class="show-sm num">${pct(tot / total(s) - 1)}</small></td><td class="n hide-sm ${cls(tot - total(s))}">${pct(tot / total(s) - 1)}</td></tr>`).join("") + (per.some(x => !x[1]) ? `<tr class="per-none"><td colspan="5" class="muted">Noch keine Historie: ${per.filter(x => !x[1]).map(x => x[0]).join(", ")}</td></tr>` : "") + "</tbody>";

  // providers
  const prov = {};
  Object.entries(L.values).forEach(([id, val]) => { const a = accById(id); if (!a || !val) return; const k = a.provider || a.name; prov[k] = (prov[k] || 0) + val; });
  const provList = Object.entries(prov).sort((a, b) => b[1] - a[1]);
  const maxAbs = Math.max(...provList.map(p => Math.abs(p[1])), 1);
  let showAll = false;
  const drawProv = () => {
    const list = showAll ? provList : [...provList.filter(p => p[1] > 0).slice(0, 8), ...provList.filter(p => p[1] < 0).slice(-3)];
    $("#prov").innerHTML = list.map(([n, val]) => `<div class="bar-row"><span class="nm with-logo" title="${esc(n)}">${provLogo(n, "sm")}<span>${esc(n)}</span></span><span class="bar-track"><span class="bar-fill ${val < 0 ? "neg" : ""}" style="display:block;width:${Math.abs(val) / maxAbs * 100}%"></span></span><span class="num ${val < 0 ? "neg" : ""}">${eur0(val)}</span></div>`).join("");
    $("#prov-all").textContent = showAll ? "Weniger anzeigen" : `Alle ${provList.length} anzeigen`;
  };
  $("#prov-all").onclick = () => { showAll = !showAll; drawProv(); };
  drawProv();

  // movers
  const accs = Object.keys({...L.values, ...(P?.values || {})}).map(id => ({a: accById(id), val: L.values[id] || 0, prev: P?.values[id] || 0})).filter(o => o.a);
  const movers = accs.filter(o => Math.abs(o.val - o.prev) >= 1).sort((a, b) => Math.abs(b.val - b.prev) - Math.abs(a.val - a.prev)).slice(0, 8);
  $("#movers").innerHTML = movers.length ? movers.map(o => `<div class="pos-row"><span class="nm">${accLogo(o.a, "sm")}<span>${esc(o.a.name)}</span></span><span class="r num ${cls(o.val - o.prev)}">${sEur0(o.val - o.prev)}</span><span class="sub2" style="padding-left:28px"><i class="sw" style="background:${catColor(o.a.cat)};width:7px;height:7px"></i> ${esc(catLabel(o.a.cat))}</span><span class="sub2 r num">${eur0(o.prev)} → ${eur0(o.val)}</span></div>`).join("") : '<p class="muted" style="margin:0">Keine Veränderungen.</p>';

  // chart
  let mode = store.get("ov-mode", "cats"), range = store.get("ov-range", "all");
  const hidden = new Set(store.get("ov-hidden", []));
  const draw = () => {
    $$("#seg-mode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === mode));
    $$("#seg-range button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === range));
    // one point per day: daily values (recorded or computed from historical prices), valuations on their own days
    const days = range === "30d" ? 30 : range === "all" ? null : Math.round(+range * 30.44);
    let pts = dailySeries(days, true);
    if (range !== "30d" && pts.length < 2) pts = S.slice(-2).map(s => [s.date, {t: total(s), c: catTotals(s)}]);
    if (pts.length < 2) { $("#legend").hidden = true; $("#ch-main").innerHTML = `<div class="empty" style="display:grid;place-items:center;height:100%;text-align:center;padding:20px"><div><b>Die Tageslinie startet heute.</b><p class="sub" style="margin:6px 0 0">Tracky merkt sich ab jetzt jeden Tag deinen Live-Stand und rechnet vergangene Tage aus deinen Kursen nach. Gleich bzw. in ein paar Tagen siehst du hier, wie sich dein Vermögen täglich bewegt.</p></div></div>`; return; }
    // days without category split (older records) borrow it from the valuation before
    let lastC = null; pts.forEach(p => { if (p[1].c) lastC = p[1].c; else if (lastC) { const sc = Object.values(lastC).reduce((a, b) => a + b, 0) || 1; p[1].c = Object.fromEntries(Object.entries(lastC).map(([k, v]) => [k, v / sc * p[1].t])); } else p[1].c = catTotals(snapAtOrBefore(p[0]) || S[0]); });
    const dates = pts.map(p => p[0]), lg = $("#legend");
    if (mode === "total") { lg.hidden = true; lineChart($("#ch-main"), {dates, series: [{label: "Nettovermögen", color: "var(--chart)", values: pts.map(p => p[1].t)}], area: true, zoom: range === "30d" || range === "12"}); }
    else {
      const sub = S, used = DB.categories.filter(c => pts.some(p => p[1].c?.[c.key]));
      lg.hidden = false;
      lg.innerHTML = used.map(c => `<button type="button" data-k="${c.key}" aria-pressed="${!hidden.has(c.key)}"><i class="sw" style="background:${catColor(c.key)}"></i>${esc(c.label)}</button>`).join("");
      $$("button", lg).forEach(b => b.onclick = () => { hidden.has(b.dataset.k) ? hidden.delete(b.dataset.k) : hidden.add(b.dataset.k); store.set("ov-hidden", [...hidden]); draw(); });
      const series = used.filter(c => !hidden.has(c.key)).map(c => ({label: c.label, color: catColor(c.key), values: pts.map(p => p[1].c?.[c.key] || 0)}));
      lineChart($("#ch-main"), {dates, series: series.length ? series : [{label: "–", color: "var(--ink-3)", values: pts.map(() => 0)}]});
    }
  };
  $$("#seg-mode button").forEach(b => b.onclick = () => { mode = b.dataset.v; store.set("ov-mode", mode); draw(); });
  $$("#seg-range button").forEach(b => b.onclick = () => { range = b.dataset.v; store.set("ov-range", range); draw(); });
  draw(); resizeFns.push(draw);

  heroChart(tot);
  const paintLive = () => {
    const est = liveEstimate(), inc = incAdd(), el = $("#live-chip"); if (!el) return;
    if (!est && !inc) { el.innerHTML = ""; return; }
    const lt = (est ? total({values: est.values}) : tot) + inc;
    el.innerHTML = `<span class="chip live ${cls(lt - tot)}" title="Letzte Bewertung${est ? `, ${est.n} Konto/Konten mit aktuellen Kursen neu bewertet` : ""}${inc ? ", plus Einkommen seit der Bewertung" : ""}">Heute live ${eur0(lt)} (${sEur0(lt - tot)})</span>${inc ? `<span class="chip inc-chip" title="Einkommen seit der letzten Bewertung, schon eingerechnet">${I.coins} inkl. ${sEur0(inc)} Einkommen</span>` : ""}`;
  };
  const paintNew = () => { const el = $("#ov-nm"); if (!el) return; const h = newMoneyMsg(); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; bindNewMoney(el, () => { paintNew(); paintLive(); }); } };
  $("#ov-recap")?.addEventListener("click", () => openRecap());
  $("[data-fold=prov]", v).dataset.sum = `${provList.length} Anbieter`; $("[data-fold=chg]", v).dataset.sum = movers[0] ? `${sEur0(movers[0].val - movers[0].prev)} ${movers[0].a.name}` : "keine";
  foldCards(v);
  paintLive(); paintNew(); paintMovers(); onQuotes = () => { paintLive(); paintNew(); paintMovers(); };
  $("#btn-q")?.addEventListener("click", () => refreshQuotes(false));
  if (!countedUp && !reduced() && !PRIV) {
    countedUp = true;
    const el = $(".hero-total"), t0 = performance.now(), from = tot * .96;
    const step = t => { if (!el.isConnected || el.classList.contains("scrubbing") || PRIV) return;   // a finger on the chart wins
      const k = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - k, 3), [w, c] = eur(from + (tot - from) * e).split(",");
      el.innerHTML = `${esc(w)}<span class="cents">,${esc(c)}</span>`; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
};
let countedUp = false;
const privBtn = () => `<button class="btn icon priv-hero" type="button" data-priv></button>`;
/** Fills every privacy toggle with the right icon and label and wires the click. */
function paintPriv() {
  document.body.classList.toggle("privacy", PRIV);
  $$("[data-priv]").forEach(b => {
    const side = b.classList.contains("priv-side");
    morphEye(b, PRIV, paintPriv.was ?? PRIV); if (side) { $("span", b)?.remove(); b.insertAdjacentHTML("beforeend", `<span>${PRIV ? "Beträge einblenden" : "Beträge ausblenden"}</span>`); }
    b.title = PRIV ? "Beträge einblenden" : "Beträge ausblenden"; b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", PRIV);
    b.onclick = togglePriv;
  });
  paintPriv.was = PRIV;
}
const isPhone = () => window.matchMedia("(max-width: 760px)").matches || /iPhone|Android.*Mobile/.test(navigator.userAgent);
/** On the phone, amounts start hidden every time Tracky is opened or unlocked (switch under Daten). */
const privOnOpen = () => isPhone() && store.get("priv-on-open", true);
function hideAmountsOnOpen() { if (!privOnOpen() || PRIV) return; PRIV = true; store.set("privacy", true); if (DB) go(true); }
function togglePriv() {
  PRIV = !PRIV; store.set("privacy", PRIV); countedUp = true;
  const y = window.scrollY; go(true); window.scrollTo(0, y);
  toast(PRIV ? "Beträge ausgeblendet" : "Beträge eingeblendet");
}
const kpi = (l, val, d, icon) => `<div class="kpi"><div class="kh">${icon ? `<span class="kic">${icon}</span>` : ""}<span class="eyebrow">${l}</span></div><div class="v num">${val}</div><div class="d num">${d}</div></div>`;

/* ================= View: Bewertung ================= */
VIEWS.bewertung = v => {
  const editing = editId ? DB.snapshots.find(s => s.id === editId) : null;
  const base = editing ? DB.snapshots[DB.snapshots.indexOf(editing) - 1] : latest();
  const draft = editing ? {date: editing.date, note: editing.note || "", values: {...editing.values}, detail: JSON.parse(JSON.stringify(editing.detail || {}))} : {date: todayISO(), note: "", values: {}, detail: {}};
  const accounts = DB.accounts.filter(a => !a.archived || (editing && editing.values[a.id] != null));
  const liveFill = a => {
    const l = accLive(a); if (!l) return false;
    draft.values[a.id] = l.value;
    draft.detail[a.id] = {items: a.holdings.map(h => { const x = hVal(h); return {type: h.type, symbol: h.symbol || h.chain, qty: x.qty, price: x.price}; })};
    return true;
  };
  const tAdj = editing ? {} : transferAdj(base?.date);
  if (!editing) accounts.forEach(a => { if (!(isLive(a) && liveFill(a))) draft.values[a.id] = round2((base?.values[a.id] ?? 0) + (tAdj[a.id] || 0)); });
  const closed = new Set(store.get("val-closed", []));
  let vmode = store.get("val-mode", "guided");
  let gIdx = 0, gKeys = null;
  v.innerHTML = `
    <div class="head"><div><h1>${editing ? "Bewertung bearbeiten" : "Neue Bewertung"}</h1>
      <p>${editing ? `Stichtag ${fmtDateL(editing.date)}.` : base ? `Alle Werte sind mit dem Stand vom ${fmtDate(base.date)} vorausgefüllt. Konten mit Depot-Positionen werden mit aktuellen Kursen berechnet. Ändere nur, was sich bewegt hat.` : "Trage für jedes Konto den aktuellen Wert ein."}</p></div>
      <div class="actions">
        ${allHoldings().length ? `<button class="btn" type="button" id="v-q" data-refresh>${I.refresh} Kurse laden</button>` : ""}
        <button class="btn" type="button" id="v-add">${I.plus} Plattform</button>
      </div>
    </div>
    <div class="card"><div class="card-b val-head">
      <div class="field"><label for="v-date">Stichtag</label><input class="input" type="date" id="v-date" value="${draft.date}"></div>
      <div class="field"><label for="v-note">Notiz (optional)</label><input class="input" id="v-note" value="${esc(draft.note)}" placeholder="z. B. nach Bonuszahlung"></div>
      <div class="field"><span class="lbl">&nbsp;</span><span class="hint">Rechnen wie in Excel, z. B. <span class="num">629*4,69</span></span></div>
    </div></div>
    <div id="v-msg">${Object.keys(tAdj).length ? `<div class="msg info msg-row"><span>${Object.keys(tAdj).length === 1 ? "Ein Konto ist" : "Konten sind"} um deine Umbuchungen seit der letzten Bewertung angepasst.</span><button class="btn sm" type="button" id="v-tr">Umbuchungen ansehen</button></div>` : ""}${(() => { const o = openDebts().reduce((t, d) => t + d.sum, 0); return o > 0 ? `<div class="msg info msg-row"><span>Kollegen schulden dir noch <b class="num">${eur(o)}</b> aus Lieferando-Bestellungen. Das Geld ist schon von deinem Lieferando-Guthaben abgegangen.</span><a class="btn sm" href="#lieferando">Ansehen</a></div>` : ""; })()}</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="seg" id="v-mode"><button type="button" data-v="guided">Geführt</button><button type="button" data-v="plat">Nach Plattform</button><button type="button" data-v="cat">Nach Kategorie</button></div>
      <button class="btn ghost sm" type="button" id="v-all"></button></div>
    <div id="groups" style="display:grid;gap:14px"></div>
    <div class="savebar"><div class="in">
      <div><div class="eyebrow">Summe</div><div class="tot num" id="v-tot"></div></div>
      <div id="v-delta" class="num"></div>
      <div class="actions" style="margin-left:auto">
        ${editing ? `<button class="btn danger" type="button" id="v-del">Löschen</button><a class="btn" href="#verlauf">Abbrechen</a>` : ""}
        <button class="btn primary" type="button" id="v-save">${editing ? "Änderungen speichern" : "Bewertung speichern"}</button>
      </div>
    </div></div>`;
  const groups = $("#groups");
  const ihOpen = new Set();
  const vrow = (a, inPlat) => {
    const prev = base?.values[a.id], pend = LIVE_PENDING.has(a.id), live = isLive(a) || pend, l = isLive(a) ? accLive(a) : null, open = pend || ihOpen.has(a.id);
    const gap = live && l && prev > 0 && l.value < prev * .7;
    const sub = [inPlat && a.name !== platOf(a).name ? esc(a.name) : "",
      pend && !a.holdings.length ? '<span class="pos">Live – Positionen unten hinzufügen</span>'
      : live ? `<button class="ih-tog" type="button" data-iht="${a.id}" aria-expanded="${open}">${a.holdings.length} Position${a.holdings.length > 1 ? "en" : ""} ${open ? "ausblenden" : "bearbeiten"}</button> · ${l?.fresh ? '<span class="pos">Live-Kurs</span>' : l ? "letzter bekannter Kurs" : "kein Kurs"}${gap ? ' · <span class="neg">deutlich weniger als zuletzt – fehlen Positionen?</span>' : ""}` : ""].filter(Boolean).join(" · ");
    return `<div class="vrow"><span class="nm with-logo">${inPlat ? catChip(a.cat) : accLogo(a)}<span><b>${esc(inPlat ? catLabel(a.cat) : a.name)}</b>${sub ? `<small>${sub}</small>` : ""}
        <span class="v-tools"><span class="seg mini" role="group" aria-label="Wie erfassen?"><button type="button" data-vm="${a.id}" data-m="amount" aria-pressed="${!live}" title="Einen Betrag eintragen">Betrag</button><button type="button" data-vm="${a.id}" data-m="live" aria-pressed="${live}" title="Einzelne Positionen mit Live-Kurs">Live${a.holdings.length && !live ? ` · ${a.holdings.length}` : ""}</button></span><button class="btn ghost sm icon v-rm" type="button" data-vrm="${a.id}" aria-label="${esc(catLabel(a.cat))} bei ${esc(a.provider || a.name)} entfernen" title="Entfernen">${I.trash}</button></span></span></span>
      <span class="prev num">${prev != null ? eur(prev) : "–"}</span>
      <span class="v-in"><input class="input n" inputmode="decimal" enterkeyhint="next" data-acc="${a.id}" aria-label="Wert ${esc(a.name)} ${esc(catLabel(a.cat))}" value="${fmtN.format(draft.values[a.id] ?? 0)}"><small class="v-hint" data-hint="${a.id}"></small></span>
      <span class="delta num" data-delta="${a.id}"></span></div>${live && open ? posEditor(a, prev ?? draft.values[a.id] ?? 0) : ""}`;
  };
  const platOf = a => ({key: platKey(a), name: a.provider || a.name});
  /** Groups of the current mode: [{key, head, list, plat?}] – platforms sorted by value, largest first. */
  const groupList = () => {
    if (vmode === "cat") return DB.categories.map(c => ({key: "c:" + c.key, head: `${catChip(c.key)}${esc(c.label)}`, list: accounts.filter(a => a.cat === c.key)})).filter(g => g.list.length);
    const m = new Map();
    accounts.forEach(a => { const pl = platOf(a); if (!m.has(pl.key)) m.set(pl.key, {key: "p:" + pl.key, plat: pl, list: []}); m.get(pl.key).list.push(a); });
    const val = a => draft.values[a.id] ?? base?.values[a.id] ?? 0;
    return [...m.values()].map(g => {
      const p = platByKey(g.plat.key) || {name: g.plat.name, accs: g.list};
      g.list.sort((x, y) => catIdx(x.cat) - catIdx(y.cat));
      g.head = `${platLogo(p)}<span style="font-weight:700">${esc(g.plat.name)}</span>`;
      g.sum = g.list.reduce((t, a) => t + val(a), 0);
      return g;
    }).sort((x, y) => y.sum - x.sum || x.plat.name.localeCompare(y.plat.name));
  };
  let gs = [];
  const groupCard = g => {
      const o = !closed.has(g.key), have = new Set(g.list.map(a => a.cat));
      const missing = g.plat ? DB.categories.filter(c => !have.has(c.key)) : [];
      return `<div class="card val-group" data-g="${esc(g.key)}">
        <div class="gh" role="button" tabindex="0" aria-expanded="${o}"><span class="l">${I.chev}${g.head} <span class="muted" style="font-weight:400">${g.list.length}</span></span>
          <span class="r"><span class="num" data-cat-delta style="font-size:13px"></span><b class="num" data-cat-sum></b></span></div>
        <div class="fold ${o ? "open" : ""}"><div class="gb">
          <div class="vrow vrow-h"><span>${g.plat ? "Bereich" : "Konto"}</span><span style="text-align:right">${base ? fmtDate(base.date) : "Vorher"}</span><span style="text-align:right">Neuer Wert</span><span style="text-align:right">Veränderung</span></div>
          ${g.list.map(a => vrow(a, !!g.plat)).join("")}
          ${g.plat && missing.length ? `<div class="v-addcat"><button class="btn ghost sm" type="button" data-addcat="${esc(g.plat.key)}" aria-expanded="false">${I.plus} Kategorie</button>
            <div class="fold"><div><div class="v-catpick">${missing.map(c => `<button class="plat-cat" type="button" data-newcat="${c.key}" data-plat="${esc(g.plat.key)}">${catChip(c.key, "sm")}<span>${esc(c.label)}</span></button>`).join("")}</div></div></div></div>` : ""}
        </div></div></div>`;
  };
  const changeOf = id => (draft.values[id] || 0) - (base?.values[id] || 0);
  /** Guided month-end: one platform per step (only those that need typing), then a summary. */
  const renderGuided = () => {
    const all = groupList();
    if (!gKeys) gKeys = all.filter(g => g.list.some(a => !isLive(a))).map(g => g.key);
    const steps = gKeys.map(k => all.find(g => g.key === k)).filter(Boolean), auto = all.filter(g => !gKeys.includes(g.key));
    gIdx = Math.max(0, Math.min(gIdx, steps.length));
    const done = gIdx >= steps.length, pctDone = steps.length ? gIdx / steps.length : 1;
    const bar = `<div class="g-prog"><div class="g-bar"><span style="width:${pctDone * 100}%"></span></div><span class="muted" style="font-size:13px">${done ? "Alles durchgegangen" : `Schritt ${gIdx + 1} von ${steps.length}`}${auto.length ? ` · ${auto.length} Plattform${auto.length === 1 ? "" : "en"} automatisch ✓` : ""}</span></div>`;
    if (!done) {
      const g = steps[gIdx]; gs = [g];
      closed.delete(g.key);
      groups.innerHTML = bar + groupCard(g).replace('class="card val-group"', 'class="card val-group g-step"') +
        `<div class="g-nav"><button class="btn" type="button" id="g-back" ${gIdx === 0 ? "disabled" : ""}>← Zurück</button><button class="btn primary" type="button" id="g-next">${gIdx === steps.length - 1 ? "Zur Zusammenfassung" : "Weiter"} →</button></div>`;
    } else {
      gs = [];
      const t = total(draft), bt = total(base);
      const ch = accounts.map(a => ({a, d: changeOf(a.id)})).filter(x => Math.abs(x.d) >= 1).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 5);
      groups.innerHTML = bar + `<div class="card g-sum"><div class="card-b" style="display:grid;gap:16px">
          <div><div class="eyebrow">Neues Nettovermögen</div><div class="big num">${eur(t)}</div>${base ? `<span class="chip ${cls(t - bt)}">${sEur(t - bt)} · ${pct(t / bt - 1)}</span> <span class="muted">seit ${fmtDate(base.date)}</span>` : ""}</div>
          ${ch.length ? `<div><div class="eyebrow" style="margin-bottom:6px">Größte Veränderungen</div>${ch.map(x => `<div class="plat-row" style="cursor:default"><span class="nm with-logo">${accLogo(x.a)}<span><b>${esc(x.a.provider || x.a.name)}</b><small>${esc(catLabel(x.a.cat))}</small></span></span><span class="num ${cls(x.d)}">${sEur(x.d)}</span></div>`).join("")}</div>` : ""}
          ${auto.length ? `<div><div class="eyebrow" style="margin-bottom:8px">Automatisch bewertet</div><div class="g-done">${auto.map(g => `<span>${platLogo(platByKey(g.plat.key) || {name: g.plat.name, accs: g.list}, "sm")}${esc(g.plat.name)} · <b class="num">${eur0(g.list.reduce((x, a) => x + (draft.values[a.id] || 0), 0))}</b></span>`).join("")}</div></div>` : ""}
        </div></div>
        <div class="g-nav"><button class="btn" type="button" id="g-back" ${steps.length ? "" : "disabled"}>← Zurück</button><button class="btn primary" type="button" id="g-save">${I.check || ""} Bewertung speichern</button></div>`;
    }
    $("#g-back")?.addEventListener("click", () => { gIdx--; renderGroups(); window.scrollTo({top: 0, behavior: reduced() ? "auto" : "smooth"}); });
    $("#g-next")?.addEventListener("click", () => { gIdx++; renderGroups(); window.scrollTo({top: 0, behavior: reduced() ? "auto" : "smooth"}); setTimeout(() => $("input[data-acc]", groups)?.focus({preventScroll: true}), 60); });
    $("#g-save")?.addEventListener("click", () => $("#v-save").click());
  };
  const renderGroups = () => {
    $$("#v-mode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === vmode));
    $("#v-all").hidden = vmode === "guided"; document.body.classList.toggle("v-guided", vmode === "guided");
    if (vmode === "guided") { renderGuided(); bindRows(); return; }
    gs = groupList();
    groups.innerHTML = gs.map(groupCard).join("") || '<div class="card empty">Noch nichts erfasst. Lege mit „Plattform“ die erste an.</div>';
    const allOpen = gs.every(g => !closed.has(g.key));
    $("#v-all").textContent = allOpen ? "Alle zuklappen" : "Alle aufklappen";
    $$(".gh", groups).forEach(h => {
      const t = () => { const k = h.parentElement.dataset.g, o = closed.has(k); o ? closed.delete(k) : closed.add(k); store.set("val-closed", [...closed]); h.setAttribute("aria-expanded", o); h.nextElementSibling.classList.toggle("open", o); $("#v-all").textContent = gs.every(g => !closed.has(g.key)) ? "Alle zuklappen" : "Alle aufklappen"; };
      h.onclick = t; h.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } };
    });
    bindRows();
  };
  const bindRows = () => {
    $$("[data-vm]", groups).forEach(b => b.onclick = () => {
      const a = accById(b.dataset.vm), live = b.dataset.m === "live";
      if (!live && !isLive(a) && !LIVE_PENDING.has(a.id)) return;
      const refresh = () => { if (isLive(a)) { liveFill(a); updateTotals(); } renderGroups(); };
      if (!live) { LIVE_PENDING.delete(a.id); ihOpen.delete(a.id); a.manual = true; save(true); renderGroups(); $(`input[data-acc="${a.id}"]`, groups)?.focus(); return; }
      if (live === (isLive(a) || LIVE_PENDING.has(a.id))) return;
      delete a.manual; save(true); ihOpen.add(a.id);
      if (a.holdings.length) { refresh(); refreshQuotes(true).then(refresh); }
      else if (!AUTO_TYPE[a.cat]) { a.manual = true; renderGroups(); cashDialog(a, null, () => { delete a.manual; refresh(); refreshQuotes(true).then(refresh); }, {}); }
      else { LIVE_PENDING.add(a.id); renderGroups(); setTimeout(() => $(`[data-ih="${a.id}"] [data-ihs]`, groups)?.focus(), 40); }
    });
    $$("[data-iht]", groups).forEach(b => b.onclick = () => { const id = b.dataset.iht; ihOpen.has(id) ? ihOpen.delete(id) : ihOpen.add(id); renderGroups(); });
    accounts.forEach(a => bindPosEditor(groups, a, {prevAmt: base?.values[a.id] ?? 0,
      onValue: () => { if (isLive(a) && liveFill(a)) { const i = $(`input[data-acc="${a.id}"]`, groups); if (i) { i.value = fmtN.format(draft.values[a.id]); hint(a.id, i.value); } updateTotals(a.id); } },
      redraw: () => { if (isLive(a)) liveFill(a); renderGroups(); }}));
    $$("[data-vrm]", groups).forEach(b => b.onclick = () => {
      const a = accById(b.dataset.vrm);
      const kept = draft.values[a.id];
      removeArea(a, () => { const i = accounts.indexOf(a); if (i >= 0) accounts.splice(i, 1); delete draft.values[a.id]; delete draft.detail[a.id]; renderGroups(); },
        () => { if (!accounts.includes(a)) accounts.push(a); draft.values[a.id] = kept ?? 0; renderGroups(); });
    });
    $$("[data-addcat]", groups).forEach(b => b.onclick = () => { const f = b.nextElementSibling, o = !f.classList.contains("open"); f.classList.toggle("open", o); b.setAttribute("aria-expanded", o); });
    $$("[data-newcat]", groups).forEach(b => b.onclick = () => {
      const g = gs.find(x => x.plat?.key === b.dataset.plat), cat = b.dataset.newcat, src = g.list.find(a => a.domain) || g.list[0];
      const na = {id: slugId(cat, g.plat.name), name: g.plat.name, provider: src.provider || g.plat.name, ...(src.domain ? {domain: src.domain} : {}), cat, holdings: [], archived: false};
      DB.accounts.push(na); accounts.push(na); draft.values[na.id] = 0; save(true);
      toast(`${g.plat.name} · ${catLabel(cat)} angelegt`); renderGroups();
      const inp = $(`input[data-acc="${na.id}"]`, groups); inp?.focus(); inp?.scrollIntoView({block: "center", behavior: reduced() ? "auto" : "smooth"});
    });
    $$("input[data-acc]", groups).forEach((inp, i, all) => {
      inp.addEventListener("input", () => {
        const n = parseNum(inp.value); inp.setAttribute("aria-invalid", Number.isNaN(n));
        draft.values[inp.dataset.acc] = okNum(n) ? round2(n) : 0; delete draft.detail[inp.dataset.acc];
        updateTotals(inp.dataset.acc); hint(inp.dataset.acc, inp.value);
      });
      hint(inp.dataset.acc, inp.value);
      inp.addEventListener("blur", () => { const n = parseNum(inp.value); if (okNum(n)) inp.value = fmtN.format(round2(n)); });
      inp.addEventListener("focus", () => inp.select());
      // Enter jumps to the next visible field – quick walk through all accounts
      inp.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const next = all.slice(i + 1).find(x => x.offsetParent && getComputedStyle(x).visibility !== "hidden"); if (!next && vmode === "guided") { inp.blur(); $("#g-next")?.click(); return; } if (next) { next.focus(); next.scrollIntoView({block: "center", behavior: reduced() ? "auto" : "smooth"}); } else inp.blur(); });
    });
    updateTotals();
  };
  $$("#v-mode button").forEach(b => b.onclick = () => { vmode = b.dataset.v; store.set("val-mode", vmode); renderGroups(); });
  $("#v-all").onclick = () => { const o = gs.every(g => !closed.has(g.key)); gs.forEach(g => o ? closed.add(g.key) : closed.delete(g.key)); store.set("val-closed", [...closed]); renderGroups(); };
  /** Under each field: result of a calculation ("629*4,69 = 2.950,01") and, on the phone, the change since the last valuation. */
  const hint = (id, raw) => {
    const el = $(`[data-hint="${id}"]`, groups); if (!el) return;
    const v = draft.values[id] || 0, d = changeOf(id), isCalc = /\d\s*[-+*/×x:]\s*\d/.test(String(raw || "").replace(/^-/, ""));
    el.innerHTML = (isCalc ? `<span class="h-calc">= ${fmtN.format(v)}</span>` : "") + (Math.abs(d) >= .005 && base ? `<span class="h-delta ${cls(d)}">${isCalc ? " · " : ""}${sEur(d)}</span>` : "") +
      (base && base.values[id] == null && v > 0 && !draft.moved?.[id] ? `<button class="v-trq" type="button" data-vtr="${id}">Von anderem Konto überwiesen?</button>` : "");
  };
  const updateTotals = only => {
    const t = total(draft), bt = total(base);
    $("#v-tot").textContent = eur(t);
    $("#v-delta").innerHTML = base ? `<span class="chip ${cls(t - bt)}">${sEur(t - bt)} · ${pct(t / bt - 1)}</span> <span class="muted">ggü. ${fmtDate(base.date)}</span>` : "";
    (only ? [only] : accounts.map(a => a.id)).forEach(id => { const el = $(`[data-delta="${id}"]`, groups); if (!el) return; const d = (draft.values[id] || 0) - (base?.values[id] || 0); el.className = "delta num " + cls(d); el.textContent = Math.abs(d) < .005 ? "–" : sEur(d); });
    gs.forEach(g => {
      const el = [...groups.children].find(x => x.dataset.g === g.key); if (!el) return;
      const ids = g.list.map(a => a.id);
      const sm = ids.reduce((x, id) => x + (draft.values[id] || 0), 0), pv = ids.reduce((x, id) => x + (base?.values[id] || 0), 0);
      $("[data-cat-sum]", el).textContent = eur(sm);
      const de = $("[data-cat-delta]", el); de.className = "num " + cls(sm - pv); de.textContent = base && Math.abs(sm - pv) >= .005 ? sEur(sm - pv) : "";
    });
  };
  renderGroups();
  $("#v-date").onchange = e => draft.date = e.target.value;
  groups.addEventListener("click", e => {
    const b = e.target.closest("[data-vtr]"); if (!b) return;
    const id = b.dataset.vtr;
    transferDialog({to: id, amount: draft.values[id], date: draft.date, onSaved: t => {
      (draft.moved ||= {})[id] = true;
      if (!isLive(accById(t.from))) draft.values[t.from] = round2((draft.values[t.from] || 0) - t.amount);
      renderGroups(); toast(`${accById(t.from).provider || accById(t.from).name}: −${eur(t.amount)} – zählt nicht als Zuwachs`);
    }}, () => {});
  });
  $("#v-tr")?.addEventListener("click", () => transferDialog({}, () => go(true)));
  $("#v-note").oninput = e => draft.note = e.target.value;
  $("#v-q")?.addEventListener("click", async () => {
    await refreshQuotes(true);
    let n = 0; accounts.filter(isLive).forEach(a => { if (liveFill(a)) n++; });
    renderGroups(); toast(n ? `${n} Konto/Konten mit aktuellen Kursen bewertet` : "Keine aktuellen Kurse verfügbar");
  });
  $("#v-add").onclick = () => accountDialog(null, na => { if (na && !accounts.includes(na)) { accounts.push(na); draft.values[na.id] = 0; } renderGroups(); const inp = na && $(`input[data-acc="${na.id}"]`, groups); inp?.focus(); });
  $("#v-del")?.addEventListener("click", () => confirmDialog(`Bewertung vom ${fmtDate(editing.date)} löschen?`, "Das lässt sich nicht rückgängig machen.", "Löschen", () => {
    DB.snapshots = DB.snapshots.filter(s => s !== editing); save(true); toast("Bewertung gelöscht"); location.hash = "#verlauf";
  }));
  $("#v-save").onclick = () => {
    const msg = $("#v-msg");
    RP.save(editing ? "Vor dem Ändern einer Bewertung" : "Vor einer neuen Bewertung");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) { msg.innerHTML = '<div class="msg">Bitte ein gültiges Datum wählen.</div>'; return; }
    const clash = DB.snapshots.find(s => s.date === draft.date && s !== editing);
    if (clash) { msg.innerHTML = `<div class="msg">Für den ${fmtDate(draft.date)} gibt es schon eine Bewertung. Wähle ein anderes Datum oder <a href="#verlauf">bearbeite sie im Verlauf</a>.</div>`; return; }
    const prevAth = ath().v;
    const values = {}; Object.entries(draft.values).forEach(([id, val]) => { if (accById(id)) values[id] = round2(+val || 0); });
    const detail = {}; Object.entries(draft.detail).forEach(([id, d]) => { if (values[id] != null) detail[id] = d; });
    // a value typed by hand for an account that consists of a single amount keeps that amount in sync
    if (!editing) accounts.forEach(a => { const h = a.holdings?.[0]; if (a.holdings?.length === 1 && h.type === "cash" && !draft.detail[a.id] && values[a.id] != null) h.qty = round2(Math.abs(values[a.id])); });
    if (editing) Object.assign(editing, {date: draft.date, note: draft.note, values, detail});
    else DB.snapshots.push({id: "s" + uid(), date: draft.date, note: draft.note, values, detail});
    save(true);
    const t = total({values}), crossed = (DB.plan.milestones || []).filter(m => t >= m && prevAth < m).sort((a, b) => b - a)[0];
    const goalHit = (DB.plan.goals || []).filter(g => t >= g.amount && prevAth < g.amount).sort((a, b) => b.amount - a.amount)[0];
    if (goalHit) { goalHit.cel = todayISO(); save(true); }
    if (!editing && goalHit) { celebrate(`Ziel „${goalHit.name}“ erreicht!`, `Nettovermögen ${eur0(t)}`, true); }
    else if (!editing && crossed) celebrate(`Meilenstein ${eur0(crossed)} erreicht!`, `Nettovermögen ${eur0(t)}`, true);
    else if (!editing && t > prevAth && DB.snapshots.length > 1) celebrate("Neues Allzeithoch!", `Nettovermögen ${eur0(t)}`, true);
    else celebrate(editing ? "Änderungen gespeichert" : "Bewertung gespeichert", `Nettovermögen ${eur0(t)}`);
    editId = null; location.hash = "#uebersicht";
    const rm = monthOf(draft.date);
    if (!editing && recapData(rm)) setTimeout(() => toast(`Dein ${periodName(rm)}-Rückblick ist fertig`, {action: {label: "Ansehen", fn: () => openRecap(rm)}}), 1800);
  };
};

/* ================= View: Depot & Live ================= */
VIEWS.depot = v => {
  v.innerHTML = `<div class="head"><div><h1>Depot & Kurse</h1><p>Hier liegen alle Positionen, die automatisch bewertet werden: Aktien, ETFs und Fonds, Kryptowährungen, Edelmetalle und Wallets. Such einfach nach Name, Ticker oder ISIN und gib die Stückzahl ein. Der Kurs aktualisiert sich dann von selbst.</p></div>
    <div class="actions"><button class="btn" type="button" id="d-q" data-refresh>${I.refresh} Aktualisieren</button><button class="btn" type="button" id="d-imp">${I.paste} Depot einfügen</button><button class="btn primary" type="button" id="d-add">${I.plus} Position</button></div></div>
    <section class="kpis" id="d-kpis"></section>
    <div id="d-plats"></div>
    <div id="d-sugg"></div>
    <div id="d-list" style="display:grid;gap:14px"></div>
    <div class="card"><div class="card-b" style="display:grid;gap:8px">
      <h3>Woher kommen die Kurse?</h3>
      <p class="sub" style="margin:0">Aktien, ETFs, Fonds, ETCs und Edelmetalle kommen von onvista (Euro-Kurse von Tradegate, Xetra & Co.), Kryptowährungen von CoinGecko, bei Ausfall von Binance oder Coinbase. Kleinere Token, die dort fehlen, findet die Suche über DexScreener direkt an den dezentralen Börsen, auch per Vertragsadresse. Alles wird in Euro umgerechnet. Bei Wallets liest die App das Guthaben deiner öffentlichen Adresse direkt aus der Blockchain: Bitcoin über mempool.space, Ethereum und Solana über PublicNode, Algorand über AlgoNode. Dafür brauchst du keine Zugangsdaten, und die App kann nichts verändern.</p>
      <p class="hint" style="margin:0">Flatex, Trade Republic und Robinhood bieten für Privatkunden keine offizielle Schnittstelle an. Deshalb gibt es „Depot einfügen“: Kopiere die Bestandsliste aus dem Onlinebanking hierher, die App erkennt die ISINs und Stückzahlen. Zugangsdaten zu Banken oder Börsen gehören aus Sicherheitsgründen nie in eine Webseite.</p>
    </div></div>`;
  const render = () => {
    const rows = allHoldings().map(({h, a}) => ({h, a, ...hVal(h)}));
    const totalV = rows.reduce((s, r) => s + (r.value || 0), 0);
    const dayAbs = rows.reduce((s, r) => s + (r.value != null && r.change != null ? r.value - r.value / (1 + r.change) : 0), 0);
    const stale = rows.filter(r => !r.fresh).length;
    const P_ = plSum(rows);
    $("#d-kpis").innerHTML = kpi("Live-Wert", eur0(totalV), `<span class="muted">${rows.length} Position${rows.length === 1 ? "" : "en"}${quotesAt ? " · Kurse " + quotesAt.toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"}) : ""}</span>`, I.chartCombined) +
      kpi("Kursgewinn", P_.n ? sEur0(P_.pl) : "–", P_.n ? `<span class="${cls(P_.pl)}">${pct(P_.pct)}</span> <span class="muted">auf ${eur0(P_.cost)} Einstand${P_.n < rows.length ? ` · ${P_.n} von ${rows.length}` : ""}</span>` : '<span class="muted">Einstand bei Positionen eintragen</span>', I.trendingUp) +
      kpi("Heute", rows.some(r => r.change != null) ? sEur0(dayAbs) : "–", rows.some(r => r.change != null) ? `<span class="${cls(dayAbs)}">${pct(dayAbs / (totalV - dayAbs || 1))}</span> <span class="muted">Tagesveränderung</span>` : '<span class="muted">nach dem Laden der Kurse</span>') +

      kpi("Anteil am Vermögen", latest() ? fmtPs.format(totalV / (total(liveEstimate() ? {values: liveEstimate().values} : latest()) || 1)) : "–", '<span class="muted">am Nettovermögen</span>');
    const ip = investPlatforms();
    $("#d-plats").innerHTML = ip.length ? `<div class="card"><div class="card-h"><h2>Nach Plattform erfassen</h2><span class="muted" style="font-size:12.5px">Krypto, Aktien und Edelmetalle einer Plattform an einem Ort</span></div>
      <div class="card-b" style="padding-top:10px"><div class="plat-chips">${ip.map(p => { const n = p.accs.reduce((t, a) => t + a.holdings.length, 0); return `<button class="plat-chip" type="button" data-plat="${p.key}">${platLogo(p, "sm")}${esc(p.name)}<small>${n ? n + " Pos." : "+"}</small></button>`; }).join("")}</div></div></div>` : "";
    $$("#d-plats [data-plat]").forEach(b => b.onclick = () => platformDialog(b.dataset.plat, render));
    const sug = suggestions(), L = latest();
    $("#d-sugg").innerHTML = sug.length ? `<div class="card"><div class="card-h"><h2>Live bewerten</h2><span class="muted" style="font-size:12.5px">${sug.length} ${sug.length > 1 ? "Konten" : "Konto"} mit passendem Coin oder Wallet</span></div>
      <div class="card-b" style="padding-top:8px"><p class="sub" style="margin:0 0 6px">Diese Konten bewertest du bisher von Hand. Ein Klick übernimmt den Coin, die Stückzahl wird aus dem letzten Stichtagswert und dem aktuellen Kurs berechnet. Du kannst sie vor dem Speichern anpassen.</p>
      ${sug.map(a => { const q = QUOTES[coinKey(a)]; return `<div class="pos-row" style="align-items:center"><span class="nm">${accLogo(a, "lg")}<span>${esc(a.name)} <span class="muted" style="font-weight:400">· ${a.coin.wallet ? CHAINS[a.coin.wallet].name + "-Wallet" : esc(a.coin.name)}${q ? ` · <span class="px">${fmtPx(q.priceEur)} €</span>` : ""}</span></span></span>
        <span class="r"><span class="num muted" style="margin-right:10px;font-weight:500">${L?.values[a.id] != null ? eur0(L.values[a.id]) : ""}</span><button class="btn sm primary" type="button" data-sug="${a.id}">${I.refresh} Live bewerten</button></span></div>`; }).join("")}</div></div>` : "";
    $$("[data-sug]").forEach(b => b.onclick = () => {
      const a = accById(b.dataset.sug);
      const preset = a.coin.wallet ? {type: "wallet", chain: a.coin.wallet} : {type: "crypto", symbol: a.coin.id, name: a.coin.name, src: a.coin.src || "", logo: a.coinLogo || "", autoQty: true};
      holdingDialog(a, null, render, preset);
    });
    const accs = DB.accounts.filter(a => a.holdings.length && !a.archived);
    if (!accs.length) {
      $("#d-list").innerHTML = `<div class="card empty" style="display:grid;gap:12px;justify-items:center"><div data-lottie="emptybox" style="width:130px;height:130px"></div><p style="margin:0;max-width:52ch">Noch keine Positionen. Lege zum Beispiel deine Flatex-Aktien an: Position hinzufügen, nach der Aktie oder ISIN suchen, Stückzahl eintragen. Fertig.</p><button class="btn primary" type="button" data-addfirst>${I.plus} Erste Position hinzufügen</button></div>`; playEmpties($("#d-list"));
      $("[data-addfirst]").onclick = () => holdingDialog(null, null, render);
      return;
    }
    $("#d-list").innerHTML = accs.map(a => {
      const l = accLive(a), sum = a.holdings.reduce((s, h) => s + (hVal(h).value || 0), 0), aP = plSum(a.holdings.map(hVal));
      return `<div class="card" style="overflow:hidden">
        <div class="gh" style="cursor:default"><span class="l">${accLogo(a)}<span>${esc(a.name)}<small class="muted" style="display:block;font-weight:400;font-size:12px">${esc(catLabel(a.cat))}</small></span></span>
          <span class="r">${latest()?.values[a.id] != null ? `<span class="muted num hide-sm" title="Wert beim letzten Stichtag">Stichtag ${eur0(latest().values[a.id])}</span>` : ""}<button class="btn ghost sm" type="button" data-addto="${a.id}">${I.plus} Position</button><span style="text-align:right"><b class="num">${eur(sum)}</b>${aP.n ? `<small class="num ${cls(aP.pl)}" style="display:block;font-weight:500">${sEur0(aP.pl)} · ${pct(aP.pct)}</small>` : ""}</span></span></div>
        ${latest()?.values[a.id] > 0 && sum < latest().values[a.id] * .7 ? `<div class="msg" style="margin:0 18px 12px">Die erfassten Positionen ergeben ${eur0(sum)}, beim letzten Stichtag waren es ${eur0(latest().values[a.id])}. Fehlen noch Positionen? Bei der nächsten Bewertung zählt nur, was hier erfasst ist.</div>` : ""}
        <div class="h-row h"><span>Position</span><span class="hide-sm">Stück</span><span class="hide-sm">Kurs</span><span class="hide-sm">Heute</span><span>Wert</span></div>
        ${a.holdings.map(h => { const x = hVal(h); return `<div class="h-row" data-h="${h.id}" data-a="${a.id}" role="button" tabindex="0">
          <span class="nm with-logo">${holdingLogo(h, "lg")}<span><b><span class="type-badge">${{stock: "Wertpapier", crypto: "Krypto", metal: "Metall", wallet: "Wallet", cash: "Betrag"}[h.type]}</span>${esc(h.name || h.symbol)}</b><small>${esc(h.type === "wallet" ? CHAINS[h.chain]?.name + " · " + h.address.slice(0, 6) + "…" + h.address.slice(-4) : [h.symbol, h.isin].filter(Boolean).join(" · "))}${x.err && !x.fresh ? ` · <span class="neg">${esc(x.err)}</span>` : ""}</small></span></span>
          <span class="hide-sm num">${qtyTxt(x.qty)}${h.type === "metal" ? " oz" : ""}</span>
          <span class="hide-sm num px">${x.price != null ? fmtPx(x.price) + " €" : "–"}</span>
          <span class="hide-sm num ${cls(x.change || 0)}">${x.change != null ? pct(x.change) : x.fresh ? "–" : '<span class="muted">alt</span>'}</span>
          <span class="num">${x.value != null ? eur(x.value) : "–"}${plLine(x)}</span></div>`; }).join("")}
      </div>`;
    }).join("");
    $$("[data-addto]").forEach(b => b.onclick = () => holdingDialog(accById(b.dataset.addto), null, render));
    $$(".h-row[data-h]").forEach(r => { const f = () => { const a = accById(r.dataset.a); holdingDialog(a, a.holdings.find(h => h.id === r.dataset.h), render); }; r.onclick = f; r.onkeydown = e => { if (e.key === "Enter") f(); }; });
  };
  $("#d-q").onclick = () => refreshQuotes(false);
  $("#d-add").onclick = () => holdingDialog(null, null, render);
  $("#d-imp").onclick = () => importDepotDialog(render);
  render(); onQuotes = render;
};

/* ================= Views: Aktien & ETFs, Krypto ================= */
/* Slice colours for accounts inside one category, in the validated neighbour order. */
const SLICE = ["var(--cat-wertpapiere)", "var(--cat-liquiditaet)", "var(--cat-edelmetalle)", "var(--cat-guthaben)", "var(--cat-krypto)", "var(--cat-sachwerte)", "var(--cat-bargeld)"];
function donutSVG(slices, totalV, centerLabel) {
  const R = 70, SW = 20, C = 2 * Math.PI * R, GAP = slices.length > 1 ? 3 : 0;
  let off = 0;
  return `<svg viewBox="0 0 180 180" role="img" aria-label="${esc(centerLabel)}"><circle cx="90" cy="90" r="${R}" fill="none" stroke="var(--surface-2)" stroke-width="${SW}"/>${slices.map(x => {
    const len = x.v / totalV * C;
    const seg = `<circle data-k="${esc(x.k)}" cx="90" cy="90" r="${R}" fill="none" stroke="${x.color}" stroke-width="${SW}" stroke-dasharray="${Math.max(0.01, len - GAP)} ${C}" stroke-dashoffset="${-off}" style="transition:opacity .15s;cursor:pointer"><title>${esc(x.label)}: ${eur0(x.v)} (${fmtPs.format(x.v / totalV)})</title></circle>`;
    off += len; return seg; }).join("")}</svg><div class="center"><b class="num" data-cv>${eur0(totalV)}</b><span data-cl>${esc(centerLabel)}</span></div>`;
}
/* Logo colours: measured from the logos once (they cannot be read in the browser – no CORS); other logos are measured on the fly where allowed. */
const BRAND_COLORS = {"21shares.com":"#FF6A6A","a1.group":"#EC1309","abc.xyz":"#EE161E","advanzia.com":"#00164A","allianz.com":"#003580","amazon.com":"#FF6200","amazon.de":"#FF6200","americanexpress.com":"#016FCF","amundi.com":"#0A1C49","apple.com":"#1F2937","asml.com":"#0E228B","bankaustria.at":"#DA1F13","basf.com":"#1F2937","bawag.at":"#980101","binance.com":"#F1BA0A","bitfinex.com":"#03C698","bitpanda.com":"#0F3D35","blackrock.com":"#1F2937","bmwgroup.com":"#035970","bybit.com":"#1F2937","byd.com":"#D60B18","coca-colacompany.com":"#1F2937","coinbase.com":"#0050FF","comdirect.de":"#FDF500","consorsbank.de":"#36A9C4","crypto.com":"#00144B","curve.com":"#1F2937","dad.at":"#C869A9","degiro.com":"#009EDE","deka.de":"#ED0101","deutsche-boerse.com":"#000093","disney.com":"#1F2937","dkb.de":"#148EEC","doco.com":"#1F2937","easybank.at":"#83B714","ebay.at":"#E93237","erstebank.at":"#2870ED","erstegroup.com":"#2870ED","ether.fi":"#1F2937","etoro.com":"#6DFB8A","flatex.at":"#EE7327","fortinet.com":"#DA291C","franklintempleton.com":"#1F2937","george.sparkasse.at":"#2870ED","globalxetfs.eu":"#FF5400","hp.com":"#0249D8","ing.de":"#FF6200","invesco.com":"#0207D1","ishares.com":"#1F2937","jnj.com":"#EA0903","jpmorganchase.com":"#764323","kleinanzeigen.de":"#B5E941","komatsu.jp":"#2D308C","kraken.com":"#7433F5","kucoin.com":"#00B37C","ledger.com":"#1F2937","lenovo.com":"#E21C18","lieferando.at":"#FF8000","loreal.com":"#1F2937","lufthansagroup.com":"#1A3381","lvmh.com":"#1F2937","magnumicecream.com":"#C99750","mastercard.com":"#F79816","mcdonalds.com":"#FEBB0C","mercedes-benz.com":"#1F2937","meta.com":"#0476EE","metamask.io":"#FE8856","mexc.com":"#0057FF","mi.com":"#FF6800","microsoft.com":"#F25022","moodys.com":"#091163","munichre.com":"#185889","n26.com":"#078076","nebius.com":"#DAFE32","netflix.com":"#B3050F","nexo.com":"#1F2937","nike.com":"#1F2937","novonordisk.com":"#000091","nvidia.com":"#74B700","okx.com":"#1F2937","omv.com":"#1EFF5A","paylife.at":"#133271","paypal.com":"#002890","paysafecard.com":"#0035C1","pg.com":"#0361BD","plutus.it":"#3003EA","pluxeegroup.com":"#00EB5E","raiffeisen.at":"#FDF214","rbinternational.com":"#FDE600","revolut.com":"#1F2937","rheinmetall.com":"#007EC1","robinhood.com":"#CCFE00","santander.at":"#EB0101","sap.com":"#0070F3","scalable.capital":"#28ECD0","se.com":"#00962F","siemens.com":"#009898","sparkasse.at":"#2870ED","ssga.com":"#0317FF","take2games.com":"#1F2937","telekom.com":"#E30074","tencent.com":"#0052D9","tesla.com":"#CA0000","tfbank.at":"#CC8362","traderepublic.com":"#1F2937","trustwallet.com":"#0402FF","tsmc.com":"#EB2229","ubs.com":"#1F2937","unilever.com":"#727DD9","vaneck.com":"#16458E","vanguard.com":"#C70413","verbund.com":"#034A8B","vinted.at":"#00727F","visa.com":"#1434CB","vivid.money":"#7D33F6","voestalpine.com":"#0081B3","volkswagen-group.com":"#1F2937","wienerberger.com":"#1F2937","willhaben.at":"#13ADFE","wirexapp.com":"#FCCE6D","wirkaufens.at":"#FECA08","wisdomtree.eu":"#0047BB","wise.com":"#87EA5C","wpay.io":"#13C9A5","xtrackers.com":"#EE8449"};
const COIN_MEASURED = {"3jane-usd3":"#0028FF","aave":"#9391F7","aero":"#879CFC","agora-dollar":"#9A924F","aioz-network":"#1F2937","akash-network":"#F24B2C","algorand":"#1F2937","alpha-bulgaria-warrants":"#1F2937","anvil":"#1F2937","ape-and-pepe":"#784D3C","aptos":"#1F2937","apxusd":"#1F2937","apyusd":"#7A0C22","arbitrum":"#203047","arweave":"#1F2937","aster-2":"#F8D3A7","astherus-usdf":"#9E6F38","avalanche-2":"#E84041","axie-infinity":"#001A6D","backpack":"#E23D3D","basic-attention-token":"#FD4F00","beam-2":"#EC450C","bedrock-token":"#49A0FC","beldex":"#37B83E","bfusd":"#F5BC03","bianrensheng":"#C1A13F","binancecoin":"#F0B90A","bitcoin":"#F79319","bitcoin-cash":"#09C18E","bitcoin-cash-sv":"#E8B322","bitget-token":"#00F0FE","bittorrent":"#1F2937","bitway":"#9FE970","blackrock-usd-institutional-digital-liquidity-fund":"#1F2937","blockstack":"#FF5511","bnb48-club-token":"#FEC803","bonk":"#F5B802","btse-token":"#106EC9","build-on":"#2D6E1B","canton-network":"#F3FE97","cap-4":"#D4F02A","cardano":"#2E74D5","cash-4":"#1F2937","celestia":"#7A2BF7","celium":"#2781FF","chain-2":"#1F2937","chainlink":"#0746F7","circle-internet-group-bstock":"#F1C538","circle-xstock":"#7ABCFA","coco-2":"#BD7337","collector-crypt":"#FC7A01","compound-governance-token":"#00D193","conflux-token":"#1F2937","convex-finance":"#1F2937","cosmos":"#2E3149","crvusd":"#167D4A","crypto-com-chain":"#139FE3","curve-dao-token":"#F0F009","dai":"#FABC3B","dash":"#008CE3","decentraland":"#FE5557","decred":"#2970FF","derive":"#FA9530","dgrid-ai":"#B5FE00","dogecoin":"#B89C34","dogwifcoin":"#7B613D","ecash":"#0074C2","eigenlayer":"#07047D","ethena":"#1F2937","ethena-usde":"#1F2937","ether-fi":"#1A1A6C","ethereum":"#626990","ethereum-classic":"#3CBA3C","ethereum-name-service":"#007FBC","euro-coin":"#0A52BF","eutbl":"#003299","falcon-finance":"#1F2937","fetch-ai":"#1F2937","figure-heloc":"#5C56F6","filecoin":"#0090FF","first-digital-usd":"#1F2937","flare-networks":"#E42058","floki":"#F79C25","frax":"#1F2937","frax-usd":"#1F2937","gatechain-token":"#015DFF","geodnet":"#C8222D","gho":"#28D358","global-dollar":"#303F11","gmt-token":"#7540EF","gmx":"#0E95F9","gnosis":"#1F2937","golem":"#171DAA","grass":"#AFF905","gusd":"#0068FF","hash-2":"#3F8676","hashnote-usyc":"#002754","hastra-auto":"#6FF079","hedera-hashgraph":"#1F2937","htx-dao":"#F92626","hyperliquid":"#96FBE4","impossible-cloud-network-token":"#1F2937","injective-protocol":"#4C3CFF","instadapp":"#366EFF","internet-computer":"#28ADE5","iota":"#0202FF","jasmycoin":"#F5911B","jito-governance-token":"#1F2937","jpysc":"#0058A2","jupiter-exchange-solana":"#3AC7CA","just":"#B21312","kaia":"#C0F208","kamino":"#1F2937","kaspa":"#70C9BB","kinesis-gold":"#85744F","kucoin-shares":"#23AF91","layerzero":"#1F2937","leo-token":"#7B6A37","lido-dao":"#E9837E","lighter":"#1F2937","mantle":"#20463C","memecore":"#371D71","midas-fasanara-global-open":"#197D7F","midnight-3":"#1F2937","monad":"#6C52FC","monero":"#F26924","morpho":"#2571FF","mx-token":"#0243FB","near":"#00EC97","neo":"#00E699","nest-blackopal-liquidstone-ii-vault":"#1F2937","nexo":"#1F2937","nvidia-bstocks":"#4F8207","nvidia-xstock":"#4AC845","o1-exchange":"#1F2937","official-trump":"#CBB471","okb":"#1F2937","ondo-finance":"#1F2937","ondo-us-dollar-yield":"#062A62","onyc":"#FABF35","open-usd":"#390922","optimism":"#FE0320","origintrail":"#05C8D4","ousg":"#4F38F7","ozone-chain":"#B5EB03","pancakeswap-token":"#D1884F","pax-gold":"#DBB907","paypal-usd":"#1F2937","pearl-2":"#1F2937","pendle":"#1D437F","pepe":"#4B9340","pi-network":"#3B2763","pieverse":"#1F2937","plasma":"#1F2937","polkadot":"#1F2937","polygon-ecosystem-token":"#6A01F5","pudgy-penguins":"#8BB3FD","pump-fun":"#54D191","pyth-network":"#1F2937","quack-ai":"#FCDA06","quant-network":"#1F2937","rain":"#E4FC00","raydium":"#142347","re-protocol-reusd":"#97FDDD","render-token":"#CF0F10","ripple-usd":"#0069FF","rollbit-coin":"#FBFA83","safo":"#81181D","securitize-tokenized-aaa-clo-fund":"#2B9CAE","sei-network":"#600014","semicon-bull-3x-etf-bstocks-tokenized-stock":"#0062A6","sentient":"#FD6A8E","shiba-inu":"#FEA408","shuffle-2":"#762DF9","sky":"#ED6FCE","societe-generale-forge-eurcv":"#E70027","sofiusd":"#01A1C6","solana":"#47ACCE","sonic-3":"#1F2937","soon-2":"#C50C3B","sosovalue":"#1F2937","spacex-bstocks-tokenized-stock":"#EFA010","spiko-amundi-overnight-swap-fund-eur":"#3B476E","spiko-us-t-bills-money-market-fund":"#BE052B","spx6900":"#CF9F3F","stable-2":"#1F2937","starknet":"#0C0C4F","stellar":"#1F2937","stp-network":"#223B42","strategy-pp-variable-xstock":"#F9650E","sui":"#4EA4FF","sun-token":"#F99F47","superstate-short-duration-us-government-securities-fund-ustb":"#000CCC","swissborg":"#07D0A0","terra-luna":"#F9D65D","tether":"#009393","tether-gold":"#D3B25B","tezos":"#2C7EF9","the-graph":"#5130B6","the-open-network":"#30A0F4","the-sandbox":"#00ACEE","theo-short-duration-us-treasury-fund":"#294D52","theta-token":"#24D0D1","thorchain":"#0EDBDF","tradable-apac-diversified-finance-provider-sstn":"#1F2937","tradable-latam-fintech-sstn":"#1F2937","tradable-latam-middle-market-lender-sstl":"#1F2937","tradable-na-rent-financing-platform-sstn":"#1F2937","tradable-na-third-party-online-merchant-sstn":"#1F2937","tradable-singapore-fintech-ssl":"#1F2937","tradable-singapore-fintech-ssl-2":"#1F2937","tron":"#E90A29","true-usd":"#1A5AFE","trust-wallet-token":"#3376BD","ultima":"#0C5ADB","unibase":"#3D61FE","uniswap":"#F80CB6","united-stables":"#1F2937","unity-usd":"#25533D","usa":"#122954","usd-coin":"#0952BF","usd1-wlfi":"#C88305","usdai":"#1F2937","usdd":"#1D6955","usdgo":"#5CCD00","usds":"#FFA54D","usual-usd":"#50C058","usx":"#F49746","vaulta":"#2E3BFF","vechain":"#5F41DC","venice-token":"#E33400","vision-3":"#1E3930","whitebit":"#F3BD4B","world-liberty-financial":"#BC8A09","worldcoin-wld":"#1F2937","xdce-crowd-sale":"#234A80","ylds":"#2D2A7A","zama":"#FDD117","zcash":"#F4B728","zebec-network":"#2E275A"};
const COIN_COLORS = {...COIN_MEASURED, bitcoin: "#F7931A", btc: "#F7931A", ethereum: "#627EEA", eth: "#627EEA", solana: "#9945FF", sol: "#9945FF", "usd-coin": "#2775CA", usdc: "#2775CA", tether: "#26A17B", usdt: "#26A17B",
  binancecoin: "#F3BA2F", bnb: "#F3BA2F", ripple: "#23292F", xrp: "#23292F", cardano: "#0033AD", ada: "#0033AD", dogecoin: "#C2A633", doge: "#C2A633", polkadot: "#E6007A", dot: "#E6007A",
  "avalanche-2": "#E84142", avax: "#E84142", chainlink: "#2A5ADA", link: "#2A5ADA", "matic-network": "#8247E5", "polygon-ecosystem-token": "#8247E5", pol: "#8247E5", litecoin: "#345D9D", ltc: "#345D9D",
  tron: "#EB0029", trx: "#EB0029", "pax-gold": "#D4A82A", paxg: "#D4A82A", wpay: "#13C9A5", "wirex": "#13C9A5", dai: "#F5AC37", "euro-coin": "#2775CA", eurc: "#2775CA", "shiba-inu": "#E42D04", shib: "#E42D04",
  uniswap: "#FF007A", uni: "#FF007A", "the-open-network": "#0098EA", ton: "#0098EA", stellar: "#14B6E7", xlm: "#14B6E7", cosmos: "#2E3148", atom: "#2E3148", near: "#1F2937", arbitrum: "#28A0F0", arb: "#28A0F0",
  optimism: "#FF0420", op: "#FF0420", sui: "#4DA2FF", aptos: "#1F2937", "render-token": "#E62B1E", injective: "#00A3FF", pepe: "#4C9540", "ether-fi": "#5D3FD3", algorand: "#1F2937", algo: "#1F2937"};
const LOGO_COLOR = (() => { try { return store.get("logo-colors", {}); } catch { return {}; } })();
function logoColorOf(h) {
  if (h.type === "crypto" || h.type === "wallet") { const id = (h.type === "wallet" ? CHAINS[h.chain]?.coin : h.symbol || "").toLowerCase(), tk = (h.ticker || "").toLowerCase(); return COIN_COLORS[id] || COIN_COLORS[tk] || LOGO_COLOR[h.logo || QUOTES[hKey(h)]?.logo] || null; }
  if (h.type === "stock") { const d = secDomain(h); return (d && BRAND_COLORS[d]) || LOGO_COLOR[h.logo] || null; }
  return null;
}
/** Measures a logo's main colour when its server allows it; remembered, then the treemap is redrawn. */
const logoTried = new Set();
function learnLogoColor(url, done) {
  if (!url || url in LOGO_COLOR || logoTried.has(url)) return; logoTried.add(url);
  const img = new Image(); img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer";
  img.onload = () => { try {
    const c = Object.assign(document.createElement("canvas"), {width: 40, height: 40}), g = c.getContext("2d"); g.drawImage(img, 0, 0, 40, 40);
    const d = g.getImageData(0, 0, 40, 40).data, bins = {}; let n = 0, dark = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 140) continue; n++; const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx / 255, s = mx ? (mx - mn) / mx : 0;
      if (s > .28 && v > .22) { let hh = 0; if (mx !== mn) hh = mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; const k = Math.round(hh * 4) + ":" + Math.round(s * 4) + ":" + Math.round(v * 4); (bins[k] ||= []).push([r, gg, b]); }
      else if (v < .35) dark++; }
    const best = Object.values(bins).sort((a, b) => b.length - a.length)[0];
    LOGO_COLOR[url] = best && best.length >= Math.max(10, n * .08) ? "#" + [0, 1, 2].map(j => Math.round(best.reduce((t, p) => t + p[j], 0) / best.length).toString(16).padStart(2, "0")).join("") : dark > n * .08 ? "#1F2937" : null;
  } catch { LOGO_COLOR[url] = null; } store.set("logo-colors", LOGO_COLOR); done?.(); };
  img.onerror = () => { LOGO_COLOR[url] = null; store.set("logo-colors", LOGO_COLOR); };
  img.src = url;
}
/** White or dark text, whichever reads better on the colour. */
const textOn = hex => { const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .42 ? "#111827" : "#fff"; };
/* ---------- Mix of a category: single shares vs ETFs, metals, coin groups – as split bar and treemap ---------- */
const ETF_RE = /\b(ETFs?|UCITS|iShares|Vanguard|Xtrackers|Amundi|SPDR|Lyxor|WisdomTree|Invesco|VanEck|HSBC|Franklin|Fonds?|Fund|Index|MSCI|FTSE|S&P|STOXX|Nasdaq[- ]100|Core|Dist|Acc|Thes|Aussch)\b/i;
function stockKind(h) {
  const t = h.ov?.type;
  if (t === "STOCK") return "aktie";
  if (t === "FUND") return "etf";
  if (t || h.type !== "stock") return "sonst";
  if (/physical|physisch|\bETC\b|xetra-gold|euwax gold|bullion/i.test(h.name || "") && metalOf(h)) return "sonst";   // gold/silver ETCs are no funds
  if (ETF_RE.test(h.name || "")) return "etf";
  if (/^(IE|LU)[A-Z0-9]{10}$/.test(h.isin || h.symbol || "")) return "etf";
  return "aktie";
}
/** Which precious metal a holding stands for: coins and bars directly, ETCs/ETFs like "Xtrackers Physical Gold" by name. */
function metalOf(h) {
  if (h.type === "metal") return METALS[h.symbol] ? h.symbol : null;
  const n = `${h.name || ""} ${h.ticker || ""}`;
  return /palladium/i.test(n) ? "XPD" : /platin/i.test(n) ? "XPT" : /silver|silber/i.test(n) ? "XAG" : /gold/i.test(n) ? "XAU" : null;
}
/** Fine ounces a holding represents: the quantity for coins and bars, value ÷ spot price for ETCs. */
function ozOf(h, value) {
  const m = metalOf(h); if (!m) return null;
  if (h.type === "metal") return +h.qty || 0;
  const k = "metal:" + m, spot = QUOTES[k]?.priceEur ?? DB.lastQuotes[k]?.priceEur;
  return spot && value ? value / spot : null;
}
const STABLE = /^(usd-coin|tether|dai|first-digital-usd|euro-coin|stasis-eurs|paypal-usd|ethena-usde|usdc|usdt|eurc|eurs|pyusd|fdusd|tusd)$/i;
const MIX = {
  wertpapiere: {title: "Einzelaktien & ETFs", tags: {etf: "ETF", aktie: "Aktie", sonst: "ETC"}, groups: {etf: ["ETFs & Fonds", "#0EA5E9"], aktie: ["Einzelaktien", "#8B5CF6"], sonst: ["ETCs & Sonstige", "#94A3B8"]}, of: stockKind},
  edelmetalle: {title: "Nach Metall", groups: {XAU: ["Gold", "#EAB308"], XAG: ["Silber", "#94A3B8"], XPT: ["Platin", "#64748B"], XPD: ["Palladium", "#A8A29E"], sonst: ["Sonstige", "#57534E"]}, of: h => metalOf(h) || "sonst"},
  krypto: {title: "Nach Coin", tags: {stable: "Stable", alt: "Alt"}, groups: {btc: ["Bitcoin", "#F7931A"], eth: ["Ethereum", "#627EEA"], stable: ["Stablecoins", "#26A17B"], alt: ["Altcoins", "#A855F7"]},
    of: h => { const id = (h.type === "wallet" ? CHAINS[h.chain]?.coin : h.symbol || "").toLowerCase(), tk = (h.ticker || "").toLowerCase(); return id === "bitcoin" || tk === "btc" ? "btc" : id === "ethereum" || tk === "eth" ? "eth" : STABLE.test(id) || STABLE.test(tk) ? "stable" : "alt"; }},
};
let TM = null;   // last treemap input, redrawn on resize
function drawMix(key) {
  const el = $("#cv-mix"), M = MIX[key]; if (!el || !M) return;
  const rows = DB.accounts.filter(a => a.cat === key && !a.archived && !a.manual).flatMap(a => a.holdings.map(h => ({a, h, ...hVal(h)}))).filter(r => r.value > 0.005);
  if (!rows.length) { el.hidden = true; TM = null; return; }
  // same position on several platforms → one tile
  const by = new Map();
  rows.forEach(r => { const k = hKey(r.h), x = by.get(k) || {k, h: r.h, name: r.h.name || r.h.symbol, value: 0, qty: 0, day: 0, g: M.of(r.h), plats: new Set()}; x.value += r.value; x.qty += key === "edelmetalle" ? ozOf(r.h, r.value) || 0 : r.qty || 0; if (key === "edelmetalle" && r.h.type !== "metal" && metalOf(r.h)) x.etc = true; x.day += r.change != null ? r.value - r.value / (1 + r.change) : 0; x.plats.add(r.a.provider || r.a.name); by.set(k, x); });
  const items = [...by.values()].sort((a, b) => b.value - a.value), tot = items.reduce((t, x) => t + x.value, 0);
  const groups = Object.entries(M.groups).map(([g, [label, color]]) => { const its = items.filter(x => x.g === g); return {g, label, color, items: its, v: its.reduce((t, x) => t + x.value, 0), day: its.reduce((t, x) => t + x.day, 0), qty: its.reduce((t, x) => t + x.qty, 0)}; }).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  el.hidden = false;
  el.innerHTML = `<div class="card-h"><h2>${M.title}</h2><span class="muted" style="font-size:12.5px">${items.length} Position${items.length === 1 ? "" : "en"} · live</span></div>
    <div class="card-b">
      <div class="mix-bar" role="img" aria-label="${esc(groups.map(x => `${x.label} ${fmtPs.format(x.v / tot)}`).join(", "))}">${groups.map((x, i) => `<span style="--w:${x.v / tot * 100}%;background:${x.color};--i:${i}"></span>`).join("")}</div>
      <div class="mix-groups">${groups.map(x => `<div class="mix-g" style="--c:${x.color}"><span class="dot"></span><span class="t"><b>${esc(x.label)}</b><small>${x.items.length} Position${x.items.length === 1 ? "" : "en"}${key === "edelmetalle" && x.g !== "sonst" && x.qty ? ` · ${x.items.some(i => i.etc) ? "≈ " : ""}${qtyTxt(+x.qty.toFixed(3))} oz · ${PRIV ? "•••" : fmtQ.format(Math.round(x.qty * OZ_G))} g` : ""}</small></span>
        <span class="r"><b class="num">${fmtPs.format(x.v / tot)}</b><small class="num">${eur0(x.v)}${Math.abs(x.day) >= .5 ? ` · <span class="${cls(x.day)}">${sEur0(x.day)}</span>` : ""}</small></span></div>`).join("")}</div>
      <div class="treemap" id="cv-tm" role="list" aria-label="Positionen nach Wert"></div>
    </div>`;
  TM = {items, tot, groups: Object.fromEntries(groups.map(x => [x.g, x])), tags: M.tags || null};
  drawTreemap(true);
}
/** Squarified treemap (Bruls et al.): rectangles keep close to squares so names and logos fit. */
function squarify(vals, x, y, w, h) {
  const out = [], total = vals.reduce((t, v) => t + v, 0); if (!total) return out;
  const scale = (w * h) / total; let items = vals.map((v, i) => ({i, a: v * scale}));
  const worst = (row, side) => { const s = row.reduce((t, r) => t + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn)); };
  while (items.length) {
    const side = Math.min(w, h); let row = [items[0]], k = 1;
    while (k < items.length && worst([...row, items[k]], side) <= worst(row, side)) row.push(items[k++]);
    const s = row.reduce((t, r) => t + r.a, 0), thick = s / side; let off = 0;
    row.forEach(r => { const len = r.a / thick; out[r.i] = w >= h ? {x, y: y + off, w: thick, h: len} : {x: x + off, y, w: len, h: thick}; off += len; });
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    items = items.slice(k);
  }
  return out;
}
function drawTreemap(animate) {
  const box = $("#cv-tm"); if (!box || !TM) return;
  const W = box.clientWidth, H = W < 560 ? Math.max(240, Math.min(340, W * .85)) : 340; box.style.height = H + "px";
  const shown = TM.items.slice(0, 24), restV = TM.items.slice(24).reduce((t, x) => t + x.value, 0);
  const vals = [...shown.map(x => x.value), ...(restV ? [restV] : [])], R = squarify(vals, 0, 0, W, H), G = 2;
  box.innerHTML = R.map((r, i) => {
    const it = shown[i], rest = !it, gcol = rest ? "#64748B" : TM.groups[it.g].color, lc = !rest && !(it.h.type === "metal" || it.etc) ? logoColorOf(it.h) : null, col = lc || gcol, share = (rest ? restV : it.value) / TM.tot;
    if (!rest && !lc && it.h.type === "crypto") learnLogoColor(it.h.logo || QUOTES[hKey(it.h)]?.logo, () => drawTreemap());
    const big = r.w > 92 && r.h > 64, mid = r.w > 58 && r.h > 38;
    const tip = rest ? `${TM.items.length - 24} weitere · ${eur0(restV)}` : `${it.name} · ${eur0(it.value)} · ${fmtPs.format(share)} · ${[...it.plats].join(", ")}`;
    return `<div class="tm" role="listitem" tabindex="0" title="${esc(tip)}" aria-label="${esc(tip)}" style="left:${r.x + G / 2}px;top:${r.y + G / 2}px;width:${Math.max(0, r.w - G)}px;height:${Math.max(0, r.h - G)}px;--c:${col};--g:${gcol};color:${textOn(col)};--i:${i}${animate ? "" : ";animation:none"}">
      ${lc && TM.tags?.[it.g] && r.w > 50 && r.h > 30 ? `<span class="tm-tag">${esc(TM.tags[it.g])}</span>` : ""}
      ${mid ? `<div class="in">${big && !rest ? (it.etc ? holdingLogo({type: "metal", symbol: it.g}) : holdingLogo(it.h)) : ""}<b>${esc(rest ? `+${TM.items.length - 24} weitere` : it.name)}</b><small class="num">${it?.etc ? "ETC · " : ""}${fmtPs.format(share)}${big ? ` · ${eur0(rest ? restV : it.value)}` : ""}</small></div>` : ""}</div>`;
  }).join("");
  $$(".tm", box).forEach((t, i) => t.onclick = () => { const it = shown[i]; if (!it) return; const r = allHoldings().find(z => hKey(z.h) === it.k); if (r) holdingDialog(r.a, r.h, () => go(true)); });
}
/** Page art per category: an animation that says what the page is about (emoji while it loads or offline). */
const CAT_ART = {wertpapiere: ["hdstocks", "📈"], krypto: ["hdcrypto", "💎"], edelmetalle: ["hdgold", "🪙"], einkommen: ["hdincome", "💶"]};
function catView(v, key) {
  const S = DB.snapshots, label = catLabel(key), color = catColor(key);
  const intro = key === "krypto" ? "Alle Coins, Wallets und Krypto-Börsen auf einen Blick." : key === "edelmetalle" ? "Gold, Silber, Platin und Palladium – Münzen und Barren mit Live-Kurs, in Feinunzen und Gramm." : "Alle Depots, Aktien, ETFs und Fonds auf einen Blick.";
  if (!S.length) { v.innerHTML = `<div class="head"><div><h1>${esc(label)}</h1><p>${intro}</p></div></div><div class="card empty" style="display:grid;justify-items:center;gap:8px"><div data-lottie="growth" style="width:140px;height:140px"></div>Noch keine Bewertung vorhanden. <a class="link" href="#bewertung">Erste Bewertung erfassen</a></div>`; playEmpties(v); return; }
  const L = latest(), P = S.at(-2), net = total(L);
  const at = s => s ? catTotals(s)[key] || 0 : null;
  const series = S.map(at), val = at(L), pv = at(P);
  const ytd = [...S].reverse().find(s => s.date < L.date.slice(0, 4) + "-01-01"), y1 = snapAtOrBefore(addMonths(L.date, -12));
  const peak = Math.max(...series), target = DB.plan?.targets?.[key];
  const accs = DB.accounts.filter(a => a.cat === key && (!a.archived || L.values[a.id]));
  const holdType = key === "krypto" ? "crypto" : key === "edelmetalle" ? "metal" : "stock";

  const art = CAT_ART[key] || CAT_ART.wertpapiere;
  v.innerHTML = `
    <section class="hero cat-hero" style="--cc:${color}">
      <div class="cat-art" data-lottie="${art[0]}" aria-hidden="true"><span class="lt-fb">${art[1]}</span></div>
      <div>
        <div class="eyebrow inl" style="gap:8px">${catChip(key, "sm")}${esc(label)} am ${fmtDateL(L.date)}</div>
        <div class="hero-row"><div class="hero-total num">${heroHTML(val)}</div>${privBtn()}</div>
        <div class="hero-meta">
          ${P ? `<span class="chip ${cls(val - pv)}">${sEur(val - pv)}${pv ? " · " + pct(val / pv - 1) : ""}</span><span>seit ${fmtDate(P.date)}</span>` : ""}
          <span class="chip ${val >= peak - .005 ? "pos" : ""}">${val >= peak - .005 ? I.trophy + " Höchststand" : `${pct(val / peak - 1)} unter dem Höchststand`}</span>
          <span id="cv-live"></span>
        </div>
      </div>
      <div class="actions">
        <button class="btn icon" type="button" id="cv-q" data-refresh aria-label="Kurse aktualisieren" title="Kurse aktualisieren">${I.refresh}</button>
        <button class="btn primary" type="button" id="cv-add">${I.plus} Position</button>
      </div>
    </section>
    <section class="kpis">
      ${kpi("Seit letztem Stichtag", P ? sEur0(val - pv) : "–", P && pv ? `<span class="${cls(val - pv)}">${pct(val / pv - 1)}</span> <span class="muted">ggü. ${fmtDate(P.date)}</span>` : "", I.trendingUp)}
      ${kpi("Seit Jahresbeginn", ytd ? sEur0(val - at(ytd)) : "–", ytd && at(ytd) ? `<span class="${cls(val - at(ytd))}">${pct(val / at(ytd) - 1)}</span> <span class="muted">ggü. ${fmtDate(ytd.date)}</span>` : '<span class="muted">kein Vorjahreswert</span>', I.calendar)}
      ${kpi("12 Monate", y1 ? sEur0(val - at(y1)) : "–", y1 && at(y1) ? `<span class="${cls(val - at(y1))}">${pct(val / at(y1) - 1)}</span> <span class="muted">ggü. ${fmtDate(y1.date)}</span>` : '<span class="muted">noch kein Jahr erfasst</span>', I.chartColumn)}
      ${kpi("Anteil am Vermögen", fmtPs.format(net ? val / net : 0), target != null ? `<span class="muted">Ziel ${fmtPs.format(target)} · <a class="link" href="#planung" data-ptab="planung">Planung</a></span>` : `<span class="muted">von ${eur0(net)} Nettovermögen</span>`, I.layers)}
    </section>
    <section class="grid-2">
      <div class="card">
        <div class="card-h"><h2>Entwicklung</h2><div class="seg" id="cv-range"><button type="button" data-v="12">1 J</button><button type="button" data-v="36">3 J</button><button type="button" data-v="all">Alle</button></div></div>
        <div class="card-b"><div id="cv-chart" class="chart cv-chart"></div></div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Nach Konto</h2><span class="muted" style="font-size:12.5px">Δ seit ${P ? fmtDate(P.date) : "–"}</span></div>
        <div class="card-b"><div class="donut-wrap"><div class="donut" id="cv-donut"></div><div id="cv-legend"></div></div></div>
      </div>
    </section>
    <section class="card" id="cv-mix" hidden></section>
    <section class="card" id="cv-pos-card"></section>
    <section class="card"><div class="card-h"><h2>Konten</h2><a class="btn ghost sm" href="#konten">Zu Vermögen</a></div><div class="tbl-wrap" style="margin-top:8px"><table id="cv-accs"></table></div></section>`;
  playEmpties(v);

  // chart
  let range = store.get("cv-range", "all");
  const draw = () => {
    $$("#cv-range button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === range));
    let sub = S;
    if (range !== "all") { const iso = addMonths(L.date, -+range); sub = S.filter(s => s.date >= iso); if (sub.length < 2) sub = S.slice(-2); }
    lineChart($("#cv-chart"), {dates: sub.map(s => s.date), series: [{label, color, values: sub.map(at)}], area: true});
  };
  $$("#cv-range button").forEach(b => b.onclick = () => { range = b.dataset.v; store.set("cv-range", range); draw(); });
  draw(); resizeFns.push(draw);

  // donut by account (top 6 + rest)
  const ranked = accs.map(a => ({a, v: L.values[a.id] || 0, p: P?.values[a.id] || 0})).filter(x => x.v > 0).sort((x, y) => y.v - x.v);
  const pos = ranked.reduce((t, x) => t + x.v, 0);
  const top = ranked.slice(0, 6), rest = ranked.slice(6);
  const slices = top.map((x, i) => ({k: x.a.id, label: x.a.name, v: x.v, color: SLICE[i]}));
  if (rest.length) slices.push({k: "_rest", label: `${rest.length} weitere`, v: rest.reduce((t, x) => t + x.v, 0), color: "var(--ink-3)"});
  $("#cv-donut").innerHTML = pos ? donutSVG(slices, pos, label) : '<p class="muted">Keine Werte.</p>';
  $("#cv-legend").innerHTML = slices.map(x => { const r = ranked.find(y => y.a.id === x.k); const d = r ? r.v - r.p : rest.reduce((t, y) => t + y.v - y.p, 0);
    return `<div class="alloc-row" data-cat="${esc(x.k)}"><span class="sw" style="background:${x.color};width:10px;height:10px"></span><span class="nm">${esc(x.label)}</span><span class="val num">${eur0(x.v)}</span>
      <span class="meta"><span class="num">${fmtPs.format(x.v / pos)}</span><span class="num ${cls(d)}">${sEur0(d)}</span></span></div>`; }).join("");
  const focus = k => {
    $$("#cv-donut circle[data-k]").forEach(el => el.style.opacity = !k || el.dataset.k === k ? 1 : .25);
    $$("#cv-legend .alloc-row").forEach(el => el.classList.toggle("dim", !!k && el.dataset.cat !== k));
    const x = slices.find(y => y.k === k);
    $("#cv-donut [data-cv]").textContent = eur0(x ? x.v : pos); $("#cv-donut [data-cl]").textContent = x ? `${x.label} · ${fmtPs.format(x.v / pos)}` : label;
  };
  let tapped = null; const tap = k => { tapped = tapped === k ? null : k; focus(tapped); };
  $$("#cv-donut circle[data-k]").forEach(el => { el.onmouseenter = () => focus(el.dataset.k); el.onmouseleave = () => focus(tapped); el.onclick = () => tap(el.dataset.k); });
  $$("#cv-legend .alloc-row").forEach(el => { el.onmouseenter = () => focus(el.dataset.cat); el.onmouseleave = () => focus(tapped); el.onclick = () => tap(el.dataset.cat); });

  // accounts table
  const recent = S.slice(-12);
  $("#cv-accs").innerHTML = `<thead><tr><th>Konto</th><th class="n">Stichtag</th><th class="n">Δ</th><th class="n hide-sm">Anteil</th><th class="n">Live</th><th class="hide-sm">Verlauf</th></tr></thead><tbody>` +
    accs.slice().sort((x, y) => (L.values[y.id] || 0) - (L.values[x.id] || 0)).map(a => {
      const cur = L.values[a.id] || 0, prev = P?.values[a.id] || 0, l = accLive(a);
      return `<tr class="click" data-acc="${a.id}"><td><span class="with-logo">${accLogo(a)}<span>${esc(a.name)}${a.archived ? ' <span class="chip">archiviert</span>' : ""}</span></span></td>
        <td class="n">${eur(cur)}</td><td class="n ${cls(cur - prev)}">${sEur0(cur - prev)}</td><td class="n hide-sm">${val > 0 && cur > 0 ? fmtPs.format(cur / val) : "–"}</td>
        <td class="n">${l ? `<span class="${l.fresh ? "pos" : "muted"}">${eur0(l.value)}</span>` : isLive(a) ? "–" : '<span class="muted">manuell</span>'}</td>
        <td class="hide-sm">${sparkline(recent.map(s => s.values[a.id] ?? null), color, 90, 22)}</td></tr>`;
    }).join("") + `<tr class="total"><td>Summe</td><td class="n">${eur(val)}</td><td class="n ${cls(val - (pv || 0))}">${sEur0(val - (pv || 0))}</td><td class="n hide-sm">100 %</td><td></td><td class="hide-sm"></td></tr></tbody>`;
  $$("#cv-accs tr[data-acc]").forEach(r => r.onclick = () => { const a = accById(r.dataset.acc); platformDialog(platKey(a), () => go(true), a.id); });

  // live positions in this category
  const drawLive = () => {
    const rows = DB.accounts.filter(a => a.cat === key && !a.archived).flatMap(a => a.holdings.map(h => ({a, h, ...hVal(h)})));
    const lv = rows.reduce((t, r) => t + (r.value || 0), 0);
    const day = rows.reduce((t, r) => t + (r.value != null && r.change != null ? r.value - r.value / (1 + r.change) : 0), 0);
    const sug = key === "krypto" ? suggestions().length : 0, P_ = plSum(rows);
    $("#cv-pos-card").innerHTML = `<div class="card-h"><h2>Positionen mit Live-Kurs</h2><span class="muted" style="font-size:12.5px">${rows.length ? `${eur0(lv)} · heute <span class="${cls(day)}">${sEur0(day)}</span>` : ""}</span></div>` +
      (P_.n ? `<div class="card-b" style="padding-bottom:4px"><div class="split" style="font-size:13px;margin-bottom:6px"><span>Eingezahlt <b class="num">${eur0(P_.cost)}</b></span><span>Kursgewinn <b class="num ${cls(P_.pl)}">${sEur0(P_.pl)} · ${pct(P_.pct)}</b></span></div>
        <div class="alloc-bar" style="margin:0" role="img" aria-label="Eingezahlt und Kursgewinn"><span style="width:${Math.max(0, Math.min(100, P_.cost / Math.max(P_.value, P_.cost) * 100))}%;background:var(--ink-3)"></span>${P_.pl > 0 ? `<span style="width:${P_.pl / P_.value * 100}%;background:var(--brand)"></span>` : ""}</div>
        <p class="hint" style="margin:6px 0 0">Für ${P_.n} von ${rows.length} Position${rows.length === 1 ? "" : "en"} mit Einstand. ${P_.pl >= 0 ? `${fmtPs.format(P_.value ? P_.pl / P_.value : 0)} des Werts sind Kursgewinn, der Rest ist eingezahltes Geld.` : "Die Positionen liegen insgesamt unter dem Einstand."}</p></div>` : "") +
      (rows.length ? `<div style="margin-top:10px"><div class="h-row h"><span>Position</span><span class="hide-sm">Stück</span><span class="hide-sm">Kurs</span><span class="hide-sm">Heute</span><span>Wert</span></div>` +
        rows.sort((x, y) => (y.value || 0) - (x.value || 0)).map(r => `<div class="h-row" data-h="${r.h.id}" data-a="${r.a.id}" role="button" tabindex="0">
          <span class="nm with-logo">${holdingLogo(r.h, "lg")}<span><b>${esc(r.h.name || r.h.symbol)}</b><small>${esc(r.a.name)}${r.h.symbol && r.h.type !== "wallet" ? " · " + esc(isAddr(r.h.symbol) ? r.h.symbol.slice(0, 6) + "…" : r.h.symbol) : ""}</small></span></span>
          <span class="hide-sm num">${qtyTxt(r.qty)}</span><span class="hide-sm num">${r.price != null ? fmtPx(r.price) + " €" : "–"}</span>
          <span class="hide-sm num ${cls(r.change || 0)}">${r.change != null ? pct(r.change) : '<span class="muted">–</span>'}</span><span class="num">${r.value != null ? eur(r.value) : "–"}${plLine(r)}</span></div>`).join("") + "</div>"
        : `<div class="card-b"><p class="sub" style="margin:0">${key === "krypto" ? "Noch keine Coins mit Live-Kurs." : key === "edelmetalle" ? "Noch keine Münzen oder Barren mit Live-Kurs. Füge sie mit „Position“ hinzu – Menge in Unzen oder Gramm." : "Noch keine Aktien oder ETFs mit Live-Kurs. Füge deine Depot-Positionen hinzu oder kopiere die Bestandsliste aus dem Onlinebanking."}</p></div>`) +
      (sug ? `<div class="card-b" style="padding-top:12px"><div class="msg info msg-row"><span>${sug} ${sug > 1 ? "Krypto-Konten können" : "Krypto-Konto kann"} live bewertet werden.</span><a class="btn sm" href="#depot">${I.refresh} Live bewerten</a></div></div>` : "") +
      (key === "wertpapiere" ? `<div class="card-b" style="padding-top:12px"><button class="btn sm" type="button" id="cv-imp">${I.paste} Depot einfügen</button></div>` : "");
    $$("#cv-pos-card .h-row[data-h]").forEach(r => { const f = () => { const a = accById(r.dataset.a); holdingDialog(a, a.holdings.find(h => h.id === r.dataset.h), drawLive); }; r.onclick = f; r.onkeydown = e => { if (e.key === "Enter") f(); }; });
    $("#cv-imp")?.addEventListener("click", () => importDepotDialog(drawLive));
    const est = liveEstimate(), el = $("#cv-live");
    if (el) {
      if (est) { const lvCat = DB.accounts.filter(a => a.cat === key).reduce((t, a) => t + (est.values[a.id] || 0), 0); el.innerHTML = Math.abs(lvCat - val) > .5 ? `<span class="chip live ${cls(lvCat - val)}">Heute live ${eur0(lvCat)} (${sEur0(lvCat - val)})</span>` : ""; }
      else el.innerHTML = "";
    }
  };
  const drawAll = () => { drawLive(); drawMix(key); };
  drawAll(); onQuotes = drawAll; resizeFns.push(() => drawTreemap());
  $("#cv-q").onclick = () => refreshQuotes(false);
  $("#cv-add").onclick = () => holdingDialog(null, null, drawAll, {type: holdType});
}
VIEWS.aktien = v => catView(v, "wertpapiere");

/* ================= View: Einkommen ================= */
/* Income types; stack order and colours follow the validated neighbour order. */
const INC_TYPES = {
  lieferando: {label: "Lieferando", icon: "utensils", color: "var(--cat-wertpapiere)"},
  gehalt: {label: "Gehalt", icon: "briefcase", color: "var(--cat-liquiditaet)"},
  deal: {label: "Willhaben-Deals", icon: "tag", color: "var(--cat-edelmetalle)"},
  cashback: {label: "Cashback", icon: "percent", color: "var(--cat-guthaben)"},
  zinsen: {label: "Zinsen", icon: "landmark", color: "var(--cat-krypto)"},
  dividende: {label: "Dividende", icon: "trendingUp", color: "#64748B"},
  geschenk: {label: "Geschenk", icon: "gift", color: "var(--cat-bargeld)"},
  sonstiges: {label: "Sonstiges", icon: "coins", color: "var(--cat-sachwerte)"},
};
/** Comes now and then: never reported as missing next month. */
const ONE_OFF = new Set(["geschenk", "dividende"]);
const BRAND_LOGO = {lieferando: "lieferando.at"};
const typeIc = t => `<span class="type-ic ${BRAND_LOGO[t] ? "brand" : ""}" style="--tc:${INC_TYPES[t].color}" aria-hidden="true">${I[INC_TYPES[t].icon]}${BRAND_LOGO[t] ? `<img src="${favicon(BRAND_LOGO[t])}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">` : ""}</span>`;
/** Lieferando logo for navigation and buttons (16px, falls back to the cutlery icon). */
const lfIcon = () => `<span class="lf-ic" aria-hidden="true">${I.utensils}<img src="${favicon("lieferando.at")}" alt="" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()"></span>`;
const monthOf = d => (d || "").slice(0, 7);
const monthLabel = m => parseD(m + "-01").toLocaleDateString(LOCALE, {month: "long", year: "numeric"});
const shiftMonth = (m, k) => addMonths(m + "-01", k).slice(0, 7);
/** Order maths. New orders: own food + each colleague's food + delivery fee, fee split evenly across everyone (you included).
    Older orders (total + own, optional amounts per person) keep their original calculation. */
const isNewOrder = o => o.fee != null || o.serviceRate != null || (o.participants || []).some(x => x.food != null);
/** Lieferando service fee: share of the food subtotal, capped per order. */
const serviceFee = (subtotal, rate, cap) => round2(Math.min(Math.max(subtotal, 0) * (+rate || 0), cap != null && cap !== "" ? +cap : Infinity));
const orderCalc = o => {
  const d = +o.discount || 0, ps = o.participants || [];
  if (isNewOrder(o)) {
    const E = +o.own || 0, food = E + ps.reduce((t, x) => t + (+x.food || 0), 0);
    const service = o.serviceRate != null ? serviceFee(food, o.serviceRate, o.serviceCap) : 0, delivery = +o.fee || 0;
    const fee = round2(service + delivery), n = ps.length + 1, feeShare = fee / n;
    const owes = ps.map(x => round2((+x.food || 0) + feeShare));
    const B = round2(food + fee);
    const myShare = E + feeShare, fromColleagues = owes.reduce((a, b) => a + b, 0);
    /* Paid with a voucher of value V bought at discount d; anything above V is paid at full price.
       The saving is spread evenly over the order, so colleagues' share earns the same effective discount. */
    const V = o.voucher != null && o.voucher !== "" ? Math.min(Math.max(+o.voucher || 0, 0), B) : B;
    const cost = V * (1 - d) + (B - V), eff = B ? (B - cost) / B : 0;
    return {B, E, d, V, rest: B - V, eff, fee, service, delivery, food, feeShare, owes, myShare, fromColleagues, cost, profit: fromColleagues * eff, saving: myShare * eff};
  }
  const B = +o.total || 0, E = Math.min(+o.own || 0, B);
  const owes = ps.map(x => x.amount != null ? +x.amount : ps.length ? round2((B - E) / ps.length) : 0);
  const fromColleagues = ps.some(x => x.amount != null) ? owes.reduce((a, b) => a + b, 0) : B - E, cost = B * (1 - d);
  return {B, E, d, fee: 0, feeShare: 0, owes, myShare: E, fromColleagues, cost, profit: fromColleagues - (cost - E * (1 - d)), saving: E * d};
};
/** Free food: what the voucher discount and the colleagues' full-price payments cover of your own meal. */
const freeFood = c => { const own = c.myShare || 0, paid = Math.max(0, (c.cost || 0) - (c.fromColleagues || 0)); return {own, paid: Math.min(paid, own), free: Math.max(0, own - paid), surplus: Math.max(0, (c.fromColleagues || 0) - (c.cost || 0))}; };
const eurPlain = v => fmtN.format(v || 0) + " €";
const payText = (amount, restaurant) => `Bitte ${eurPlain(amount)} überweisen${restaurant ? ` (${restaurant})` : ""}`;
/** Everything colleagues still owe: [{code, items: [{o, i, amount}], sum}] */
function openDebts() {
  const by = {};
  DB.income.orders.forEach(o => { const c = orderCalc(o); (o.participants || []).forEach((x, i) => { if (x.paid) return; (by[x.code] ||= []).push({o, i, amount: c.owes[i]}); }); });
  return Object.entries(by).map(([code, items]) => ({code, items: items.sort((a, b) => a.o.date.localeCompare(b.o.date)), sum: items.reduce((t, x) => t + x.amount, 0)})).sort((a, b) => b.sum - a.sum);
}
async function copyText(text, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch {
    const ta = Object.assign(document.createElement("textarea"), {value: text}); ta.style.position = "fixed"; ta.style.opacity = "0";
    (dlg.open ? dlg : document.body).append(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
  }
  toast(ok ? "Text kopiert, jetzt in Teams einfügen" : "Kopieren nicht möglich. Bitte Text markieren und kopieren.");
  if (ok) copied(btn);
  return ok;
}
/* ================= Buttons that answer =================
   Each one shows what happened or what is missing – nothing moves just for show. */
const CK = `<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5" pathLength="1"/></svg>`;
/** Copy buttons: the icon turns into a tick, buttons with text say "Kopiert". The width stays, so nothing jumps. */
function copied(b) {
  if (!b) return;
  if (b._cp) clearTimeout(b._cp); else { b._cpH = b.innerHTML; b.style.minWidth = b.offsetWidth + "px"; }
  b.innerHTML = b.textContent.trim() ? `${CK} Kopiert` : CK; b.classList.add("ok"); haptic();
  b._cp = setTimeout(() => { b._cp = null; b.innerHTML = b._cpH; b.style.minWidth = ""; b.classList.remove("ok"); }, 1600);
}
/** Deleting for good: press and hold until the button is full. Letting go early changes nothing. Keyboard and screen readers just activate it. */
function holdButton(b, fn, ms = 900) {
  let t = null, back = null; const lab = $("small", b) || b.appendChild(document.createElement("small")); lab.textContent = "halten"; b.classList.add("hold"); b.style.setProperty("--hold", ms + "ms");
  const stop = () => { clearTimeout(t); t = null; b.classList.remove("on"); };
  b.onpointerdown = e => { if (e.button) return; clearTimeout(back); lab.textContent = "halten"; b.setPointerCapture?.(e.pointerId); b.classList.add("on"); haptic(); t = setTimeout(() => { stop(); haptic(); fn(); }, ms); };
  b.onpointerup = () => { if (!t) return; stop(); lab.textContent = "länger halten"; shake(b); back = setTimeout(() => lab.textContent = "halten", 1800); };
  b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
  b.onclick = e => { if (e.detail === 0) fn(); };
}
/** Slide to finish: can't happen by accident with the phone in your hand. Keyboard: Enter on the knob. */
const slideHTML = (label, aria, attr) => `<div class="slide"><span class="slide-l">${esc(label)}</span><button type="button" class="slide-k" ${attr} aria-label="${esc(aria)}">${I.chevRight}</button></div>`;
function slideButton(k, fn) {
  const el = k?.parentElement; if (!el) return;
  let x0 = null, x = 0, moved = false, over = false;
  const max = () => el.clientWidth - k.offsetWidth - 8, put = v => { x = v; el.style.setProperty("--x", v + "px"); el.style.setProperty("--p", (v / Math.max(1, max())).toFixed(3)); };
  const fire = () => { if (over) return; over = true; el.classList.add("done"); k.innerHTML = CK; put(max()); haptic(); setTimeout(fn, reduced() ? 0 : 260); };
  /* grabbed at the left end, not only on the knob itself – it may still be springing back */
  el.onpointerdown = e => { if (over || e.button || e.clientX - el.getBoundingClientRect().left > 110) return; x0 = e.clientX; moved = false; el.setPointerCapture(e.pointerId); el.classList.remove("nudge"); el.classList.add("drag"); };
  el.onpointermove = e => { if (x0 == null) return; const d = Math.max(0, Math.min(max(), e.clientX - x0)); if (d > 4) moved = true; put(d); };
  const end = ok => { if (x0 == null) return; x0 = null; el.classList.remove("drag"); if (ok && x > max() * .85) fire(); else put(0); };
  el.onpointerup = () => end(true); el.onpointercancel = () => end(false);
  el.onclick = e => { if (e.detail === 0) return fire(); if (!moved && !over) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); } };
}
function shake(el) { if (!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); setTimeout(() => el.classList.remove("shake"), 450); }
/** Something is missing: the field shakes and the button itself says what – "Betrag fehlt" instead of silence. */
function sayWhy(b, text) {
  if (!b) return;
  if (b._why) clearTimeout(b._why); else { b._whyH = b.innerHTML; b.style.minWidth = b.offsetWidth + "px"; }
  b.textContent = text; b.classList.add("why"); $("#sr-say").textContent = text;
  b._why = setTimeout(() => { b._why = null; b.innerHTML = b._whyH; b.style.minWidth = ""; b.classList.remove("why"); $("#sr-say").textContent = ""; }, 2200);
}
const fieldName = f => { const l = f.labels?.[0], t = ((l && [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(" ")) || f.getAttribute("aria-label") || "").replace(/\(.*?\)/g, "").trim(); return t && t.length <= 22 && !/[?!]/.test(t) ? t : "Angabe"; };
let lastTry = 0, lastPrimary = null, whyBusy = false;
document.addEventListener("click", e => {
  const b = e.target.closest?.("button"); if (!b) return;
  if (b.matches(".btn.primary,[type=submit],.dlg-f .btn")) lastTry = performance.now();
  lastPrimary = b.closest("#dlg") && b.matches(".btn.primary:not([data-x])") ? {b, t: performance.now()} : null;
}, true);
new MutationObserver(list => {
  if (performance.now() - lastTry > 500 || whyBusy) return;
  const bad = [...new Set(list.map(m => m.target))].filter(f => f.isConnected && f.getAttribute("aria-invalid") === "true"); if (!bad.length) return;
  lastTry = 0; lastPrimary = null; whyBusy = true; setTimeout(() => whyBusy = false, 0);
  bad.forEach(f => { f._why = true; shake(f); }); haptic();
  const f = bad[0], b = dlg.contains(f) ? $(".dlg-f .btn.primary", dlg) : f.closest("form,.card")?.querySelector(".btn.primary");
  sayWhy(b, `${fieldName(f)} ${(f.value || "").trim() ? "prüfen" : "fehlt"}`);
}).observe(document.documentElement, {subtree: true, attributes: true, attributeFilter: ["aria-invalid"]});
/* the browser's own grey bubble is replaced by the same answer */
document.addEventListener("invalid", e => { const f = e.target; if (!dlg.contains(f) || !$(".dlg-f .btn.primary", dlg)) return; e.preventDefault(); if (f.form && f === [...f.form.elements].find(x => x.willValidate && !x.validity.valid)) f.focus(); f.setAttribute("aria-invalid", "true"); }, true);
document.addEventListener("input", e => { if (e.target._why) { e.target._why = false; e.target.removeAttribute("aria-invalid"); } }, true);
/** Heart: pops once when you add a favourite, goes back quietly when you remove it. */
const HEART = `<svg class="ht" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.7l-1.3-1.2C5.6 14.9 2.6 12.1 2.6 8.6c0-2.8 2.2-5 5-5 1.7 0 3.3.8 4.4 2.1 1.1-1.3 2.7-2.1 4.4-2.1 2.8 0 5 2.2 5 5 0 3.5-3 6.3-8.1 10.9z"/></svg>`;
const heartBtn = (on, attr, name) => `<button type="button" class="heart" ${attr} aria-pressed="${!!on}" aria-label="${esc(name)} als Favorit">${HEART}</button>`;
function popHeart(b, on) { b.setAttribute("aria-pressed", on); b.classList.toggle("pop", on); haptic(); }
/** Where the finger went down last – dialogs grow out of that spot, so you see what opened them. */
let press = null;
document.addEventListener("pointerdown", e => { const b = e.target.closest?.("button,a,[role=button],tr.click,.btn"); press = b && !b.closest("#dlg") ? {r: b.getBoundingClientRect(), bg: getComputedStyle(b).backgroundColor, t: performance.now()} : null; }, true);
function growFrom(p) {
  const r = dlg.getBoundingClientRect(); if (!r.width || !r.height) return;
  const solid = /^rgb\(/.test(p.bg), to = getComputedStyle(dlg).backgroundColor;
  dlg.animate([{transformOrigin: "0 0", transform: `translate(${p.r.left - r.left}px,${p.r.top - r.top}px) scale(${p.r.width / r.width},${p.r.height / r.height})`, backgroundColor: solid ? p.bg : to, opacity: solid ? 1 : .4},
    {transformOrigin: "0 0", transform: "none", backgroundColor: to, opacity: 1}], {duration: 340, easing: "cubic-bezier(.22,1.12,.36,1)"});
  [...dlg.children].forEach(c => c.animate([{opacity: 0}, {opacity: 0, offset: .35}, {opacity: 1}], {duration: 340}));
}
const dealProfit = x => (+x.sellPrice || 0) - (+x.buyPrice || 0) - (+x.fees || 0);
/** All income items as one list: {type, date, amount, source, ref}. */
function incomeItems() {
  const I_ = DB.income, out = [];
  I_.entries.forEach(e => out.push({type: e.type, date: e.date, amount: +e.amount || 0, source: e.source || "", note: e.note || "", ref: e, kind: "entry"}));
  I_.orders.forEach(o => out.push({type: "lieferando", date: o.date, amount: orderCalc(o).profit, source: o.restaurant || "Lieferando", note: (o.participants || []).map(x => x.code).join(" "), ref: o, kind: "order"}));
  I_.deals.filter(x => x.sellDate && x.sellPrice != null).forEach(x => out.push({type: "deal", date: x.sellDate, amount: dealProfit(x), source: x.platform || "willhaben", note: x.item, ref: x, kind: "deal"}));
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
const sumBy = (items, f) => items.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + x.amount, m), {});
function sourceLogo(name, size = "sm") {
  const n = (name || "").toLowerCase();
  const own = Object.entries(DB.income?.settings?.sourceDomains || {}).find(([k]) => k.toLowerCase() === n)?.[1];
  if (own) return logoBox(favicon(own), name, size);
  const a = DB.accounts.find(x => x.domain && ((x.provider || "").toLowerCase() === n || x.name.toLowerCase() === n)) ||
    DB.accounts.find(x => x.domain && (x.name.toLowerCase().startsWith(n + " ") || n.startsWith((x.provider || x.name).toLowerCase()))) ||
    (n.length >= 4 ? DB.accounts.find(x => x.domain && x.name.toLowerCase().split(/\s+/).includes(n)) : null);
  const d = a?.domain || guessDomain(name);
  return logoBox(d ? favicon(d) : "", name || "?", size);
}
/** Stacked monthly bars with hover tooltip. months: ["YYYY-MM"], stacks: [{key,label,color,values:[]}] */
function barChart(el, months, stacks) {
  el.innerHTML = ""; el.classList.add("chart", "bars");
  const W = el.clientWidth || 600, H = el.clientHeight || 260, m = {t: 10, r: 8, b: 26, l: 52};
  const totals = months.map((_, i) => stacks.reduce((t, s) => t + Math.max(0, s.values[i] || 0), 0));
  const yt = niceTicks(0, Math.max(...totals, 1), 4), y1 = yt.at(-1);
  const bw = (W - m.l - m.r) / months.length, barW = Math.min(36, bw * .62);
  const Y = v => m.t + (H - m.t - m.b) * (1 - v / y1);
  let s_ = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Einkommen je Monat"><g class="grid">${yt.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/>`).join("")}</g>`;
  s_ += `<g class="axis">${yt.map(v => `<text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join("")}`;
  s_ += months.map((mo, i) => i % Math.ceil(months.length / 12) ? "" : `<text x="${m.l + bw * i + bw / 2}" y="${H - 6}" text-anchor="middle">${parseD(mo + "-01").toLocaleDateString(LOCALE, {month: "short"}).replace(".", "")}</text>`).join("") + "</g>";
  months.forEach((mo, i) => {
    let base = 0; const x = m.l + bw * i + (bw - barW) / 2;
    const segs = stacks.map(st => ({st, v: Math.max(0, st.values[i] || 0)})).filter(z => z.v > 0);
    segs.forEach((z, j) => {
      const y0 = Y(base), yTop = Y(base + z.v), h = Math.max(0, y0 - yTop - (j < segs.length - 1 ? 2 : 0));
      const last = j === segs.length - 1, r = last ? Math.min(4, h) : 0;
      s_ += last ? `<path d="M${x},${y0} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + barW - r} Q${x + barW},${yTop} ${x + barW},${yTop + r} V${y0} Z" fill="${z.st.color}"/>`
        : `<rect x="${x}" y="${y0 - h}" width="${barW}" height="${h}" fill="${z.st.color}"/>`;
      base += z.v;
    });
    s_ += `<rect class="hit" data-i="${i}" x="${m.l + bw * i}" y="0" width="${bw}" height="${H - m.b}" fill="transparent"/>`;
  });
  el.innerHTML = s_ + "</svg>";
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; el.append(tip);
  $$(".hit", el).forEach(h => {
    h.addEventListener("pointerenter", () => {
      const i = +h.dataset.i, rows = stacks.filter(st => st.values[i]);
      tip.innerHTML = `<div class="t">${monthLabel(months[i])}</div>` + rows.map(st => `<div class="r"><span><i class="sw" style="background:${st.color}"></i>${esc(st.label)}</span><b class="num">${eur(st.values[i])}</b></div>`).join("") +
        `<div class="r" style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px"><span>Gesamt</span><b class="num">${eur(totals[i])}</b></div>`;
      tip.hidden = false;
      const r = el.getBoundingClientRect(), cx = (m.l + bw * i + bw / 2) / W * r.width, tw = tip.offsetWidth;
      tip.style.left = Math.min(Math.max(0, cx + 12 + tw > r.width ? cx - tw - 12 : cx + 12), r.width - tw) + "px"; tip.style.top = "6px";
    });
    h.addEventListener("pointerleave", () => tip.hidden = true);
  });
}
let incMonth = null, incFilter = "alle";
/* ---------- this month vs. last month, per source ---------- */
/** Where the money comes from: Lieferando orders count as one source (not per restaurant), everything else by its source name. */
const incSrc = x => x.kind === "order" ? "Lieferando" : (x.source || "").trim() || INC_TYPES[x.type].label;
function incSources(inM, inP, upTo = 31) {
  const by = new Map(), add = (x, k) => { const n = incSrc(x), key = n.toLowerCase(); const r = by.get(key) || {name: n, type: x.type, cur: 0, prev: 0, nc: 0, np: 0, pd: 0, pday: 0}; r[k] += x.amount; r[k === "cur" ? "nc" : "np"]++;
    if (k === "prev") { const day = +x.date.slice(8, 10); if (day <= upTo) r.pd += x.amount; r.pday = Math.max(r.pday, day); } by.set(key, r); };
  inM.forEach(x => add(x, "cur")); inP.forEach(x => add(x, "prev"));
  return [...by.values()].filter(r => Math.abs(r.cur) > .004 || Math.abs(r.prev) > .004).sort((a, b) => Math.max(b.prev, b.cur) - Math.max(a.prev, a.cur));
}
/** Progress bar per source: how much of last month's amount is already there.
 *  In the running month the mark shows where last month stood on the same day – so a salary that comes on the 28th isn't "missing" on the 10th. */
function incCompare(el, inM, inP, M, prevM) {
  const today = todayISO(), running = M === today.slice(0, 7), dim = new Date(+M.slice(0, 4), +M.slice(5, 7), 0).getDate();
  const dayN = running ? +today.slice(8, 10) : dim, upTo = running && dayN < dim ? dayN : 31;
  const R = incSources(inM, inP, upTo), cur = inM.reduce((t, x) => t + x.amount, 0), prev = inP.reduce((t, x) => t + x.amount, 0);
  const pd = R.reduce((t, r) => t + r.pd, 0), pm = monthLabel(prevM).split(" ")[0];
  const share = (c, p) => p > .004 ? c / p : null;
  /** pz: share of last month's amount that had arrived by the same day (null = no mark). */
  const bar = (c, p, big, pz) => {
    const r = share(c, p), w = r == null ? (c > 0 ? 100 : 0) : Math.max(0, Math.min(1, r)) * 100, over = r != null && r > 1;
    const tone = r == null ? (c > 0 ? "new" : "") : over ? "over" : r >= (pz ?? 1) - .02 ? "ok" : "low";
    return `<span class="icmp-track ${big ? "big" : ""}" role="img" aria-label="${r == null ? (c > 0 ? "neu diesen Monat" : "") : `${fmtPs.format(r)} vom ${pm}`}"><span class="icmp-fill ${tone}" style="width:${w.toFixed(1)}%"></span>${over ? `<span class="icmp-over" style="width:${Math.min(100, (r - 1) / r * 100).toFixed(1)}%"></span>` : ""}${pz != null && p > .004 ? `<i class="icmp-pace" style="left:${(Math.max(0, Math.min(1, pz)) * 100).toFixed(1)}%" title="Stand im ${pm} am ${dayN}."></i>` : ""}</span>`;
  };
  const pzOf = (pdv, p) => running && p > .004 ? pdv / p : null;
  /** Not there yet, but last month it only came later: say when, instead of "noch nichts". */
  const due = r => running && !ONE_OFF.has(r.type) && Math.abs(r.cur) < .005 && r.prev > .004 && r.pd < .005 && r.pday > dayN ? `<span class="muted icmp-due">kommt ~${r.pday}.</span>` : "";
  const label = (c, p) => { const r = share(c, p);
    return r == null ? (c > 0 ? `<span class="chip pos">neu</span>` : "") : Math.abs(c) < .005 ? `<span class="muted">noch nichts</span>` : `<b class="num ${r >= 1 ? "pos" : ""}">${fmtPs.format(r)}</b>`; };
  const delta = (c, p) => p > .004 || c ? `<span class="num ${cls(c - p)}">${sEur0(c - p)}</span>` : "";
  if (!R.length) { el.innerHTML = `<div class="card-h"><h2 class="inl">${I.chartColumn}Vergleich mit ${pm}</h2></div><div class="card-b"><p class="muted" style="margin:0">In ${monthLabel(M)} und ${monthLabel(prevM)} ist noch kein Einkommen erfasst.</p></div>`; return; }
  // forecast: what's here + what came last month after this day (salary on the 28th, interest at month end …)
  const fc = cur + R.reduce((t, r) => t + (ONE_OFF.has(r.type) || r.cur >= r.prev ? 0 : Math.max(0, Math.min(r.prev - r.pd, r.prev - r.cur))), 0);
  const later = R.filter(r => !ONE_OFF.has(r.type) && r.prev - r.pd > .004 && r.cur < r.prev - .004).sort((a, b) => (b.prev - b.pd) - (a.prev - a.pd)).slice(0, 2);
  const hint = prev <= .004 ? "" : cur >= prev ? `Vormonat schon übertroffen – ${eur0(cur - prev)} mehr als im ${pm}.`
    : running && dayN < dim ? `${cur >= pd - .5 ? `Im Plan: am ${dayN}. hattest du im ${pm} erst ${eur0(pd)}.` : `Am ${dayN}. warst du im ${pm} bei ${eur0(pd)} – jetzt ${eur0(pd - cur)} weniger.`}${later.length ? ` Später kam noch ${later.map(r => `${esc(r.name)} (~${r.pday}.)`).join(" und ")}.` : ""} Erwartet zum Monatsende etwa <b class="num">${eur0(fc)}</b>.`
    : `Noch ${eur0(prev - cur)} bis zum Stand vom ${pm}.`;
  el.innerHTML = `<div class="card-h"><h2 class="inl">${I.chartColumn}Vergleich mit ${pm}</h2><span class="muted" style="font-size:12.5px">${running ? `Tag ${dayN} von ${dim} · Strich = Stand im ${pm} am ${dayN}.` : "pro Quelle"}</span></div>
    <div class="card-b">
      <div class="icmp-tot"><div class="icmp-th"><span><span class="eyebrow">Gesamt</span><b class="num">${eur0(cur)}</b><span class="muted num"> von ${eur0(prev)} im ${pm}</span></span><span class="icmp-r">${label(cur, prev)}${delta(cur, prev)}</span></div>${bar(cur, prev, true, pzOf(pd, prev))}
        ${hint ? `<p class="hint" style="margin:8px 0 0">${hint}</p>` : ""}</div>
      <div class="icmp-list">${R.map(r => `<div class="icmp-row">
        <span class="nm with-logo">${r.type === "lieferando" ? typeIc("lieferando") : sourceLogo(r.name)}<span><b>${esc(r.name)}</b><small class="num">${eur0(r.cur)} <span class="muted">von ${eur0(r.prev)}</span>${r.nc ? ` · ${r.nc}×` : ""}</small></span></span>
        ${bar(r.cur, r.prev, false, pzOf(r.pd, r.prev))}
        <span class="icmp-r">${due(r) || label(r.cur, r.prev) || `<span class="muted">noch nichts</span>`}${delta(r.cur, r.prev)}</span></div>`).join("")}</div>
    </div>`;
}
VIEWS.einkommen = v => {
  const items = incomeItems();
  incMonth ||= store.get("inc-month", null) || todayISO().slice(0, 7);
  v.innerHTML = `<div class="head cat-head" style="--cc:#10B981"><div class="cat-art" data-lottie="hdincome" aria-hidden="true"><span class="lt-fb">💶</span></div><div><h1>Einkommen</h1><p>Was du im Monat verdient hast und woher: Gehalt, Lieferando-Bestellungen, Cashback, Willhaben-Deals, Zinsen, Dividenden, Geschenke und Sonstiges.</p></div>
      <div class="quick">
        ${byUsed([["order", "lieferando", lfIcon(), "Lieferando"], ["monat", "", I.calendarDays, "Monat erfassen"], ["gehalt", "gehalt", I.briefcase, "Gehalt"], ["cashback", "cashback", I.percent, "Cashback"], ["zinsen", "zinsen", I.landmark, "Zinsen"], ["dividende", "dividende", I.trendingUp, "Dividende"], ["deal", "deal", I.tag, "Deal"], ["geschenk", "geschenk", I.gift, "Geschenk"], ["sonstiges", "sonstiges", I.plus, "Sonstiges"]])
          .map(([u, k, ic, l], i) => `<button class="btn${i ? "" : " primary"}" type="button" data-use="${u}" ${k ? `data-new="${k}"` : 'id="inc-month"'}>${ic} ${l}</button>`).join("")}
      </div></div>
    <div class="month-nav"><button class="btn icon sm" type="button" id="m-prev" aria-label="Vormonat">${I.chevLeft}</button><b id="m-label"></b><button class="btn icon sm" type="button" id="m-next" aria-label="Nächster Monat">${I.chevRight}</button><button class="btn ghost sm" type="button" id="m-now">Aktueller Monat</button></div>
    <section class="kpis" id="inc-kpis"></section>
    <section class="card qd inc-due" id="inc-due" hidden></section>
    <section class="card inc-cmp" id="inc-cmp"></section>
    <section class="card" id="inc-save"></section>
    <section class="grid-2">
      <div class="card"><div class="card-h"><h2>Letzte 12 Monate</h2></div><div class="card-b"><div id="inc-chart" class="chart" style="height:280px"></div><div class="legend" style="padding:12px 0 0">${Object.entries(INC_TYPES).map(([k, t]) => `<span class="inl" style="gap:6px"><i class="sw" style="background:${t.color}"></i>${t.label}</span>`).join("")}</div></div></div>
      <div class="card"><div class="card-h"><h2>Woher im <span id="inc-ml"></span></h2></div><div class="card-b" id="inc-types"></div></div>
    </section>
    <section class="grid-2e">
      <div class="card" id="inc-lief"></div>
      <div class="card" id="inc-deals"></div>
    </section>
    <section class="card"><div class="card-h"><h2>Einträge</h2><div class="actions"><div class="seg" id="inc-filter"></div><button class="btn sm" type="button" id="inc-csv">${I.download} CSV</button></div></div><div class="tbl-wrap" style="margin-top:8px"><table id="inc-list"></table></div></section>`;
  playEmpties(v);
  const render = () => {
    const all = incomeItems(), M = incMonth, prevM = shiftMonth(M, -1);
    const inM = all.filter(x => monthOf(x.date) === M), inP = all.filter(x => monthOf(x.date) === prevM);
    const tot = inM.reduce((t, x) => t + x.amount, 0), ptot = inP.reduce((t, x) => t + x.amount, 0);
    const sal = inM.filter(x => x.type === "gehalt").reduce((t, x) => t + x.amount, 0);
    const last12 = Array.from({length: 12}, (_, i) => shiftMonth(M, i - 11));
    const months12 = last12.map(mo => all.filter(x => monthOf(x.date) === mo).reduce((t, x) => t + x.amount, 0));
    const filled = months12.filter(x => x !== 0);
    $("#m-label").textContent = monthLabel(M); $("#inc-ml").textContent = monthLabel(M).split(" ")[0];
    store.set("inc-month", M);
    $("#inc-kpis").innerHTML = kpi("Einkommen gesamt", eur0(tot), ptot ? `<span class="${cls(tot - ptot)}">${sEur0(tot - ptot)}</span> <span class="muted">ggü. ${monthLabel(prevM).split(" ")[0]}</span>` : '<span class="muted">im ausgewählten Monat</span>', I.banknote) +
      kpi("Gehalt", eur0(sal), `<span class="muted">${inM.filter(x => x.type === "gehalt").length} ${inM.filter(x => x.type === "gehalt").length === 1 ? "Eingang" : "Eingänge"}</span>`, I.briefcase) +
      kpi("Nebeneinkünfte", eur0(tot - sal), `<span class="muted">${tot ? fmtPs.format((tot - sal) / tot) : "–"} vom Einkommen</span>`, I.coins) +
      kpi("Ø pro Monat", filled.length ? eur0(filled.reduce((a, b) => a + b, 0) / filled.length) : "–", `<span class="muted">aus ${filled.length} Monat${filled.length === 1 ? "" : "en"} mit Einträgen</span>`, I.chartColumn);
    if (M === todayISO().slice(0, 7)) drawIncDue($("#inc-due"), render, h => `<div class="card-h"><h2 class="inl">${I.coins}Schnell buchen</h2><span class="muted" style="font-size:12.5px">kam im ${monthLabel(prevM).split(" ")[0]}, fehlt noch</span></div><div class="card-b">${h}</div>`); else { $("#inc-due").hidden = true; $("#inc-due").innerHTML = ""; }
    incCompare($("#inc-cmp"), inM, inP, M, prevM);
    // savings rate: income of the month vs. change of net worth between the valuations at the month ends
    {
      const endOf = mo => isoD(new Date(+mo.slice(0, 4), +mo.slice(5, 7), 0));
      const growth = mo => { const a = snapAtOrBefore(endOf(mo)), b = snapAtOrBefore(endOf(shiftMonth(mo, -1))); return a && b && a !== b ? {d: total(a) - total(b), from: b.date, to: a.date} : null; };
      const incOf = mo => all.filter(x => monthOf(x.date) === mo).reduce((t, x) => t + x.amount, 0);
      const g = growth(M), rate = g && tot > 0 ? g.d / tot : null;
      const hist = last12.map(mo => { const gi = growth(mo), ii = incOf(mo); return gi && ii > 0 ? {mo, rate: gi.d / ii, inc: ii, d: gi.d} : null; }).filter(Boolean);
      const avg = hist.length ? hist.reduce((t, h) => t + h.d, 0) / hist.reduce((t, h) => t + h.inc, 0) : null;
      const maxR = Math.max(1, ...hist.map(h => Math.abs(h.rate)));
      $("#inc-save").innerHTML = `<div class="card-h"><h2 class="inl">${I.trendingUp}Sparquote</h2><span class="muted" style="font-size:12.5px">${avg != null ? `Ø ${fmtPs.format(avg)} über ${hist.length} Monat${hist.length === 1 ? "" : "e"}` : ""}</span></div>
        <div class="card-b" style="display:grid;gap:14px">
          ${!tot ? `<p class="muted" style="margin:0">Für ${monthLabel(M)} ist noch kein Einkommen erfasst.</p>`
            : !g ? `<p class="muted" style="margin:0">Für ${monthLabel(M)} fehlt noch eine Vermögensbewertung. Sobald es eine Bewertung nach Monatsende gibt (oder am Monatsende), rechnet Tracky die Sparquote aus.</p>`
            : `<div class="kpis flat" style="grid-template-columns:repeat(4,minmax(0,1fr))">${kpi("Einkommen", eur0(tot), `<span class="muted">${monthLabel(M).split(" ")[0]}</span>`)}${kpi("Vermögenszuwachs", sEur0(g.d), `<span class="muted">${fmtDate(g.from)} → ${fmtDate(g.to)}</span>`)}${kpi("Sparquote", fmtPs.format(rate), `<span class="${rate >= .3 ? "pos" : rate < 0 ? "neg" : "muted"}">${rate >= .5 ? "sehr stark" : rate >= .3 ? "stark" : rate >= .1 ? "solide" : rate >= 0 ? "niedrig" : "Vermögen gesunken"}</span>`)}${kpi("Rechnerisch ausgegeben", eur0(Math.max(0, tot - g.d)), '<span class="muted">Einkommen minus Zuwachs</span>')}</div>`}
          ${hist.length > 1 ? `<div style="display:grid;grid-template-columns:repeat(${hist.length},minmax(0,1fr));gap:6px;align-items:end;height:96px" role="img" aria-label="Sparquote der letzten Monate">${hist.map(h => `<div style="display:grid;gap:4px;justify-items:center;align-self:end" title="${monthLabel(h.mo)}: ${fmtPs.format(h.rate)}"><span class="num muted" style="font-size:11px">${Math.round(h.rate * 100)} %</span><span style="display:block;width:100%;max-width:40px;height:${Math.max(3, Math.abs(h.rate) / maxR * 56)}px;border-radius:var(--r-s) var(--r-s) 0 0;background:${h.rate >= 0 ? "var(--brand)" : "var(--neg)"};opacity:${h.mo === M ? 1 : .55}"></span><span style="font-size:11px">${parseD(h.mo + "-01").toLocaleDateString(LOCALE, {month: "short"}).replace(".", "")}</span></div>`).join("")}</div>` : ""}
          <p class="hint" style="margin:0">Der Vermögenszuwachs enthält auch Kursgewinne und -verluste. Die Quote kann deshalb über 100 % liegen, wenn deine Anlagen stark gestiegen sind, oder negativ sein, wenn sie gefallen sind.</p>
        </div>`;
    }
    // chart
    const drawChart = () => !months12.some(Boolean) ? ($("#inc-chart").innerHTML = '<div class="empty" style="display:grid;place-items:center;height:100%">Noch keine Einträge in den letzten 12 Monaten.</div>') : barChart($("#inc-chart"), last12, Object.entries(INC_TYPES).map(([k, t]) => ({key: k, label: t.label, color: t.color, values: last12.map(mo => all.filter(x => x.type === k && monthOf(x.date) === mo).reduce((a, x) => a + x.amount, 0))})));
    drawChart(); resizeFns = [drawChart];
    // by type and by source
    const byType = sumBy(inM, x => x.type), bySrc = Object.entries(sumBy(inM, x => x.source)).sort((a, b) => b[1] - a[1]);
    const maxT = Math.max(...Object.values(byType).map(Math.abs), 1);
    $("#inc-types").innerHTML = inM.length ? Object.keys(INC_TYPES).filter(k => byType[k]).map(k => `<div class="bar-row" style="grid-template-columns:minmax(0,170px) minmax(0,1fr) auto"><span class="nm with-logo">${typeIc(k)}<span>${INC_TYPES[k].label}</span></span><span class="bar-track"><span class="bar-fill" style="width:${Math.abs(byType[k]) / maxT * 100}%;background:${INC_TYPES[k].color}"></span></span><b class="num">${eur(byType[k])}</b></div>`).join("") +
      `<div class="eyebrow" style="margin:16px 0 4px">Nach Quelle</div>` + bySrc.slice(0, 8).map(([n, a]) => `<div class="bar-row"><span class="nm with-logo">${sourceLogo(n)}<span>${esc(n || "–")}</span></span><span></span><span class="num">${eur(a)}</span></div>`).join("")
      : emptyAnim("wallet", `Noch keine Einträge im ${monthLabel(M)}. Leg oben los.`, 110);
    // Lieferando
    const ords = DB.income.orders.filter(o => monthOf(o.date) === M).sort((a, b) => b.date.localeCompare(a.date));
    const oc = ords.map(orderCalc), oProfit = oc.reduce((t, x) => t + x.profit, 0), oSave = oc.reduce((t, x) => t + x.saving, 0), oTurn = oc.reduce((t, x) => t + x.B, 0);
    const people = {}; ords.forEach(o => { const c = orderCalc(o); (o.participants || []).forEach((x, i) => { const pp = people[x.code] ||= {n: 0, amt: 0}; pp.n++; pp.amt += c.owes[i]; }); });
    const debts = openDebts(), openSum = debts.reduce((t, x) => t + x.sum, 0);
    $("#inc-lief").innerHTML = `<div class="card-h"><h2 class="inl">${typeIc("lieferando")} Lieferando im ${monthLabel(M).split(" ")[0]}</h2><a class="btn sm" href="#lieferando">Öffnen ${I.chevRight}</a></div>
      <div class="card-b" style="display:grid;gap:12px">
        ${openSum > 0 ? `<a class="msg msg-row" href="#lieferando" style="text-decoration:none"><span>Noch offen: <b class="num">${eur(openSum)}</b> von ${debts.length} Kolleg${debts.length === 1 ? "e" : "en"}</span>${I.chevRight}</a>` : ""}
        <div class="struct"><div class="r"><span>Bestellungen</span><b class="num">${ords.length}</b></div><div class="r"><span>Bestellwert</span><span class="num">${eur(oTurn)}</span></div>
        <div class="r"><span>Ersparnis beim eigenen Essen</span><span class="num">${eur(oSave)}</span></div><div class="r total"><span>Gewinn durch Mitbesteller</span><span class="num pos">${eur(oProfit)}</span></div></div>
        ${Object.keys(people).length ? `<div><div class="eyebrow" style="margin-bottom:6px">Mitbesteller</div>${Object.entries(people).sort((a, b) => b[1].n - a[1].n).map(([c, x]) => `<div class="split" style="padding:4px 0"><span class="code">${esc(c)}</span><span class="muted num">${x.n}× · ${eur(x.amt)}</span></div>`).join("")}</div>` : ""}
      </div>`;
    // Deals
    const open = DB.income.deals.filter(x => !x.sellDate || x.sellPrice == null), soldM = DB.income.deals.filter(x => x.sellDate && monthOf(x.sellDate) === M && x.sellPrice != null);
    $("#inc-deals").innerHTML = `<div class="card-h"><h2 class="inl">${typeIc("deal")} Deals</h2><span class="muted" style="font-size:12.5px">${open.length ? `${open.length} offen · ${eur0(open.reduce((t, x) => t + (+x.buyPrice || 0), 0))} gebunden` : ""}</span></div>
      <div class="card-b" style="display:grid;gap:4px">${[...open.map(x => ({x, open: true})), ...soldM.map(x => ({x, open: false}))].map(({x, open: o}) => `<div class="pos-row click" data-deal="${x.id}" style="cursor:pointer"><span class="nm">${sourceLogo(x.platform || "willhaben")}<span>${esc(x.item)}</span></span>
        <span class="r num ${o ? "" : cls(dealProfit(x))}">${o ? '<span class="chip warn">offen</span>' : sEur(dealProfit(x))}</span><span class="sub2">Gekauft ${x.buyDate ? fmtDate(x.buyDate) : "–"} um ${eur(x.buyPrice)}</span><span class="sub2 r">${o ? "" : `Verkauft ${fmtDate(x.sellDate)} um ${eur(x.sellPrice)}`}</span></div>`).join("") || `<p class="muted" style="margin:0">Keine offenen Deals und keine Verkäufe im ${monthLabel(M).split(" ")[0]}.</p>`}</div>`;
    $$("[data-deal]").forEach(r => r.onclick = () => dealDialog(DB.income.deals.find(x => x.id === r.dataset.deal), render));
    // list
    $("#inc-filter").innerHTML = [["alle", "Alle"], ...Object.entries(INC_TYPES).map(([k, t]) => [k, t.label.replace("Willhaben-", "")])].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${incFilter === k}">${l}</button>`).join("");
    $$("#inc-filter button").forEach(b => b.onclick = () => { incFilter = b.dataset.f; render(); });
    const list = inM.filter(x => incFilter === "alle" || x.type === incFilter);
    $("#inc-list").innerHTML = list.length ? `<thead><tr><th>Datum</th><th class="hide-sm">Art</th><th>Quelle</th><th class="hide-sm">Details</th><th class="n">Betrag</th></tr></thead><tbody>` + list.map((x, i) => `<tr class="click" data-i="${i}"><td class="num">${fmtDate(x.date)}</td>
      <td class="hide-sm"><span class="inl">${typeIc(x.type)}${INC_TYPES[x.type].label}</span></td><td><span class="with-logo">${sourceLogo(x.kind === "order" ? "Lieferando" : x.source)}<span>${esc(x.source || "–")}</span></span></td>
      <td class="hide-sm" style="white-space:normal">${x.kind === "order" ? `<span class="codes">${(x.ref.participants || []).map(z => `<span class="code ${z.paid ? "paid" : ""}">${esc(z.code)}</span>`).join("")}</span> <span class="muted">${eur(orderCalc(x.ref).B)}</span>` : esc(x.note)}</td>
      <td class="n ${cls(x.amount)}"><b>${sEur(x.amount)}</b></td></tr>`).join("") + `</tbody>`
      : `<tbody><tr><td class="muted">Keine Einträge.</td></tr></tbody>`;
    playEmpties($("#view"));
    $$("#inc-list tr[data-i]").forEach(r => r.onclick = () => { const x = list[+r.dataset.i]; x.kind === "order" ? orderDialog(x.ref, render) : x.kind === "deal" ? dealDialog(x.ref, render) : entryDialog(x.ref.type, x.ref, render); });
  };
  $("#m-prev").onclick = () => { incMonth = shiftMonth(incMonth, -1); render(); };
  $("#m-next").onclick = () => { incMonth = shiftMonth(incMonth, 1); render(); };
  $("#m-now").onclick = () => { incMonth = todayISO().slice(0, 7); render(); };
  $("#inc-month").onclick = () => { markUsed("monat"); monthDialog(render); };
  $("#inc-csv").onclick = () => {
    const year = (incMonth || todayISO()).slice(0, 4), n = x => (+x || 0).toFixed(2).replace(".", ",");
    const rows = [["Datum", "Art", "Quelle", "Betrag", "Details"], ...incomeItems().filter(x => x.date.startsWith(year)).reverse().map(x => [x.date, INC_TYPES[x.type].label, x.source || "",
      n(x.amount), x.kind === "order" ? `Bestellwert ${n(orderCalc(x.ref).B)}; ${(x.ref.participants || []).map(z => z.code).join(" ")}` : x.kind === "deal" ? `${x.ref.item}; Einkauf ${n(x.ref.buyPrice)}; Verkauf ${n(x.ref.sellPrice)}; Kosten ${n(x.ref.fees || 0)}` : x.note || ""])];
    download(`tracky-einkommen-${year}.csv`, "\ufeff" + rows.map(r => r.map(v => /[;"\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v).join(";")).join("\r\n"), "text/csv");
    toast(`Einkommen ${year} exportiert`);
  };
  $$("[data-new]").forEach(b => b.onclick = () => { markUsed(b.dataset.use || b.dataset.new); const t = b.dataset.new; t === "lieferando" ? orderDialog(null, render) : t === "deal" ? dealDialog(null, render) : entryDialog(t, null, render); });
  render();
};
const uniqVals = arr => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
const defaultDate = () => { const t = todayISO(); return incMonth && monthOf(t) !== incMonth ? incMonth + "-01" : t; };
function entryDialog(type, e, done, pre = {}) {
  const isNew = !e, t = INC_TYPES[type], S_ = DB.income.settings;
  const isSal = type === "gehalt", isGift = type === "geschenk", isDiv = type === "dividende", swaps = isNew ? [] : {geschenk: ["sonstiges"], sonstiges: ["dividende", "geschenk"], zinsen: ["dividende"], dividende: ["zinsen", "sonstiges"]}[type] || [];
  /* dividends: the shares and funds you own are offered right away */
  const owned = isDiv ? [...new Set(DB.accounts.filter(a => a.cat === "wertpapiere" && !a.archived).flatMap(a => a.holdings.map(h => (h.name || h.symbol || "").trim())).filter(Boolean))] : [];
  const options = () => { const l = recentSources(type), have = new Set(l.map(x => x.name.toLowerCase())); return [...l, ...owned.filter(n => !have.has(n.toLowerCase())).map(name => ({name, n: 0, last: "", own: true}))]; };
  const employer = e?.source || S_.employer || lastEntry("gehalt")?.source || "";
  const prevSrc = pre.source ?? (isSal ? employer : e ? e.source || "" : lastEntry(type)?.source || "");
  const prevAmt = pre.amount ?? (e ? e.amount : isSal ? lastEntry("gehalt", employer)?.amount : null);
  const chips = isSal ? [] : options().slice(0, 8);
  openDlg(`<form id="ef"><div class="dlg-h"><h2 class="inl">${typeIc(type)}${isNew ? t.label + " erfassen" : t.label + " bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      ${isSal && employer ? `<div class="split" id="e-emp"><span class="with-logo">${sourceLogo(employer)}<b>${esc(employer)}</b></span><button class="btn ghost sm" type="button" id="e-emp-ch">Ändern</button></div>` : ""}
      <div class="field" id="e-src-f" ${isSal && employer ? "hidden" : ""}><label for="e-s">${isSal ? "Arbeitgeber" : isGift ? 'Von wem? <span class="muted">(optional)</span>' : isDiv ? 'Aktie oder ETF <span class="muted">(optional)</span>' : "Quelle"}</label>
        <div class="combo"><input class="input" id="e-s" value="${esc(prevSrc)}" placeholder="${isSal ? "Name des Arbeitgebers" : isGift ? "z. B. Oma" : "Auswählen oder neu eingeben"}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="e-sl"><div class="combo-list" id="e-sl" role="listbox" hidden></div></div>
        ${chips.length ? `<div class="actions" style="margin-top:4px">${chips.map(c => `<button type="button" class="btn sm src-chip" data-src="${esc(c.name)}" aria-pressed="${c.name === prevSrc}">${sourceLogo(c.name)}${esc(c.name)}</button>`).join("")}</div>` : ""}</div>
      <div class="row2"><div class="field"><label for="e-a">Betrag</label><input class="input n" id="e-a" inputmode="decimal" required value="${prevAmt != null ? fmtN.format(prevAmt) : ""}" placeholder="0,00">
          <span class="hint" id="e-last"></span></div>
        <div class="field"><label for="e-d">Datum</label><input class="input" type="date" id="e-d" required value="${e?.date || defaultDate()}"></div></div>
      <div class="field"><label for="e-n">Notiz (optional)</label><input class="input" id="e-n" value="${esc(e?.note || "")}" placeholder="${isSal ? "z. B. inkl. Prämie" : isGift ? "z. B. Weihnachten, Geburtstag" : ""}"></div>
      ${swaps.length ? `<div class="actions">${swaps.map(k => `<button class="btn ghost sm" type="button" data-swap="${k}">${I[INC_TYPES[k].icon]} Zu „${INC_TYPES[k].label}“ verschieben</button>`).join("")}</div>` : ""}
    </div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Löschen</button>' : isSal ? "<span></span>" : '<button class="btn" type="button" id="e-next">Speichern & nächster</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const src = $("#e-s", dlg), amt = $("#e-a", dlg);
  const showLast = () => { const l = !isSal && src.value.trim() ? lastEntry(type, src.value.trim()) : null; $("#e-last", dlg).textContent = l ? `Zuletzt ${eur(l.amount)} am ${fmtDate(l.date)}` : ""; };
  comboBox(src, $("#e-sl", dlg), () => options().map(r => ({name: r.name, sub: r.n ? `${r.n}× · zuletzt ${fmtDate(r.last)}` : r.own ? "im Depot" : "gespeichert", logo: sourceLogo(r.name)})), () => { syncChips(); showLast(); amt.focus(); }, isSal ? "Arbeitgeber" : isGift ? "neue Person" : isDiv ? "neue Aktie" : "neue Quelle", !chips.length);
  const syncChips = () => $$(".src-chip", dlg).forEach(c => c.setAttribute("aria-pressed", c.dataset.src === src.value.trim()));
  /** Picking a source on a new entry: take its last amount (selected, so typing replaces it). */
  const fillLast = () => { if (!isNew || isSal) return; const l = src.value.trim() ? lastEntry(type, src.value.trim()) : null; if (l && (!amt.value.trim() || amt.dataset.auto)) { amt.value = fmtN.format(l.amount); amt.dataset.auto = "1"; } };
  amt.addEventListener("input", () => delete amt.dataset.auto);
  $$(".src-chip", dlg).forEach(c => c.onclick = () => { src.value = c.dataset.src; syncChips(); showLast(); fillLast(); amt.focus(); amt.select(); });
  src.addEventListener("input", () => { syncChips(); showLast(); });
  $("#e-emp-ch", dlg)?.addEventListener("click", () => { $("#e-emp", dlg).hidden = true; $("#e-src-f", dlg).hidden = false; src.focus(); src.select(); });
  showLast();
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(DB.income.entries, e, "Eintrag gelöscht", done); done(); });
  $$("[data-swap]", dlg).forEach(b => b.onclick = () => { const swap = b.dataset.swap;
    e.type = swap; rememberSource(swap, e.source); save(true); dlg.close(); done();
    toast(`Zählt jetzt als ${INC_TYPES[swap].label}`, {undo: () => { e.type = type; save(true); done(); }});
  });
  const commit = keepOpen => {
    const a = parseNum(amt.value), d = $("#e-d", dlg).value, so = src.value.trim();
    if (!okNum(a) || !a || !d) { amt.setAttribute("aria-invalid", "true"); amt.focus(); return; }
    if (!so && !isSal && !isGift && !isDiv && type !== "sonstiges") { src.setAttribute("aria-invalid", "true"); src.focus(); return; }
    const rec = {type, date: d, amount: round2(a), source: so, note: $("#e-n", dlg).value.trim()};
    if (isNew) DB.income.entries.push({id: "i" + uid(), ...rec}); else Object.assign(e, rec);
    if (isSal && so) S_.employer = so; rememberSource(type, so);
    incMonth = monthOf(d); save(true); done();
    if (isSal && isNew && !keepOpen) celebrate("Gehalt erfasst", `${so ? so + " · " : ""}${eur(rec.amount)}`, false, "confetti", "wallet");
    else toast(`${t.label} ${so ? "von " + so + " " : ""}gespeichert · ${eur(rec.amount)}`);
    if (keepOpen) { amt.value = ""; $("#e-n", dlg).value = ""; src.value = ""; syncChips(); showLast(); src.focus(); }
    else dlg.close();
  };
  $("#ef", dlg).onsubmit = ev => { ev.preventDefault(); commit(false); };
  $("#e-next", dlg)?.addEventListener("click", () => commit(true));
  if (isSal && !employer) src.focus(); else if (!isSal && !prevSrc) src.focus(); else { amt.focus(); amt.select(); }
}
/** One screen for all recurring items of a month: salary, every interest and cashback source. Enter jumps to the next field. */
function monthDialog(done) {
  const M = incMonth || todayISO().slice(0, 7), prevM = shiftMonth(M, -1), S_ = DB.income.settings;
  const lastDay = isoD(new Date(+M.slice(0, 4), +M.slice(5, 7), 0));
  const date0 = monthOf(todayISO()) === M ? todayISO() : lastDay;
  const sumFor = (type, src, mo) => DB.income.entries.filter(x => x.type === type && monthOf(x.date) === mo && (x.source || "").toLowerCase() === (src || "").toLowerCase()).reduce((t, x) => t + x.amount, 0);
  const employer = S_.employer || lastEntry("gehalt")?.source || "";
  const rows = [
    ...(employer ? [{type: "gehalt", source: employer}] : [{type: "gehalt", source: "", edit: true}]),
    ...knownSources("zinsen").map(r => ({type: "zinsen", source: r.name})),
    ...knownSources("cashback").map(r => ({type: "cashback", source: r.name})),
  ];
  const draw = () => {
    let grp = "";
    openDlg(`<form id="mf"><div class="dlg-h"><h2 class="inl">${I.calendarDays}Monat erfassen · ${monthLabel(M)}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b">
        <div class="split m-intro" style="align-items:center"><span class="sub">Nur ausfüllen, was es diesen Monat gab. Enter springt weiter, leere Felder werden übersprungen.</span>
          <div class="field" style="width:170px"><label for="m-d">Datum</label><input class="input" type="date" id="m-d" value="${date0}"></div></div>
        <div class="month-rows">${rows.map((r, i) => {
          const head = r.type !== grp ? `<div class="eyebrow inl" style="margin-top:${grp ? 14 : 2}px;gap:8px">${typeIc(r.type)}${INC_TYPES[r.type].label}</div>` : ""; grp = r.type;
          const done_ = r.source ? sumFor(r.type, r.source, M) : 0, prev = r.source ? sumFor(r.type, r.source, prevM) : 0;
          return head + `<div class="m-row ${done_ ? "is-done" : ""}">
            ${r.edit || r.isNew ? `<input class="input" data-src="${i}" value="${esc(r.source)}" placeholder="${r.type === "gehalt" ? "Arbeitgeber" : "Neue Quelle"}">` : `<span class="with-logo">${sourceLogo(r.source)}<span>${esc(r.source)}</span></span>`}
            <span class="hint num">${done_ ? `<span class="pos">✓ ${eur(done_)} erfasst</span>` : prev ? `<button type="button" class="link-btn" data-prev="${i}">Vormonat ${eur(prev)}</button>` : ""}</span>
            <input class="input n" data-amt="${i}" inputmode="decimal" value="${r.amount != null ? fmtN.format(r.amount) : ""}" placeholder="${prev ? fmtN.format(prev) : "0,00"}" aria-label="Betrag ${esc(r.source || INC_TYPES[r.type].label)}"></div>`;
        }).join("")}</div>
        <div class="actions"><button class="btn sm" type="button" data-addrow="zinsen">${I.plus} Zinsquelle</button><button class="btn sm" type="button" data-addrow="cashback">${I.plus} Cashback-Quelle</button></div>
      </div>
      <div class="dlg-f"><span class="hint" id="m-sum"></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Alle speichern</button></div></div></form>`, true);
    const inputs = $$("[data-amt]", dlg);
    const sum = () => { const v = inputs.reduce((t, inp) => t + (parseNum(inp.value) || 0), 0), n = inputs.filter(inp => parseNum(inp.value)).length; $("#m-sum", dlg).innerHTML = n ? `${n} Eintr${n === 1 ? "ag" : "äge"} · <b class="num">${eur(v)}</b>` : ""; };
    inputs.forEach((inp, k) => {
      inp.addEventListener("input", () => { rows[+inp.dataset.amt].amount = parseNum(inp.value); sum(); });
      inp.addEventListener("keydown", ev => { if (ev.key !== "Enter") return; ev.preventDefault(); const nx = inputs[k + 1]; nx ? (nx.focus(), nx.select()) : $("#mf", dlg).requestSubmit(); });
    });
    $$("[data-src]", dlg).forEach(inp => inp.addEventListener("input", () => rows[+inp.dataset.src].source = inp.value.trim()));
    $$("[data-prev]", dlg).forEach(b => b.onclick = () => { const i = +b.dataset.prev, inp = $(`[data-amt="${i}"]`, dlg); inp.value = inp.placeholder; rows[i].amount = parseNum(inp.value); sum(); inp.focus(); });
    $$("[data-addrow]", dlg).forEach(b => b.onclick = () => { const ty = b.dataset.addrow, at = rows.map(r => r.type).lastIndexOf(ty); const row = {type: ty, source: "", isNew: true}; at < 0 ? rows.push(row) : rows.splice(at + 1, 0, row); syncFromDom(); draw(); $(`[data-src="${rows.indexOf(row)}"]`, dlg)?.focus(); });
    const syncFromDom = () => { $$("[data-amt]", dlg).forEach(inp => rows[+inp.dataset.amt].amount = okNum(parseNum(inp.value)) ? parseNum(inp.value) : null); };
    $("#mf", dlg).onsubmit = ev => {
      ev.preventDefault(); syncFromDom();
      const d = $("#m-d", dlg).value || date0; let n = 0, tot = 0;
      rows.forEach(r => {
        if (!r.amount || !okNum(r.amount)) return;
        if (r.type !== "gehalt" && !r.source) return;
        DB.income.entries.push({id: "i" + uid(), type: r.type, date: d, amount: round2(r.amount), source: r.source, note: ""});
        if (r.type === "gehalt" && r.source) S_.employer = r.source; rememberSource(r.type, r.source);
        n++; tot += r.amount;
      });
      if (!n) { toast("Keine Beträge eingetragen"); return; }
      incMonth = monthOf(d); save(true); dlg.close(); toast(`${n} Eintr${n === 1 ? "ag" : "äge"} gespeichert · ${eur(tot)}`); done();
    };
    sum();
    const first = inputs.find(inp => !inp.closest(".m-row").classList.contains("is-done")) || inputs[0];
    first?.focus();
  };
  draw();
}
function orderDialog(o, done) {
  const isNew = !o, S_ = DB.income.settings;
  const known = Object.entries(DB.income.orders.flatMap(x => x.participants || []).reduce((m, z) => (m[z.code] = (m[z.code] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 14);
  const legacy = o && !isNewOrder(o);
  const rows = o ? (o.participants || []).map((z, i) => ({code: z.code, food: z.food ?? (legacy ? orderCalc(o).owes[i] : null), paid: !!z.paid, paidAt: z.paidAt})) : [];
  const svRate = o?.serviceRate ?? S_.serviceRate, svCap = o?.serviceCap ?? S_.serviceCap, oldFee = o?.fee || 0;
  const pctTxt = v => (v * 100).toLocaleString("de-DE", {maximumFractionDigits: 2});
  const templates = []; DB.income.orders.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach(x => {
    const key = (x.restaurant || "") + "|" + (x.participants || []).map(z => z.code).sort().join(",");
    if (templates.length < 3 && !templates.some(t_ => t_.key === key)) templates.push({key, ...x});
  });
  openDlg(`<form id="of"><div class="dlg-h"><h2 class="inl">${typeIc("lieferando")}${isNew ? "Lieferando-Bestellung" : "Bestellung bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="row2"><div class="field"><label for="o-d">Datum</label><input class="input" type="date" id="o-d" value="${o?.date || defaultDate()}"></div>
        <div class="field"><label for="o-r">Restaurant</label><div class="combo"><input class="input" id="o-r" value="${esc(o?.restaurant || "")}" placeholder="Restaurant wählen oder neu eingeben" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="o-rlist"><div class="combo-list" id="o-rlist" role="listbox" hidden></div></div></div></div>
      <div class="row4 nums"><div class="field"><label for="o-e">Mein Essen</label><input class="input n" id="o-e" inputmode="decimal" value="${o ? fmtN.format(o.own || 0) : ""}" placeholder="0,00"></div>
        <div class="field"><span class="lbl">Servicegebühr</span><button class="btn" type="button" id="o-sv" style="justify-content:flex-start;font-weight:500"><span id="o-svl">${pctTxt(svRate)} % · max. ${fmtN.format(svCap)} €</span></button></div>
        <div class="field"><label for="o-v">Gutschein eingesetzt</label><input class="input n" id="o-v" inputmode="decimal" value="${o?.voucher != null ? fmtN.format(o.voucher) : ""}" placeholder="ganze Bestellung"></div>
        <div class="field"><label for="o-p">Rabatt auf Gutschein %</label><input class="input n" id="o-p" inputmode="decimal" value="${((o?.discount ?? S_.discount) * 100).toLocaleString("de-DE", {maximumFractionDigits: 2})}"></div></div>
      <div class="row2" id="o-svedit" hidden><div class="field"><label for="o-sr">Servicegebühr in %</label><input class="input n" id="o-sr" inputmode="decimal" value="${pctTxt(svRate)}"></div>
        <div class="field"><label for="o-sc">Höchstens pro Bestellung (€)</label><input class="input n" id="o-sc" inputmode="decimal" value="${fmtN.format(svCap)}"></div></div>
      ${oldFee ? `<div class="msg info">Diese Bestellung hat noch eine Liefergebühr von ${eur(oldFee)} aus der früheren Erfassung. Sie bleibt erhalten.</div>` : ""}
      ${isNew && templates.length ? `<div class="field"><span class="lbl">Wie letztes Mal</span><div class="actions">${templates.map((t_, i) => `<button class="btn sm" type="button" data-tpl="${i}">${t_.restaurant ? restLogo(t_.restaurant) : ""}${esc(t_.restaurant || "Lieferando")} <span class="muted">· ${t_.participants.map(z => z.code).join(" ") || "allein"}</span></button>`).join("")}</div></div>` : ""}
      <div class="field"><span class="lbl">Mitbesteller</span>
        <div id="o-rows" style="display:grid;gap:6px"></div>
        <div class="actions" style="margin-top:4px"><button class="btn sm" type="button" id="o-add">${I.plus} Person</button>${known.map(c => `<button type="button" class="code" data-code="${esc(c)}" style="cursor:pointer">${esc(c)}</button>`).join("")}</div>
        <span class="hint">Kürzel (3 Buchstaben) und Preis des Essens. Die Servicegebühr wird durch alle Besteller geteilt (dich eingeschlossen) und automatisch dazugerechnet. Enter springt zur nächsten Person.</span></div>
      ${legacy ? '<div class="msg info">Diese Bestellung wurde noch mit dem Gesamtbetrag erfasst. Beim Speichern wird sie auf Essen pro Person umgestellt.</div>' : ""}
      <div class="v-pick" id="o-vp" hidden></div>
      <div class="calc" id="o-calc" aria-live="polite"></div>
    </div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Löschen</button>' : ""}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">${isNew ? "Speichern & Texte" : "Speichern"}</button></div></div></form>`, true);
  restaurantCombo($("#o-r", dlg), $("#o-rlist", dlg), () => $("#o-e", dlg).focus());
  const box = $("#o-rows", dlg);
  const drawRows = focusLast => {
    box.innerHTML = rows.map((r, i) => `<div class="p-row" data-i="${i}"><input class="input mono" data-f="code" maxlength="4" value="${esc(r.code || "")}" placeholder="ABC" aria-label="Kürzel ${i + 1}" autocomplete="off" spellcheck="false" style="text-transform:uppercase">
      <input class="input n" data-f="food" inputmode="decimal" value="${r.food != null ? fmtN.format(r.food) : ""}" placeholder="${r.hint != null ? "zuletzt " + fmtN.format(r.hint) : "Essen €"}" aria-label="Essen ${i + 1}">
      <span class="num muted p-owes" data-o="${i}"></span><button class="btn ghost sm icon" type="button" data-rm="${i}" aria-label="Person entfernen">${I.x}</button></div>`).join("");
    $$("input", box).forEach(inp => {
      inp.addEventListener("input", () => { const r = rows[+inp.closest(".p-row").dataset.i]; if (inp.dataset.f === "code") r.code = inp.value.toUpperCase().trim(); else { const n = parseNum(inp.value); r.food = okNum(n) ? n : null; } calc(); });
      inp.addEventListener("keydown", e => {
        if (e.key !== "Enter") return; e.preventDefault();
        const i = +inp.closest(".p-row").dataset.i;
        if (inp.dataset.f === "code") $(`.p-row[data-i="${i}"] [data-f="food"]`, box).focus();
        else if (i === rows.length - 1) { rows.push({code: "", food: null}); drawRows(true); } else $(`.p-row[data-i="${i + 1}"] [data-f="code"]`, box).focus();
      });
    });
    $$("[data-rm]", box).forEach(b => b.onclick = () => { rows.splice(+b.dataset.rm, 1); drawRows(); });
    if (focusLast) $(`.p-row[data-i="${rows.length - 1}"] [data-f="${rows.at(-1).code ? "food" : "code"}"]`, box)?.focus();
    calc();
  };
  const read = () => ({date: $("#o-d", dlg).value, restaurant: $("#o-r", dlg).value.trim(), own: round2(parseNum($("#o-e", dlg).value) || 0), ...(oldFee ? {fee: oldFee} : {}),
    serviceRate: (() => { const v = parseNum($("#o-sr", dlg).value); return okNum(v) ? v / 100 : svRate; })(), serviceCap: (() => { const v = parseNum($("#o-sc", dlg).value); return okNum(v) ? v : svCap; })(),
    discount: (parseNum($("#o-p", dlg).value) || 0) / 100, voucher: (() => { const v = parseNum($("#o-v", dlg).value); return okNum(v) && $("#o-v", dlg).value.trim() ? round2(v) : null; })(), participants: rows.filter(r => r.code).map(r => ({code: r.code, food: round2(r.food || 0), paid: !!r.paid, ...(r.paidAt ? {paidAt: r.paidAt} : {})}))});
  // voucher from the list: recommended automatically for new orders, the amount follows the order total
  let selV = o?.voucherId || null, autoV = isNew && !o?.voucherId, manualV = false;
  const vPick = B => {
    const el = $("#o-vp", dlg); if (!el) return;
    const R = rankVouchers(B, o?.id); if (!vouchers().length) { el.hidden = true; return; }
    el.hidden = false;
    if (autoV && R[0]) selV = R[0].v.id;
    if (selV && !vouchers().some(v => v.id === selV)) selV = null;
    const cur = R.find(x => x.v.id === selV), sel = selV && !cur ? vouchers().find(v => v.id === selV) : null;
    if (cur && !manualV) { $("#o-v", dlg).value = fmtN.format(cur.covered); $("#o-p", dlg).value = ((cur.v.discount || 0) * 100).toLocaleString("de-DE", {maximumFractionDigits: 2}); }
    const opt = x => `<button type="button" class="v-opt ${x.v.id === selV ? "on" : ""}" data-vsel="${x.v.id}"><b class="num">${eur(x.bal)}</b><small>${x.v.label ? esc(maskCode(x.v.label)) : "ohne Code"}${x === R[0] ? " · Empfehlung" : ""}</small></button>`;
    el.innerHTML = !(B > 0) ? `<div class="v-head">${I.tag} Gutschein</div><p class="hint" style="margin:0">Trag die Beträge ein – dann schlägt Tracky den passendsten Gutschein vor.</p>`
      : !R.length && !sel ? `<div class="v-head">${I.tag} Gutschein</div><p class="hint" style="margin:0">Kein Gutschein mit Guthaben mehr – neue legst du auf der Lieferando-Seite unter „Gutscheine“ an.</p>`
      : `<div class="v-head">${I.tag} ${cur ? `<b>${esc(vName(cur.v))}</b> <span class="muted">(noch ${eur(cur.bal)})</span> ${vCopyBtn(cur.v, true)}` : sel ? `<b>${esc(vName(sel))}</b> <span class="neg">kein Guthaben mehr</span>` : "Kein Gutschein aus der Liste"}</div>
        ${cur ? `<p class="v-why">${cur === R[0] ? "Empfehlung: " : ""}${voucherWhy(cur, R)}${cur.remaining > .004 ? "" : ""}</p>` : ""}
        <div class="v-opts">${R.slice(0, 5).map(opt).join("")}<button type="button" class="v-opt ${selV ? "" : "on"}" data-vsel=""><b>—</b><small>ohne</small></button></div>`;
    bindVCopy(el);
    $$("[data-vsel]", el).forEach(b => b.onclick = () => { selV = b.dataset.vsel || null; autoV = false; manualV = false; if (!selV) { $("#o-v", dlg).value = ""; } calc(); });
  };
  const calc = () => {
    vPick(orderCalc({...read()}).B);
    const r = read(), c = orderCalc(r);
    rows.forEach((row, i) => { const el = $(`[data-o="${i}"]`, box); if (!el) return; const k = r.participants.findIndex(p => p.code === row.code); el.textContent = row.code && k >= 0 ? "zahlt " + eurPlain(c.owes[k]) : ""; });
    const dup = r.participants.map(p => p.code).filter((c_, i, a) => a.indexOf(c_) !== i);
    $("#o-calc", dlg).innerHTML = `<div class="r"><span>Gesamtbetrag der Bestellung</span><b class="num">${eur(c.B)}</b></div>
      <div class="r"><span>Servicegebühr (${pctTxt(r.serviceRate)} %, max. ${eurPlain(r.serviceCap)})</span><span class="num">${eur(c.service)}</span></div>
      ${c.delivery ? `<div class="r"><span>Liefergebühr (alte Erfassung)</span><span class="num">${eur(c.delivery)}</span></div>` : ""}
      <div class="r"><span>Gebühr je Person (${r.participants.length + 1})</span><span class="num">${eur(c.feeShare)}</span></div>
      <div class="r"><span>Mit Gutschein bezahlt (${fmtPs.format(c.d)} Rabatt)</span><span class="num">${eur(c.V)} → ${eur(c.V * (1 - c.d))}</span></div>
      ${c.rest > 0.004 ? `<div class="r"><span>Rest normal bezahlt</span><span class="num">${eur(c.rest)}</span></div>` : ""}
      ${(() => { const v = parseNum($("#o-v", dlg).value); return okNum(v) && v > c.B + 0.004 ? `<span class="warn" style="font-size:12.5px;color:var(--warn)">Der Gutschein ist höher als die Bestellung. Gerechnet wird mit ${eur(c.B)}.</span>` : ""; })()}
      <div class="r"><span>Echte Kosten</span><span class="num">${eur(c.cost)}</span></div>
      <div class="r"><span>Bekommst du von Kollegen</span><span class="num">${eur(c.fromColleagues)}</span></div>
      <div class="r total"><span>Gewinn mit dieser Bestellung</span><span class="num ${cls(c.profit)}">${sEur(c.profit)}</span></div>
      ${dup.length ? `<span class="neg" style="font-size:12.5px">Kürzel doppelt: ${esc(dup.join(", "))}</span>` : ""}`;
  };
  $("#o-add", dlg).onclick = () => { rows.push({code: "", food: null}); drawRows(true); };
  $$("[data-tpl]", dlg).forEach(b => b.onclick = () => {
    const t_ = templates[+b.dataset.tpl], c_ = orderCalc(t_);
    $("#o-r", dlg).value = t_.restaurant || "";
    $("#o-e", dlg).placeholder = t_.own ? "zuletzt " + fmtN.format(t_.own) : "0,00";
    rows.length = 0; (t_.participants || []).forEach((z, i) => rows.push({code: z.code, food: null, hint: z.food ?? c_.owes[i]}));
    if (!rows.length) rows.push({code: "", food: null});
    drawRows(); $("#o-e", dlg).focus();
  });
  $$("[data-code]", dlg).forEach(b => b.onclick = () => { if (rows.some(r => r.code === b.dataset.code)) return; const empty = rows.find(r => !r.code); if (empty) empty.code = b.dataset.code; else rows.push({code: b.dataset.code, food: null}); drawRows(true); });
  ["#o-e", "#o-p", "#o-v", "#o-sr", "#o-sc"].forEach(sel => $(sel, dlg).addEventListener("input", calc));
  $("#o-v", dlg).addEventListener("input", () => { manualV = true; });
  $("#o-sv", dlg).onclick = () => { const ed = $("#o-svedit", dlg); ed.hidden = !ed.hidden; if (!ed.hidden) $("#o-sr", dlg).focus(); };
  ["#o-sr", "#o-sc"].forEach(sel => $(sel, dlg).addEventListener("input", () => { const r_ = read(); $("#o-svl", dlg).textContent = `${pctTxt(r_.serviceRate)} % · max. ${fmtN.format(r_.serviceCap)} €`; }));
  $("#o-e", dlg).addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const f = $('.p-row [data-f="' + (rows[0]?.code ? "food" : "code") + '"]', box); f ? f.focus() : $("#o-v", dlg).focus(); });
  if (!rows.length) rows.push({code: "", food: null});
  drawRows();
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(DB.income.orders, o, "Bestellung gelöscht", done); done(); });
  $("#of", dlg).onsubmit = ev => {
    ev.preventDefault();
    const r = read(), c = orderCalc(r);
    if (!r.date || !(c.B > 0)) { $("#o-e", dlg).setAttribute("aria-invalid", "true"); return; }
    if (new Set(r.participants.map(p => p.code)).size !== r.participants.length) return;
    r.total = c.B;
    const vu = selV && vouchers().find(v => v.id === selV);
    // a voucher that is new on this order is only booked once you say so; one that was booked already simply follows
    const kept = vu && o?.voucherId === vu.id, ask = vu && !kept ? vu : !vu && isNew && r.voucher > 0 ? rankVouchers(r.voucher)[0]?.v : null;
    if (kept) r.voucherId = vu.id; else if (o) delete o.voucherId;
    let rec = o;
    if (isNew) { rec = {id: "o" + uid(), ...r}; DB.income.orders.push(rec); } else { delete o.own; Object.assign(o, r); }
    DB.income.settings.discount = r.discount; DB.income.settings.serviceRate = r.serviceRate; DB.income.settings.serviceCap = r.serviceCap;
    incMonth = monthOf(r.date); save(true); done();
    const next = said => { if (rec.participants.length) messagesDialog(rec, done); else dlg.close();
      if (said) setTimeout(said, rec.participants.length ? 400 : 0); else if (!rec.participants.length) toast(`Bestellung gespeichert · Gewinn ${eur(orderCalc(rec).profit)}`); };
    if (ask) voucherAsk(rec, ask, done, next, !!vu); else next(kept ? () => voucherSaid(rec, vu) : null);
  };
  $(isNew ? "#o-r" : "#o-e", dlg).focus();
}
/** Restaurant logos: own picture or website from the settings, else well-known chains, else initials. */
const REST_CHAINS = [["burger king", "burgerking.at"], ["kfc", "kfc.de"], ["fatmonk", "fatmonk.at"], ["fat monk", "fatmonk.at"], ["mcdonald", "mcdonalds.at"], ["subway", "subway.com"],
  ["vapiano", "vapiano.com"], ["nordsee", "nordsee.com"], ["pizza hut", "pizzahut.com"], ["domino", "dominos.com"], ["five guys", "fiveguys.com"], ["wagamama", "wagamama.com"], ["dean&david", "deananddavid.com"], ["dean & david", "deananddavid.com"]];
const restKey = n => norm(n).trim();
function restLogo(name, size = "sm") {
  const k = restKey(name), set = DB.income.settings.restLogos?.[k];
  if (set?.img) return logoBox(set.img, name, size);
  const d = set?.domain || REST_CHAINS.find(([c]) => k.includes(c))?.[1];
  return logoBox(d ? favicon(d) : "", name || "?", size);
}
/** Square-crops a picture (centre) to 128 px – small enough to sync. */
const squareImage = file => new Promise((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => { const c = document.createElement("canvas"), S = 128, m = Math.min(img.width, img.height); c.width = c.height = S;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, S, S); g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", .85)); };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Bild nicht lesbar")); };
  img.src = url;
});
function restDialog(done = () => go(true)) {
  const list = knownRestaurants(), set = DB.income.settings.restLogos ||= {};
  openDlg(`<div class="dlg-h"><h2>Restaurants & Logos</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" style="display:grid;gap:10px"><p class="sub" style="margin:0">Bekannte Ketten (Burger King, KFC, FatMonk, McDonald's …) haben ihr Logo automatisch. Für alle anderen: <b>Bild</b> wählen – am besten vorher in Fotos aufs Logo zuschneiden, z. B. aus einem Screenshot der Lieferando-App – oder die <b>Webseite</b> des Restaurants eintragen.</p>
      <div>${list.length ? list.map(r => { const k = restKey(r.name), own = set[k]; return `<div class="plat-row" style="cursor:default" data-rk="${esc(k)}"><span class="nm with-logo">${restLogo(r.name, "lg")}<span><b>${esc(r.name)}</b><small>${r.n}× bestellt${own?.img ? " · eigenes Bild" : own?.domain ? " · " + esc(own.domain) : ""}</small></span></span>
        <span class="actions" style="flex:none;gap:6px">${heartBtn(DB.income.settings.favRest?.[k], `data-fav="${esc(k)}"`, r.name)}<button class="btn sm" type="button" data-rimg="${esc(k)}">Bild</button><button class="btn sm" type="button" data-rweb="${esc(k)}">Webseite</button>${own ? `<button class="btn ghost sm icon" type="button" data-rdel="${esc(k)}" aria-label="Logo von ${esc(r.name)} entfernen">${I.x}</button>` : ""}</span></div>`; }).join("") : '<p class="hint">Noch keine Bestellungen.</p>'}</div>
      <input type="file" id="r-file" accept="image/*" hidden></div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
  const redraw = () => { save(true); done(); restDialog(done); };
  let target = null;
  $$("[data-rimg]", dlg).forEach(b => b.onclick = () => { target = b.dataset.rimg; $("#r-file", dlg).value = ""; $("#r-file", dlg).click(); });
  $("#r-file", dlg).onchange = async e => { const f = e.target.files[0]; if (!f || !target) return; try { set[target] = {img: await squareImage(f)}; toast("Logo gespeichert"); redraw(); } catch (err) { toast(err.message); } };
  $$("[data-rweb]", dlg).forEach(b => b.onclick = () => {
    const k = b.dataset.rweb, row = b.closest("[data-rk]");
    row.insertAdjacentHTML("afterend", `<form class="r-web" style="display:flex;gap:8px;padding:6px 0 10px"><input class="input" placeholder="z. B. restaurant-name.at" value="${esc(set[k]?.domain || "")}" autocapitalize="off" spellcheck="false" style="flex:1" aria-label="Webseite"><button class="btn sm primary" type="submit">OK</button></form>`);
    const f = row.nextElementSibling, inp = $("input", f); inp.focus();
    f.onsubmit = e => { e.preventDefault(); const d = cleanDomain(inp.value); if (d) set[k] = {domain: d}; else delete set[k]; redraw(); };
  });
  $$("[data-fav]", dlg).forEach(b => b.onclick = () => { const F = DB.income.settings.favRest ||= {}, k = b.dataset.fav; if (F[k]) delete F[k]; else F[k] = true; save(true); popHeart(b, !!F[k]); });
  $$("[data-rdel]", dlg).forEach(b => b.onclick = () => { delete set[b.dataset.rdel]; redraw(); });
}
/** Restaurants you ordered from before: most frequent first, with count and last date. */
function knownRestaurants() {
  const m = {};
  DB.income.orders.forEach(o => { const k = (o.restaurant || "").trim(); if (!k) return; const r = m[k.toLowerCase()] ||= {name: k, n: 0, last: ""}; r.n++; if (o.date > r.last) { r.last = o.date; r.name = k; } });
  return Object.values(m).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
}
/** Combobox: opens the list on focus, filters while typing, offers "add new" for unknown names.
    items(): [{name, sub, logo}] */
function comboBox(inp, list, items, onPick, noun = "Eintrag", openOnFocus = true) {
  let opts = [], sel = -1;
  const close = () => { list.hidden = true; inp.setAttribute("aria-expanded", "false"); sel = -1; };
  const draw = () => {
    const all = items(), q = inp.value.trim(), ql = q.toLowerCase();
    const hits = all.filter(r => !ql || r.name.toLowerCase().includes(ql));
    const exact = all.some(r => r.name.toLowerCase() === ql);
    opts = [...hits, ...(q && !exact ? [{name: q, add: true}] : [])];
    if (!opts.length) list.innerHTML = `<div class="hint" style="padding:10px">Noch nichts gespeichert. Einfach den Namen eintippen.</div>`;
    else list.innerHTML = opts.map((x, i) => x.add
      ? `<button type="button" tabindex="-1" role="option" data-i="${i}" aria-selected="${i === sel}"><span class="type-ic" style="--tc:var(--brand)">${I.plus}</span><span class="add">„${esc(x.name)}“ als ${noun} hinzufügen</span><span></span></button>`
      : `<button type="button" tabindex="-1" role="option" data-i="${i}" aria-selected="${i === sel}">${x.logo ?? logoBox("", x.name, "sm")}<span>${esc(x.name)}</span><small class="num">${esc(x.sub || "")}</small></button>`).join("");
    list.hidden = false; inp.setAttribute("aria-expanded", "true");
    $$("button", list).forEach(b => b.onmousedown = e => { e.preventDefault(); pick(+b.dataset.i); });
  };
  const pick = i => { const x = opts[i]; if (!x) return; inp.value = x.name; close(); inp.dispatchEvent(new Event("input")); onPick?.(x.name); };
  if (openOnFocus) inp.addEventListener("focus", draw);
  inp.addEventListener("click", draw);
  inp.addEventListener("input", e => { if (e.isTrusted) { sel = -1; draw(); } });
  inp.addEventListener("blur", () => setTimeout(close, 120));
  inp.addEventListener("keydown", e => {
    if (list.hidden && (e.key === "ArrowDown" || e.key === "ArrowUp")) draw();
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(opts.length - 1, sel + 1); draw(); $(`[data-i="${sel}"]`, list)?.scrollIntoView({block: "nearest"}); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); $(`[data-i="${sel}"]`, list)?.scrollIntoView({block: "nearest"}); }
    else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden && sel >= 0) pick(sel); else if (!list.hidden && opts.length === 1) pick(0); else { close(); onPick?.(inp.value.trim()); } }
    else if (e.key === "Escape" && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
  });
}
const favRest = r => DB.income.settings.favRest?.[restKey(r.name)] ? 1 : 0;
const restaurantCombo = (inp, list, onPick) => comboBox(inp, list, () => knownRestaurants().sort((a, b) => favRest(b) - favRest(a) || (b.last || "").localeCompare(a.last || "")).map(r => ({name: r.name, sub: `${favRest(r) ? "♥ " : ""}${r.n}× · zuletzt ${fmtDate(r.last)}`, logo: restLogo(r.name)})), onPick, "neues Restaurant");
/** Saved and previously used sources for one income type, most used first. */
function knownSources(type) {
  const m = {};
  (DB.income.settings.sources[type] || []).forEach((n, i) => m[n.toLowerCase()] = {name: n, n: 0, last: "", pos: i});
  DB.income.entries.filter(e => e.type === type && e.source).forEach(e => { const r = m[e.source.toLowerCase()] ||= {name: e.source, n: 0, last: ""}; r.n++; if (e.date > r.last) r.last = e.date; });
  return Object.values(m).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last) || (a.pos ?? 99) - (b.pos ?? 99) || a.name.localeCompare(b.name, "de"));
}
/** For entering: whatever you used last comes first. */
const recentSources = type => { const at = {}; DB.income.entries.forEach((e, i) => { if (e.type === type && e.source) { const k = e.source.toLowerCase(), v = e.date + String(i).padStart(6, "0"); if (!(at[k] >= v)) at[k] = v; } }); return knownSources(type).sort((a, b) => (at[b.name.toLowerCase()] || "").localeCompare(at[a.name.toLowerCase()] || "")); };
function rememberSource(type, name) {
  if (!name || type === "gehalt") return;
  const l = DB.income.settings.sources[type] ||= [];
  if (!l.some(x => x.toLowerCase() === name.toLowerCase())) l.push(name);
}
const lastEntry = (type, source) => DB.income.entries.filter(x => x.type === type && (!source || x.source.toLowerCase() === source.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date))[0];
/** Copyable Teams texts per person, with "paid" ticks. */
/* ================= Payment QR codes (EPC / "Zahlen mit Code" / GiroCode) ================= */
let qrLib = null;
function loadQR() {
  if (qrLib) return qrLib;
  qrLib = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
    s.onload = () => window.qrcode ? res(window.qrcode) : rej(); s.onerror = () => { qrLib = null; rej(); }; document.head.append(s); });
  return qrLib;
}
const ibanClean = v => String(v || "").replace(/\s+/g, "").toUpperCase();
const ibanFmt = v => ibanClean(v).replace(/(.{4})/g, "$1 ").trim();
function ibanOk(v) {
  const s = ibanClean(v); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0;
  for (const ch of r) m = (m * 10 + +ch) % 97;
  return m === 1;
}
/** Reads "Name: … IBAN: … BIC: …" from pasted bank details (labels on their own line or inline). */
function parseBank(text) {
  const t = String(text || ""), lines = t.split(/\r?\n/).map(x => x.trim()).filter(Boolean), out = {};
  const after = re => { const i = lines.findIndex(l => re.test(l)); if (i < 0) return ""; const inl = lines[i].replace(re, "").replace(/^[:\s]+/, "").trim(); return inl || lines[i + 1] || ""; };
  out.name = after(/^(name|empfänger|kontoinhaber(in)?)\b:?/i);
  const ib = t.match(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/); out.iban = ib ? ibanClean(ib[0]) : ibanClean(after(/^iban\b:?/i));
  const bic = after(/^(bic|swift)\b:?/i) || (t.match(/\b[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?\b(?![\s\S]*IBAN)/) || [])[0] || ""; out.bic = bic.replace(/\s+/g, "").toUpperCase();
  return out;
}
const myBank = () => DB.income.settings.bank || null;
function bankDialog(done) {
  const b = myBank() || {};
  openDlg(`<form id="bk"><div class="dlg-h"><h2>Deine Bankverbindung</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><p class="sub" style="margin:0">Für die QR-Codes zum Überweisen. Bleibt verschlüsselt in deinen Tracky-Daten.</p>
      <div class="field"><label for="bk-paste">Einfach einfügen</label><textarea class="input" id="bk-paste" style="min-height:90px" placeholder="Name: …&#10;IBAN: …&#10;BIC: …"></textarea><span class="hint">Tracky erkennt Name, IBAN und BIC von selbst.</span></div>
      <div class="field"><label for="bk-n">Name (Empfänger)</label><input class="input" id="bk-n" value="${esc(b.name || "")}" autocomplete="name"></div>
      <div class="row2"><div class="field"><label for="bk-i">IBAN</label><input class="input mono" id="bk-i" value="${esc(ibanFmt(b.iban || ""))}" autocomplete="off" spellcheck="false"></div>
        <div class="field"><label for="bk-b">BIC (optional)</label><input class="input mono" id="bk-b" value="${esc(b.bic || "")}" autocomplete="off" spellcheck="false"></div></div>
      <div class="hint" id="bk-msg" aria-live="polite"></div></div>
    <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const chk = () => { const v = $("#bk-i", dlg).value; $("#bk-msg", dlg).innerHTML = !v.trim() ? "" : ibanOk(v) ? '<span class="pos">IBAN geprüft ✓</span>' : '<span class="neg">Die IBAN stimmt nicht – bitte prüfen.</span>'; };
  $("#bk-paste", dlg).oninput = e => { const x = parseBank(e.target.value); if (x.name) $("#bk-n", dlg).value = x.name; if (x.iban) $("#bk-i", dlg).value = ibanFmt(x.iban); if (x.bic) $("#bk-b", dlg).value = x.bic; chk(); };
  $("#bk-i", dlg).oninput = chk; chk();
  $("#bk", dlg).onsubmit = e => {
    e.preventDefault();
    const name = $("#bk-n", dlg).value.trim(), iban = ibanClean($("#bk-i", dlg).value), bic = $("#bk-b", dlg).value.replace(/\s+/g, "").toUpperCase();
    if (!name || !ibanOk(iban)) { $("#bk-msg", dlg).innerHTML = '<span class="neg">Bitte Name und eine gültige IBAN angeben.</span>'; return; }
    DB.income.settings.bank = {name, iban, bic}; save(true); dlg.close(); toast("Bankverbindung gespeichert"); done?.();
  };
}
/** EPC069-12 payload, version 002 (BIC optional in the EEA). */
const epcPayload = (b, amount, text) => ["BCD", "002", "1", "SCT", b.bic || "", b.name.slice(0, 70), ibanClean(b.iban), "EUR" + (Math.round(amount * 100) / 100).toFixed(2), "", "", String(text || "").slice(0, 140)].join("\n");
async function qrMatrix(payload, ec = "Q") {
  const q = await loadQR(); q.stringToBytes = q.stringToBytesFuncs["UTF-8"];
  const qr = q(0, ec); qr.addData(payload, "Byte"); qr.make();
  const n = qr.getModuleCount(); return {n, dark: (r, c) => qr.isDark(r, c)};
}
/** Styled QR: orange gradient, rounded "eyes", the person's code in the middle (error correction Q keeps it readable). */
let qrSeq = 0;
function qrSVG(M, label = "") {
  const n = M.n, q = 4, W = n + 2 * q, id = "qg" + (++qrSeq);
  const eye = (r, c) => r < 7 && c < 7 || r < 7 && c >= n - 7 || r >= n - 7 && c < 7;
  const hole = label ? Math.max(7, Math.round(n * .22) | 1) : 0, h0 = (n - hole) / 2, inHole = (r, c) => hole && r >= h0 - .5 && r < h0 + hole - .5 && c >= h0 - .5 && c < h0 + hole - .5;
  let dots = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (M.dark(r, c) && !eye(r, c) && !inHole(r, c)) dots += `<rect x="${c + q}" y="${r + q}" width="1.02" height="1.02"/>`;   // square modules: rounded dots hurt readability
  const eyes = [[0, 0], [0, n - 7], [n - 7, 0]].map(([r, c]) => `<rect x="${c + q + .5}" y="${r + q + .5}" width="6" height="6" rx="1.3" fill="none" stroke="url(#${id}e)" stroke-width="1"/><rect x="${c + q + 2}" y="${r + q + 2}" width="3" height="3" rx=".7" fill="url(#${id}e)"/>`).join("");
  const badge = label ? `<rect x="${h0 + q + .4}" y="${h0 + q + .4}" width="${hole - .8}" height="${hole - .8}" rx="${hole * .28}" fill="url(#${id}b)"/>
    <text x="${W / 2}" y="${W / 2}" dy=".36em" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="800" font-size="${Math.min(hole * .46, hole * 1.15 / Math.max(2, label.length))}" fill="#fff" letter-spacing=".02em">${esc(label)}</text>` : "";
  return `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="QR-Code zum Überweisen${label ? " für " + esc(label) : ""}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#334155"/><stop offset=".55" stop-color="#1E293B"/><stop offset="1" stop-color="#0B1120"/></linearGradient>
      <linearGradient id="${id}e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E293B"/><stop offset="1" stop-color="#020617"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#0F172A"/></linearGradient></defs>
    <rect width="100%" height="100%" rx="3" fill="#fff"/><g fill="url(#${id})">${dots}</g>${eyes}${badge}</svg>`;
}
/** Draws an SVG into a canvas (for the shareable picture). */
const svgToImg = svg => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ')); });
/** One person: amount, purpose → big QR code to scan with the banking app, shareable as a picture. */
async function payQRDialog(code, amount, purpose, done) {
  const b = myBank(); if (!b) { bankDialog(() => payQRDialog(code, amount, purpose, done)); return; }
  openDlg(`<div class="dlg-h"><h2 class="inl"><span class="code">${esc(code)}</span> Überweisen per QR-Code</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" style="justify-items:center;text-align:center">
      <div class="qr-box" id="qr-box"><span class="muted">QR-Code wird erstellt …</span></div>
      <div><div class="qr-amt num">${eur(amount)}</div><div class="muted" style="font-size:13px">an ${esc(b.name)} · ${esc(ibanFmt(b.iban))}</div><div style="font-size:13px;margin-top:4px">${esc(purpose)}</div></div>
      <div class="inst-hint">Bitte als <b>Echtzeitüberweisung</b> senden</div>
      <p class="hint" style="margin:0">Mit der Banking-App scannen („Zahlen mit Code“ / QR-Überweisung) – Empfänger, Betrag und Zweck sind schon ausgefüllt.</p></div>
    <div class="dlg-f"><button class="btn ghost" type="button" id="qr-bank">Bankverbindung</button><div class="r"><button class="btn" type="button" id="qr-share">${I.download} Als Bild teilen</button><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
  $("#qr-bank", dlg).onclick = () => bankDialog(() => payQRDialog(code, amount, purpose, done));
  let M;
  try { M = await qrMatrix(epcPayload(b, amount, purpose)); } catch { $("#qr-box", dlg).innerHTML = '<span class="neg">QR-Code gerade nicht verfügbar – keine Internetverbindung?</span>'; return; }
  const box = $("#qr-box", dlg); if (!box) return;
  const svg = qrSVG(M, code); box.innerHTML = svg;
  $("#qr-share", dlg).onclick = async () => {
    const blob = await qrCardPng(code, amount, purpose), file = new File([blob], `ueberweisung-${code}.png`, {type: "image/png"});
    try { if (navigator.canShare?.({files: [file]})) { await navigator.share({files: [file], title: `Überweisung ${code}`}); return; } } catch (e) { if (e?.name === "AbortError") return; }
    const url = URL.createObjectURL(blob), a = Object.assign(document.createElement("a"), {href: url, download: file.name}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast("Bild gespeichert – jetzt in Teams einfügen");
  };
}
/** Picture of one payment QR: code, amount, recipient, purpose – for sharing or pasting into Teams. */
async function qrCardPng(code, amount, purpose) {
  const b = myBank(), M = await qrMatrix(epcPayload(b, amount, purpose)), svg = qrSVG(M, code);
  const S = 12, q = (M.n + 8) * S, W = q + 120, H = q + 420, cv = Object.assign(document.createElement("canvas"), {width: W, height: H}), g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.fillStyle = "#0F172A"; g.fillRect(0, 0, W, 16);
  try { g.drawImage(await svgToImg(svg), 60, 60, q, q); } catch { g.fillStyle = "#111"; for (let r = 0; r < M.n; r++) for (let c = 0; c < M.n; c++) if (M.dark(r, c)) g.fillRect(60 + (c + 4) * S, 60 + (r + 4) * S, S, S); }
  const F = (w, sz) => `${w} ${sz}px Inter, system-ui, -apple-system, sans-serif`, mid = t => (W - g.measureText(t).width) / 2;
  g.fillStyle = "#111"; g.font = F(800, 64); const at = eurPlain(amount); g.fillText(at, mid(at), q + 140);
  g.font = F(600, 30); g.fillStyle = "#374151"; const l2 = `${code} → ${b.name}`.slice(0, 60); g.fillText(l2, mid(l2), q + 195);
  g.font = F(500, 26); g.fillStyle = "#6B7280"; const l3 = purpose.slice(0, 60); g.fillText(l3, mid(l3), q + 240);
  const l4 = "Mit der Banking-App scannen"; g.fillText(l4, mid(l4), q + 290);
  // instant-transfer hint (the QR standard has no field for it)
  g.font = F(700, 30); const l5 = "Bitte als Echtzeitüberweisung senden", w5 = g.measureText(l5).width + 48;
  g.fillStyle = "#EEF2FF"; g.beginPath(); g.roundRect ? g.roundRect((W - w5) / 2, q + 318, w5, 54, 27) : g.rect((W - w5) / 2, q + 318, w5, 54); g.fill();
  g.fillStyle = "#1E3A8A"; g.fillText(l5, mid(l5), q + 355);
  return new Promise(r => cv.toBlob(r, "image/png"));
}
/** One tap: payment text and QR picture into the clipboard together (paste once in Teams). Falls back to the text where pictures can't be copied. */
function copyTextQR(code, amount, purpose, text, btn) {
  if (!myBank()) { bankDialog(); return; }
  const png = qrCardPng(code, amount, purpose);   // started now: Safari wants the clipboard call inside the tap
  const html = png.then(bl => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(new Blob([`<p>${esc(text)}</p><p><img src="${fr.result}" alt="QR-Code ${esc(code)}" width="300"></p>`], {type: "text/html"})); fr.readAsDataURL(bl); }));
  try {
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw 0;
    navigator.clipboard.write([new ClipboardItem({"text/plain": new Blob([text], {type: "text/plain"}), "text/html": html, "image/png": png})])
      .then(() => { copied(btn); toast(`Text + QR für ${code} kopiert – in Teams einfügen`); })
      .catch(() => copyText(text, btn).then(ok => ok && toast("Nur der Text wurde kopiert – Bilder kann dieser Browser nicht kopieren.")));
  } catch { copyText(text, btn).then(ok => ok && toast("Nur der Text wurde kopiert – Bilder kann dieser Browser nicht kopieren.")); }
}
/** Setup link "#bank=…" (base64url JSON {n, i, b}): stores the bank details once – the part after # never reaches a server. */
function applyBankLink() {
  const m = location.hash.match(/^#bank=([A-Za-z0-9_-]+)/); if (!m) return false;
  try {
    const j = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))));
    if (!j.n || !ibanOk(j.i)) throw 0;
    DB.income.settings.bank = {name: String(j.n).trim(), iban: ibanClean(j.i), bic: String(j.b || "").replace(/\s+/g, "").toUpperCase()}; save(true);
    setTimeout(() => toast(`Bankverbindung hinterlegt: ${DB.income.settings.bank.name} · ${ibanFmt(DB.income.settings.bank.iban).slice(0, 7)} …`), 300);
  } catch { setTimeout(() => toast("Der Einrichtungs-Link ist ungültig."), 300); }
  history.replaceState(null, "", location.pathname + "#lieferando");
  return true;
}
/** One page per order: every colleague's QR code with code and amount – print it, everyone photographs their own. */
async function printOrderQR(o) {
  const b = myBank(); if (!b) { bankDialog(() => printOrderQR(o)); return; }
  const c = orderCalc(o), ps = o.participants || [], purpose = debtPurpose([{o}]);
  let cards;
  try { cards = await Promise.all(ps.map(async (x, i) => ({x, amt: c.owes[i], svg: x.paid ? "" : qrSVG(await qrMatrix(epcPayload(b, c.owes[i], `${x.code} ${purpose}`)), x.code)}))); }
  catch { toast("QR-Codes gerade nicht verfügbar – keine Internetverbindung?"); return; }
  const open = cards.filter(k => !k.x.paid);
  const sheet = `<div class="ps-sheet">
      <div class="ps-head"><div><div class="ps-eb">Lieferando · ${esc(fmtDate(o.date))}</div><h1>${esc(o.restaurant || "Lieferando")}</h1></div>
        <div class="ps-to">Bitte überweisen an<br><b>${esc(b.name)}</b><br><span class="mono">${esc(ibanFmt(b.iban))}</span>${b.bic ? `<br><span class="mono">${esc(b.bic)}</span>` : ""}</div></div>
      <div class="inst-hint ps-inst">Bitte als <b>Echtzeitüberweisung</b> senden</div>
      <p class="ps-hint">Deinen Code mit der Banking-App abfotografieren („Zahlen mit Code“ / QR-Überweisung) – Betrag und Zweck sind schon drin.</p>
      <div class="ps-grid ${cards.length > 9 ? "many" : ""}">${cards.map(k => `<div class="ps-card ${k.x.paid ? "paid" : ""}">${k.x.paid ? `<div class="ps-done">✓ bezahlt</div>` : k.svg}<div class="ps-code">${esc(k.x.code)}</div><div class="ps-amt">${esc(eurPlain(k.amt))}</div></div>`).join("")}</div>
      <div class="ps-foot">Summe offen: <b>${esc(eurPlain(open.reduce((t, k) => t + k.amt, 0)))}</b> · ${open.length} von ${cards.length} · erstellt mit Tracky</div></div>`;
  openDlg(`<div class="dlg-h"><h2>Zum Ausdrucken</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="ps-preview">${sheet}</div></div>
    <div class="dlg-f"><span class="hint">Tipp: „Als PDF sichern“ geht auch.</span><div class="r"><button class="btn" type="button" data-x>Schließen</button><button class="btn primary" type="button" id="ps-print">${I.printer} Drucken</button></div></div>`, true);
  $("#ps-print", dlg).onclick = () => {
    $("#print-root")?.remove();
    const root = document.createElement("div"); root.id = "print-root"; root.innerHTML = sheet.replace(/\bqg(\d+)/g, "pq$1"); document.body.append(root); document.body.classList.add("printing");   // own gradient ids: the preview copy is hidden while printing
    const done = () => { document.body.classList.remove("printing"); root.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done); setTimeout(() => window.print(), 50);
  };
}
const debtPurpose = items => ("Lieferando " + items.map(x => `${x.o.restaurant || ""} ${parseD(x.o.date).toLocaleDateString(LOCALE, {day: "2-digit", month: "2-digit"})}`.trim()).join(", ")).slice(0, 140);
const TICK = '<svg class="pay-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.6"/></svg>';
const TODO = '<span class="pay-todo" aria-hidden="true"></span>';   // not paid yet: an empty circle, never a tick
/** Little show when someone has paid: green cover with a drawn tick, name, amount and a burst – every person has their own symbol. */
const PAY_FX = ["💸", "🪙", "🎉", "🍕", "⭐", "💚", "🍔", "🚀"];
function payFx(el, title, sub, code) {
  haptic();
  const e = PAY_FX[[...String(code)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % PAY_FX.length], c = document.createElement("div");
  c.className = "pay-ok"; c.setAttribute("role", "status");
  c.innerHTML = `<span class="pay-ring">${TICK}</span><span class="pay-t"><b>${esc(title)}</b>${sub ? `<small class="num">${esc(sub)}</small>` : ""}</span>${Array.from({length: 12}, (_, i) => { const a = i / 12 * 6.283, r = 60 + i % 3 * 26;
    return `<i class="pay-p" aria-hidden="true" style="--x:${Math.round(Math.cos(a) * r * 1.5)}px;--y:${Math.round(Math.sin(a) * r * .8)}px;--d:${i % 4 * 40}ms">${i % 3 ? "" : e}</i>`; }).join("")}`;
  el.classList.add("paying"); el.append(c);
  return c;
}
function messagesDialog(o, done) {
  const c = orderCalc(o);
  const draw = () => {
    const ps = o.participants || [];
    const all = ps.map((x, i) => `${x.code}: ${payText(c.owes[i], o.restaurant)}`).join("\n");
    openDlg(`<div class="dlg-h"><h2 class="inl">${typeIc("lieferando")}Texte für Teams</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><p class="sub" style="margin:0">${esc(o.restaurant || "Lieferando")} · ${fmtDate(o.date)} · Gewinn <b class="pos">${sEur(c.profit)}</b> (nur für dich)</p>
        <div style="display:grid;gap:8px">${ps.map((x, i) => `<div class="msg-line ${x.paid ? "is-paid" : ""}">
          <span class="code">${esc(x.code)}</span>
          <span class="mono msg-text">${esc(payText(c.owes[i], o.restaurant))}</span>
          <span class="inl" style="gap:6px"><button class="btn sm" type="button" data-copyqr="${i}" title="Text und QR-Code in einem kopieren">Text + QR</button><button class="btn sm" type="button" data-copy="${i}" title="Nur den Text kopieren">Text</button><button class="btn sm" type="button" data-qr="${i}" aria-label="QR-Code für ${esc(x.code)} anzeigen">QR</button></span>
          <label class="paytog"><input type="checkbox" data-paid="${i}" ${x.paid ? "checked" : ""} aria-label="${esc(x.code)} hat bezahlt"><span class="off">${TODO}Als bezahlt abhaken</span><span class="on">${TICK}Bezahlt</span></label></div>`).join("")}</div>
        ${ps.length > 1 ? `<div class="field"><span class="lbl">Alle in einer Nachricht</span><textarea class="input" readonly style="min-height:${40 + ps.length * 20}px">${esc(all)}</textarea></div>` : ""}</div>
      <div class="dlg-f"><span class="inl" style="gap:8px">${ps.length > 1 ? `<button class="btn" type="button" id="m-all">Alle kopieren</button>` : ""}<button class="btn" type="button" id="m-print">${I.printer} QR-Codes drucken</button></span><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`, true);
    $$("[data-copy]", dlg).forEach(b => b.onclick = () => copyText(payText(c.owes[+b.dataset.copy], o.restaurant), b));
    $$("[data-qr]", dlg).forEach(b => b.onclick = () => { const i = +b.dataset.qr, x = o.participants[i]; payQRDialog(x.code, c.owes[i], `${x.code} ${debtPurpose([{o}])}`, done); });
    $$("[data-copyqr]", dlg).forEach(b => b.onclick = () => { const i = +b.dataset.copyqr, x = o.participants[i]; copyTextQR(x.code, c.owes[i], `${x.code} ${debtPurpose([{o}])}`, payText(c.owes[i], o.restaurant), b); });
    $("#m-all", dlg)?.addEventListener("click", e => copyText(all, e.currentTarget));
    $("#m-print", dlg).onclick = () => printOrderQR(o);
    $$("[data-paid]", dlg).forEach(cb => cb.onchange = () => { const x = o.participants[+cb.dataset.paid]; x.paid = cb.checked; if (cb.checked) x.paidAt = todayISO(); else delete x.paidAt; save(); cb.closest(".msg-line").classList.toggle("is-paid", cb.checked); done();
      const line = cb.closest(".msg-line"); $(".pay-ok", line)?.remove(); line.classList.remove("paying");
      if (cb.checked) { const fx = payFx(line, `${x.code} hat bezahlt`, eur(c.owes[+cb.dataset.paid]), x.code); setTimeout(() => { fx.remove(); line.classList.remove("paying"); }, 1500); }
      if (cb.checked && !openDebts().length) celebrate("Alle haben bezahlt!", "Keine offenen Beträge mehr", true, "coins"); });
  };
  draw();
}
/* ================= Lieferando vouchers ================= */
/* A voucher keeps its balance when added (start); every order that names it (voucherId) takes off what it paid with it.
   So editing or deleting an order puts the money back by itself. Only one voucher per order (Lieferando rule). */
const vouchers = () => DB.income.vouchers || (DB.income.vouchers = []);
const vUsed = (v, exceptOrder) => DB.income.orders.filter(o => o.voucherId === v.id && o.id !== exceptOrder).reduce((t, o) => t + (orderCalc(o).V || 0), 0);
const vBal = (v, exceptOrder) => Math.max(0, round2(v.start - vUsed(v, exceptOrder)));
/** "ABCD••••7890": first and last four characters; short codes show fewer, so most of the code always stays hidden. */
const maskCode = c => { const s = String(c || "").trim(), k = Math.min(4, Math.floor(s.length / 3)); return s ? s.slice(0, k) + "••••" + (k ? s.slice(-k) : "") : ""; };
const vName = v => `Gutschein ${eurPlain(v.start)}`;   // never shows the code
/** Small button that copies the voucher code with one tap (nothing to copy → no button). */
const vCopyBtn = (v, big) => v.label ? `<button type="button" class="v-copy ${big ? "big" : ""}" data-vcopy="${esc(v.id)}" title="Code kopieren" aria-label="Code ${esc(maskCode(v.label))} kopieren">${I.copy || "⧉"}${big ? " Code kopieren" : ""}</button>` : "";
function bindVCopy(root) {
  $$("[data-vcopy]", root).forEach(b => b.onclick = e => { e.stopPropagation(); e.preventDefault(); const v = vouchers().find(x => x.id === b.dataset.vcopy); if (!v) return;
    copyText(v.label, null).then(ok => { if (!ok) return; copied(b); toast("Code kopiert – bei Lieferando einfügen"); }); });
  $$("[data-vcopy]", root).forEach(b => b.addEventListener("keydown", e => e.stopPropagation()));
}
const voucherSaid = (o, v) => toast(`${vName(v)}: ${eur(orderCalc(o).V)} eingelöst · ${vBal(v) < .01 ? "aufgebraucht" : `noch ${eur(vBal(v))} drauf`}`);
/** Right after ordering: mark the voucher as used, with the amount that was really taken off. The order itself is already saved. */
function voucherAsk(o, v0, done, next, keepDiscount) {
  const c = orderCalc(o), L = [v0, ...vouchers().filter(x => x !== v0 && vBal(x) >= .01 && !(x.expires && daysUntil(x.expires) < 0))]; let v = v0, own = false, answered = false;
  const most = () => round2(Math.min(vBal(v), c.B)), first = () => round2(Math.min(most(), c.V || c.B));
  openDlg(`<form id="vq"><div class="dlg-h"><h2>Gutschein als verwendet markieren?</h2><button class="btn ghost sm icon" type="button" id="vq-x" aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">${L.length > 1 ? `<div class="v-opts" role="group" aria-label="Welcher Gutschein?">${L.slice(0, 6).map(x => `<button type="button" class="v-opt" data-vq="${esc(x.id)}"><b class="num">${eur(vBal(x))}</b><small>${x.label ? esc(maskCode(x.label)) : "ohne Code"}</small></button>`).join("")}</div>` : `<p style="margin:0"><b>${esc(vName(v))}</b>${v.label ? ` <span class="mono muted">${esc(maskCode(v.label))}</span>` : ""}</p>`}
      <div class="field"><label for="vq-a">Verwendeter Betrag</label><input class="input n" id="vq-a" inputmode="decimal" value="${fmtN.format(first())}" required><span class="hint" id="vq-h" aria-live="polite"></span></div></div>
    <div class="dlg-f"><button class="btn" type="button" id="vq-no">Noch nicht</button><div class="r"><button class="btn primary" type="submit">Ja, abbuchen</button></div></div></form>`);
  const A = $("#vq-a", dlg), H = $("#vq-h", dlg), amount = () => { const a = parseNum(A.value); return okNum(a) && a > 0 ? round2(a) : null; };
  const paint = () => { const a = amount(), left = a == null ? null : round2(vBal(v) - a);
    $$("[data-vq]", dlg).forEach(b => { b.classList.toggle("on", b.dataset.vq === v.id); b.setAttribute("aria-pressed", b.dataset.vq === v.id); });
    H.textContent = a == null ? "" : left < 0 ? `Auf dem Gutschein sind nur ${eur(vBal(v))}.` : a > round2(c.B) ? `Die Bestellung kostet nur ${eur(c.B)}.` : left < .01 ? "Danach ist er aufgebraucht." : `Danach sind noch ${eur(left)} drauf.`; };
  $$("[data-vq]", dlg).forEach(b => b.onclick = () => { v = L.find(x => x.id === b.dataset.vq); if (!own) A.value = fmtN.format(round2(Math.min(most(), v === v0 ? first() : c.B))); paint(); });
  A.addEventListener("input", () => { own = true; A.removeAttribute("aria-invalid"); paint(); });
  const later = () => toast("Bestellung gespeichert, Gutschein nicht abgebucht", {action: {label: "Abbuchen", fn: () => voucherAsk(o, v, done, said => { dlg.close(); said?.(); })}});
  const gone = () => { if (!answered) { answered = true; later(); } };
  const answer = said => { answered = true; dlg.removeEventListener("close", gone); next(said); };
  dlg.addEventListener("close", gone, {once: true});
  $("#vq-no", dlg).onclick = $("#vq-x", dlg).onclick = () => answer(later);
  $("#vq", dlg).onsubmit = e => { e.preventDefault(); if (answered) return; const a = amount(); if (a == null || a > most()) { A.setAttribute("aria-invalid", "true"); A.focus(); paint(); return; }
    Object.assign(o, {voucherId: v.id, voucher: a, ...(keepDiscount && v === v0 ? {} : {discount: v.discount || 0})}); save(true); done(); answer(() => voucherSaid(o, v)); };
  paint();
}
/** Ranks the vouchers for an order total: exact fit first; rather a smaller one that covers nearly everything than cutting into a big one; avoid crumbs. */
function rankVouchers(total, exceptOrder) {
  const B = round2(total || 0); if (!(B > 0)) return [];
  return vouchers().map(v => {
    const bal = vBal(v, exceptOrder); if (bal < .01) return null;
    const covered = Math.min(bal, B), uncovered = round2(B - covered), remaining = round2(bal - covered);
    const days = v.expires ? daysUntil(v.expires) : null;
    if (days != null && days < 0) return null;                         // expired: not offered any more
    const score = uncovered + remaining * .5 + (remaining > .004 && remaining < 5 ? 3 : 0) - (v.discount || 0) * covered * .05 - (days != null && days <= 30 ? 2.5 : 0);
    return {v, bal, covered, uncovered, remaining, score};
  }).filter(Boolean).sort((a, b) => a.score - b.score || b.v.discount - a.v.discount);
}
const daysUntil = iso => Math.round((parseD(iso) - parseD(todayISO())) / 864e5);
const expiryChip = iso => { if (!iso) return ""; const d = daysUntil(iso);
  return d < 0 ? `<span class="xp bad">abgelaufen ${fmtDate(iso)}</span>` : d <= 30 ? `<span class="xp soon">${d === 0 ? "läuft heute ab" : `noch ${d} Tag${d === 1 ? "" : "e"}`}</span>` : `<span class="xp">bis ${fmtDate(iso)}</span>`; };
function voucherWhy(r, list) {
  if (r.uncovered < .005 && r.remaining < .005) return "passt genau – danach ist er aufgebraucht";
  if (r.uncovered < .005) return `deckt die ganze Bestellung, danach bleiben ${eur(r.remaining)} drauf`;
  const big = list.find(x => x !== r && x.uncovered < .005 && x.remaining > r.uncovered);
  return `deckt ${eur(r.covered)} – nur ${eur(r.uncovered)} zahlst du normal${big ? `. Den ${eur(big.bal)}-Gutschein musst du nicht anschneiden.` : ""}`;
}
/** "Gutschein 13,20" · "ABC-123 14,50" · "50 20%" – one voucher per line. */
function parseVoucherLines(text, defDiscount) {
  return String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const pc = l.match(/(\d+(?:[.,]\d+)?)\s*%/), rest = pc ? l.replace(pc[0], " ") : l;
    const m = rest.match(/(-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:[.,]\d+)?)\s*(?:€|eur)?\s*$/i); if (!m) return null;
    const amount = parseNum(m[1]); if (!okNum(amount) || amount <= 0) return null;
    return {label: rest.slice(0, m.index).replace(/[:;\-–|]+\s*$/, "").trim(), start: round2(amount), discount: pc ? parseNum(pc[1]) / 100 : defDiscount};
  }).filter(Boolean);
}
function voucherAddDialog(done) {
  const d0 = DB.income.settings.discount ?? .1, pct = v => (v * 100).toLocaleString("de-DE", {maximumFractionDigits: 2});
  openDlg(`<form id="vf"><div class="dlg-h"><h2 class="inl">${typeIc("lieferando")}Gutscheine hinzufügen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="row2"><div class="field"><label for="v-a">Restguthaben</label><input class="input n" id="v-a" inputmode="decimal" placeholder="0,00" required></div>
        <div class="field"><label for="v-l">Gutscheincode</label><input class="input mono" id="v-l" placeholder="z. B. ABCD-1234" autocomplete="off" spellcheck="false" autocapitalize="characters"></div></div>
      <div class="row2"><div class="field"><label for="v-p">Gekauft mit Rabatt (%)</label><input class="input n" id="v-p" inputmode="decimal" value="${pct(d0)}"><span class="hint">Für den Gewinn.</span></div>
        <div class="field"><label for="v-x">Gültig bis (optional)</label><input class="input" type="date" id="v-x"></div></div>
      <details class="v-more"><summary>Mehrere auf einmal einfügen</summary>
        <div class="field" style="margin-top:8px"><textarea class="input" id="v-bulk" style="min-height:110px" placeholder="ABCD-1234 13,20&#10;EFGH-5678 25&#10;JKLM-9012 50 20%"></textarea><span class="hint">Eine Zeile pro Gutschein: Code und Restguthaben, dahinter optional der Rabatt in %.</span></div>
        <div class="hint" id="v-prev"></div></details>
      <div class="hint" id="v-msg" aria-live="polite"></div></div>
    <div class="dlg-f"><button class="btn" type="button" id="v-next">Speichern & weiterer</button><div class="r"><button class="btn" type="button" data-x>Fertig</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  let added = 0, chain = false;
  const disc = () => { const v = parseNum($("#v-p", dlg).value); return okNum(v) ? v / 100 : d0; };
  $("#v-bulk", dlg).oninput = e => { const L = parseVoucherLines(e.target.value, disc()); $("#v-prev", dlg).textContent = L.length ? `${L.length} Gutschein${L.length === 1 ? "" : "e"} · zusammen ${eurPlain(L.reduce((t, x) => t + x.start, 0))}` : ""; $("#v-a", dlg).required = !L.length; };
  const add = x => { const ex = $("#v-x", dlg).value; vouchers().push({id: "v" + uid(), label: x.label || "", start: x.start, discount: x.discount, added: todayISO(), ...(ex ? {expires: ex} : {})}); added++; };
  $("#vf", dlg).onsubmit = e => {
    e.preventDefault();
    const bulk = parseVoucherLines($("#v-bulk", dlg).value, disc());
    if (bulk.length) bulk.forEach(add);
    else { const a = parseNum($("#v-a", dlg).value); if (!okNum(a) || a <= 0) { $("#v-msg", dlg).innerHTML = '<span class="neg">Bitte ein Restguthaben eingeben.</span>'; return; } add({label: $("#v-l", dlg).value.trim(), start: round2(a), discount: disc()}); }
    DB.income.settings.discount = disc(); save(true); done?.();
    if (chain && !bulk.length) { $("#v-a", dlg).value = ""; $("#v-l", dlg).value = ""; $("#v-msg", dlg).innerHTML = `<span class="pos">${added} gespeichert ✓</span>`; $("#v-a", dlg).focus(); chain = false; return; }
    dlg.close(); toast(`${added} Gutschein${added === 1 ? "" : "e"} hinzugefügt`);
  };
  $("#v-next", dlg).onclick = () => { chain = true; $("#vf", dlg).requestSubmit(); };
  $("#v-a", dlg).focus();
}
function voucherEditDialog(v, done) {
  const uses = DB.income.orders.filter(o => o.voucherId === v.id).sort((a, b) => b.date.localeCompare(a.date)), bal = vBal(v);
  openDlg(`<form id="ve"><div class="dlg-h"><h2>${esc(vName(v))}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="v-big"><span class="muted">Restguthaben</span><b class="num">${eur(bal)}</b><span class="muted">von ${eur(v.start)} beim Anlegen</span></div>
      <div class="field"><label for="ve-l">Gutscheincode</label><div class="inl" style="gap:6px">${codeField("ve-l", v.label, "optional")}${v.label ? `<button type="button" class="gc-b" data-cp="lf:${esc(v.id)}" aria-label="Code kopieren" title="Kopieren">${I.copy}</button>` : ""}</div></div>
      <div class="field"><label for="ve-p">Gekauft mit Rabatt (%)</label><input class="input n" id="ve-p" inputmode="decimal" value="${((v.discount || 0) * 100).toLocaleString("de-DE", {maximumFractionDigits: 2})}"></div>
      <div class="row2"><div class="field"><label for="ve-b">Restguthaben korrigieren</label><input class="input n" id="ve-b" inputmode="decimal" value="${fmtN.format(bal)}"><span class="hint">Falls es nicht mit Lieferando übereinstimmt.</span></div>
        <div class="field"><label for="ve-x">Gültig bis</label><input class="input" type="date" id="ve-x" value="${esc(v.expires || "")}"></div></div>
      ${uses.length ? `<div><div class="eyebrow" style="margin-bottom:6px">Eingelöst bei</div>${uses.map(o => `<div class="plat-row" style="cursor:default"><span class="nm with-logo">${restLogo(o.restaurant || "Lieferando")}<span><b>${esc(o.restaurant || "Lieferando")}</b><small>${fmtDay(o.date)}</small></span></span><span class="num neg">−${eur(orderCalc(o).V)}</span></div>`).join("")}</div>` : '<p class="hint" style="margin:0">Noch nicht eingelöst.</p>'}
    </div>
    <div class="dlg-f"><button class="btn danger" type="button" data-del>Entfernen</button><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  growCode($("#ve-l", dlg)); bindSecrets(dlg);
  $("#ve", dlg).onsubmit = e => {
    e.preventDefault();
    v.label = codeVal($("#ve-l", dlg));
    const ex = $("#ve-x", dlg).value; if (ex) v.expires = ex; else delete v.expires;
    const p = parseNum($("#ve-p", dlg).value); if (okNum(p)) v.discount = p / 100;
    const nb = parseNum($("#ve-b", dlg).value); if (okNum(nb) && Math.abs(nb - bal) >= .005) v.start = round2(v.start + nb - bal);
    save(true); dlg.close(); toast("Gutschein gespeichert"); done?.();
  };
  $("[data-del]", dlg).onclick = () => { dlg.close(); removeWithUndo(vouchers(), v, `${vName(v)} entfernt`, done); done?.(); };
}
function drawVouchers(root, done) {
  const L = vouchers().map(v => ({v, bal: vBal(v)})), open = L.filter(x => x.bal >= .01).sort((a, b) => b.bal - a.bal), empty = L.filter(x => x.bal < .01);
  const sum = open.reduce((t, x) => t + x.bal, 0), paid = open.reduce((t, x) => t + x.bal * (1 - (x.v.discount || 0)), 0);
  root.innerHTML = !L.length ? `<div class="v-empty"><p class="sub" style="margin:0">Leg deine Lieferando-Gutscheine an – Tracky schlägt dann bei jeder Bestellung den passendsten vor und bucht ihn ab.</p><button class="btn primary" type="button" data-vadd>${I.plus} Gutschein</button></div>` : `
    <div class="v-sum"><div><span class="eyebrow">Guthaben gesamt</span><b class="num">${eur(sum)}</b><small class="muted">${open.length} Gutschein${open.length === 1 ? "" : "e"} · gekauft für ${eur(paid)}</small></div>
      <div class="v-try"><label for="v-try">Welcher passt für …</label><div class="inl" style="gap:6px"><input class="input n" id="v-try" inputmode="decimal" placeholder="Betrag €" style="width:110px"></div><div class="hint" id="v-tryres"></div></div></div>
    <div class="v-list">${open.map(x => `<div class="v-chip" role="button" tabindex="0" data-v="${x.v.id}" aria-label="${esc(vName(x.v))}: noch ${eur(x.bal)} – öffnen">${vCopyBtn(x.v)}<span class="v-amt num">${eur(x.bal)}</span><span class="v-meta ${x.v.label ? "mono" : ""}">${x.v.label ? esc(maskCode(x.v.label)) : "ohne Code"} · ${Math.round((x.v.discount || 0) * 100)} %</span>${x.v.expires ? `<span class="v-meta">${expiryChip(x.v.expires)}</span>` : ""}<span class="v-bar"><i style="width:${Math.min(100, x.bal / (x.v.start || x.bal) * 100)}%"></i></span></div>`).join("")}
      <button type="button" class="v-chip v-add" data-vadd>${I.plus}<span>Hinzufügen</span></button></div>
    ${empty.length ? `<details class="v-more"><summary>Aufgebraucht (${empty.length})</summary><div class="v-list" style="margin-top:8px">${empty.map(x => `<button type="button" class="v-chip done" data-v="${x.v.id}"><span class="v-amt num">${eur(x.v.start)}</span><span class="v-meta">${x.v.label ? esc(maskCode(x.v.label)) : "ohne Code"} · aufgebraucht</span></button>`).join("")}</div></details>` : ""}`;
  $$("[data-vadd]", root).forEach(b => b.onclick = () => voucherAddDialog(done));
  $$("[data-v]", root).forEach(b => { b.onclick = () => voucherEditDialog(vouchers().find(v => v.id === b.dataset.v), done); b.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } }; });
  bindVCopy(root);
  const tr = $("#v-try", root);
  tr?.addEventListener("input", () => { const B = parseNum(tr.value), R = okNum(B) ? rankVouchers(B) : [], best = R[0];
    $("#v-tryres", root).innerHTML = best ? `<b>${esc(vName(best.v))}</b> ${vCopyBtn(best.v)} (noch ${eur(best.bal)}) – ${voucherWhy(best, R)}` : tr.value.trim() ? "Kein Gutschein mit Guthaben." : ""; bindVCopy($("#v-tryres", root)); });
}
/* ================= Health check: things that are probably not right ================= */
function healthIssues() {
  const out = [], add = (sev, icon, title, detail, label, run) => out.push({sev, icon, title, detail, label, run});
  const nav = h => () => { dlg.open && dlg.close(); location.hash = "#" + h; };
  const L = latest(), today = todayISO();
  if (L) { const d = -daysUntil(L.date); if (d > 35) add("warn", I.calendar, `Letzte Bewertung vor ${d} Tagen`, "Höchste Zeit für einen Monatsabschluss – sonst stimmen Verlauf und Rückblick nicht.", "Neue Bewertung", nav("bewertung")); }
  lockList().filter(x => !x.done && lockState(x).st === "end").forEach(x => add("warn", x.kind === "bonus" ? I.gift : I.unlock, `${x.name}: Frist vorbei`, x.kind === "bonus" ? "Hast du den Bonus bekommen? Dann abhaken und als Einkommen buchen." : "Ist jetzt frei verfügbar – abhaken, wenn erledigt.", "Ansehen", nav("planung")));
  const live = DB.accounts.filter(a => !a.archived && isLive(a));
  const noCost = live.flatMap(a => a.holdings.filter(h => ["stock", "crypto", "metal"].includes(h.type) && !h.cost && +h.qty > 0).map(h => h.name || h.symbol));
  if (noCost.length) add("info", I.coins, `${noCost.length} Position${noCost.length === 1 ? "" : "en"} ohne Einstand`, `Ohne Kaufpreis fehlt der Gewinn/Verlust: ${noCost.slice(0, 4).join(", ")}${noCost.length > 4 ? " …" : ""}`, "Zu Vermögen", nav("konten"));
  const dups = []; live.forEach(a => { const seen = {}; a.holdings.forEach(h => { const k = hKey(h); if (seen[k]) dups.push(`${h.name || h.symbol} (${a.provider || a.name})`); seen[k] = 1; }); });
  if (dups.length) add("warn", I.copy, `${dups.length} doppelte Position${dups.length === 1 ? "" : "en"}`, `Zählen sonst doppelt: ${dups.slice(0, 3).join(", ")}`, "Zu Vermögen", nav("konten"));
  const nq = Object.keys(QERR).length; if (nq) add("warn", I.trendingDown, `${nq} Position${nq === 1 ? "" : "en"} ohne Kurs`, "Für diese Positionen wurde kein Live-Kurs gefunden.", "Ansehen", () => { dlg.open && dlg.close(); issuesDialog(); });
  const S = DB.snapshots.slice(-4);
  if (S.length === 4) { const same = DB.accounts.filter(a => !a.archived && !isLive(a) && S.every(s => s.values[a.id] != null && Math.abs(s.values[a.id] - S[0].values[a.id]) < .005) && Math.abs(S[0].values[a.id]) >= 1);
    if (same.length) add("info", I.clock, `${same.length} ${same.length === 1 ? "Konto" : "Konten"} seit 4 Bewertungen unverändert`, `Noch aktuell? ${same.slice(0, 4).map(a => a.provider || a.name).join(", ")}`, "Neue Bewertung", nav("bewertung")); }
  const old = openDebts().map(d => ({...d, oldest: d.items.reduce((m, x) => x.o.date < m ? x.o.date : m, "9999")})).filter(d => -daysUntil(d.oldest) > 14);
  if (old.length) add("warn", I.users, `${old.length} Kolleg${old.length === 1 ? "e" : "en"} seit über 2 Wochen offen`, old.map(d => `${d.code} ${eur(d.sum)}`).join(" · "), "Zu Lieferando", nav("lieferando"));
  if (openDebts().length && !myBank()) add("info", I.landmark, "Bankverbindung für QR-Codes fehlt", "Dann können Kollegen per QR-Code überweisen.", "Hinterlegen", () => bankDialog());
  const exp = [...giftcards().filter(giftActive).map(g => ({n: g.shop, a: +g.amount, x: g.expires})), ...vouchers().map(v => ({n: "Lieferando", a: vBal(v), x: v.expires})).filter(v => v.a > .004)].filter(g => g.x);
  const soon = exp.filter(g => daysUntil(g.x) >= 0 && daysUntil(g.x) <= 30), gone = [...exp, ...giftcards().filter(g => !g.redeemed && +g.amount > .004 && g.expires).map(g => ({n: g.shop, a: +g.amount, x: g.expires}))].filter((g, i, A) => daysUntil(g.x) < 0 && A.findIndex(y => y.n === g.n && y.x === g.x && y.a === g.a) === i);
  if (soon.length) add("warn", I.hourglass, `${soon.length} Gutschein${soon.length === 1 ? "" : "e"} läuft bald ab`, soon.map(g => `${g.n} ${eur(g.a)} (${daysUntil(g.x)} T.)`).join(" · "), "Zu Gutscheinen", nav("gutscheine"));
  if (gone.length) add("info", I.trash, `${gone.length} abgelaufene${gone.length === 1 ? "r" : ""} Gutschein${gone.length === 1 ? "" : "e"} mit Restwert`, gone.map(g => `${g.n} ${eur(g.a)}`).join(" · ") + " – vielleicht lässt der Shop noch mit sich reden.", "Zu Gutscheinen", nav("gutscheine"));
  if (backupDue()) add("warn", I.database, "Kein aktuelles Backup", "Deine Daten liegen nur auf diesem Gerät. Sync einrichten oder ein Backup laden.", "Zu Daten", nav("daten"));
  return out.sort((a, b) => (a.sev === "warn" ? 0 : 1) - (b.sev === "warn" ? 0 : 1));
}
function drawHealth(el, inDialog) {
  const L = healthIssues();
  el.innerHTML = !L.length ? `<div class="hc-ok">${I.okCircle} <span><b>Alles in Ordnung.</b> Nichts gefunden, was Aufmerksamkeit braucht.</span></div>`
    : `<div class="hc-list">${L.map((x, i) => `<div class="hc ${x.sev}"><span class="hc-i">${x.icon}</span><span class="hc-t"><b>${esc(x.title)}</b><small>${esc(x.detail)}</small></span><button class="btn sm" type="button" data-hc="${i}">${esc(x.label)}</button></div>`).join("")}</div>`;
  $$("[data-hc]", el).forEach(b => b.onclick = () => L[+b.dataset.hc].run());
}
function healthDialog() {
  openDlg(`<div class="dlg-h"><h2>Gesundheitscheck</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div><div class="dlg-b" id="hc-dlg"></div>`);
  drawHealth($("#hc-dlg", dlg), true);
}
/* ================= Restore points: copies of all data before risky steps (and once a day), kept on this device ================= */
const RP = {
  max: 20,
  db() { return this._db ||= new Promise((res, rej) => { const r = indexedDB.open("tracky-restore", 1); r.onupgradeneeded = () => r.result.createObjectStore("points", {keyPath: "id"}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async tx(mode, fn) { const db = await this.db(); return new Promise((res, rej) => { const t = db.transaction("points", mode), st = t.objectStore("points"), out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); },
  async list() { try { const all = await this.tx("readonly", st => st.getAll()); return (all || []).sort((a, b) => b.at.localeCompare(a.at)); } catch { return []; } },
  /** Takes the copy right away (synchronously), stores it in the background. */
  save(reason) {
    if (!DB || !window.indexedDB) return Promise.resolve(null);
    const json = JSON.stringify(DB), at = new Date().toISOString(), p = {id: "rp" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at, reason, size: json.length, json};
    return (async () => { try {
      const all = await this.list();
      if (all[0] && all[0].json === json) return all[0];                 // nothing changed since the last point
      await this.tx("readwrite", st => { st.put(p); all.slice(this.max - 1).forEach(x => st.delete(x.id)); });
      return p;
    } catch { return null; } })();
  },
  async restore(id) {
    const p = (await this.list()).find(x => x.id === id); if (!p) return false;
    const before = await this.save("Vor dem Zurückholen");
    DB = JSON.parse(p.json); migrate(); TOT_CACHE = new WeakMap(); save(true); go(true);
    toast(`Stand vom ${fmtDate(isoD(new Date(p.at)))} zurückgeholt`, {undo: before ? () => this.restore(before.id) : undefined});
    return true;
  },
  async daily() { const all = await this.list(); if (!all.some(x => x.at.slice(0, 10) === todayISO())) await this.save("Tägliche Sicherung"); },
};
async function drawRestorePoints(el) {
  const L = await RP.list(); if (!el.isConnected) return;
  const fmt = iso => `${fmtDay(isoD(new Date(iso))).replace(/^[hg]/, c => c.toUpperCase())}, ${new Date(iso).toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"})}`;
  el.innerHTML = !L.length ? '<p class="sub" style="margin:0">Noch keine Wiederherstellungspunkte – der erste entsteht heute automatisch.</p>'
    : `<div class="rp-list">${L.map(x => `<div class="plat-row" style="cursor:default"><span class="nm"><b>${esc(fmt(x.at))}</b><small>${esc(x.reason)} · ${(x.size / 1024).toLocaleString(LOCALE, {maximumFractionDigits: 0})} KB</small></span>
      <span class="inl" style="gap:6px"><button class="btn sm" type="button" data-rpdl="${x.id}" title="Als Datei sichern" aria-label="Als Datei sichern">${I.download}</button><button class="btn sm" type="button" data-rp="${x.id}">Zurückholen</button></span></div>`).join("")}</div>`;
  $$("[data-rp]", el).forEach(b => b.onclick = () => {
    const x = L.find(y => y.id === b.dataset.rp);
    openDlg(`<div class="dlg-h"><h2>Stand zurückholen?</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><p style="margin:0">Alle Daten werden auf den Stand vom <b>${esc(fmt(x.at))}</b> gesetzt (${esc(x.reason)}). Dein jetziger Stand wird vorher selbst als Wiederherstellungspunkt gesichert – du kannst also jederzeit zurück.</p></div>
      <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" id="rp-go">Zurückholen</button></div></div>`);
    $("#rp-go", dlg).onclick = async () => { dlg.close(); await RP.restore(x.id); };
  });
  $$("[data-rpdl]", el).forEach(b => b.onclick = () => { const x = L.find(y => y.id === b.dataset.rpdl); download(`tracky-${x.at.slice(0, 16).replace(/[:T]/g, "-")}.json`, x.json, "application/json"); });
}
/* ================= View: Gutscheine (gift cards: digital or physical) ================= */
const GIFT_SHOPS = {"amazon": "amazon.de", "ikea": "ikea.com", "zalando": "zalando.at", "media markt": "mediamarkt.at", "mediamarkt": "mediamarkt.at", "saturn": "saturn.de", "h&m": "hm.com", "thalia": "thalia.at",
  "douglas": "douglas.at", "spotify": "spotify.com", "apple": "apple.com", "itunes": "apple.com", "google play": "play.google.com", "steam": "steampowered.com", "netflix": "netflix.com", "playstation": "playstation.com",
  "xbox": "xbox.com", "nintendo": "nintendo.com", "wolt": "wolt.com", "foodora": "foodora.at", "mjam": "foodora.at", "billa": "billa.at", "spar": "spar.at", "hofer": "hofer.at", "rewe": "rewe.de", "dm": "dm.at",
  "bipa": "bipa.at", "müller": "mueller.at", "xxxlutz": "xxxlutz.at", "decathlon": "decathlon.at", "about you": "aboutyou.at", "booking": "booking.com", "airbnb": "airbnb.com", "eventim": "eventim.de",
  "oeticket": "oeticket.com", "cineplexx": "cineplexx.at", "starbucks": "starbucks.at", "zara": "zara.com", "nike": "nike.com", "adidas": "adidas.at", "intersport": "intersport.at", "hervis": "hervis.at",
  "otto": "otto.de", "ebay": "ebay.at", "lieferando": "lieferando.at", "uber": "uber.com", "bahn": "bahn.de", "öbb": "oebb.at", "obb": "oebb.at", "lego": "lego.com", "flaschenpost": "flaschenpost.de",
  "on running": "on.com", "on": "on.com", "jysk": "jysk.at", "interspar": "spar.at", "eurospar": "spar.at", "donauzentrum": "donauzentrum.at", "donau zentrum": "donauzentrum.at", "westfield": "donauzentrum.at", "shopping city süd": "scs.at", "scs": "scs.at",
  "humanic": "humanic.net", "deichmann": "deichmann.com", "c&a": "c-and-a.com", "peek & cloppenburg": "peek-cloppenburg.at", "libro": "libro.at", "morawa": "morawa.at", "kika": "kika.at", "leiner": "leiner.at",
  "hornbach": "hornbach.at", "obi": "obi.at", "bauhaus": "bauhaus.at", "tchibo": "tchibo.at", "lush": "lush.com", "sephora": "sephora.at", "rituals": "rituals.com", "mcdonald": "mcdonalds.at", "starbucks": "starbucks.at", "burger king": "burgerking.at", "kfc": "kfc.at", "subway": "subway.com", "nordsee": "nordsee.com", "vapiano": "vapiano.com"};
const giftDomain = g => g.domain || GIFT_SHOPS[byLongest(GIFT_SHOPS).find(k => hasWord(g.shop, k))] || guessDomain(g.shop || "") || "";
const giftcards = () => DB.giftcards || (DB.giftcards = []);
const giftActive = g => !g.redeemed && (+g.amount || 0) > .004 && !(g.expires && daysUntil(g.expires) < 0);
/** Code field that grows with its content, so even a long code is readable to the last character. */
const codeField = (id, val, ph) => `<textarea class="input mono code-in" id="${id}" rows="1" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${ph}">${esc(val || "")}</textarea>`;
function growCode(t) {
  const fit = () => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; };
  t.addEventListener("input", fit); t.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); t.form?.requestSubmit(); } }); fit();
}
const codeVal = t => t.value.replace(/\s*\n\s*/g, " ").trim();
/** Masked secret with eye (shows it for 30 s) and copy (works without showing it). */
const secretRow = (label, kind, id) => `<div class="gc-sec"><span class="gc-sl">${label}</span><span class="gc-code mono" data-sec="${kind}:${id}">${esc(secretMask(kind + ":" + id))}</span>
  <button type="button" class="gc-b" data-reveal="${kind}:${id}" aria-label="${label} einblenden" title="Einblenden">${I.eye}</button><button type="button" class="gc-b" data-cp="${kind}:${id}" aria-label="${label} kopieren" title="Kopieren">${I.copy}</button></div>`;
function secretOf(key) {
  const [kind, id] = key.split(":"), g = kind === "lf" ? vouchers().find(v => v.id === id) : giftcards().find(x => x.id === id.replace(/^pin-/, ""));
  return kind === "lf" ? g?.label : id.startsWith("pin-") ? g?.pin : g?.code;
}
/** What is shown while hidden: ends of the code; a PIN stays fully hidden. */
const secretMask = key => /^gc:pin-/.test(key) ? "••••••••" : maskCode(secretOf(key)) || "••••••••";
function bindSecrets(root) {
  $$("[data-reveal]", root).forEach(b => b.onclick = e => { e.stopPropagation();
    const el = $(`[data-sec="${b.dataset.reveal}"]`, root), on = el.classList.toggle("shown");
    el.textContent = on ? secretOf(b.dataset.reveal) || "–" : secretMask(b.dataset.reveal); morphEye(b, on, !on); b.setAttribute("aria-label", on ? "Ausblenden" : "Einblenden");
    clearTimeout(el._t); if (on) el._t = setTimeout(() => { if (el.isConnected && el.classList.contains("shown")) b.click(); }, 30000); });
  $$("[data-cp]", root).forEach(b => b.onclick = e => { e.stopPropagation(); const v = secretOf(b.dataset.cp); if (!v) return;
    copyText(v, null).then(ok => { if (!ok) return; copied(b); toast(/^gc:pin-/.test(b.dataset.cp) ? "PIN kopiert" : "Code kopiert"); }); });
}
function giftDialog(g, done) {
  const isNew = !g, x = g ? {...g} : {kind: "digital"};
  const shops = [...new Set([...giftcards().map(z => z.shop).filter(Boolean), "Amazon", "IKEA", "Zalando", "MediaMarkt", "Thalia", "Douglas", "Spotify", "Apple", "Wolt", "dm", "Decathlon"])];
  openDlg(`<form id="gf"><div class="dlg-h"><h2 class="inl">${I.gift}${isNew ? "Gutschein hinzufügen" : "Gutschein bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="row2"><div class="field"><label for="g-s">Shop</label><input class="input" id="g-s" value="${esc(x.shop || "")}" list="g-sl" placeholder="z. B. Amazon" required autocomplete="off"><datalist id="g-sl">${shops.map(z => `<option value="${esc(z)}">`).join("")}</datalist></div>
        <div class="field"><span class="lbl">Art</span><div class="seg" id="g-k"><button type="button" data-v="digital">Digital</button><button type="button" data-v="physisch">Physisch</button></div></div></div>
      <div class="row2"><div class="field"><label for="g-a">Betrag / Restwert</label><input class="input n" id="g-a" inputmode="decimal" value="${x.amount != null ? fmtN.format(x.amount) : ""}" placeholder="0,00" required></div>
        <div class="field"><label for="g-x">Gültig bis</label><input class="input" type="date" id="g-x" value="${esc(x.expires || "")}"></div></div>
      <div class="field"><label for="g-c">Gutscheincode</label><div class="inl" style="gap:6px">${codeField("g-c", x.code, "optional")}${x.code ? `<button type="button" class="gc-b" data-cp="gc:${esc(x.id)}" aria-label="Code kopieren" title="Kopieren">${I.copy}</button>` : ""}</div></div>
      <div class="field"><label for="g-p">PIN (optional)</label><div class="inl" style="gap:6px"><input class="input mono" id="g-p" type="${isNew ? "text" : "password"}" value="${esc(x.pin || "")}" autocomplete="off" spellcheck="false" inputmode="numeric" style="flex:1"><button type="button" class="gc-b" data-eye="g-p" aria-label="PIN einblenden">${I.eye}</button></div></div>
      <div class="field"><label for="g-n">Notiz</label><input class="input" id="g-n" value="${esc(x.note || "")}" placeholder="z. B. Geburtstag von Oma, liegt in der Schublade"></div>
      ${!isNew ? `<label class="check"><input type="checkbox" role="switch" class="sw" id="g-r" ${x.redeemed ? "checked" : ""}> Komplett eingelöst</label>` : ""}
      <div class="hint" id="g-msg" aria-live="polite"></div></div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Entfernen</button>' : ""}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  growCode($("#g-c", dlg)); bindSecrets(dlg);
  let kind = x.kind || "digital";
  const paint = () => $$("#g-k button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === kind));
  $$("#g-k button", dlg).forEach(b => b.onclick = () => { kind = b.dataset.v; paint(); }); paint();
  $$("[data-eye]", dlg).forEach(b => b.onclick = () => { const i = $("#" + b.dataset.eye, dlg), on = i.type === "password"; i.type = on ? "text" : "password"; morphEye(b, on, !on); });
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(giftcards(), g, `${g.shop} entfernt`, done); done(); });
  $("#gf", dlg).onsubmit = e => {
    e.preventDefault();
    const a = parseNum($("#g-a", dlg).value), shop = $("#g-s", dlg).value.trim();
    if (!shop || !okNum(a) || a < 0) { $("#g-msg", dlg).innerHTML = '<span class="neg">Bitte Shop und Betrag angeben.</span>'; return; }
    const rec = {shop, kind, amount: round2(a), code: codeVal($("#g-c", dlg)), pin: $("#g-p", dlg).value.trim(), expires: $("#g-x", dlg).value || "", note: $("#g-n", dlg).value.trim(), redeemed: !!$("#g-r", dlg)?.checked};
    if (isNew) giftcards().push({id: "g" + uid(), added: todayISO(), ...rec}); else Object.assign(g, rec);
    save(true); dlg.close(); toast(isNew ? `${shop}-Gutschein gespeichert` : "Gutschein gespeichert"); done();
  };
  $("#g-s", dlg).focus();
}
let gcFilter = "alle", gcSort = "ablauf";
VIEWS.gutscheine = v => {
  v.innerHTML = `<div class="head"><div><h1>Gutscheine</h1><p>Alle Gutscheine an einem Ort – digital oder physisch, mit Restwert und Ablaufdatum. Von Codes siehst du nur Anfang und Ende. Das Auge oder ein Tipp auf den Gutschein zeigt den ganzen Code.</p></div>
      <div class="actions"><button class="btn primary" type="button" id="gc-add">${I.plus} Gutschein</button></div></div>
    <section class="kpis" id="gc-kpis"></section>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="seg" id="gc-f"><button type="button" data-v="alle">Alle</button><button type="button" data-v="digital">Digital</button><button type="button" data-v="physisch">Physisch</button><button type="button" data-v="lieferando">Lieferando</button></div>
      <div class="seg" id="gc-s"><button type="button" data-v="ablauf">Nach Ablauf</button><button type="button" data-v="betrag">Nach Betrag</button></div></div>
    <section id="gc-list"></section>`;
  const render = () => {
    $$("#gc-f button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === gcFilter)); $$("#gc-s button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === gcSort));
    const lf = vouchers().map(x => ({lf: true, id: x.id, shop: "Lieferando", kind: "digital", amount: vBal(x), expires: x.expires || "", hasCode: !!x.label, v: x, discount: x.discount})).map(x => ({...x, active: x.amount > .004 && !(x.expires && daysUntil(x.expires) < 0)}));
    const gc = giftcards().map(g => ({...g, hasCode: !!g.code, active: giftActive(g)}));
    const all = [...gc, ...lf], act = all.filter(x => x.active), sum = act.reduce((t, x) => t + (+x.amount || 0), 0);
    const soon = act.filter(x => x.expires && daysUntil(x.expires) <= 30), soonV = soon.reduce((t, x) => t + (+x.amount || 0), 0), expired = all.filter(x => !x.active && x.expires && daysUntil(x.expires) < 0 && (+x.amount || 0) > .004);
    $("#gc-kpis").innerHTML = kpi("Gesamtwert", eur(sum), `<span class="muted">${act.length} Gutschein${act.length === 1 ? "" : "e"}</span>`, I.gift) +
      kpi("Läuft bald ab", soon.length ? eur(soonV) : "–", soon.length ? `<span class="neg">${soon.length} in den nächsten 30 Tagen</span>` : '<span class="muted">nichts in den nächsten 30 Tagen</span>', I.calendarDays || I.calendar) +
      kpi("Digital / physisch", `${act.filter(x => x.kind !== "physisch").length} / ${act.filter(x => x.kind === "physisch").length}`, '<span class="muted">aktive Gutscheine</span>', I.wallet) +
      kpi("Verfallen", expired.length ? eur(expired.reduce((t, x) => t + (+x.amount || 0), 0)) : "–", expired.length ? `<span class="neg">${expired.length} abgelaufen mit Restwert</span>` : '<span class="muted">nichts verfallen</span>', I.history);
    const shown = act.filter(x => gcFilter === "alle" || (gcFilter === "lieferando" ? x.lf : !x.lf && x.kind === gcFilter))
      .sort((a, b) => gcSort === "betrag" ? b.amount - a.amount : (a.expires || "9999") .localeCompare(b.expires || "9999") || b.amount - a.amount);
    const card = x => { const d = x.lf ? "lieferando.at" : giftDomain(x), key = (x.lf ? "lf:" : "gc:") + x.id;
      return `<div class="gc ${x.kind === "physisch" ? "phys" : ""} ${x.lf ? "lf" : ""}" data-gc="${key}" role="button" tabindex="0" aria-label="${esc(x.shop)} ${eur(x.amount)} – bearbeiten">
        <div class="gc-top">${logoBox(d ? favicon(d) : "", x.shop, "lg")}<span class="gc-shop"><b>${esc(x.shop)}</b><small>${x.kind === "physisch" ? "Physisch" : "Digital"}${x.lf ? ` · ${Math.round((x.discount || 0) * 100)} % Rabatt` : ""}</small></span>${expiryChip(x.expires)}</div>
        <div class="gc-amt num">${eur(x.amount)}</div>
        ${x.hasCode ? secretRow("Code", x.lf ? "lf" : "gc", x.id) : '<div class="gc-sec muted" style="font-size:12.5px">ohne Code</div>'}
        ${!x.lf && x.pin ? secretRow("PIN", "gc", "pin-" + x.id) : ""}
        ${!x.lf && x.note ? `<div class="gc-note">${esc(x.note)}</div>` : ""}</div>`; };
    const old = all.filter(x => !x.active);
    $("#gc-list").innerHTML = (shown.length ? `<div class="gc-grid">${shown.map(card).join("")}</div>` : emptyAnim("emptybox", gcFilter === "alle" ? "Noch keine Gutscheine. Leg mit „Gutschein“ den ersten an." : "Hier ist gerade nichts.", 110)) +
      (old.length ? `<details class="v-more"><summary>Eingelöst & abgelaufen (${old.length})</summary><div class="gc-grid" style="margin-top:10px">${old.map(card).join("")}</div></details>` : "");
    playEmpties($("#gc-list"));
    bindSecrets($("#gc-list"));
    $$("[data-gc]", v).forEach(el => { const open = () => { const [k, id] = el.dataset.gc.split(":"); k === "lf" ? voucherEditDialog(vouchers().find(x => x.id === id), render) : giftDialog(giftcards().find(x => x.id === id), render); };
      el.onclick = open; el.onkeydown = e => { if (e.target === el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); } }; });
  };
  $$("#gc-f button").forEach(b => b.onclick = () => { gcFilter = b.dataset.v; render(); });
  $$("#gc-s button").forEach(b => b.onclick = () => { gcSort = b.dataset.v; render(); });
  $("#gc-add").onclick = () => giftDialog(null, render);
  render();
};
/* ================= View: Gratis – free stuff (coffee, food, samples …): counts nowhere, just nice to see ================= */
const freebies = () => DB.freebies || (DB.freebies = []);
const FREE_SHOPS = ["Starbucks", "McDonald's", "Burger King", "KFC", "dm", "BILLA", "SPAR", "Lidl", "Hofer", "IKEA"];
/** Frequent shop + item + value combinations, most used first – one tap books them again. */
function freeCombos(n = 6) {
  const by = new Map();
  freebies().forEach(f => { const k = `${f.shop.toLowerCase()}|${(f.item || "").toLowerCase()}|${f.value}`; const r = by.get(k) || {shop: f.shop, item: f.item || "", value: +f.value || 0, n: 0, last: ""}; r.n++; if (f.date > r.last) r.last = f.date; by.set(k, r); });
  return [...by.values()].sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).slice(0, n);
}
const freeLogo = (shop, size = "sm") => { const d = giftDomain({shop}); return logoBox(d ? favicon(d) : "", shop || "?", size); };
function freeAdd(rec, done, quiet) {
  const f = {id: "f" + uid(), date: todayISO(), note: "", ...rec, value: round2(+rec.value || 0)};
  freebies().push(f); save(true); haptic(); done();
  if (!quiet) toast(`Gratis eingetragen · ${f.shop}${f.item ? " – " + f.item : ""}${f.value ? " · " + eur(f.value) : ""}`, {undo: () => { DB.freebies = freebies().filter(x => x !== f); save(true); done(); }});
  return f;
}
function freeDialog(f, done, pre = {}) {
  const isNew = !f, x = f ? {...f} : {date: todayISO(), ...pre};
  const known = [...new Set([...freebies().slice().reverse().map(z => z.shop), ...FREE_SHOPS])].slice(0, 10);
  const items = [...new Set(freebies().slice().reverse().map(z => z.item).filter(Boolean))];
  openDlg(`<form id="ff"><div class="dlg-h"><h2 class="inl">${I.sparkles}${isNew ? "Gratis bekommen" : "Eintrag bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="field"><label for="f-s">Wo?</label><input class="input" id="f-s" value="${esc(x.shop || "")}" placeholder="z. B. Starbucks" autocomplete="off" required>
        <div class="actions" style="margin-top:4px">${known.map(s => `<button type="button" class="btn sm src-chip" data-fs="${esc(s)}" aria-pressed="${s === x.shop}">${freeLogo(s)}${esc(s)}</button>`).join("")}</div></div>
      <div class="field"><label for="f-i">Was?</label><input class="input" id="f-i" value="${esc(x.item || "")}" list="f-il" placeholder="z. B. Kaffee, Burger, Probe" autocomplete="off"><datalist id="f-il">${items.map(z => `<option value="${esc(z)}">`).join("")}</datalist></div>
      <div class="row2"><div class="field"><label for="f-v">Wert</label><input class="input n" id="f-v" inputmode="decimal" value="${x.value != null && x.value !== "" ? fmtN.format(x.value) : ""}" placeholder="0,00"><span class="hint" id="f-last"></span></div>
        <div class="field"><label for="f-d">Datum</label><input class="input" type="date" id="f-d" value="${esc(x.date || todayISO())}" required></div></div>
      <div class="field"><label for="f-n">Notiz (optional)</label><input class="input" id="f-n" value="${esc(x.note || "")}" placeholder="z. B. App-Prämie, Geburtstag"></div>
      <p class="hint" style="margin:0">Zählt nicht zum Vermögen und nicht zum Einkommen – nur für deinen Überblick.</p>
    </div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Löschen</button>' : '<button class="btn" type="button" id="f-next">Speichern & nächster</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const S = $("#f-s", dlg), It = $("#f-i", dlg), V = $("#f-v", dlg);
  const last = () => { const s = S.value.trim().toLowerCase(), i = It.value.trim().toLowerCase(); return s ? freebies().filter(z => z.shop.toLowerCase() === s && (!i || (z.item || "").toLowerCase() === i)).sort((a, b) => b.date.localeCompare(a.date))[0] : null; };
  const sync = () => { $$("[data-fs]", dlg).forEach(c => c.setAttribute("aria-pressed", c.dataset.fs === S.value.trim()));
    const l = last(); $("#f-last", dlg).textContent = l ? `Zuletzt ${l.item ? l.item + " · " : ""}${eur(l.value)} am ${fmtDate(l.date)}` : "";
    if (isNew && l && (!V.value.trim() || V.dataset.auto)) { V.value = fmtN.format(l.value); V.dataset.auto = "1"; if (!It.value.trim() && l.item) { It.value = l.item; } } };
  V.addEventListener("input", () => delete V.dataset.auto);
  $$("[data-fs]", dlg).forEach(c => c.onclick = () => { S.value = c.dataset.fs; sync(); (It.value ? V : It).focus(); });
  S.addEventListener("input", sync); It.addEventListener("change", sync); sync();
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(freebies(), f, "Eintrag gelöscht", done); done(); });
  const commit = keep => {
    const shop = S.value.trim(), v = V.value.trim() ? parseNum(V.value) : 0, d = $("#f-d", dlg).value;
    if (!shop) { S.setAttribute("aria-invalid", "true"); S.focus(); return; }
    if (!okNum(v) || v < 0) { V.setAttribute("aria-invalid", "true"); V.focus(); return; }
    const rec = {shop, item: It.value.trim(), value: round2(v), date: d || todayISO(), note: $("#f-n", dlg).value.trim()};
    if (isNew) freeAdd(rec, done, true); else { Object.assign(f, rec); save(true); done(); }
    toast(`${isNew ? "Gratis eingetragen" : "Gespeichert"} · ${shop}${rec.value ? " · " + eur(rec.value) : ""}`);
    if (keep) { It.value = ""; V.value = ""; $("#f-n", dlg).value = ""; sync(); S.focus(); S.select(); } else dlg.close();
  };
  $("#ff", dlg).onsubmit = e => { e.preventDefault(); commit(false); };
  $("#f-next", dlg)?.addEventListener("click", () => commit(true));
  (S.value ? It : S).focus();
}
/* ================= Ausgaben: what everyday life costs. Counts only here, never changes wealth or income =================
   DB.spends = [{id, date, amount, cat, note}] · DB.spendRec = [{id, amount, cat, note, day, every: 1|3|12 months, from: "YYYY-MM", to: "YYYY-MM"|null}]
   Recurring costs and your own share of Lieferando orders are worked out, not stored – so nothing is ever booked twice. */
const spends = () => DB.spends || (DB.spends = []);
const spendRec = () => DB.spendRec || (DB.spendRec = []);
const SPEND_CATS = [
  ["markt", "Supermarkt", I.cart, "billa spar hofer lidl penny mpreis interspar unimarkt nah&frisch bäcker anker ströck felber mann merkur denns spargourmet eurospar rewe edeka aldi supermarkt lebensmittel einkauf"],
  ["bestellen", "Essen bestellen", I.bag, "lieferando foodora wolt mjam ubereats domino lieferservice"],
  ["gehen", "Fortgehen", I.utensils, "fortgehen bar club pub lokal bier cocktail mcdonald burger kfc subway starbucks restaurant cafe kaffee gasthaus pizzeria kebab kebap mittagessen vapiano swing nordsee leberkas imbiss kantine heuriger"],
  ["mobil", "Unterwegs", I.car, "omv shell bp eni jet turmöl tanken tankstelle öbb wiener linien uber bolt taxi parken parkgarage asfinag ticket lime tier westbahn öffis"],
  ["shopping", "Online-Shopping", I.pack, "amazon zalando h&m zara mediamarkt saturn c&a about you decathlon apple store temu shein ebay etsy kleidung schuhe refurbed willhaben"],
  ["versich", "Versicherung", I.shield, "versicherung uniqa generali allianz wüstenrot donau zürich helvetia merkur-versicherung ergo haftpflicht"],
  ["wohnen", "Wohnen", I.house, "miete strom gas energie heizung ikea obi hornbach bauhaus möbel haushalt jysk xxxlutz mömax"],
  ["drogerie", "Drogerie & Arzt", I.heart, "dm bipa müller apotheke arzt zahnarzt friseur drogerie marionnaud douglas"],
  ["abos", "Abos & Verträge", I.repeat, "netflix spotify disney icloud apple.com google youtube a1 magenta drei hot handy internet abo sky dazn chatgpt claude"],
  ["freizeit", "Freizeit & Sport", I.sparkles, "kino myclubs fitinn john harris therme konzert steam playstation nintendo fitness cineplexx schwimmbad"],
  ["reisen", "Reisen", I.globe, "booking airbnb hotel ryanair austrian lufthansa flug flixbus hostel urlaub"],
  ["sonst", "Sonstiges", I.coins, "bankomat bargeld geschenk blumen spende"]];
const spCat = k => SPEND_CATS.find(c => c[0] === k) || SPEND_CATS.at(-1);
const lastDay = m => +monthEnd(m).slice(8);
/** Everything spent up to today, newest first: own entries, recurring costs, own part of Lieferando orders. */
function spendItems(today = todayISO()) {
  const out = spends().map(x => ({...x, src: "s", ref: x})), cur = today.slice(0, 7);
  spendRec().forEach(r => { for (let m = r.from, i = 0; m <= (r.to && r.to < cur ? r.to : cur) && i < 600; m = shiftMonth(m, r.every || 1), i++) {
    const date = `${m}-${String(Math.min(r.day, lastDay(m))).padStart(2, "0")}`; if (date <= today) out.push({id: r.id + m, date, amount: r.amount, cat: r.cat, note: r.note, src: "r", ref: r}); } });
  DB.income.orders.forEach(o => { const a = round2(orderCalc(o).myShare || 0); if (a > 0 && o.date) out.push({id: "o" + o.id, date: o.date, amount: a, cat: "bestellen", note: o.restaurant || "Lieferando", src: "o", ref: o}); });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
/** Yearly and quarterly costs spread over the months. */
const recMonthly = () => { const c = todayISO().slice(0, 7); return spendRec().filter(r => !r.to || r.to >= c).reduce((t, r) => t + r.amount / (r.every || 1), 0); };
/** The category for a shop: what you chose last time, else a well-known name, else null. */
function guessCat(note) {
  const n = norm(note).trim(); if (!n) return null;
  const mine = spends().filter(x => norm(x.note) === n).sort((a, b) => b.date.localeCompare(a.date))[0]; if (mine) return mine.cat;
  const near = spends().filter(x => x.note && (n.startsWith(norm(x.note) + " "))).sort((a, b) => b.date.localeCompare(a.date))[0]; if (near) return near.cat;
  const byName = SPEND_CATS.find(c => norm(c[1]) === n); if (byName) return byName[0];
  const w = n.split(/[^a-z0-9&.]+/).filter(Boolean);
  return SPEND_CATS.find(c => norm(c[3]).split(" ").some(k => w.some(x => x === k || (k.length > 4 && x.startsWith(k)))))?.[0] || null;
}
/** "1.234,56" · "12.5" · "-1,234.56" → number; the last separator is the decimal one unless three digits follow. */
function anyNum(t) {
  let s = String(t ?? "").replace(/[−–]/g, "-").replace(/[^\d.,-]/g, ""); if (!/\d/.test(s)) return NaN;
  const i = Math.max(s.lastIndexOf(","), s.lastIndexOf(".")), both = s.includes(",") && s.includes(".");
  if (i >= 0) s = !both && s.length - i - 1 === 3 ? s.replace(/[.,]/g, "") : s.slice(0, i).replace(/[.,]/g, "") + "." + s.slice(i + 1);
  return +s;
}
const MONTH3 = ["jan jan", "feb", "mar", "apr", "mai may", "jun", "jul", "aug", "sep", "okt oct", "nov", "dez dec"].map(x => x.split(" "));
/** Finds a date in a text: heute, gestern, 23.12., 23.12.26, 2026-12-23, 23. Dez 2026. Returns [iso or null, rest of the text]. */
function pickDate(text, today = todayISO()) {
  const iso = (y, m, d) => { const s = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; return m >= 1 && m <= 12 && d >= 1 && d <= lastDay(s.slice(0, 7)) ? s : null; };
  const year = (y, m, d) => { if (y) return +y < 100 ? 2000 + +y : +y; const t = +today.slice(0, 4), s = iso(t, m, d); return s && s > today ? t - 1 : t; };
  let r;
  const cut = (m, d) => [d, (text.slice(0, m.index) + " " + text.slice(m.index + m[0].length)).replace(/(^|\s)(um\s+)?\d{1,2}:\d{2}(:\d{2})?(\s*uhr)?/i, " ")];
  if ((r = /\b(\d{4})-(\d{2})-(\d{2})(T[\d:.Z+-]*)?/.exec(text))) { const d = iso(r[1], +r[2], +r[3]); if (d) return cut(r, d); }
  if ((r = /(?<![\d.,])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2}(?![\d,.]))?/.exec(text))) { const d = iso(year(r[3], +r[2], +r[1]), +r[2], +r[1]); if (d) return cut(r, d); }
  if ((r = /(?<![\d.,])(\d{1,2})\.\s*([a-zä]{3})[a-zä]*\.?(?:\s+(\d{4}))?/i.exec(text))) { const m = MONTH3.findIndex(x => x.includes(norm(r[2]))) + 1, d = m && iso(year(r[3], m, +r[1]), m, +r[1]); if (d) return cut(r, d); }
  for (const [w, n] of [["vorgestern", 2], ["gestern", 1], ["heute", 0]]) if ((r = new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "iu").exec(text))) return cut(r, addDays(today, -n));
  return [null, text];
}
/** One line as you would say it: "12,50 Billa", "gestern 38 Euro tanken", "12 Euro 50 Billa". */
function parseSpend(text) {
  let [date, s] = pickDate(String(text || ""));
  const N = "[-−–]?\\s?\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|[-−–]?\\s?\\d+(?:[.,]\\d{1,2})?";
  const m = /(\d+)\s*(?:euro|eur|€)\s*(?:und\s*)?(\d{2})(?:\s*cent)?(?!\d)/i.exec(s);
  const hit = m || new RegExp(`(?:€|eur|euro)\\s*(${N})(?!\\d)`, "i").exec(s) || new RegExp(`(${N})\\s*(?:€|euro|eur)(?!\\p{L})`, "iu").exec(s) || /(?<![\d\p{L}])([-−–]?\d+[.,]\d{1,2})(?!\d)/u.exec(s) || new RegExp(`(?<![\\d\\p{L}])(${N})(?![\\d\\p{L}])`, "u").exec(s);
  if (!hit) return null;
  const amount = round2(Math.abs(m ? +`${m[1]}.${m[2]}` : anyNum(hit[1])));
  if (!(amount > 0)) return null;
  const note = (s.slice(0, hit.index) + " " + s.slice(hit.index + hit[0].length)).replace(/(^|\s)(€|euro|eur)(?=\s|$)/gi, " ").replace(/[;\t|]+/g, " ").replace(/\s+/g, " ").replace(/^[\s,.:–-]*(?:(?:bei|beim|für|im|in|am)\s+)*|[\s,:–-]+$/gi, "").trim();
  return {amount, note: note ? note[0].toUpperCase() + note.slice(1, 60) : "", date: date || todayISO(), cat: guessCat(note)};
}
/** What you buy again and again: same shop. The amount is only offered when it is really always the same. */
function spendCombos(n = 6) {
  const by = new Map(), from = addDays(todayISO(), -120);
  spends().filter(x => x.date >= from).forEach(x => { const k = x.cat + "|" + norm(x.note), r = by.get(k) || {cat: x.cat, note: x.note, n: 0, last: "", am: {}}; r.n++; if (x.date > r.last) r.last = x.date; r.am[x.amount] = (r.am[x.amount] || 0) + 1; by.set(k, r); });
  return [...by.values()].map(r => { const [a, c] = Object.entries(r.am).sort((x, y) => y[1] - x[1])[0]; return {...r, amount: c > 1 && c * 2 >= r.n ? +a : null}; })
    .filter(r => r.n > 1).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).slice(0, n);
}
function spendAdd(rec, done) {
  const x = {id: "a" + uid(), date: todayISO(), note: "", ...rec, amount: round2(rec.amount), cat: rec.cat || "sonst"};
  spends().push(x); save(true); haptic(); done();
  toast(`${eur(x.amount)} · ${x.note || spCat(x.cat)[1]}${x.date === todayISO() ? "" : " · " + fmtDay(x.date)}`, {undo: () => { DB.spends = spends().filter(y => y.id !== x.id); save(true); done(); }});
  return x;
}
/** Categories you use most come first (the last 90 days decide). */
const catOrder = () => { const from = addDays(todayISO(), -90), n = {}; spends().forEach(x => { if (x.date >= from) n[x.cat] = (n[x.cat] || 0) + 1; }); return [...SPEND_CATS].sort((a, b) => (n[b[0]] || 0) - (n[a[0]] || 0)); };
/** Amount, then one tap on the category – saved. Everything else is optional. kind: "s" single, "r" recurring. */
function spendDialog(x, done, pre = {}) {
  const isRec = !!(x && x.from), isNew = !x, d = x || {date: todayISO(), note: "", cat: null, ...pre}, cur = todayISO().slice(0, 7); let cat = d.cat;
  const notes = [...new Set([...spends()].sort((a, b) => b.date.localeCompare(a.date)).map(z => z.note).filter(Boolean))].slice(0, 60);
  const rep = isRec ? String(d.every || 1) : pre.every ? String(pre.every) : "0", date = isRec ? `${cur}-${String(Math.min(d.day, lastDay(cur))).padStart(2, "0")}` : d.date;
  openDlg(`<form id="xf"><div class="dlg-h"><h2>${isNew ? (pre.every ? "Fixe Ausgabe" : "Ausgabe") : isRec ? "Fixe Ausgabe" : "Ausgabe bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="xp-top"><label class="xp-amt"><span aria-hidden="true">€</span><input id="x-a" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Betrag" value="${d.amount != null ? fmtN.format(d.amount) : ""}"></label>
        <input class="input" id="x-n" value="${esc(d.note || "")}" placeholder="Wo? (optional)" aria-label="Wo?" list="x-nl" maxlength="60" autocomplete="off"><datalist id="x-nl">${notes.map(n => `<option value="${esc(n)}">`).join("")}</datalist></div>
      <div class="xp-cats" role="group" aria-label="Kategorie">${catOrder().map(c => `<button type="button" data-xc="${c[0]}" aria-pressed="${c[0] === cat}">${c[2]}<span>${esc(c[1])}</span></button>`).join("")}</div>
      <div class="row2 xp-row"><div class="field"><label for="x-d">Datum</label><input class="input" type="date" id="x-d" value="${esc(date)}" required></div>
        <div class="field"><label for="x-r">Wiederholt sich</label><select class="input" id="x-r" ${!isNew && !isRec ? "disabled" : ""}>${[["0", "nein"], ["1", "jeden Monat"], ["3", "alle 3 Monate"], ["12", "jedes Jahr"]].filter(([k]) => !isRec || k !== "0").map(([k, l]) => `<option value="${k}" ${k === rep ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
      ${isRec && d.from < cur ? '<p class="hint" style="margin:0">Ein neuer Betrag gilt ab diesem Monat. Die Monate davor bleiben, wie sie waren.</p>' : ""}
    </div>
    <div class="dlg-f">${isNew ? '<span class="hint">Kategorie antippen speichert.</span>' : `<button class="btn danger" type="button" data-del>${isRec ? "Beenden" : "Löschen"}</button>`}<div class="r"><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const A = $("#x-a", dlg), N = $("#x-n", dlg), paint = () => $$("[data-xc]", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.xc === cat));
  let own = !!cat;
  const commit = () => {
    const amount = parseNum(A.value), D = $("#x-d", dlg).value, every = +$("#x-r", dlg).value;
    if (!okNum(amount) || amount <= 0) { A.setAttribute("aria-invalid", "true"); A.focus(); return; }
    if (!D || (!every && D > todayISO())) { $("#x-d", dlg).setAttribute("aria-invalid", "true"); $("#x-d", dlg).focus(); return; }
    const rec = {amount: round2(amount), note: N.value.trim(), cat: cat || guessCat(N.value) || "sonst"};
    dlg.close();
    if (isNew && every) { const r = {id: "r" + uid(), ...rec, day: +D.slice(8), every, from: D.slice(0, 7), to: null}; spendRec().push(r); save(true); done(); toast(`${eur(r.amount)} ${every === 1 ? "jeden Monat" : every === 3 ? "alle 3 Monate" : "jedes Jahr"} eingetragen`, {undo: () => { DB.spendRec = spendRec().filter(y => y.id !== r.id); save(true); done(); }}); return; }
    if (isNew) { spendAdd({...rec, date: D}, done); return; }
    if (isRec) {
      const day = D === date ? x.day : +D.slice(8);
      // a new price starts now; what was paid before stays. The rhythm goes on from the next due month.
      if (x.from < cur && (rec.amount !== x.amount || every !== (x.every || 1))) { let n = x.from; while (n < cur) n = shiftMonth(n, x.every || 1); const to = x.to; x.to = shiftMonth(cur, -1); spendRec().push({id: "r" + uid(), ...rec, day, every, from: n, to}); }
      else Object.assign(x, rec, {day, every});
    } else Object.assign(x, rec, {date: D});
    save(true); done(); toast("Gespeichert");
  };
  $$("[data-xc]", dlg).forEach(b => b.onclick = () => { cat = b.dataset.xc; own = true; paint(); const a = parseNum(A.value); if (isNew && okNum(a) && a > 0) commit(); else if (isNew) A.focus(); });
  N.addEventListener("input", () => { if (own) return; cat = guessCat(N.value); paint(); });
  A.addEventListener("input", () => A.removeAttribute("aria-invalid"));
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close();
    if (!isRec) { removeWithUndo(spends(), x, "Ausgabe gelöscht", done); done(); return; }
    if (x.from >= cur) { removeWithUndo(spendRec(), x, "Fixe Ausgabe gelöscht", done); done(); return; }
    const old = x.to; x.to = shiftMonth(cur, -1); save(true); done(); toast(`${x.note || spCat(x.cat)[1]} beendet – die Monate davor bleiben`, {undo: () => { x.to = old; save(true); done(); }}); });
  $("#xf", dlg).onsubmit = e => { e.preventDefault(); commit(); };
  A.focus();
}
/** Splits a CSV into rows, whatever separates the columns; quotes may contain separators and line breaks. */
function csvRows(t) {
  const first = t.split(/\r?\n/).find(l => l.trim()) || "", sep = [";", "\t", ","].map(s => [s, first.split(s).length]).sort((a, b) => b[1] - a[1])[0][0], rows = []; let row = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(c); c = ""; }
    else if (ch === "\n") { row.push(c.replace(/\r$/, "")); rows.push(row); row = []; c = ""; } else c += ch; }
  if (c || row.length) { row.push(c); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
/** Pasted lines or a bank CSV → [{date, amount, note, cat, on, why}]. Already booked ones come unticked. */
function readSpends(text) {
  const t = String(text || "").replace(/^\uFEFF/, "").trim(); if (!t) return [];
  const rows = csvRows(t), hi = rows.slice(0, 15).findIndex(r => r.length > 2 && r.some(c => /datum|date|buchungstag|valuta/i.test(c)) && r.some(c => /betrag|amount|umsatz/i.test(c)));
  let out = [];
  if (hi >= 0) {
    const H = rows[hi].map(c => norm(c).trim()), col = (...re) => { for (const r of re) { const i = H.findIndex(h => r.test(h)); if (i >= 0) return i; } return -1; };
    const cd = col(/^(buchungsdatum|buchungstag|datum|date)$/, /datum|date|buchungstag|valuta/), ca = col(/^(betrag|amount)/, /betrag|amount|umsatz/), cn = col(/merchant|empfanger|partner|payee|handler|counterparty/, /^name$/, /name|beschreibung|description|verwendungszweck|buchungstext|zahlungsreferenz|text|title/), cx = col(/verwendungszweck|beschreibung|description|buchungstext|text/), cy = col(/^(typ|type|category|art|transaktionstyp)$/), cc = col(/^(wahrung|currency)$/);
    const body = rows.slice(hi + 1).map(r => ({r, a: anyNum(r[ca]), d: pickDate(r[cd] || "")[0]})).filter(x => x.d && x.a), neg = body.some(x => x.a < 0);
    out = body.filter(x => !neg || x.a < 0).map(({r, a, d}) => { const note = ((r[cn] || "").trim() || (r[cx] || "").trim()).replace(/\s+/g, " ").slice(0, 60), kind = norm((r[cy] || "") + " " + (cy < 0 ? r[cx] || "" : ""));
      const move = /\b(buy|sell|kauf|verkauf|trade|trading|sparplan|savings|invest\w*|transfer|umbuchung|ubertrag|einzahlung|dividend\w*)\b/.test(kind), fx = cc >= 0 && r[cc] && !/^eur$/i.test(r[cc].trim());
      return {date: d, amount: round2(Math.abs(a)), note, cat: guessCat(note), on: !move && !fx, why: fx ? "andere Währung" : move ? "keine Ausgabe?" : ""}; });
  } else out = t.split(/\r?\n/).map(l => l.trim() && parseSpend(l)).filter(Boolean).map(x => ({...x, on: true, why: ""}));
  const have = {}; spendItems().filter(x => x.src !== "o").forEach(x => { const k = x.date + "|" + x.amount; have[k] = (have[k] || 0) + 1; });
  out.forEach(x => { const k = x.date + "|" + x.amount; if (have[k] > 0) { have[k]--; x.on = false; x.why = "schon eingetragen"; }
    else if (/lieferando|takeaway/i.test(x.note)) { x.on = false; x.why = "kommt schon aus Lieferando"; }
    if (x.date > todayISO()) { x.on = false; x.why = "liegt in der Zukunft"; } });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
function spendImport(done) {
  openDlg(`<div class="dlg-h"><h2>Mehrere einfügen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="field"><label for="xi-t">Eine Ausgabe pro Zeile, oder die CSV-Datei deiner Bank</label><textarea class="input" id="xi-t" rows="5" placeholder="12,50 Billa&#10;gestern 38,90 OMV&#10;23.12. 24 Kino"></textarea></div>
      <div class="actions"><button class="btn sm" type="button" id="xi-f">${I.upload} CSV-Datei</button></div>
      <div id="xi-o"></div>
      <details class="xp-help"><summary>Apple Pay automatisch mitschreiben</summary><ol><li>iPhone-App „Kurzbefehle“ → Automation → Neu → „Transaktion“ (Wallet), Karte wählen, „Sofort ausführen“.</li><li>Aktion „An Notiz anhängen“ mit Datum, Betrag und Händler aus der Transaktion.</li><li>Ab und zu die Notiz kopieren und hier einfügen. Was schon drin ist, erkennt Tracky.</li></ol></details></div>
    <div class="dlg-f"><span class="hint" id="xi-s"></span><div class="r"><button class="btn primary" type="button" id="xi-ok" disabled>Übernehmen</button></div></div>`, true);
  const T = $("#xi-t", dlg), O = $("#xi-o", dlg); let L = [];
  const sum = () => { const S = L.filter(x => x.on); $("#xi-ok", dlg).disabled = !S.length; $("#xi-s", dlg).textContent = L.length ? `${S.length} von ${L.length} · ${eur(S.reduce((t, x) => t + x.amount, 0))}` : T.value.trim() ? "Kein Betrag gefunden" : ""; };
  const draw = () => { L = readSpends(T.value);
    O.innerHTML = L.map((x, i) => `<div class="xi-row"><input type="checkbox" id="xi${i}" data-xi="${i}" ${x.on ? "checked" : ""}><label for="xi${i}"><b>${esc(x.note || "Ohne Namen")}</b><small>${fmtDay(x.date)}${x.why ? " · " + x.why : ""}</small></label><span class="num">${eur(x.amount)}</span><select class="input sm" data-xk="${i}" aria-label="Kategorie">${SPEND_CATS.map(c => `<option value="${c[0]}" ${c[0] === (x.cat || "sonst") ? "selected" : ""}>${esc(c[1])}</option>`).join("")}</select></div>`).join("");
    $$("[data-xi]", O).forEach(b => b.onchange = () => { L[+b.dataset.xi].on = b.checked; sum(); });
    // one correction counts for every line of the same shop
    $$("[data-xk]", O).forEach(s => s.onchange = () => { const x = L[+s.dataset.xk]; L.forEach((y, i) => { if (y === x || (x.note && norm(y.note) === norm(x.note))) { y.cat = s.value; $(`[data-xk="${i}"]`, O).value = s.value; } }); });
    sum(); };
  T.addEventListener("input", draw);
  $("#xi-f", dlg).onclick = () => { const f = Object.assign(document.createElement("input"), {type: "file", accept: ".csv,.txt,text/csv,text/plain"}); f.id = "xi-file"; f.hidden = true; f.onchange = async () => { const b = await f.files[0].arrayBuffer(); let s; try { s = new TextDecoder("utf-8", {fatal: true}).decode(b); } catch { s = new TextDecoder("windows-1252").decode(b); } T.value = s; f.remove(); draw(); }; dlg.append(f); f.click(); };
  $("#xi-ok", dlg).onclick = () => { const add = L.filter(x => x.on).map(x => ({id: "a" + uid(), date: x.date, amount: x.amount, cat: x.cat || "sonst", note: x.note})), ids = new Set(add.map(x => x.id));
    if (!add.length) return; spends().push(...add); save(true); dlg.close(); done(); toast(`${add.length} Ausgabe${add.length === 1 ? "" : "n"} übernommen`, {undo: () => { DB.spends = spends().filter(x => !ids.has(x.id)); save(true); done(); }}); };
  T.focus();
}
function spendBudget(done) {
  openDlg(`<form id="xb"><div class="dlg-h"><h2>Budget pro Monat</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div><div class="dlg-b"><div class="field"><label for="xb-v">So viel will ich höchstens ausgeben</label><input class="input n" id="xb-v" inputmode="decimal" placeholder="leer = kein Budget" value="${DB.plan.spendBudget ? fmtN.format(DB.plan.spendBudget) : ""}"></div></div><div class="dlg-f"><span></span><div class="r"><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $("#xb", dlg).onsubmit = e => { e.preventDefault(); const s = $("#xb-v", dlg).value.trim(), v = s ? parseNum(s) : 0; if (!okNum(v) || v < 0) { $("#xb-v", dlg).setAttribute("aria-invalid", "true"); return; } DB.plan.spendBudget = round2(v); save(true); dlg.close(); done(); };
  $("#xb-v", dlg).focus();
}
let spendMonth = null, spendCat = null;
VIEWS.ausgaben = v => {
  spendMonth = null; spendCat = null;
  v.innerHTML = `<div class="head"><div><h1>Ausgaben</h1><p>Was dein Alltag kostet. Dein Anteil an Lieferando-Bestellungen kommt von selbst dazu. Vermögen und Einkommen ändern sich dadurch nicht.</p></div>
      <div class="actions"><button class="btn" type="button" id="xp-imp" data-more="Mehrere einfügen">${I.paste} Einfügen</button><button class="btn primary" type="button" id="xp-add">${I.plus} Ausgabe</button></div></div>
    <section class="card xp-quick"><form id="xp-q" class="card-b"><input class="input" id="xp-t" placeholder="12,50 Billa" aria-label="Ausgabe in einer Zeile" aria-describedby="xp-h" autocomplete="off" enterkeyhint="done"><button class="btn primary icon" type="submit" aria-label="Eintragen">${I.plus}</button><p class="hint" id="xp-h" aria-live="polite"></p><div class="xp-chips" id="xp-c"></div></form></section>
    <div class="month-nav"><button class="btn icon sm" type="button" id="xm-prev" aria-label="Vormonat">${I.chevLeft}</button><b id="xm-label"></b><button class="btn icon sm" type="button" id="xm-next" aria-label="Nächster Monat">${I.chevRight}</button></div>
    <section class="kpis" id="xp-kpis"></section>
    <section class="grid-2"><div class="card"><div class="card-h"><h2>Wofür</h2></div><div class="card-b" id="xp-cats"></div></div>
      <div class="card"><div class="card-h"><h2>Letzte 12 Monate</h2></div><div class="card-b" id="xp-months"></div></div></section>
    <section class="card"><div class="card-h"><h2>Fixe Ausgaben</h2><button class="btn ghost sm" type="button" id="xp-rec">${I.plus} Neu</button></div><div class="card-b" id="xp-recs"></div></section>
    <section class="card"><div class="card-h"><h2 id="xp-lh">Alle Einträge</h2><button class="btn ghost sm" type="button" id="xp-all" hidden>Alle zeigen</button></div><div class="card-b" id="xp-list"></div></section>`;
  const HINT = "Betrag und Geschäft in einem, auch „gestern 38 Euro tanken“. Diktieren geht auch.", T = $("#xp-t", v), H = $("#xp-h", v);
  const render = () => {
    if (!v.isConnected || route !== "ausgaben") return;
    const all = spendItems(), t = todayISO(), cur = t.slice(0, 7), M = spendMonth ||= cur, sum = l => l.reduce((s, x) => s + x.amount, 0);
    const inM = all.filter(x => monthOf(x.date) === M), S = sum(inM), pm = shiftMonth(M, -1), now = M === cur, dayN = now ? +t.slice(8) : lastDay(M);
    const prev = sum(all.filter(x => monthOf(x.date) === pm && (!now || +x.date.slice(8) <= dayN))), B = +DB.plan.spendBudget || 0, left = B - S, dl = lastDay(M) - dayN + 1;
    const C = spendCombos();
    $("#xp-c").innerHTML = C.map((c, i) => `<button type="button" class="btn sm" data-xq="${i}">${spCat(c.cat)[2]}<span>${esc(c.note || spCat(c.cat)[1])}${c.amount != null ? ` <b class="num">${eur(c.amount)}</b>` : " …"}</span></button>`).join("");
    $("#xp-c").hidden = !C.length;
    $$("[data-xq]", v).forEach(b => b.onclick = () => { const c = C[+b.dataset.xq]; c.amount != null ? spendAdd({amount: c.amount, cat: c.cat, note: c.note}, render) : spendDialog(null, render, {cat: c.cat, note: c.note}); });
    $("#xm-label").textContent = monthLabel(M); $("#xm-next").disabled = now;
    const diff = S - prev;
    $("#xp-kpis").innerHTML = kpi("Ausgegeben", eur0(S), prev ? `<span class="${diff > 0 ? "neg" : "pos"}">${sEur0(diff)}</span> <span class="muted">${now ? `zum ${dayN}. des Vormonats` : "zum Vormonat"}</span>` : `<span class="muted">${inM.length} ${inM.length === 1 ? "Eintrag" : "Einträge"}</span>`, I.wallet) +
      kpi("Budget", B ? eur0(left) : "–", (B ? `<span class="${left < 0 ? "neg" : "muted"}">${left < 0 ? "überzogen" : now ? `übrig, ${eur0(left / dl)} am Tag` : "übrig"}</span> ` : "") + `<button class="btn ghost sm" type="button" id="xp-bud">${B ? "Ändern" : "Festlegen"}</button>`, I.target) +
      kpi("Pro Tag", eur0(S / dayN), '<span class="muted">im Schnitt</span>', I.calendarDays) + kpi("Fix pro Monat", eur0(recMonthly()), '<span class="muted">Jährliches umgelegt</span>', I.repeat);
    $("#xp-bud").onclick = () => spendBudget(render);
    const by = SPEND_CATS.map(c => ({c, v: sum(inM.filter(x => x.cat === c[0]))})).filter(x => x.v > 0).sort((a, b) => b.v - a.v), mx = by[0]?.v || 1;
    if (spendCat && !by.some(x => x.c[0] === spendCat)) spendCat = null;
    $("#xp-cats").innerHTML = by.length ? by.map(({c, v}) => `<button type="button" class="xp-cat" data-xf="${c[0]}" aria-pressed="${spendCat === c[0]}">${c[2]}<span>${esc(c[1])}</span><b class="num">${eur0(v)}</b><small class="num">${Math.round(v / S * 100)} %</small><i style="--w:${(v / mx * 100).toFixed(1)}%"></i></button>`).join("") : '<p class="muted" style="margin:0">In diesem Monat noch nichts eingetragen.</p>';
    $$("[data-xf]", v).forEach(b => b.onclick = () => { spendCat = spendCat === b.dataset.xf ? null : b.dataset.xf; render(); });
    const ms = Array.from({length: 12}, (_, i) => shiftMonth(cur, i - 11)), mv = ms.map(m => sum(all.filter(x => monthOf(x.date) === m && (!spendCat || x.cat === spendCat)))), mm = Math.max(...mv, 1);
    $("#xp-months").innerHTML = `<div class="fr-cols xp-cols">${ms.map((m, i) => `<button type="button" class="fr-col" data-xm="${m}" aria-pressed="${m === M}" aria-label="${monthLabel(m)}: ${eur0(mv[i])}"><span class="fr-cb"><i style="height:${(mv[i] / mm * 100).toFixed(1)}%"></i></span><small>${monthLabel(m).slice(0, 3)}</small></button>`).join("")}</div>`;
    $$("[data-xm]", v).forEach(b => b.onclick = () => { spendMonth = b.dataset.xm; render(); });
    const R = spendRec().filter(r => !r.to || r.to >= cur).sort((a, b) => b.amount / b.every - a.amount / a.every);
    const row = (x, sub, attr) => `<div class="plat-row" ${attr} role="button" tabindex="0"><span class="nm with-logo"><span class="xp-ic">${spCat(x.cat)[2]}</span><span><b>${esc(x.note || spCat(x.cat)[1])}</b><small>${sub}</small></span></span><span class="num">${eur(x.amount)}</span></div>`;
    $("#xp-recs").innerHTML = R.length ? R.map(r => row(r, r.every === 12 ? `jedes Jahr am ${r.day}. ${MON[+r.from.slice(5) - 1]}` : `${r.every === 3 ? "alle 3 Monate" : "jeden Monat"} am ${r.day}.`, `data-xr="${r.id}"`)).join("") : '<p class="muted" style="margin:0">Miete, Handy, Streaming: einmal eintragen, dann zählt es jeden Monat von selbst mit.</p>';
    const L = spendCat ? inM.filter(x => x.cat === spendCat) : inM, days = L.reduce((m, x) => ((m[x.date] ||= []).push(x), m), {});
    $("#xp-lh").textContent = spendCat ? spCat(spendCat)[1] : "Alle Einträge"; $("#xp-all").hidden = !spendCat;
    $("#xp-list").innerHTML = L.length ? Object.entries(days).map(([d, l]) => `<div class="fr-mh"><b>${fmtDay(d).replace(/^[hg]/, c => c.toUpperCase())}</b><span class="muted num">${eur(sum(l))}</span></div>${l.map(x => row(x, [x.note && spCat(x.cat)[1], x.src === "r" ? "fix" : x.src === "o" ? "dein Anteil, aus Lieferando" : ""].filter(Boolean).join(" · "), `data-xe="${x.id}"`)).join("")}`).join("") : '<p class="muted" style="margin:0">Noch keine Einträge in diesem Monat.</p>';
    const tap = (el, fn) => { el.onclick = fn; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } }; };
    $$("[data-xr]", v).forEach(el => tap(el, () => spendDialog(spendRec().find(r => r.id === el.dataset.xr), render)));
    $$("[data-xe]", v).forEach(el => { const x = L.find(y => y.id === el.dataset.xe); tap(el, () => x.src === "o" ? orderDialog(x.ref, () => go(true)) : spendDialog(x.ref, render)); if (x.src === "s") swipeRow(el, () => { removeWithUndo(spends(), x.ref, "Ausgabe gelöscht", render); render(); }); });
  };
  const hint = () => { const p = T.value.trim() && parseSpend(T.value); H.textContent = p ? `${eur(p.amount)} · ${spCat(p.cat || "sonst")[1]}${p.note ? " · " + p.note : ""} · ${fmtDay(p.date)}` : T.value.trim() ? "Noch kein Betrag dabei." : HINT; };
  T.addEventListener("input", hint); hint();
  $("#xp-q").onsubmit = e => { e.preventDefault(); const p = parseSpend(T.value); if (!p || p.date > todayISO()) { T.setAttribute("aria-invalid", "true"); T.focus(); return; }
    T.removeAttribute("aria-invalid"); T.value = ""; spendMonth = monthOf(p.date); hint();
    if (p.cat) spendAdd(p, render); else spendDialog(null, render, {amount: p.amount, note: p.note, date: p.date}); };
  $("#xp-add").onclick = () => spendDialog(null, render); $("#xp-imp").onclick = () => spendImport(render); $("#xp-rec").onclick = () => spendDialog(null, render, {every: 1});
  $("#xp-all").onclick = () => { spendCat = null; render(); };
  $("#xm-prev").onclick = () => { spendMonth = shiftMonth(spendMonth, -1); render(); }; $("#xm-next").onclick = () => { spendMonth = shiftMonth(spendMonth, 1); render(); };
  render();
};
let freeYear = null;
/* ================= "Zuletzt": how long ago was the hairdresser, the dentist …? =================
   DB.lasts = [{id, name, icon, every: {n, u: "d"|"w"|"m"|"y"} | null, log: [{id, date, note}]}] */
const lasts = () => DB.lasts || (DB.lasts = []);
const LAST_SUG = [["💇", "Friseur", 6, "w"], ["🦷", "Zahnarzt", 6, "m"], ["🩺", "Vorsorgeuntersuchung", 1, "y"], ["👁️", "Augenarzt", 2, "y"], ["🧴", "Hautarzt", 1, "y"], ["🪥", "Neue Zahnbürste", 3, "m"], ["🛏️", "Bettwäsche gewechselt", 2, "w"], ["duschtuch", "Duschhandtuch wechseln", 3, "d"], ["handtuch", "Handtuch wechseln", 3, "d"], ["🚗", "Auto-Service", 1, "y"], ["💉", "Impfung", null], ["🩸", "Blut spenden", 3, "m"]];
const LAST_EMO = ["💇", "🦷", "🩺", "👁️", "🧴", "💉", "🩸", "💆", "🪥", "🛏️", "duschtuch", "handtuch", "🧺", "🧹", "🪟", "🚗", "🛞", "🚲", "🔧", "🐶", "🪴", "👟", "👵", "✈️", "🎬", "💻", "📌", "🚿", "🗑️", "🍽️", "☕", "🎁"];
/** There is no emoji for towels, so these two are drawn: a big bath towel over the rail, a small one through the ring. */
const LAST_PIC = {
  duschtuch: ["Duschhandtuch", `<path d="M3 7h26" stroke="#94A3B8" stroke-width="2.6" stroke-linecap="round"/><path d="M7 5.6h12.5a2 2 0 0 1 2 2V28a1.4 1.4 0 0 1-1.4 1.4H7A1.4 1.4 0 0 1 5.6 28V7A1.4 1.4 0 0 1 7 5.6z" fill="#38A3DC"/><path d="M5.600 21.500h15.900v3H5.600z" fill="#E0F2FE"/><path d="M5.600 10.500h15.900" stroke="#1F7FB3" stroke-width="1.300"/><path d="M26.500 13c1.400 1.900 2.100 3.100 2.100 4.200a2.100 2.100 0 0 1-4.200 0c0-1.100.7-2.300 2.100-4.200zM26.500 22c1.100 1.500 1.700 2.500 1.700 3.400a1.700 1.700 0 0 1-3.400 0c0-.9.6-1.900 1.700-3.400z" fill="#38BDF8"/>`],
  handtuch: ["Handtuch", `<circle cx="16" cy="7.8" r="5" fill="none" stroke="#94A3B8" stroke-width="2.200"/><path d="M12 11.200c2.600 1.200 5.400 1.200 8 0 .8 2.600 5.500 3.200 5.500 6.300V28a1.400 1.400 0 0 1-1.400 1.400H7.900A1.400 1.400 0 0 1 6.500 28V17.500c0-3.100 4.700-3.700 5.500-6.300z" fill="#F0785A"/><path d="M6.500 22.500h19v3h-19z" fill="#FFE4DB"/><path d="M13.500 14.500c-.3 2-1.700 3-1.900 5M18.500 14.500c.3 2 1.700 3 1.900 5" fill="none" stroke="#C9543A" stroke-width="1.200" stroke-linecap="round"/>`]};
const lastIc = e => LAST_PIC[e] ? `<svg class="la-pic" viewBox="0 0 32 32" aria-hidden="true">${LAST_PIC[e][1]}</svg>` : esc(e);
const LAST_U = {d: ["Tag", "Tage"], w: ["Woche", "Wochen"], m: ["Monat", "Monate"], y: ["Jahr", "Jahre"]};
const everyTxt = e => !e ? "" : e.n === 1 ? (e.u === "d" ? "jeden Tag" : e.u === "y" ? "jedes Jahr" : e.u === "m" ? "jeden Monat" : "jede Woche") : `alle ${e.n} ${LAST_U[e.u][1]}`;
/** "vor 6 Wochen": days up to two weeks, then weeks, from two months on months, from two years on years. */
function agoTxt(d) {
  const f = (n, one, many) => `vor ${n.toLocaleString("de-DE")} ${n === 1 ? one : many}`;
  return d <= 0 ? "heute" : d === 1 ? "gestern" : d < 14 ? f(d, "Tag", "Tagen") : d < 61 ? f(Math.round(d / 7), "Woche", "Wochen") : d < 730 ? f(Math.round(d / 30.44), "Monat", "Monaten") : f(Math.round(d / 36.525) / 10, "Jahr", "Jahren");
}
function lastInfo(x) {
  const log = [...x.log].sort((a, b) => b.date.localeCompare(a.date)), date = log[0]?.date || null, days = date ? -daysUntil(date) : null;
  const next = date && x.every ? (x.every.u === "d" ? addDays(date, x.every.n) : x.every.u === "w" ? addDays(date, x.every.n * 7) : addMonths(date, x.every.n * (x.every.u === "y" ? 12 : 1))) : null;
  const left = next ? daysUntil(next) : null, span = next ? days + left : 0;
  const avg = log.length > 2 ? Math.round((parseD(log[0].date) - parseD(log.at(-1).date)) / 864e5 / (log.length - 1)) : null;
  return {log, date, days, next, left, avg, p: next ? Math.min(1, days / span) : 0, st: !date ? "none" : left == null ? "free" : left < 0 ? "over" : left <= Math.max(Math.min(3, Math.ceil(span / 4)), span * .15) ? "soon" : "ok"};
}
const lastSort = l => l.map(x => ({x, R: lastInfo(x)})).sort((a, b) => (a.R.next ? 0 : a.R.date ? 1 : 2) - (b.R.next ? 0 : b.R.date ? 1 : 2) || (a.R.next ? a.R.left - b.R.left : (b.R.days || 0) - (a.R.days || 0)) || a.x.name.localeCompare(b.x.name));
/** One entry per day; a second tap on the same day changes nothing. */
function lastDone(x, date, note, done) {
  if (x.log.some(l => l.date === date)) { toast(`${x.name}: ${fmtDate(date)} ist schon eingetragen`); return false; }
  const l = {id: "l" + uid(), date, note: note || ""}; x.log = [...x.log, l]; save(true); haptic(); done();
  toast(`${x.name}: ${date === todayISO() ? "heute" : fmtDate(date)} eingetragen`, {undo: () => { x.log = x.log.filter(y => y.id !== l.id); save(true); done(); }});
  return true;
}
function lastDialog(x, done, pre = {}) {
  const isNew = !x, d = x || {name: "", icon: "📌", every: null, log: [], ...pre}, R = lastInfo(d); let icon = d.icon;
  openDlg(`<form id="la-f"><div class="dlg-h"><h2>${isNew ? "Neu anlegen" : esc(d.name)}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="field"><label for="la-n">Was?</label><input class="input" id="la-n" value="${esc(d.name)}" placeholder="z. B. Friseur" maxlength="40" autocomplete="off"></div>
      <div class="field"><label for="la-d">${isNew ? 'Wann zuletzt? <span class="muted">(leer lassen, wenn du es nicht weißt)</span>' : "Weiteren Termin eintragen"}</label><input class="input" type="date" id="la-d" max="${todayISO()}"></div>
      <div class="field"><label for="la-e">Erinnern, wenn es wieder fällig ist <span class="muted">(optional)</span></label><div class="la-ev"><input class="input n" id="la-e" inputmode="numeric" placeholder="alle …" value="${d.every?.n || ""}"><select class="input" id="la-u" aria-label="Einheit">${Object.entries(LAST_U).map(([k, l]) => `<option value="${k}" ${k === (d.every?.u || "m") ? "selected" : ""}>${l[1]}</option>`).join("")}</select></div></div>
      <div class="field"><span class="lbl">Symbol</span><div class="la-emo">${[...new Set([d.icon, ...LAST_EMO])].slice(0, 32).map(e => `<button type="button" data-emo="${e}" aria-pressed="${e === icon}" aria-label="Symbol ${LAST_PIC[e]?.[0] || e}">${lastIc(e)}</button>`).join("")}</div></div>
      ${R.log.length ? `<div class="la-hist"><div class="split"><b>Verlauf</b><span class="muted">${R.avg ? `im Schnitt alle ${R.avg} Tage` : ""}</span></div>${R.log.map((l, i) => { const p = R.log[i + 1]; return `<div class="split"><span class="num">${fmtDate(l.date)}</span><span class="inl"><small class="muted">${p ? `${Math.round((parseD(l.date) - parseD(p.date)) / 864e5)} Tage danach` : "erster Eintrag"}</small><button class="btn ghost sm icon" type="button" data-larm="${esc(l.id)}" aria-label="${fmtDate(l.date)} löschen">${I.trash}</button></span></div>`; }).join("")}</div>` : ""}
    </div>
    <div class="dlg-f">${isNew ? "" : `<button class="btn ghost danger" type="button" id="la-x">Löschen</button>`}<div class="r"><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $$("[data-emo]", dlg).forEach(b => b.onclick = () => { icon = b.dataset.emo; $$("[data-emo]", dlg).forEach(o => o.setAttribute("aria-pressed", o === b)); });
  $$("[data-larm]", dlg).forEach(b => b.onclick = () => { const old = x.log; x.log = old.filter(l => l.id !== b.dataset.larm); save(true); dlg.close(); done(); toast("Termin gelöscht", {undo: () => { x.log = old; save(true); done(); }}); });
  $("#la-x", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(lasts(), x, `${x.name} gelöscht`, done); done(); });
  $("#la-f", dlg).onsubmit = e => {
    e.preventDefault();
    const name = $("#la-n", dlg).value.trim(), date = $("#la-d", dlg).value, et = $("#la-e", dlg).value.trim(), n = et ? parseNum(et) : null;
    if (!name) { $("#la-n", dlg).setAttribute("aria-invalid", "true"); $("#la-n", dlg).focus(); return; }
    if (date > todayISO()) { $("#la-d", dlg).setAttribute("aria-invalid", "true"); return; }
    if (et && (!okNum(n) || n < 1 || n > ($("#la-u", dlg).value === "d" ? 999 : 99) || n % 1)) { $("#la-e", dlg).setAttribute("aria-invalid", "true"); $("#la-e", dlg).focus(); return; }
    const rec = {name, icon, every: n ? {n, u: $("#la-u", dlg).value} : null}, t = x || {id: "la" + uid(), log: []};
    Object.assign(t, rec); if (isNew) lasts().push(t);
    if (date && !t.log.some(l => l.date === date)) t.log = [...t.log, {id: "l" + uid(), date, note: ""}];
    save(true); dlg.close(); done(); toast(isNew ? `${name} angelegt` : "Gespeichert");
  };
}
VIEWS.zuletzt = v => {
  const render = hit => {
    const L = lastSort(lasts()), t = todayISO(), over = L.filter(o => o.R.st === "over").length, have = new Set(lasts().map(x => x.name.toLowerCase())), sug = LAST_SUG.filter(s => !have.has(s[1].toLowerCase()));
    v.innerHTML = `<div class="head"><div><h1>Zuletzt</h1><p>${L.length ? (over ? `${over} ${over === 1 ? "Sache ist" : "Sachen sind"} wieder fällig` : "Wie lang ist es her?") : "Wann warst du zuletzt beim Friseur?"}</p></div><div class="actions"><button class="btn primary" type="button" id="la-new">${I.plus} Neu</button></div></div>
      ${L.length ? `<div class="la-list">${L.map(({x, R}) => `<div class="card la ${R.st}${hit === x.id ? " hit" : ""}" data-la="${esc(x.id)}">
        <button class="la-main" type="button" data-laopen><span class="la-ic" aria-hidden="true">${lastIc(x.icon)}</span><span class="la-t"><span>${esc(x.name)}</span><b>${R.date ? agoTxt(R.days) : "noch kein Datum"}</b><small class="num">${R.date ? fmtDate(R.date) + (R.days >= 14 ? ` · ${R.days.toLocaleString("de-DE")} Tage` : "") : "Tippen und Datum eintragen"}</small></span>${I.chev}</button>
        ${R.next ? `<div class="la-bar" aria-hidden="true"><i style="width:${(R.p * 100).toFixed(1)}%"></i></div>` : ""}
        <div class="la-f"><span>${R.next ? (R.left < 0 ? `<b class="neg">seit ${-R.left} Tag${R.left === -1 ? "" : "en"} fällig</b>` : R.left === 0 ? "<b>heute fällig</b>" : `wieder am ${fmtDate(R.next)}`) + ` · ${everyTxt(x.every)}` : R.avg ? `im Schnitt alle ${R.avg} Tage` : x.every ? everyTxt(x.every) : "ohne Erinnerung"}</span>
          ${R.date === t ? `<span class="chip pos">✓ Heute gemacht</span>` : `<button class="btn sm" type="button" data-ladone>${I.check || "✓"} Heute gemacht</button>`}</div></div>`).join("")}</div>` : `<div class="card empty"><b>Nie mehr überlegen, wie lang es her ist</b><p class="sub" style="margin:6px 0 0">Leg an, was du dir merken willst. Tracky zeigt dir, wie lang es her ist, und auf Wunsch, wann es wieder fällig ist.</p></div>`}
      ${sug.length ? `<section class="card"><div class="card-h"><h2>Vorschläge</h2></div><div class="card-b la-sug">${sug.map(s => `<button class="btn sm" type="button" data-las="${esc(s[1])}">${lastIc(s[0])} ${esc(s[1])}</button>`).join("")}</div></section>` : ""}`;
    collapseIntro(v);
    $("#la-new", v).onclick = () => lastDialog(null, render);
    $$("[data-las]", v).forEach(b => b.onclick = () => { const s = LAST_SUG.find(z => z[1] === b.dataset.las); lastDialog(null, render, {icon: s[0], name: s[1], every: s[2] ? {n: s[2], u: s[3]} : null}); });
    $$("[data-la]", v).forEach(c => { const x = lasts().find(z => z.id === c.dataset.la);
      $("[data-laopen]", c).onclick = () => lastDialog(x, render);
      const b = $("[data-ladone]", c); if (b) b.onclick = () => lastDone(x, todayISO(), "", () => render(x.id)); });
  };
  render();
};

/* ================= Gutes =================
   One card a day: a fact that is true and helps, where possible held against your own numbers.
   DB.good = [{id: "g" + date, date, k?, big?, t?, s?, fav?, note?}] – what the card said that day is kept as it was.
   Rules for facts: every figure has a source; a comparison with others is only offered when it really is in your favour. */
const goods = () => DB.good || (DB.good = []);
const GOOD_T = {geld: ["Geld", I.wallet], freunde: ["Freunde", I.users], liebe: ["Liebe", I.heart], weg: ["Mein Weg", I.target], sport: ["Sport", I.trendingUp]};
const num0 = n => Math.round(n).toLocaleString("de-DE"), deNum = (n, d = 1) => n.toLocaleString("de-DE", {maximumFractionDigits: d});
/** Your own numbers, looked up once per draw. */
function goodFacts() {
  const t = todayISO(), age = ageAt(t), nw = nwLive(), y1 = addMonths(t, -12), S0 = DB.snapshots[0], Sy = snapAtOrBefore(y1), past = meets().filter(m => m.date <= t && m.date > y1);
  const inc = incomeItems().filter(x => x.date > y1 && x.date <= t).reduce((a, x) => a + x.amount, 0), gain = Sy ? nw - total(Sy) : 0, keep = inc > 0 && Sy ? gain / inc : 0;
  const F = friendStats(addDays(y1, 1)).filter(f => f.n), fDays = new Set(past.map(m => m.date)).size, far = friendStats().filter(f => f.last).sort((a, b) => a.last.localeCompare(b.last))[0];
  const st = spStats(spList().filter(x => x.date > y1 && x.date <= t)), w4 = spList().filter(x => x.date > addDays(t, -28) && x.date <= t), endu = w4.filter(x => isTrain(x) && x.type !== "gym").reduce((a, x) => a + (+x.min || 0), 0) / 4, gym4 = w4.filter(x => x.type === "gym").length / 4, sk = spStreak();
  const goal = goalsSorted().find(g => g.amount > nw), G = goal && nw > 0 ? goalCalc(goal, nw) : null, lived = DB.plan.birth ? -daysUntil(DB.plan.birth) : 0, months = new Set(DB.snapshots.map(x => x.date.slice(0, 7))).size;
  const free = freebies().filter(x => x.date > y1).reduce((a, x) => a + (+x.value || 0), 0), old = goods().filter(g => g.note && g.date <= addDays(t, -14)).sort((a, b) => a.date.localeCompare(b.date)), mem = old.length ? old[Math.abs(daysUntil("2026-01-01")) % old.length] : null;
  const L = [], add = (ok, c) => { if (ok) L.push(c); };
  // --- money
  add(age != null && age < 35 && nw > 13400, {k: "nw-age", o: "geld", me: 1, big: [nw / 13400, "x"], t: "So viel wie ein typischer junger Haushalt", s: `Die Hälfte der Haushalte unter 35 in Österreich besitzt weniger als rund € 13.400. Du hast ${eur0(nw)}. Wenn es sich anders anfühlt: Man sieht, was andere ausgeben, nicht, was sie haben.`, bars: [["Du", nw], ["Die Mitte, unter 35", 13400]], src: ["Haushaltsbefragung HFCS 2023, über myfinancetools.io", "https://myfinancetools.io/insights/austria/wealth/net-worth-by-age/"]});
  add(nw > 125000, {k: "nw-all", o: "geld", me: 1, big: [nw, "eur"], t: "Mehr als die Hälfte aller Haushalte in Österreich", s: "In der Mitte liegen alle Haushalte zusammen bei rund € 125.000. Da sind auch die dabei, die schon 40 Jahre gearbeitet und ein Haus abbezahlt haben.", bars: [["Du", nw], ["Die Mitte, alle Alter", 125000]], src: ["Haushaltsbefragung HFCS 2023, über creditanstalt.co.at", "https://creditanstalt.co.at/2026/06/03/vermoegensklassen-oesterreich/"]});
  add(keep >= .15 && keep <= 1, {k: "keep", o: "geld", me: 1, big: [keep * 100, "pct"], t: "So viel von deinem Einkommen ist geblieben", s: "Um so viel ist dein Vermögen in 12 Monaten gewachsen, gemessen am Einkommen. Kursgewinne sind bei dir mitgezählt. Die Sparquote in Österreich lag 2025 bei 9,9 %.", bars: [["Du", keep * 100, "%"], ["Österreich", 9.9, "%"]], src: ["Statistik Austria, März 2026", "https://www.statistik.at/fileadmin/announcement/2026/03/20260331Sparquote2025EN.pdf"]});
  add(allHoldings().length > 0, {k: "invest", o: "geld", me: 1, big: [31, "pct"], t: "Nur so viele in Österreich besitzen Wertpapiere", s: "Und du bist dabei. Den Schritt, den die meisten vor sich herschieben, hast du schon gemacht.", dots: 31, src: ["Aktienbarometer 2026", "https://www.wienerborse.at/uploads/u/cms/files/presse/aktienbarometer-2026.pdf"]});
  add(gain > 0, {k: "gain", o: "geld", me: 1, big: [gain, "eur"], t: "Mehr als vor einem Jahr", s: `Das sind ${eur0(gain / 365)} am Tag, auch an denen, an denen du das Gefühl hattest, es geht nichts weiter.`});
  add(G && G.prog >= .01 && G.prog < 1, {k: "goal", o: "geld", me: 1, big: [G ? G.prog * 100 : 0, "pct"], t: `Davon hast du schon: ${goal ? goal.name || goalAutoName(goal.amount) : ""}`, s: `${eur0(nw)} sind geschafft.${G && G.n >= 12 ? ` Und es bleiben noch ${durL(G.n)}.` : ""} Ein hohes Ziel heißt, dass du dir etwas zutraust. Dein Wert hängt nicht daran, wann du es erreichst.`});
  add(S0 && nw > total(S0) && S0.date < y1, {k: "since", o: "geld", me: 1, big: [S0 ? nw - total(S0) : 0, "eur"], t: `Dazugekommen seit ${S0 ? monthLabel(S0.date.slice(0, 7)) : ""}`, s: "Da hast du angefangen, aufzuschreiben, was du hast. Schau ruhig einmal zurück statt nur nach vorn."});
  add(age != null && age < 50, {k: "time", o: "geld", me: 1, big: [1000 * Math.pow(1.05, 65 - age), "eur"], t: "Das werden € 1.000, bis du 65 bist", s: `Bei 5 % im Jahr, ohne dass du noch einen Euro drauflegst. Ein Rechenbeispiel, keine Garantie. Aber ${65 - age} Jahre Zeit sind etwas, das man mit Geld nicht nachkaufen kann.`});
  add(free >= 10, {k: "free", o: "geld", me: 1, big: [free, "eur"], t: "In einem Jahr einfach geschenkt bekommen", s: "So viel Gratis-Sachen hast du eingetragen. Kleinigkeiten zählen auch."});
  // --- friends
  add(1, {k: "paradox", o: "freunde", big: [1991, "year"], t: "Deine Freunde haben mehr Freunde als du", s: "Das gilt für fast alle und ist reine Statistik: Wer viele Leute kennt, taucht auch in vielen Freundeskreisen auf. Der Soziologe Scott Feld hat das 1991 gezeigt. Der Vergleich ist also von Anfang an schief, es liegt nicht an dir.", src: ["Feld, American Journal of Sociology, 1991", "https://en.wikipedia.org/wiki/Friendship_paradox"]});
  add(1, {k: "reach", o: "freunde", big: [5900, "n"], t: "Menschen, ein Ergebnis: Melden kommt besser an, als man glaubt", s: `In Versuchen haben Leute durchgehend unterschätzt, wie sehr sich andere über eine Nachricht freuen. ${far && daysUntil(far.last) < -13 ? `${far.name} hast du ${agoTxt(-daysUntil(far.last))} zuletzt gesehen. Ein „Na, wie geht’s?“ reicht.` : "Schreib heute jemandem ein „Na, wie geht’s?“. Mehr braucht es nicht."}`, src: ["Liu u. a., 2022", "https://www.apa.org/news/press/releases/2022/07/friends-enjoy-being-reached"]});
  add(1, {k: "liking", o: "freunde", big: [5, "n"], t: "Studien, in denen es immer gleich war: Man mag dich mehr, als du denkst", s: "Nach Gesprächen haben Menschen regelmäßig unterschätzt, wie sympathisch das Gegenüber sie fand. Unter Mitbewohnern im Studentenheim hielt das monatelang an.", src: ["Boothby u. a., Psychological Science, 2018", "https://journals.sagepub.com/doi/abs/10.1177/0956797618783714"]});
  add(1, {k: "five", o: "freunde", big: [5, "n"], t: "Mehr Leute hat kaum jemand im engsten Kreis", s: `Der Anthropologe Robin Dunbar kommt auf höchstens rund fünf, bei Handydaten waren es im Schnitt sogar nur etwa vier. Es geht also um eine Handvoll, nicht um viele.${F.length >= 5 ? ` Du hast in 12 Monaten ${F.length} verschiedene Leute getroffen.` : ""}`, src: ["Dunbar, MIT Technology Review, 2016", "https://www.technologyreview.com/2016/04/29/160438/your-brain-limits-you-to-just-five-bffs/amp/"]});
  add(1, {k: "lonely", o: "freunde", big: [28, "pct"], t: "Haben sich im letzten Monat zumindest gelegentlich einsam gefühlt", s: "Mehr als jeder vierte Mensch in Österreich. Man sieht es nur niemandem an. Wenn es dir auch manchmal so geht, stimmt mit dir alles.", dots: 28, src: ["Statistik Austria, Dezember 2025", "https://www.statistik.at/fileadmin/announcement/2025/12/20251223EinsamkeitinOEsterreich.pdf"]});
  add(1, {k: "hours", o: "freunde", big: [200, "n"], t: "Stunden, bis aus Bekannten enge Freunde werden", s: "Für eine lockere Freundschaft sind es rund 50. Freundschaft ist also vor allem gemeinsame Zeit und kein Talent, das man hat oder nicht. Jeder Abend zählt mit.", src: ["Jeffrey Hall, University of Kansas, 2018", "https://news.ku.edu/news/article/2018/03/06/study-reveals-number-hours-it-takes-make-friend"]});
  add(1, {k: "hidden", o: "freunde", big: null, t: "Anderen geht es öfter schlecht, als du siehst", s: "Menschen unterschätzen, wie oft andere traurig oder niedergeschlagen sind, sogar bei guten Freunden. Schlechte Momente passieren meist daheim, und draußen lächelt man. Du vergleichst dein Innen mit ihrem Außen.", src: ["Jordan u. a., 2011", "https://pubmed.ncbi.nlm.nih.gov/21177878/"]});
  add(fDays >= 3, {k: "fdays", o: "freunde", me: 1, big: [fDays, "n"], t: "Tage mit Freunden in den letzten 12 Monaten", s: `Dabei waren ${F.length} verschiedene Leute. Das sind die, die du eingetragen hast, vergessene Treffen kommen noch dazu.`});
  add(F[0]?.n >= 3, {k: "ftop", o: "freunde", me: 1, big: [F[0]?.n || 0, "x"], t: `${F[0]?.name || ""} und du`, s: "So oft habt ihr euch in 12 Monaten gesehen. Niemand verbringt so viel Zeit mit jemandem, der ihm egal ist."});
  // --- love
  add(age != null && age < 31, {k: "marry", o: "liebe", me: 1, big: [33.5, "dec"], t: "So alt sind Männer in Österreich bei der ersten Hochzeit", s: `Frauen sind im Schnitt 31,5. Du bist ${age}. Es gibt keinen Zug, der abgefahren ist.`, bars: [["Du", age, ""], ["Frauen", 31.5, ""], ["Männer", 33.5, ""]], src: ["Statistik Austria für 2023, über Statista", "https://de.statista.com/statistik/daten/studie/594407/umfrage/heiratsalter-von-maennern-und-frauen-in-oesterreich"]});
  add(age != null && age < 30, {k: "single", o: "liebe", me: 1, big: [44, "pct"], t: "Der 18- bis 29-Jährigen in Österreich sind Single", s: "Fast jeder Zweite in deinem Alter. Das sind auch alle, die du noch kennenlernen kannst.", dots: 44, src: ["Parship-Umfrage in Österreich", "https://www.salzburg24.at/news/oesterreich/28-prozent-der-menschen-in-oesterreich-sind-singles-art-283515"]});
  add(1, {k: "online", o: "liebe", big: [39, "pct"], t: "Der Paare haben sich online kennengelernt", s: "2009 waren es noch 22 %. Die Zahl kommt aus den USA von 2017. Ein einziger Mensch reicht, und die Wege dorthin sind mehr geworden.", dots: 39, src: ["Rosenfeld u. a., Stanford, 2019", "https://news.stanford.edu/stories/2019/08/online-dating-popular-way-u-s-couples-meet"]});
  add(1, {k: "loveself", o: "liebe", big: null, t: "Beim Kennenlernen bist du dein strengster Kritiker", s: "Nach einem Gespräch denkt man an den einen dummen Satz. Das Gegenüber meistens nicht: In Studien fanden die anderen einen durchgehend sympathischer, als man selbst vermutet hat.", src: ["Boothby u. a., Psychological Science, 2018", "https://journals.sagepub.com/doi/abs/10.1177/0956797618783714"]});
  // --- my way
  add(1, {k: "founder", o: "weg", big: [45, "n"], t: "So alt waren die erfolgreichsten Gründer im Schnitt", s: `Nicht 22 in einer Garage. Untersucht wurden die am schnellsten wachsenden Firmen der USA, und Erfahrung hat geholfen.${age != null && age < 44 ? ` Bis dahin hast du noch ${45 - age} Jahre.` : ""}`, src: ["Azoulay u. a., 2020", "https://www.nber.org/papers/w24489"]});
  add(1, {k: "history", o: "weg", big: [19000, "n"], t: "Befragte, ein Irrtum: Jetzt bin ich fertig", s: "In jedem Alter sagten die Leute, sie hätten sich in zehn Jahren stark verändert, und glaubten, ab jetzt ändert sich kaum mehr etwas. Wenn du gerade nicht weißt, wohin: Das ist ein Zwischenstand.", src: ["Quoidbach u. a., Science, 2013", "https://en.wikipedia.org/wiki/End-of-history_illusion"]});
  add(1, {k: "kind", o: "weg", big: null, t: "Nett zu dir sein macht dich nicht faul", s: "Nach einer verpatzten Prüfung lernten die länger weiter, die mit sich selbst nachsichtig umgehen sollten. Sich fertigzumachen hilft also nicht einmal der Leistung.", src: ["Breines und Chen, 2012", "https://pubmed.ncbi.nlm.nih.gov/22645164/"]});
  add(1, {k: "spot", o: "weg", big: null, t: "Kaum jemand hat es bemerkt", s: "Studierende mussten mit einem peinlichen T-Shirt in einen Raum. Sie glaubten, viel mehr Leute hätten es gesehen, als es wirklich waren. Was dir unangenehm ist, ist den anderen meist gar nicht aufgefallen.", src: ["Gilovich u. a., 2000", "https://pubmed.ncbi.nlm.nih.gov/10707330/"]});
  add(1, {k: "thanks", o: "weg", big: null, t: "Aufschreiben, was gut war, wirkt", s: "Wer regelmäßig notierte, wofür er dankbar ist, war in Versuchen zufriedener als die Vergleichsgruppen. Unten ist Platz für einen Satz. Tracky holt ihn später wieder hervor.", src: ["Emmons und McCullough, 2003", "https://pubmed.ncbi.nlm.nih.gov/12585811/"]});
  add(lived > 0, {k: "days", o: "weg", me: 1, big: [lived, "n"], t: "Tage hast du bisher geschafft", s: "Auch jeden einzelnen, von dem du dachtest, er hört nie auf. Deine Quote steht bei 100 %."});
  add(months >= 3, {k: "track", o: "weg", me: 1, big: [months, "n"], t: "Monate, in denen du drangeblieben bist", s: "So oft hast du dich hingesetzt und ehrlich aufgeschrieben, wo du stehst. Wer verloren ist, macht so etwas nicht."});
  add(mem, {k: "mem", o: "weg", me: 1, big: null, t: mem ? `Das hast du am ${fmtDate(mem.date)} notiert` : "", s: mem ? `„${mem.note}“` : ""});
  // --- sport
  add(endu >= 150 && gym4 >= 2, {k: "who2", o: "sport", me: 1, big: [23.6, "dec%"], t: "Schaffen Ausdauer und Kraft wie empfohlen", s: "So viele sind es bei den 18- bis 64-Jährigen in Österreich. Du warst in den letzten vier Wochen einer davon.", dots: 24, src: ["50 Tage Bewegung, OTS, 2026", "https://www.ots.at/presseaussendung/OTS_20260907_OTS0076/50-tage-bewegung-2026-kostenlose-bewegungsangebote-in-ganz-oesterreich-starten-im-september"]});
  add(endu >= 150 && gym4 < 2, {k: "who1", o: "sport", me: 1, big: [endu, "n"], t: "Minuten Ausdauer pro Woche", s: "Empfohlen sind 150, und mehr als die Hälfte der Erwachsenen in Österreich kommt nicht hin. Du schon.", bars: [["Du", endu, "min"], ["Empfohlen", 150, "min"]], src: ["50 Tage Bewegung, OTS, 2026", "https://www.ots.at/presseaussendung/OTS_20260907_OTS0076/50-tage-bewegung-2026-kostenlose-bewegungsangebote-in-ganz-oesterreich-starten-im-september"]});
  add(st.n >= 5, {k: "units", o: "sport", me: 1, big: [st.n, "n"], t: "Einheiten in 12 Monaten", s: `Zusammen ${fmtHours(st.min)} Stunden. Zu jeder davon musstest du dich erst aufraffen, und du hast es gemacht.`});
  add(sk.cur >= 2, {k: "streak", o: "sport", me: 1, big: [sk.cur, "n"], t: "Wochen in Folge dein Sportziel erreicht", s: "Das ist kein Zufall mehr, das bist du."});
  add(1, {k: "move", o: "sport", big: [30.7, "dec%"], t: "Trainieren ihre Muskeln so oft wie empfohlen", s: "Zweimal in der Woche genügt dafür schon. Wer überhaupt ins Gym geht, ist also schon weiter als die meisten in Österreich.", dots: 31, src: ["50 Tage Bewegung, OTS, 2026", "https://www.ots.at/presseaussendung/OTS_20260907_OTS0076/50-tage-bewegung-2026-kostenlose-bewegungsangebote-in-ganz-oesterreich-starten-im-september"]});
  return L;
}
/** Today's card: not shown yet before shown long ago, another topic than last time, own numbers and studies in turn. */
function goodPick(topic, skip = []) {
  const t = todayISO(), H = goods().filter(g => g.k && g.date < t).sort((a, b) => b.date.localeCompare(a.date)), all = goodFacts(), L = all.filter(f => (!topic || f.o === topic) && !skip.includes(f.k)), b = DB.plan.birth;
  if (!topic && b && b.slice(5) === t.slice(5)) return {k: "birthday", o: "weg", big: [ageAt(t), "n"], t: "Alles Gute zum Geburtstag!", s: "Heute gibt es keine Statistik. Lass dich feiern und mach etwas, das nur für dich ist."};
  const hash = k => [...(t + k)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7), last = all.find(f => f.k === H[0]?.k);
  const score = f => { const i = H.findIndex(g => g.k === f.k); return (i < 0 ? 1e4 : i * 10) + (last && f.o !== last.o ? 300 : 0) + (last && !!f.me !== !!last.me ? 40 : 0) + hash(f.k) % 30; };
  return L.sort((a, b) => score(b) - score(a))[0] || null;
}
const goodBig = ([v, f]) => f === "eur" ? eur0(v) : f === "x" ? deNum(v, v < 10 ? 1 : 0) + "×" : f === "pct" ? num0(v) + " %" : f === "dec%" ? deNum(v) + " %" : f === "dec" ? deNum(v) : f === "year" ? String(Math.round(v)) : num0(v);
/** Amounts inside a stored sentence disappear as well while amounts are hidden. */
const goodTxt = x => PRIV ? x.replace(/€\s?-?[\d.,]*\d|[\d.,]*\d\s?€/g, MASK) : x;
const goodBody = f => `${f.big ? `<div class="gd-big num" data-gb="${esc(JSON.stringify(f.big))}">${goodBig(f.big)}</div>` : ""}<h2>${esc(f.t)}</h2>
  ${f.bars ? `<div class="gd-bars">${f.bars.map(([l, v, u], i) => `<div><span>${esc(l)}</span><i style="--w:${Math.max(1.5, v / Math.max(...f.bars.map(b => b[1])) * 100).toFixed(1)}%;--i:${i}" class="${i ? "" : "me"}"></i><b class="num">${u == null ? eur0(v) : deNum(v) + (u ? " " + u : "")}</b></div>`).join("")}</div>` : ""}
  ${f.dots ? `<div class="gd-dots" role="img" aria-label="${f.dots} von 100">${Array.from({length: 100}, (_, i) => `<i style="--i:${i}" class="${i < f.dots ? "on" : ""}"></i>`).join("")}</div>` : ""}
  <p>${esc(goodTxt(f.s))}</p>${f.src ? `<a class="gd-src" href="${esc(f.src[1])}" target="_blank" rel="noopener">${esc(f.src[0])}</a>` : ""}`;
function goodAnim(root) {
  $$("[data-gb]", root).forEach(el => { const b = JSON.parse(el.dataset.gb); if (reduced() || b[1] === "year" || (PRIV && b[1] === "eur")) return; const t0 = performance.now(), end = goodBig(b); el.style.minWidth = el.offsetWidth + "px";
    const step = t => { const k = Math.min(1, (t - t0) / 1200), e = 1 - Math.pow(1 - k, 4); el.textContent = k < 1 ? goodBig([b[0] * e, b[1]]) : end; if (k < 1 && el.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); });
}
const goodSun = `<svg class="gd-sun" viewBox="0 0 200 200" aria-hidden="true"><g class="gd-rays">${Array.from({length: 12}, (_, i) => `<path d="M100 14v22" transform="rotate(${i * 30} 100 100)"/>`).join("")}</g><circle cx="100" cy="100" r="46"/></svg>`;
function goodMore(topic, seen = []) {
  const f = goodPick(topic, seen) || goodPick(topic); if (!f) return; const S = [...seen, f.k], left = goodFacts().some(x => x.o === topic && !S.includes(x.k));
  openDlg(`<div class="dlg-h"><h2>${GOOD_T[topic][0]}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div><div class="dlg-b"><div class="gd-in go">${goodBody(f)}</div></div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Danke</button><button class="btn primary" type="button" id="gd-next">${left ? "Noch eins" : "Von vorn"}</button></div></div>`);
  goodAnim(dlg); $("#gd-next", dlg).onclick = () => goodMore(topic, left ? S : []);
}
VIEWS.gutes = v => {
  const render = (rise, allOld) => {
    const t = todayISO(), day = goods().find(g => g.date === t), open = !!day?.k, live = open && goodFacts().find(f => f.k === day.k), card = open && {...day, src: live?.src, dots: live?.dots, bars: live?.bars && live.bars.map((b, i) => i || !day.me0 ? b : [b[0], day.me0, b[2]])};
    const old = goods().filter(g => g.date < t && (g.k || g.note)).sort((a, b) => b.date.localeCompare(a.date)), favs = old.filter(g => g.fav), shown = allOld ? old : old.slice(0, 7);
    v.innerHTML = `<div class="head"><div><h1>Gutes</h1><p>Jeden Tag eine Karte mit etwas, das stimmt und guttut.</p></div></div>
      <section class="gd ${open ? "open" : ""} ${rise ? "rise" : ""}">${goodSun}${open ? `<div class="gd-in ${rise ? "go" : ""}" aria-live="polite">${goodBody(card)}<button type="button" class="gd-fav" id="gd-fav" aria-pressed="${!!day.fav}">${I.heart} ${day.fav ? "Gemerkt" : "Merken"}</button></div>`
        : `<button type="button" class="gd-open" id="gd-open"><b>Heute für dich</b><span>Antippen und aufgehen lassen</span></button>`}</section>
      <section class="card"><div class="card-h"><h2>Ich brauch grad was zu</h2></div><div class="card-b"><div class="fd-pick">${Object.entries(GOOD_T).map(([k, [l, ic]]) => `<button type="button" data-gt="${k}">${ic} ${l}</button>`).join("")}</div></div></section>
      <section class="card"><div class="card-h"><h2>Was war heute gut?</h2></div><form class="card-b" id="gd-note"><div class="inl" style="gap:8px"><input class="input" id="gd-n" aria-label="Was war heute gut?" maxlength="200" autocomplete="off" placeholder="Ein Satz genügt" value="${esc(day?.note || "")}" style="flex:1;min-width:0"><button class="btn" type="submit">Speichern</button></div></form></section>
      ${DB.plan.birth ? "" : `<section class="card"><div class="card-h"><h2>Wann hast du Geburtstag?</h2></div><form class="card-b" id="gd-birth"><div class="inl" style="gap:8px"><input class="input" type="date" id="gd-b" aria-label="Geburtsdatum" max="${t}" min="1920-01-01" required style="flex:1;min-width:0"><button class="btn" type="submit">Speichern</button></div><p class="hint" style="margin:8px 0 0">Damit vergleicht Tracky dich mit Leuten in deinem Alter. Es bleibt in deinen Daten.</p></form></section>`}
      ${old.length ? `<section class="card"><div class="card-h"><h2>Bisher</h2>${favs.length ? `<span class="muted">${favs.length} gemerkt</span>` : ""}</div><div class="card-b">${shown.map(g => `<div class="gd-old"><span class="muted num">${fmtDS(g.date)}</span><span>${g.k ? `<b>${g.big ? esc(goodBig(g.big)) + " " : ""}${esc(g.t)}</b>` : ""}${g.note ? `<small>„${esc(g.note)}“</small>` : ""}</span>${g.k ? `<button type="button" class="btn ghost sm icon gd-h" data-gf="${esc(g.id)}" aria-pressed="${!!g.fav}" aria-label="Merken">${I.heart}</button>` : ""}</div>`).join("")}${old.length > shown.length ? `<button class="btn" type="button" id="gd-all" style="margin-top:12px">Alle anzeigen</button>` : ""}</div></section>` : ""}
      <p class="hint gd-help">Wenn es einmal richtig schwer ist: Die Telefonseelsorge ist unter <a class="link" href="tel:142">142</a> rund um die Uhr und gratis da.</p>`;
    collapseIntro(v); if (rise) goodAnim(v);
    const rec = () => { let g = goods().find(z => z.date === t); if (!g) goods().push(g = {id: "g" + t, date: t}); return g; };
    $("#gd-open", v)?.addEventListener("click", () => { const f = goodPick(); if (!f) return; const me = f.bars?.[0]?.[1]; Object.assign(rec(), {k: f.k, big: f.big, t: f.t, s: f.s}, me != null ? {me0: round2(me)} : {}); save(true); haptic(); render(true); });
    const fav = g => { if (g.fav) delete g.fav; else g.fav = true; save(true); haptic(); render(false, allOld); };
    $("#gd-fav", v)?.addEventListener("click", () => fav(day)); $$("[data-gf]", v).forEach(b => b.onclick = () => fav(goods().find(g => g.id === b.dataset.gf)));
    $$("[data-gt]", v).forEach(b => b.onclick = () => goodMore(b.dataset.gt)); $("#gd-all", v)?.addEventListener("click", () => render(false, true));
    $("#gd-note", v).onsubmit = e => { e.preventDefault(); const n = $("#gd-n", v).value.trim(), g = rec(); if (n) g.note = n; else delete g.note; if (!g.k && !g.note) DB.good = goods().filter(z => z !== g); save(true); haptic(); $("#gd-n", v).blur(); toast(n ? "Notiert. Das kommt später als Karte wieder." : "Notiz entfernt"); };
    $("#gd-birth", v)?.addEventListener("submit", e => { e.preventDefault(); const b = $("#gd-b", v).value; if (!b || b >= t) return; DB.plan.birth = b; save(true); render(false, allOld); toast("Gespeichert"); });
  };
  render();
};

/* ================= Freunde =================
   DB.meets = [{id, date, who: [name, …], what, note}]. Friends are simply the names used; counts are days, so two entries on one day count once. */
const meets = () => DB.meets || (DB.meets = []);
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const MEET_WHAT = ["Essen", "Kaffee", "Fortgehen", "Sport", "Kino", "Zuhause"];
const FRIEND_C = ["#4F46E5", "#0F766E", "#B45309", "#BE185D", "#1D4ED8", "#4D7C0F", "#7C3AED", "#B91C1C", "#0E7490", "#475569"];
/** Every friend with days met since `from`; the colour follows the order in which you first met, so it stays the same. */
function friendStats(from = "") {
  const t = todayISO(), m = new Map();
  [...meets()].sort((a, b) => a.date.localeCompare(b.date)).forEach(x => x.who.forEach(n => {
    const k = n.toLowerCase(), f = m.get(k) || {name: n, c: FRIEND_C[m.size % FRIEND_C.length], days: new Set(), last: null, next: null}; m.set(k, f);
    if (x.date > t) f.next ||= x.date; else { f.last = x.date; if (x.date >= from) f.days.add(x.date); } }));
  return [...m.values()].map(f => ({...f, n: f.days.size})).sort((a, b) => b.n - a.n || (b.last || "").localeCompare(a.last || "") || a.name.localeCompare(b.name));
}
const friendShort = n => { const w = n.trim().split(/\s+/); return w.length > 1 ? [...w[0]][0].toUpperCase() + [...w.at(-1)][0].toUpperCase() : [...w[0]].slice(0, 2).join("").replace(/^./u, c => c.toUpperCase()); };
const friendAv = f => `<span class="fd-av" style="--c:${f.c}" aria-hidden="true">${esc(friendShort(f.name))}</span>`;
const nameList = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " und " + l.at(-1);
/** "Bernd, anna und Cem" → names, spelled as already known, each once. */
function parseNames(txt, have = []) {
  const known = friendStats().map(f => f.name), out = [...have];
  txt.split(/[,;\n&+]|\s+und\s+/i).map(n => n.trim().replace(/\s+/g, " ").slice(0, 40)).filter(Boolean).forEach(n => { if (!out.some(o => sameName(o, n))) out.push(known.find(k => sameName(k, n)) || n); });
  return out;
}
function meetDialog(x, done, pre = {}) {
  const d = x || {date: todayISO(), who: [], what: "", note: "", ...pre}; let who = [...d.who], names = [...new Set([...d.who, ...friendStats().sort((a, b) => (b.last || "").localeCompare(a.last || "")).map(f => f.name)])];
  openDlg(`<form id="mt"><div class="dlg-h"><h2>${x ? "Treffen bearbeiten" : "Wen triffst du?"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="fd-pick" id="mt-p" role="group" aria-label="Freunde"></div>
      <div class="field"><label for="mt-n">${names.length ? "Jemand anderer" : "Name"}</label><div class="inl" style="gap:8px"><input class="input" id="mt-n" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="120" placeholder="z. B. Bernd" style="flex:1;min-width:0"><button class="btn" type="button" id="mt-a">Hinzufügen</button></div></div>
      <div class="field"><label for="mt-d">Wann?</label><div class="inl" style="gap:8px"><input class="input" type="date" id="mt-d" value="${d.date}" required style="flex:1;min-width:0"><button class="btn" type="button" data-mtd="0">Heute</button><button class="btn" type="button" data-mtd="-1">Gestern</button></div></div>
      <div class="field"><label for="mt-w">Was? <span class="muted">(optional)</span></label><input class="input" id="mt-w" value="${esc(d.what || "")}" maxlength="60" autocomplete="off" placeholder="z. B. Abendessen"><div class="fd-pick">${MEET_WHAT.map(w => `<button type="button" data-mtw="${w}">${w}</button>`).join("")}</div></div>
      <div class="field"><label for="mt-o">Notiz <span class="muted">(optional)</span></label><input class="input" id="mt-o" value="${esc(d.note || "")}" maxlength="200" autocomplete="off"></div>
    </div>
    <div class="dlg-f">${x ? `<button class="btn ghost danger" type="button" id="mt-x">Löschen</button>` : "<span></span>"}<div class="r"><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const N = $("#mt-n", dlg), D = $("#mt-d", dlg), W = $("#mt-w", dlg);
  const paint = () => {
    $("#mt-p", dlg).innerHTML = names.map((n, i) => `<button type="button" data-mtf="${i}" aria-pressed="${who.some(w => sameName(w, n))}">${esc(n)}</button>`).join(""); $("#mt-p", dlg).hidden = !names.length;
    $$("[data-mtf]", dlg).forEach(b => b.onclick = () => { const n = names[+b.dataset.mtf]; who = who.some(w => sameName(w, n)) ? who.filter(w => !sameName(w, n)) : [...who, n]; N.removeAttribute("aria-invalid"); b.setAttribute("aria-pressed", who.includes(n)); });
    $$("[data-mtd]", dlg).forEach(b => b.setAttribute("aria-pressed", D.value === addDays(todayISO(), +b.dataset.mtd)));
    $$("[data-mtw]", dlg).forEach(b => b.setAttribute("aria-pressed", sameName(W.value, b.dataset.mtw)));
  };
  const take = () => { if (!N.value.trim()) return; who = parseNames(N.value, who); names = [...names, ...who.filter(w => !names.some(n => sameName(n, w)))]; N.value = ""; N.removeAttribute("aria-invalid"); paint(); };
  $("#mt-a", dlg).onclick = () => { take(); N.focus(); };
  N.onkeydown = e => { if (e.key === "Enter" && N.value.trim()) { e.preventDefault(); take(); } };
  $$("[data-mtd]", dlg).forEach(b => b.onclick = () => { D.value = addDays(todayISO(), +b.dataset.mtd); paint(); });
  $$("[data-mtw]", dlg).forEach(b => b.onclick = () => { W.value = sameName(W.value, b.dataset.mtw) ? "" : b.dataset.mtw; paint(); });
  D.oninput = W.oninput = paint; paint();
  $("#mt-x", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(meets(), x, "Treffen gelöscht", done); done(); });
  $("#mt", dlg).onsubmit = e => {
    e.preventDefault(); take();
    if (!who.length) { N.setAttribute("aria-invalid", "true"); N.focus(); return; }
    if (!D.value) { D.setAttribute("aria-invalid", "true"); return; }
    const rec = {date: D.value, who, what: W.value.trim(), note: $("#mt-o", dlg).value.trim()};
    if (x) Object.assign(x, rec); else meets().push({id: "m" + uid(), ...rec});
    save(true); haptic(); dlg.close(); done(); toast(x ? "Gespeichert" : `${rec.date > todayISO() ? "Geplant" : "Eingetragen"}: ${nameList(who)}`);
  };
}
const meetRow = (x, C) => `<button type="button" class="fd-row" data-meet="${esc(x.id)}"><span class="fd-avs">${x.who.slice(0, 3).map(n => friendAv(C.get(n.toLowerCase()))).join("")}</span><span class="fd-t"><b>${esc(nameList(x.who))}</b><small>${[WEEKDAYS[parseD(x.date).getDay()].slice(0, 2) + ", " + fmtDate(x.date), x.date > todayISO() && "geplant", x.what && esc(x.what), x.note && esc(x.note)].filter(Boolean).join(" · ")}</small></span>${I.chev}</button>`;
const friendMap = () => new Map(friendStats().map(f => [f.name.toLowerCase(), f]));
const bindMeets = (root, done) => $$("[data-meet]", root).forEach(b => b.onclick = () => meetDialog(meets().find(m => m.id === b.dataset.meet), done));
/** A day in the calendar: free → enter a meeting there; otherwise what happened that day. */
function meetDay(iso, done) {
  const L = meets().filter(m => m.date === iso); if (!L.length) return meetDialog(null, done, {date: iso});
  if (L.length === 1) return meetDialog(L[0], done);
  openDlg(`<div class="dlg-h"><h2>${fmtDate(iso)}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div><div class="dlg-b">${L.map(m => meetRow(m, friendMap())).join("")}</div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn primary" type="button" id="md-n">${I.plus} Treffen</button></div></div>`);
  bindMeets(dlg, done); $("#md-n", dlg).onclick = () => meetDialog(null, done, {date: iso});
}
function friendDialog(name, done) {
  const f = friendStats().find(z => sameName(z.name, name)); if (!f) return;
  const days = [...f.days].sort(), Y = todayISO().slice(0, 4), avg = days.length > 2 ? Math.round((parseD(days.at(-1)) - parseD(days[0])) / 864e5 / (days.length - 1)) : null, C = friendMap();
  const L = meets().filter(m => m.who.some(w => sameName(w, name))).sort((a, b) => b.date.localeCompare(a.date));
  openDlg(`<form id="fd"><div class="dlg-h"><h2>${esc(f.name)}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="sp-calsum" style="margin:0"><span><b class="num">${f.n}</b>× gesehen</span><span><b class="num">${days.filter(z => z.startsWith(Y)).length}</b>× in ${Y}</span>${avg ? `<span>alle <b class="num">${avg}</b> Tage</span>` : ""}</div>
      <p class="sub" style="margin:0">${[f.last && `Zuletzt ${agoTxt(-daysUntil(f.last))}`, f.next && `geplant am ${fmtDate(f.next)}`].filter(Boolean).join(", ")}</p>
      <div>${L.slice(0, 12).map(m => meetRow(m, C)).join("")}${L.length > 12 ? `<p class="hint">und ${L.length - 12} weitere</p>` : ""}</div>
      <div class="field"><label for="fd-n">Name ändern</label><div class="inl" style="gap:8px"><input class="input" id="fd-n" value="${esc(f.name)}" maxlength="40" autocomplete="off" style="flex:1;min-width:0"><button class="btn" type="submit">Ändern</button></div><span class="hint">Gibt es den neuen Namen schon, werden beide zusammengelegt.</span></div></div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn primary" type="button" id="fd-m">${I.plus} Treffen</button></div></div></form>`);
  bindMeets(dlg, done); $("#fd-m", dlg).onclick = () => meetDialog(null, done, {who: [f.name]});
  $("#fd", dlg).onsubmit = e => { e.preventDefault(); const raw = $("#fd-n", dlg).value.trim().replace(/\s+/g, " "); if (!raw) { $("#fd-n", dlg).setAttribute("aria-invalid", "true"); return; }
    const to = friendStats().find(z => !sameName(z.name, name) && sameName(z.name, raw))?.name || raw, old = meets().map(m => [m, m.who]);
    old.forEach(([m, w]) => { if (w.some(n => sameName(n, name))) m.who = w.map(n => sameName(n, name) ? to : n).filter((n, i, a) => a.findIndex(o => sameName(o, n)) === i); });
    save(true); dlg.close(); done(); toast(`${name} heißt jetzt ${to}`, {undo: () => { old.forEach(([m, w]) => { m.who = w; }); save(true); done(); }}); };
}
let fdCalM = null, fdShown = 20;
VIEWS.freunde = v => {
  const render = () => {
    const t = todayISO(), Y = t.slice(0, 4), C = friendMap(), L = [...meets()].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)), past = L.filter(m => m.date <= t), by = L.reduce((o, m) => { (o[m.date] ||= []).push(m); return o; }, {});
    const names = iso => [...new Map((by[iso] || []).flatMap(m => m.who).map(n => [n.toLowerCase(), n])).values()], days = pre => new Set(past.filter(m => m.date.startsWith(pre)).map(m => m.date)).size;
    const today = names(t), per = store.get("fd-per", "y"), R = friendStats(per === "y" ? Y + "-01-01" : per === "12" ? addDays(addMonths(t, -12), 1) : "").filter(f => f.n), top = friendStats(Y + "-01-01")[0];
    const quick = friendStats(addDays(t, -180)).filter(f => f.last || f.next).slice(0, 8), mode = store.get("fd-cal", "m"), cur = t.slice(0, 7); fdCalM ||= cur;
    const cell = iso => { const N = names(iso), F = N.map(n => C.get(n.toLowerCase())), fut = iso > t;
      return `<button type="button" class="sp-cd fd-cd ${N.length ? fut ? "plan" : "on" : fut ? "later" : ""} ${iso === t ? "today" : ""}" data-day="${iso}"${N.length ? ` style="--c:${F[0].c}"` : ""} aria-label="${esc(fmtDate(iso))}: ${N.length ? esc(nameList(N)) + (fut ? ", geplant" : "") : "niemand"}" title="${esc(N.join(", "))}"><span class="dn">${+iso.slice(8)}</span>${N.length ? `<span class="ci">${esc(friendShort(N[0]))}</span>` : ""}${N.length > 1 ? `<b class="x2">+${N.length - 1}</b>` : ""}</button>`; };
    const sum = from => { const P = past.filter(m => from(m.date)); return `<div class="sp-calsum"><span><b class="num">${new Set(P.map(m => m.date)).size}</b> Tage mit Freunden</span><span><b class="num">${new Set(P.flatMap(m => m.who.map(n => n.toLowerCase()))).size}</b> verschiedene Leute</span></div>`; };
    const cal = mode === "y" ? calYearGrid(iso => { const N = names(iso); return N.length ? {c: C.get(N[0].toLowerCase()).c, a: 1, t: nameList(N)} : null; }) + sum(d => d >= addDays(weekStart(t), -364)) : mode === "90" ? cal90Grid(cell) + sum(d => d >= addDays(t, -89)) : calMonthGrid(fdCalM, cell) + sum(d => d.startsWith(fdCalM));
    const M12 = Array.from({length: 12}, (_, i) => shiftMonth(cur, i - 11)).map(m => ({m, n: days(m)})), mx = Math.max(1, ...M12.map(x => x.n)), first = [cur, ...L.map(m => m.date.slice(0, 7))].sort()[0], shown = L.slice(0, fdShown);
    v.innerHTML = `<div class="head"><div><h1>Freunde</h1><p>${today.length ? `Heute mit ${esc(nameList(today))}` : past[0] ? `Zuletzt ${agoTxt(-daysUntil(past[0].date))} mit ${esc(nameList(past[0].who))}` : "Wen hast du getroffen?"}</p></div><div class="actions"><button class="btn primary" type="button" id="fd-new">${I.plus} Treffen</button></div></div>
      ${!L.length ? `<div class="card empty"><b>Trag dein erstes Treffen ein</b><p class="sub" style="margin:6px 0 0">Danach reicht ein Tipp auf den Namen. Tracky zeigt dir, wen du am öftesten siehst und wann du wen zuletzt getroffen hast.</p></div>` : `
      <section class="card"><div class="card-h"><h2>Heute getroffen</h2><span class="muted" style="font-size:12.5px">ein Tipp genügt</span></div><div class="card-b"><div class="fd-pick">${quick.map(f => `<button type="button" data-fdq="${esc(f.name)}" aria-pressed="${today.some(n => sameName(n, f.name))}">${esc(f.name)}</button>`).join("")}<button type="button" id="fd-other">${I.plus} Andere</button></div></div></section>
      <section class="kpis">${kpi("Dieser Monat", String(days(cur)), "Tage mit Freunden")}${kpi("Dieses Jahr", String(days(Y)), "Tage mit Freunden")}${kpi("Am öftesten", top?.n ? esc(top.name) : "–", top?.n ? `${top.n}× in ${Y}` : `noch niemand in ${Y}`)}</section>`}
      <section class="card" id="fd-cal"><div class="card-h"><h2>Kalender</h2><div class="sp-calbar">${mode === "m" ? `<div class="sp-calnav"><button type="button" class="btn ghost sm icon" data-calm="-1" aria-label="Voriger Monat" ${fdCalM <= first ? "disabled" : ""}>‹</button><b>${esc(monthLabel(fdCalM))}</b><button type="button" class="btn ghost sm icon" data-calm="1" aria-label="Nächster Monat" ${fdCalM >= shiftMonth(cur, 12) ? "disabled" : ""}>›</button></div>` : ""}
        <div class="seg" id="fd-mode">${[["m", "Monat"], ["90", "90 Tage"], ["y", "Jahr"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${mode === k}">${l}</button>`).join("")}</div></div></div><div class="card-b">${cal}</div></section>
      ${L.length ? `<section class="grid-2"><div class="card"><div class="card-h"><h2>Am öftesten gesehen</h2><div class="seg" id="fd-per">${[["y", Y], ["12", "12 Monate"], ["all", "Gesamt"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${per === k}">${l}</button>`).join("")}</div></div>
          <div class="card-b" id="fd-rank">${R.map(f => `<button type="button" class="fd-row" data-friend="${esc(f.name)}">${friendAv(f)}<span class="fd-t"><b>${esc(f.name)}</b><i class="fd-bar" style="--w:${(f.n / R[0].n * 100).toFixed(1)}%"></i><small>zuletzt ${agoTxt(-daysUntil(f.last))}</small></span><b class="num">${f.n}×</b></button>`).join("") || `<p class="muted" style="margin:0">In diesem Zeitraum hast du noch kein Treffen eingetragen.</p>`}</div></div>
        <div class="card"><div class="card-h"><h2>Tage pro Monat</h2></div><div class="card-b"><div class="fr-cols fd-mon">${M12.map(x => `<div class="fr-col" title="${esc(monthLabel(x.m))}: ${x.n}"><small class="num">${x.n || ""}</small><div class="fr-cb"><i style="height:${x.n / mx * 100}%"></i></div><small>${esc(parseD(x.m + "-01").toLocaleDateString(LOCALE, {month: "short"}).slice(0, 3))}</small></div>`).join("")}</div></div></div></section>
      <section class="card"><div class="card-h"><h2>Alle Treffen</h2></div><div class="card-b" id="fd-list">${shown.map(m => meetRow(m, C)).join("")}${L.length > fdShown ? `<button class="btn" type="button" id="fd-more" style="margin-top:12px">Mehr anzeigen</button>` : ""}</div></section>` : ""}`;
    collapseIntro(v); bindMeets(v, render);
    $("#fd-new", v).onclick = () => meetDialog(null, render); $("#fd-other", v)?.addEventListener("click", () => meetDialog(null, render)); $("#fd-more", v)?.addEventListener("click", () => { fdShown += 40; render(); });
    $$("[data-day]", v).forEach(b => b.onclick = () => meetDay(b.dataset.day, render)); $$("[data-friend]", v).forEach(b => b.onclick = () => friendDialog(b.dataset.friend, render));
    $$("[data-calm]", v).forEach(b => b.onclick = () => { fdCalM = shiftMonth(fdCalM, +b.dataset.calm); render(); });
    $$("#fd-mode button", v).forEach(b => b.onclick = () => { store.set("fd-cal", b.dataset.v); render(); }); $$("#fd-per button", v).forEach(b => b.onclick = () => { store.set("fd-per", b.dataset.v); render(); });
    $$("[data-fdq]", v).forEach(b => b.onclick = () => { const n = b.dataset.fdq; if (today.some(z => sameName(z, n))) return meetDay(t, render);
      // several taps in a row are one meeting, as long as nothing else was noted for it
      const m = meets().find(z => z.date === t && !z.what && !z.note), rec = m || {id: "m" + uid(), date: t, who: [], what: "", note: ""}, was = rec.who; rec.who = [...was, n]; if (!m) meets().push(rec);
      save(true); haptic(); render(); toast(`${n}: heute eingetragen`, {undo: () => { rec.who = rec.who.filter(z => z !== n); if (!rec.who.length) DB.meets = meets().filter(z => z !== rec); save(true); render(); }}); });
    const heat = $(".sp-heat-wrap", v); if (heat) heat.scrollLeft = heat.scrollWidth;
  };
  render();
};

VIEWS.gratis = v => {
  v.innerHTML = `<div class="head"><div><h1>Gratis</h1><p>Gratis-Kaffee, Essen über die App, Proben, Prämien: alles, was du bekommen hast, ohne zu zahlen. Zählt <b>nicht</b> zum Vermögen und nicht zum Einkommen – nur damit du siehst, was so zusammenkommt.</p></div>
      <div class="actions"><button class="btn primary" type="button" id="fr-add">${I.plus} Gratis-Sache</button></div></div>
    <section class="card fr-quick" id="fr-quick" hidden></section>
    <section class="kpis" id="fr-kpis"></section>
    <section class="grid-2">
      <div class="card"><div class="card-h"><h2>Nach Shop</h2><div class="seg" id="fr-y"></div></div><div class="card-b" id="fr-shops"></div></div>
      <div class="card"><div class="card-h"><h2>Letzte 12 Monate</h2></div><div class="card-b" id="fr-months"></div></div>
    </section>
    <section class="card"><div class="card-h"><h2>Alle Einträge</h2></div><div class="card-b" id="fr-list"></div></section>`;
  const render = () => {
    const F = freebies().slice().sort((a, b) => b.date.localeCompare(a.date)), t = todayISO(), Y = t.slice(0, 4), M = t.slice(0, 7);
    const sum = L => L.reduce((s, x) => s + (+x.value || 0), 0), inY = F.filter(x => x.date.startsWith(Y)), inM = F.filter(x => x.date.startsWith(M));
    const years = [...new Set(F.map(x => x.date.slice(0, 4)))].sort().reverse();
    if (freeYear && freeYear !== "alle" && !years.includes(freeYear)) freeYear = null;
    const fy = freeYear || "alle", sel = fy === "alle" ? F : F.filter(x => x.date.startsWith(fy));
    const shops = [...sel.reduce((m, x) => { const k = x.shop.toLowerCase(), r = m.get(k) || {shop: x.shop, n: 0, v: 0}; r.n++; r.v += +x.value || 0; m.set(k, r); return m; }, new Map()).values()].sort((a, b) => b.v - a.v || b.n - a.n);
    // one tap: what you get again and again
    const C = freeCombos();
    $("#fr-quick").hidden = !C.length;
    $("#fr-quick").innerHTML = C.length ? `<div class="card-h"><h2 class="inl">${I.sparkles}Schnell eintragen</h2><span class="muted" style="font-size:12.5px">ein Tipp = heute bekommen</span></div><div class="card-b"><div class="fr-chips">${C.map((c, i) => `<button type="button" class="fr-chip" data-fq="${i}">${freeLogo(c.shop)}<span><b>${esc(c.item || c.shop)}</b><small>${c.item ? esc(c.shop) + " · " : ""}<span class="num">${eur(c.value)}</span></small></span></button>`).join("")}</div></div>` : "";
    $("#fr-kpis").innerHTML = kpi("Dieses Jahr", eur0(sum(inY)), `<span class="muted">${inY.length} × gratis</span>`, I.sparkles) +
      kpi("Dieser Monat", eur0(sum(inM)), `<span class="muted">${inM.length} × gratis</span>`, I.calendarDays) +
      kpi("Insgesamt", eur0(sum(F)), `<span class="muted">${F.length} Einträge${F.length ? " seit " + fmtDate(F.at(-1).date) : ""}</span>`, I.gift) +
      kpi("Top-Shop", shops[0] ? esc(shops[0].shop) : "–", shops[0] ? `<span class="muted">${shops[0].n} × · <span class="num">${eur0(shops[0].v)}</span></span>` : '<span class="muted">noch nichts</span>', I.trophy);
    $("#fr-y").innerHTML = ["alle", ...years.slice(0, 3)].map(y => `<button type="button" data-v="${y}" aria-pressed="${y === fy}">${y === "alle" ? "Alle" : y}</button>`).join("");
    $$("#fr-y button").forEach(b => b.onclick = () => { freeYear = b.dataset.v; render(); });
    const mx = Math.max(...shops.map(s => s.v), 1);
    $("#fr-shops").innerHTML = shops.length ? `<div class="fr-shops">${shops.slice(0, 10).map(s => `<div class="fr-shop">${freeLogo(s.shop)}<span class="fr-sn"><b>${esc(s.shop)}</b><small>${s.n} ×</small></span><span class="fr-bar"><i style="width:${(s.v / mx * 100).toFixed(1)}%"></i></span><b class="num">${eur0(s.v)}</b></div>`).join("")}</div>` : '<p class="muted" style="margin:0">Noch nichts eingetragen.</p>';
    const months = Array.from({length: 12}, (_, i) => shiftMonth(M, i - 11)), mv = months.map(m => sum(F.filter(x => x.date.startsWith(m)))), mm = Math.max(...mv, 1);
    $("#fr-months").innerHTML = `<div class="fr-cols">${months.map((m, i) => `<div class="fr-col" title="${monthLabel(m)}"><span class="fr-cb"><i style="height:${(mv[i] / mm * 100).toFixed(1)}%"></i></span><small>${monthLabel(m).slice(0, 3)}</small></div>`).join("")}</div>`;
    const byM = F.reduce((m, x) => ((m[x.date.slice(0, 7)] ||= []).push(x), m), {});
    $("#fr-list").innerHTML = F.length ? Object.entries(byM).map(([m, L]) => `<div class="fr-mh"><b>${monthLabel(m)}</b><span class="muted num">${L.length} × · ${eur0(sum(L))}</span></div>${L.map(x => `<div class="plat-row fr-row" data-fe="${x.id}" role="button" tabindex="0"><span class="nm with-logo">${freeLogo(x.shop)}<span><b>${esc(x.item || x.shop)}</b><small>${x.item ? esc(x.shop) + " · " : ""}${fmtDay(x.date)}${x.note ? " · " + esc(x.note) : ""}</small></span></span><span class="num">${eur(x.value)}</span></div>`).join("")}`).join("")
      : emptyAnim("emptybox", "Noch nichts Gratis eingetragen. Gratis-Kaffee bekommen? Tipp auf „Gratis-Sache“.", 110);
    playEmpties($("#fr-list"));
    $$("[data-fq]", v).forEach(b => b.onclick = () => { const c = C[+b.dataset.fq]; freeAdd({shop: c.shop, item: c.item, value: c.value}, render); });
    $$("[data-fe]", v).forEach(el => { const open = () => freeDialog(freebies().find(x => x.id === el.dataset.fe), render); el.onclick = open; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }; });
  };
  $("#fr-add").onclick = () => freeDialog(null, render);
  render();
};
/* ================= View: Sport ================= */
const spSvg = p => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SPI = {
  run: spSvg(`<circle cx="14" cy="4" r="2"/><path d="m7 21 3-6 3 2v5"/><path d="M5 11.5 8 8l4 1 3 3 3 1"/><path d="m10 15 2-6"/>`),
  gym: spSvg(`<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>`),
  other: spSvg(`<path d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6 7 18.2l1.9-5.8L4 8.8h6.1z"/>`),
  swim: spSvg(`<path d="M2 19c2 0 2-1.5 4-1.5S8 19 10 19s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M2 14.5c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><circle cx="17" cy="6" r="2"/><path d="m5 11 4.5-4.5L13 9"/>`),
  sauna: spSvg(`<path d="M8 3c-1.5 1.7 1.5 3.3 0 5M12 3c-1.5 1.7 1.5 3.3 0 5M16 3c-1.5 1.7 1.5 3.3 0 5"/><rect x="3" y="12" width="18" height="8" rx="2"/><path d="M3 16h18"/>`),
  pulse: spSvg(`<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>`),
  timer: spSvg(`<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M10 2h4M19 6l1.5-1.5"/>`),
  repeat: spSvg(`<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>`),
  shoe: spSvg(`<path d="M3 17h17a1 1 0 0 0 1-1c0-2-1.5-3-4-3.5L13 11l-2-4H8L7 9 4 8 3 12z"/><path d="M3 17v2h18v-3"/><path d="M10 10.5 11.5 9M12 12l1.5-1.5"/>`),
  flag: spSvg(`<path d="M4 22V4"/><path d="M4 4h12l-1.5 4L16 12H4"/>`),
  euro: spSvg(`<path d="M18 7a6.5 6.5 0 1 0 0 10"/><path d="M4 10.5h9M4 13.5h9"/>`),
  bolt: spSvg(`<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>`),
  up: spSvg(`<path d="M12 19V5M5 12l7-7 7 7"/>`),
  heart: spSvg(`<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>`),
};
const SPORT = {
  run: {l: "Laufen", e: "🏃", c: "#FF4D6D", c2: "#FF8A5B"},
  gym: {l: "Gym", e: "🏋️", c: "#8B5CF6", c2: "#C084FC"},
  swim: {l: "Schwimmen", e: "🏊", c: "#3B82F6", c2: "#7DD3FC"},
  sauna: {l: "Sauna", e: "🧖", c: "#F59E0B", c2: "#FCD34D"},
  other: {l: "Andere", e: "✨", c: "#06B6D4", c2: "#5EEAD4"},
};
const SP_SHORT = {run: "Laufen", gym: "Gym", swim: "Schwimmen", sauna: "Sauna", other: "Myclubs"};
/* Apple Health brings dozens of sports: each gets its own symbol, colours, emoji and – where there is one – an animation. */
const SPX = {
  bike: spSvg(`<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1.2"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>`),
  hike: spSvg(`<path d="m8 3 4 8 5-5 5 15H2L8 3z"/><path d="M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19"/>`),
  walk: spSvg(`<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4M4 13h4"/>`),
  yoga: spSvg(`<circle cx="12" cy="4.5" r="2"/><path d="M12 7.5v5.5"/><path d="M4.5 10.5 12 13l7.5-2.5"/><path d="M5 20c2.3-2.6 4.6-3.8 7-3.8s4.7 1.2 7 3.8"/><path d="M8.5 17.5 12 13l3.5 4.5"/>`),
  stretch: spSvg(`<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>`),
  box: spSvg(`<path d="M7 11V7a4 4 0 0 1 4-4h3a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H9a2 2 0 0 1-2-2z"/><path d="M7 11H5.5a2 2 0 0 0 0 4H7"/><path d="M9 17v4h8v-4"/><path d="M11 7h4"/>`),
  racket: spSvg(`<ellipse cx="9.5" cy="9.5" rx="5.5" ry="6.5" transform="rotate(-45 9.5 9.5)"/><path d="m13.5 13.5 7 7"/><path d="M6.5 6.5l6 6M5.2 9.6l4.2 4.2M9.6 5.2l4.2 4.2"/><circle cx="19" cy="5" r="2"/>`),
  dance: spSvg(`<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`),
  ski: spSvg(`<circle cx="16" cy="4" r="2"/><path d="m3 17 18 5"/><path d="m7 12 4-4 4 2-2 4 4 3"/><path d="M11 8 8.5 6.5"/>`),
  climb: spSvg(`<path d="M4 21 11 4l9 17"/><path d="M8 13h6"/><circle cx="12.5" cy="9" r="1"/><circle cx="15" cy="16" r="1"/><circle cx="9" cy="17" r="1"/>`),
  ball: spSvg(`<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M21 10.5l-5-.5M17.5 19.5l-3-5M6.5 19.5l3-5M3 10.5l5-.5"/>`),
  row: spSvg(`<path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="m4 14 16-10"/><path d="m17 3 4 2-1.5 2.5-4-2z"/>`),
  stairs: spSvg(`<path d="M3 20h5v-5h5v-5h5V5h3"/>`),
};
const SPA = (k, l, e, c, c2, ic, lottie) => ({k, l, e, c, c2, ic, lottie});
const SP_ACTS = [
  [/^(rad|cycling|spinning|indoor.?cycl|e-?bike|mountainbike|mtb|rennrad)/i, SPA("bike", "Radfahren", "🚴", "#F97316", "#FDBA74", SPX.bike, "spbike")],
  [/^(wandern|hiking|bergwandern|bergsteigen|klettersteig|skitour)/i, SPA("hike", "Wandern", "🥾", "#16A34A", "#86EFAC", SPX.hike, "sphike")],
  [/^(gehen|spazier|walking)/i, SPA("walk", "Spazieren", "🚶", "#0EA5E9", "#7DD3FC", SPX.walk, "spwalk")],
  [/^(yoga|pilates|barre|mind|meditation)/i, SPA("yoga", null, "🧘", "#A855F7", "#E9D5FF", SPX.yoga, "spyoga")],
  [/^(dehnen|stretch|cooldown|mobility|beweglich|flexib|faszien)/i, SPA("stretch", null, "🤸", "#14B8A6", "#99F6E4", SPX.stretch, "spstretch")],
  [/^(box|kickbox|kampfsport|martial|mma|muay|thai|karate|judo|taekwondo)/i, SPA("box", null, "🥊", "#EF4444", "#FCA5A5", SPX.box, "spbox")],
  [/^(tennis|padel|squash|badminton|tischtennis|pickleball|racquet)/i, SPA("racket", null, "🎾", "#65A30D", "#D9F99D", SPX.racket, "sptennis")],
  [/^(tanz|dance|zumba)/i, SPA("dance", "Tanzen", "💃", "#EC4899", "#F9A8D4", SPX.dance, "spdance")],
  [/^(ski|langlauf|snowboard|rodeln)/i, SPA("ski", null, "⛷️", "#38BDF8", "#E0F2FE", SPX.ski, "spski")],
  [/^(kletter|boulder|climb)/i, SPA("climb", null, "🧗", "#D97706", "#FCD34D", SPX.climb, "spclimb")],
  [/^(hiit|crosstrain|crossfit|cardio|zirkel|functional|bootcamp|seilspring|jump|tabata|bodyweight|aerobic)/i, SPA("hiit", null, "⚡", "#CA8A04", "#FDE047", SPI.bolt, "sphiit")],
  [/^(fußball|fussball|basketball|volleyball|handball|soccer|football|hockey|rugby)/i, SPA("ball", null, "⚽", "#22C55E", "#BBF7D0", SPX.ball, null)],
  [/^(rudern|rowing|paddel|kajak|kanu|sup|surf)/i, SPA("row", null, "🚣", "#0891B2", "#67E8F9", SPX.row, null)],
  [/^(treppen|stair)/i, SPA("stairs", "Treppensteigen", "🪜", "#64748B", "#CBD5E1", SPX.stairs, null)],
  [/^(golf)/i, SPA("golf", "Golf", "⛳", "#15803D", "#BBF7D0", SPI.flag, null)],
  [/^(aqua|wasser)/i, SPA("aqua", null, "🌊", "#3B82F6", "#7DD3FC", SPI.swim, "spswim")],
  [/^(lauf|jogg|run)/i, SPA("run2", "Laufen", "🏃", "#FF4D6D", "#FF8A5B", SPI.run, "sprun")],
  [/^(skat|inline|eislauf)/i, SPA("skate", null, "⛸️", "#6366F1", "#C7D2FE", SPI.shoe, "spskate")],
];
const SP_LOTTIE = {run: "sprun", gym: "spgym", swim: "spswim", sauna: "spsauna"};
/** Look of one session: symbol, colours, emoji, label, animation. */
function spVis(s) {
  if (s.type !== "other") return {k: s.type, l: SPORT[s.type].l, e: SPORT[s.type].e, c: SPORT[s.type].c, c2: SPORT[s.type].c2, ic: SPI[s.type], lottie: SP_LOTTIE[s.type]};
  const a = String(s.act || "").trim(), m = SP_ACTS.find(([re]) => re.test(a));
  if (s.via === "myclubs" && !m) return {k: "other", l: a || "Myclubs", e: "✨", c: SPORT.other.c, c2: SPORT.other.c2, ic: SPI.other, lottie: null};
  return m ? {...m[1], l: m[1].k === "walk" ? "Spazieren" : a || m[1].l} : {k: "other", l: a || "Training", e: "✨", c: SPORT.other.c, c2: SPORT.other.c2, ic: SPI.other, lottie: null};
}
const spIconS = (s, cls = "") => { const x = spVis(s); return `<span class="sp-ic ${cls}" style="--c:${x.c};--c2:${x.c2}" aria-hidden="true">${x.ic}</span>`; };
/** A walk is only a workout from one hour on – shorter ones are everyday life and stay out of every count and list. */
const isWalk = s => s.type === "other" && /^(gehen|spazier|walking)/i.test(String(s.act || "").trim());
const spHidden = s => isWalk(s) && !(+s.min >= 60);
const spList = () => sport().sessions.filter(s => !spHidden(s));
const SP_TRAIN = ["run", "gym", "swim", "other"];
/** Sauna is recovery: never a training (no minutes, no unit). */
const isTrain = s => s.type !== "sauna";
const GYM_FOCUS = ["Push", "Pull", "Beine", "Oberkörper", "Ganzkörper", "Core", "Cardio"];
const OTHER_ACTS = ["Yoga", "Pilates", "Boxen", "Spinning", "Bouldern", "Klettern", "Aquafit", "Tennis", "Padel", "HIIT", "Crossfit", "Tanzen", "Rudern", "Radfahren", "Wandern", "Skifahren"];
const SP_EX = {
  Push: ["Bankdrücken", "Schrägbankdrücken", "Schulterdrücken", "Dips", "Seitheben", "Trizepsdrücken"],
  Pull: ["Klimmzüge", "Latziehen", "Rudern", "Kreuzheben", "Bizepscurls", "Face Pulls"],
  Beine: ["Kniebeugen", "Beinpresse", "Rumänisches Kreuzheben", "Ausfallschritte", "Beinstrecker", "Wadenheben"],
  Oberkörper: ["Bankdrücken", "Rudern", "Schulterdrücken", "Latziehen", "Bizepscurls", "Trizepsdrücken"],
  Ganzkörper: ["Kniebeugen", "Bankdrücken", "Kreuzheben", "Klimmzüge", "Schulterdrücken", "Rudern"],
  Core: ["Plank", "Crunches", "Beinheben", "Russian Twists"],
  Cardio: ["Rudergerät", "Crosstrainer", "Laufband", "Ergometer"],
};
const FEEL = ["😫", "😕", "🙂", "😀", "🔥"];
const sport = () => DB.sport || (DB.sport = {sessions: [], goals: {}});
const spArr = k => (sport()[k] ||= []);
const spGoals = () => ({week: 4, km: 15, min: 150, yearKm: 500, unitMin: 30, ...(sport().goals || {})});
const spSessions = () => [...spList()].sort((a, b) => b.date.localeCompare(a.date) || (b.added || "").localeCompare(a.added || ""));
const weekStart = iso => { const d = parseD(iso), w = (d.getDay() + 6) % 7; return addDays(iso, -w); };
const isoWeekNo = iso => { const d = parseD(iso); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const y = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - y) / 864e5 - 3 + (y.getDay() + 6) % 7) / 7); };
const spNum = (v, max = 1) => (+v || 0).toLocaleString("de-DE", {maximumFractionDigits: max});
/** "45" = minutes, "45:30" = mm:ss, "1:05" = h:mm, "1:05:30" = h:mm:ss. */
function parseDur(s) {
  const t = String(s || "").trim().replace(",", "."); if (!t) return NaN;
  if (!t.includes(":")) { const n = +t; return n > 0 ? n : NaN; }
  const p = t.split(":").map(Number); if (p.some(x => !isFinite(x) || x < 0)) return NaN;
  if (p.length === 3) return p[0] * 60 + p[1] + p[2] / 60;
  return p[0] >= 10 ? p[0] + p[1] / 60 : p[0] * 60 + p[1];
}
const fmtDur = m => { if (!(m > 0)) return "–"; const tot = Math.round(m * 60), h = Math.floor(tot / 3600), mm = Math.floor(tot % 3600 / 60), ss = tot % 60;
  return h ? `${h} h ${String(mm).padStart(2, "0")} min` : ss ? `${mm}:${String(ss).padStart(2, "0")} min` : `${mm} min`; };
/** Race times: 1:52:10 / 24:30. */
const fmtClock = m => { if (!(m > 0)) return "–"; const t = Math.round(m * 60), h = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60;
  return h ? `${h}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`; };
const fmtHours = m => (m / 60).toLocaleString("de-DE", {maximumFractionDigits: m >= 600 ? 0 : 1});
const paceOf = s => s.type === "run" && s.km > 0 && s.min > 0 ? s.min / s.km : null;   // minutes per km
const fmtPace = p => { if (!(p > 0)) return "–"; const s = Math.round(p * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const fmtKm = k => (+k || 0).toLocaleString("de-DE", {maximumFractionDigits: k >= 100 ? 0 : 1});
const fmtM = m => m >= 1000 ? (m / 1000).toLocaleString("de-DE", {maximumFractionDigits: 2}) + " km" : Math.round(m).toLocaleString("de-DE") + " m";
/** Money inside the sport section is always shown (privacy mode only hides the wealth figures). */
const spEur = (v, d) => (+v || 0).toLocaleString("de-DE", {style: "currency", currency: "EUR", minimumFractionDigits: d ?? (v % 1 ? 2 : 0), maximumFractionDigits: 2});
const fmtKg = w => (+w || 0).toLocaleString("de-DE", {maximumFractionDigits: 2});
const swimPace = s => s.type === "swim" && s.m > 0 && s.min > 0 ? s.min / (s.m / 100) : null;   // minutes per 100 m
const spTitle = s => s.type === "run" ? `Lauf · ${fmtKm(s.km)} km` : s.type === "gym" ? `Gym${(s.focus || []).length ? " · " + s.focus.join(", ") : ""}`
  : s.type === "swim" ? `Schwimmen${s.m ? " · " + fmtM(s.m) : ""}` : s.type === "sauna" ? `Sauna${s.rounds ? ` · ${s.rounds} ${s.rounds === 1 ? "Gang" : "Gänge"}` : ""}` : (s.act || "Training");
const spIcon = (type, cls = "") => `<span class="sp-ic ${cls}" style="--c:${SPORT[type].c};--c2:${SPORT[type].c2}" aria-hidden="true">${SPI[type]}</span>`;
const myclubsLogo = (size = "sm") => logoBox(favicon("myclubs.com"), "Myclubs", size);
const spDayLabel = iso => { const t = todayISO(); return iso === t ? "Heute" : iso === addDays(t, -1) ? "Gestern" : iso === addDays(t, -2) ? "Vorgestern" : `${WEEKDAYS[parseD(iso).getDay()]}, ${fmtDS(iso)}`; };

/* ---------- what counts as a unit ---------- */
/** A training unit ("Einheit") is a real session of its own: sauna never; anything under the threshold (30 min) never;
    swimming only when nothing else counts that day (then the longest swim) – after the gym it is an add-on, not an extra unit.
    Kilometres and minutes always count. */
function spUnits(all, th = spGoals().unitMin) {
  const set = new Set(), byDay = {};
  all.forEach(s => (byDay[s.date] ||= []).push(s));
  Object.values(byDay).forEach(L => {
    const long = L.filter(s => isTrain(s) && !(+s.min > 0 && +s.min < th)), main = long.filter(s => s.type !== "swim");
    if (main.length) main.forEach(s => set.add(s));
    else if (long.length) set.add(long.reduce((b, s) => (+s.min || 0) > (+b.min || 0) ? s : b));
  });
  return set;
}
/** Why a session is not a unit (shown in the history). */
const spWhyNot = (s, units, th = spGoals().unitMin) => units.has(s) ? "" : !isTrain(s) ? "Erholung" : +s.min > 0 && +s.min < th ? `unter ${th} min` : "Zusatz";

/* ---------- strength ---------- */
/** Estimated one-rep max (Epley); reps above 12 say little about the maximum. */
const e1rm = (w, r) => w > 0 && r > 0 ? (r === 1 ? w : w * (1 + Math.min(r, 12) / 30)) : 0;
const exKey = n => String(n || "").trim().toLowerCase();
const setsTxt = sets => { const S = (sets || []).filter(z => z.r > 0); if (!S.length) return "";
  const same = S.every(z => z.r === S[0].r && (+z.w || 0) === (+S[0].w || 0));
  return same ? `${S.length}×${S[0].r}${S[0].w ? " · " + fmtKg(S[0].w) + " kg" : " Wdh."}` : S.map(z => z.w ? `${z.r}×${fmtKg(z.w)}` : `${z.r}`).join(" · ") + (S.some(z => z.w) ? " kg" : " Wdh."); };
/** Every exercise with its history: best set (by estimated max), heaviest weight, volume. Bodyweight exercises rank by reps. */
function spLifts(list = spList()) {
  const M = new Map();
  [...list].filter(s => s.type === "gym" && s.ex?.length).sort((a, b) => a.date.localeCompare(b.date)).forEach(s => s.ex.forEach(e => {
    const k = exKey(e.n); if (!k) return;
    const x = M.get(k) || {n: String(e.n).trim(), hist: []};
    let best = null, vol = 0, maxW = 0, reps = 0;
    (e.sets || []).forEach(z => { const r = +z.r || 0, w = +z.w || 0; if (!r) return; vol += r * w; reps += r; maxW = Math.max(maxW, w);
      const v = w > 0 ? e1rm(w, r) : r; if (!best || (w > 0) > (best.w > 0) || ((w > 0) === (best.w > 0) && v > best.v)) best = {v, w, r}; });
    if (best) { x.hist.push({date: s.date, s, best, vol, maxW, reps, sets: e.sets}); M.set(k, x); }
  }));
  return [...M.values()].map(x => ({...x, key: exKey(x.n), last: x.hist.at(-1), bw: x.hist.every(h => !h.maxW),
    pr: x.hist.reduce((b, h) => !b || h.best.v > b.best.v ? h : b, null), cnt: x.hist.length}))
    .sort((a, b) => b.cnt - a.cnt || b.last.date.localeCompare(a.last.date));
}
const liftVal = (b, bw) => bw ? `${b.r} Wdh.` : `${fmtKg(b.w)} kg × ${b.r}`;

/** All numbers the page, the badges and the story need. */
function spStats(list = spList()) {
  const all = [...list].sort((a, b) => a.date.localeCompare(b.date)), S = all.filter(isTrain), unit = spUnits(all), U = all.filter(s => unit.has(s));
  const runs = S.filter(s => s.type === "run"), gyms = S.filter(s => s.type === "gym"), others = S.filter(s => s.type === "other"), swims = S.filter(s => s.type === "swim"), saunas = all.filter(s => s.type === "sauna");
  const sum = (a, f) => a.reduce((t, x) => t + (+f(x) || 0), 0);
  const weeks = {}; all.forEach(s => { const w = weekStart(s.date), x = weeks[w] ||= {n: 0, km: 0, min: 0, sauna: 0, days: new Set()};
    if (!isTrain(s)) { x.sauna++; return; } if (unit.has(s)) x.n++; x.km += s.type === "run" ? +s.km || 0 : 0; x.min += +s.min || 0; x.days.add(s.date); });
  const trainDays = new Set(S.map(s => s.date)), swPaced = swims.filter(w => w.m >= 400 && swimPace(w));
  const paced = runs.filter(r => r.km >= 3 && paceOf(r));
  const best = (arr, f) => arr.reduce((b, x) => (b == null || f(x) > f(b) ? x : b), null);
  const wd = Array(7).fill(0); U.forEach(s => wd[parseD(s.date).getDay()]++);
  const focus = {}; gyms.forEach(g => (g.focus || []).forEach(f => focus[f] = (focus[f] || 0) + 1));
  const acts = {}; others.forEach(o => { const k = spVis(o).l; acts[k] = (acts[k] || 0) + 1; });
  const est = d => { const c = runs.filter(r => r.km >= d && paceOf(r)); const b = c.length ? c.reduce((m, r) => paceOf(r) < paceOf(m) ? r : m) : null; return b ? {r: b, time: paceOf(b) * d} : null; };
  return {all, S, U, unit, runs, gyms, others, swims, saunas, n: U.length, km: sum(runs, r => r.km), min: sum(S, s => s.min), weeks, wd, focus, acts,
    swimM: sum(swims, w => w.m), longestSwim: best(swims.filter(w => w.m > 0), w => +w.m), fastestSwim: swPaced.length ? swPaced.reduce((m, w) => swimPace(w) < swimPace(m) ? w : m) : null,
    saunaMin: sum(saunas, x => x.min), rounds: sum(saunas, x => x.rounds), saunaAfter: saunas.filter(x => trainDays.has(x.date)).length, myclubs: all.filter(x => x.via === "myclubs").length,
    longest: best(runs, r => +r.km || 0), longestSession: best(S, s => +s.min || 0), fastest: paced.length ? paced.reduce((m, r) => paceOf(r) < paceOf(m) ? r : m) : null,
    best5: est(5), best10: est(10), bestWeekKm: Math.max(0, ...Object.values(weeks).map(w => w.km)), bestWeekN: Math.max(0, ...Object.values(weeks).map(w => w.n)),
    topDay: wd.indexOf(Math.max(...wd)), weekendN: wd[0] + wd[6]};
}
/** Weeks in a row that reached the weekly goal (the running week counts once it is reached). */
function spStreak(st = spStats(), goal = spGoals().week) {
  const ok = w => (st.weeks[w]?.n || 0) >= goal;
  let w = weekStart(todayISO()), cur = 0;
  if (!ok(w)) w = addDays(w, -7);
  while (ok(w)) { cur++; w = addDays(w, -7); }
  let bestRun = 0, run = 0; const keys = Object.keys(st.weeks).sort();
  if (keys.length) for (let x = keys[0]; x <= weekStart(todayISO()); x = addDays(x, 7)) { run = ok(x) ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
  return {cur, best: Math.max(bestRun, cur)};
}
function spBadges(st = spStats()) {
  const sk = spStreak(st), fast = st.fastest ? paceOf(st.fastest) : 99, nActs = Object.keys(st.acts).length;
  const lifts = spLifts(st.all), chDone = spArr("challenges").filter(c => spChValue(c) >= c.target).length;
  const heavy = Math.max(0, ...lifts.filter(l => !l.bw).map(l => l.pr.best.w)), races = spArr("races").filter(r => spRaceResult(r)).length;
  const B = (id, e, t, sub, have, need) => ({id, e, t, sub, have: Math.min(have, need), need, ok: have >= need});
  return [
    B("first", SPI.shoe, "Erster Schritt", "Die erste Einheit", st.n, 1),
    B("n10", "10", "Dranbleiber", "10 Einheiten", st.n, 10),
    B("n50", "50", "Halbe Hundert", "50 Einheiten", st.n, 50),
    B("n100", "100", "Hundert", "100 Einheiten", st.n, 100),
    B("k10", SPI.run, "10-km-Lauf", "Ein Lauf ab 10 km", st.longest ? +st.longest.km : 0, 10),
    B("hm", "21", "Halbmarathon", "Ein Lauf ab 21,1 km", st.longest ? +st.longest.km : 0, 21.0975),
    B("m", "42", "Marathon", "Ein Lauf ab 42,2 km", st.longest ? +st.longest.km : 0, 42.195),
    B("km100", SPI.flag, "100 km", "100 km gelaufen", st.km, 100),
    B("km500", I.pin, "500 km", "500 km gelaufen", st.km, 500),
    B("km1000", I.globe, "1.000 km", "1.000 km gelaufen", st.km, 1000),
    B("sub5", SPI.timer, "Unter 5:00", "Pace unter 5:00 /km ab 3 km", fast < 5 ? 1 : 0, 1),
    B("g25", SPI.gym, "Gym-Stammgast", "25× im Gym", st.gyms.length, 25),
    B("g100", SPI.gym, "Iron 100", "100× im Gym", st.gyms.length, 100),
    B("lift10", I.book, "Logbuch", "10 Gym-Einheiten mit Übungen", st.gyms.filter(g => g.ex?.length).length, 10),
    B("kg100", I.trophy, "Dreistellig", "Eine Übung mit 100 kg", heavy, 100),
    B("s4", I.flame, "4 Wochen am Stück", "Wochenziel 4× in Folge", sk.best, 4),
    B("s12", I.flame, "12 Wochen am Stück", "Wochenziel 12× in Folge", sk.best, 12),
    B("w5", I.calendar, "Volle Woche", "5 Einheiten in einer Woche", st.bestWeekN, 5),
    B("expl", I.compass, "Entdecker", "5 verschiedene Sportarten", nActs, 5),
    B("wknd", I.sun, "Wochenend-Krieger", "10 Einheiten am Wochenende", st.weekendN, 10),
    B("sw10", SPI.swim, "Wasserratte", "10× Schwimmen", st.swims.length, 10),
    B("sw5k", SPI.swim, "5 km geschwommen", "5 km im Wasser", st.swimM / 1000, 5),
    B("sa10", SPI.sauna, "Sauna-Fan", "10× Sauna", st.saunas.length, 10),
    B("sa25", SPI.sauna, "Aufguss-Profi", "25× Sauna", st.saunas.length, 25),
    B("sasp", I.droplet, "Erst schwitzen, dann Sauna", "10× Sauna nach dem Training", st.saunaAfter, 10),
    B("my25", I.tag, "Myclubs-Stammgast", "25 Besuche über Myclubs", st.myclubs, 25),
    B("ch1", I.target, "Challenge gemeistert", "Eine Monats-Challenge geschafft", chDone, 1),
    B("ch6", I.target, "Challenge-Profi", "6 Monats-Challenges geschafft", chDone, 6),
    B("race", SPI.flag, "Startnummer", "Einen Wettkampf gelaufen", races, 1),
  ];
}
const spBadgeHTML = (b, big) => `<div class="sp-badge ${b.ok ? "ok" : ""} ${big ? "big" : ""}" title="${esc(b.t)} – ${esc(b.sub)}"><span class="sp-medal"><i>${b.e}</i></span><b>${esc(b.t)}</b><small>${b.ok ? esc(b.sub) : `${b.need > 1 ? `${fmtKm(b.have)} / ${fmtKm(b.need)}` : esc(b.sub)}`}</small>${!b.ok && b.need > 1 ? `<span class="sp-bp"><i style="width:${b.have / b.need * 100}%"></i></span>` : ""}</div>`;

/* ---------- money: subscriptions per visit ---------- */
const SUB_KINDS = {
  myclubs: {l: "Myclubs", sub: "alle Besuche über Myclubs", f: s => s.via === "myclubs"},
  gym: {l: "Fitnessstudio", sub: "Gym-Einheiten (ohne Myclubs)", f: s => s.type === "gym" && s.via !== "myclubs"},
  swim: {l: "Schwimmbad", sub: "Schwimmen (ohne Myclubs)", f: s => s.type === "swim" && s.via !== "myclubs"},
  sauna: {l: "Sauna / Therme", sub: "Sauna (ohne Myclubs)", f: s => s.type === "sauna" && s.via !== "myclubs"},
  place: {l: "Bestimmter Ort", sub: "alles an einem Ort", f: (s, x) => !!x.place && exKey(s.place) === exKey(x.place)},
  all: {l: "Alles", sub: "jede Einheit", f: () => true},
};
const subMonthly = x => (+x.price || 0) / (x.per === "year" ? 12 : 1);
const subActive = (x, M) => (!x.from || M >= x.from) && (!x.to || M <= x.to);
/** Visits = days with a matching session (gym + sauna on one day is one visit). */
const subVisits = (x, from, to) => new Set(spList().filter(s => s.date.slice(0, 7) >= from && s.date.slice(0, 7) <= to && SUB_KINDS[x.kind || "all"].f(s, x)).map(s => s.date)).size;
function subCost(x) {
  const M = todayISO().slice(0, 7), cur = subActive(x, M), vis = subVisits(x, M, M), mo = subMonthly(x);
  let months = 0, from = M; for (let m = M, i = 0; i < 12; i++, m = prevMonth(m)) if (subActive(x, m)) { months++; from = m; }
  const v12 = months ? subVisits(x, from, M) : 0, cost12 = months * mo;
  return {cur, vis, mo, per: vis ? mo / vis : null, months, v12, cost12, per12: v12 ? cost12 / v12 : null, even: x.single > 0 ? Math.ceil(mo / x.single) : null};
}
/** What sport costs this year so far: subscriptions + shoes bought this year. */
function spYearCost(Y = todayISO().slice(0, 4)) {
  const M = todayISO().slice(0, 7); let subs = 0;
  spArr("subs").forEach(x => { for (let m = Y + "-01"; m <= M; m = shiftMonth(m, 1)) if (subActive(x, m)) subs += subMonthly(x); });
  const shoes = spArr("shoes").filter(z => (z.since || "").startsWith(Y)).reduce((t, z) => t + (+z.price || 0), 0);
  return {subs, shoes, tot: subs + shoes};
}
/* ---------- shoes ---------- */
const shoeKm = z => (+z.km0 || 0) + sport().sessions.filter(s => s.type === "run" && s.shoe === z.id).reduce((t, s) => t + (+s.km || 0), 0);
const shoeLimit = z => +z.limit || 700;
const activeShoes = () => spArr("shoes").filter(z => !z.retired);
const defaultShoe = () => { const act = activeShoes(); if (!act.length) return ""; const last = spSessions().find(s => s.type === "run" && s.shoe); return act.some(z => z.id === last?.shoe) ? last.shoe : act[0].id; };
/* ---------- races ---------- */
/** Riegel: T2 = T1 · (D2/D1)^1.06 – the best recent run (last 180 days, else all) predicts the race. */
function spPredict(km) {
  const runs = sport().sessions.filter(s => s.type === "run" && s.km >= 3 && s.min > 0), cut = addDays(todayISO(), -180), recent = runs.filter(s => s.date >= cut), pool = recent.length ? recent : runs;
  let best = null; pool.forEach(r => { const t = r.min * Math.pow(km / r.km, 1.06); if (!best || t < best.t) best = {t, r}; });
  return best;
}
const spRaceResult = x => sport().sessions.filter(s => s.type === "run" && (s.race === x.id || (s.date === x.date && s.km >= x.km * .9))).sort((a, b) => (b.race === x.id) - (a.race === x.id))[0] || null;
const RACE_DIST = [[5, "5 km"], [10, "10 km"], [21.0975, "Halbmarathon"], [42.195, "Marathon"]];
const raceDist = km => RACE_DIST.find(d => Math.abs(d[0] - km) < .05)?.[1] || fmtKm(km) + " km";
/* ---------- monthly challenges ---------- */
const CH_KINDS = {
  km: {l: "km laufen", u: "km", v: L => L.filter(s => s.type === "run").reduce((t, s) => t + (+s.km || 0), 0), def: 50, step: 5},
  units: {l: "Einheiten", u: "Einheiten", v: L => spUnits(L).size, def: 12, step: 1},
  hours: {l: "Stunden aktiv", u: "h", v: L => L.filter(isTrain).reduce((t, s) => t + (+s.min || 0), 0) / 60, def: 15, step: 1},
  gym: {l: "Gym-Einheiten", u: "Gym", v: L => L.filter(s => s.type === "gym").length, def: 8, step: 1},
  swim: {l: "km schwimmen", u: "km", v: L => L.filter(s => s.type === "swim").reduce((t, s) => t + (+s.m || 0), 0) / 1000, def: 5, step: 1},
  sauna: {l: "Saunagänge", u: "Sauna", v: L => L.filter(s => s.type === "sauna").length, def: 4, step: 1},
};
const spChValue = c => CH_KINDS[c.kind]?.v(spList().filter(s => s.date.startsWith(c.month))) || 0;
/** Suggested targets: a little more than the average of the last three months. */
function spChPresets(M = todayISO().slice(0, 7)) {
  const ms = [prevMonth(M), prevMonth(prevMonth(M)), prevMonth(prevMonth(prevMonth(M)))], all = spList();
  return Object.entries(CH_KINDS).map(([k, d]) => {
    const vals = ms.map(m => d.v(all.filter(s => s.date.startsWith(m)))), avg = vals.reduce((a, b) => a + b, 0) / 3;
    const used = k === "units" || k === "hours" || vals.some(v => v > 0);
    const t = Math.max(d.step, Math.round((avg ? avg * 1.15 : d.def) / d.step) * d.step);
    return used ? {kind: k, target: t} : null;
  }).filter(Boolean);
}

/* ---------- capture ---------- */
/** The day the quick buttons and favourites write to (Heute / Gestern / Vorgestern) – resets on a new day. */
const spPickDay = () => { const x = store.get("sp-day", null); return x && x.at === todayISO() ? Math.max(0, Math.min(2, x.d | 0)) : 0; };
const spPickDate = () => addDays(todayISO(), -spPickDay());
/** One tap per day: the last seven days as buttons, any other date behind the calendar button (it opens the system picker directly). */
const spDayStrip = (sel, id = "sp-d") => { const t = todayISO(), days = Array.from({length: 7}, (_, i) => addDays(t, -i)), other = !days.includes(sel);
  return `<div class="sp-dstrip" role="radiogroup" aria-label="Tag">${days.map((d, i) => `<button type="button" role="radio" data-day="${d}" aria-checked="${d === sel}"><small>${i === 0 ? "Heute" : i === 1 ? "Gestern" : WEEKDAYS[parseD(d).getDay()].slice(0, 2)}</small><b>${parseD(d).getDate()}.</b></button>`).join("")}
    <label class="sp-dpick ${other ? "on" : ""}" title="Anderes Datum">${I.calendar}<span>${other ? esc(fmtDS(sel)) : "Datum"}</span><input type="date" id="${id}" value="${esc(sel)}" max="${addDays(t, 1)}" aria-label="Anderes Datum"></label></div>`; };
function bindDayStrip(root, get, set) {
  const inp = $(".sp-dstrip input[type=date]", root);
  const paint = () => { const v = get(), btns = $$(".sp-dstrip [data-day]", root), hit = btns.some(b => b.dataset.day === v);
    btns.forEach(b => b.setAttribute("aria-checked", b.dataset.day === v)); const pk = $(".sp-dpick", root); pk.classList.toggle("on", !hit);
    $(".sp-dpick span", root).textContent = hit ? "Datum" : fmtDS(v); if (inp.value !== v) inp.value = v; };
  $$(".sp-dstrip [data-day]", root).forEach(b => b.onclick = () => { set(b.dataset.day); paint(); });
  inp.onchange = () => { if (inp.value) { set(inp.value); paint(); } };
  paint(); return paint;
}

/** After saving: one celebration at most – record, strength record, badge, challenge, weekly goal – else a short toast. */
function spCelebrate(before, recs, fallback) {
  const rec = recs[0], after = spStats(), badgesBefore = new Set(spBadges(before).filter(b => b.ok).map(b => b.id)), nb = spBadges(after).find(b => b.ok && !badgesBefore.has(b.id)), g = spGoals().week;
  const wk = weekStart(rec.date), wkB = before.weeks[wk]?.n || 0, wkA = after.weeks[wk]?.n || 0;
  const pr = rec.type === "run" && before.runs.length && (rec.km > (+before.longest?.km || 0) ? `Längster Lauf: ${fmtKm(rec.km)} km` : rec.km >= 3 && before.fastest && rec.min / rec.km < paceOf(before.fastest) ? `Schnellste Pace: ${fmtPace(rec.min / rec.km)} /km` : "");
  let lift = ""; if (rec.type === "gym" && rec.ex?.length) { const L0 = new Map(spLifts(before.all).map(l => [l.key, l])), L1 = spLifts(after.all);
    for (const e of rec.ex) { const a = L1.find(l => l.key === exKey(e.n)), b = L0.get(exKey(e.n)); if (a && b && !a.bw && a.pr.s === rec && a.pr.best.v > b.pr.best.v + .01) { lift = `${a.n}: ${liftVal(a.pr.best)}`; break; } } }
  const M = rec.date.slice(0, 7), chNew = spArr("challenges").filter(c => c.month === M).find(c => { const v = CH_KINDS[c.kind].v(before.all.filter(s => s.date.startsWith(M))); return v < c.target && spChValue(c) >= c.target; });
  if (pr) celebrate("Neuer Rekord!", pr, true, "confetti", "sptrophy");
  else if (lift) celebrate("Kraft-Rekord!", lift, true, "confetti", "sptrophy");
  else if (chNew) celebrate("Challenge geschafft!", `${fmtKm(chNew.target)} ${CH_KINDS[chNew.kind].l} im ${monthLabel(M).split(" ")[0]}`, true, "confetti", "sptrophy");
  else if (nb) celebrate(nb.t, "Abzeichen freigeschaltet: " + nb.sub, true, "confetti", "sptrophy");
  else if (wk === weekStart(todayISO()) && wkB < g && wkA >= g) celebrate("Wochenziel geschafft!", `${g} Einheiten diese Woche`, true);
  else fallback();
}
const spSavedMsg = (recs, unitsBefore) => { const r = recs[0], units = spUnits(spList()), counted = units.has(r), why = spWhyNot(r, units);
  return `${{run: "Lauf", gym: "Gym", swim: "Schwimmen", sauna: "Sauna", other: r.act || "Training"}[r.type]}${recs.length > 1 ? " + Sauna" : ""} · ${spDayLabel(r.date)} gespeichert${counted ? "" : ` (${why}, keine eigene Einheit)`}`; };
const spPush = rec => { const s = {id: "sp" + uid(), added: new Date().toISOString(), ...rec}; sport().sessions.push(s); return s; };

function sportDialog(type, s, done = () => go(true), preset = {}) {
  const isNew = !s, th = spGoals().unitMin;
  const x = s ? {...s, focus: [...(s.focus || [])], ex: (s.ex || []).map(e => ({n: e.n, sets: (e.sets || []).map(z => ({...z}))}))}
    : {type: type || "run", date: spPickDate(), focus: [], ex: [], via: type === "other" ? "myclubs" : "", feel: 3, rounds: type === "sauna" ? 3 : null, shoe: defaultShoe(), ...preset};
  let withSauna = false, afterRounds = 3;
  const lastOf = t => spSessions().find(z => z.type === t && z !== s);
  const lifts = spLifts(), liftOf = n => lifts.find(l => l.key === exKey(n));
  const minTxt = m => m ? String(Math.round(m * 60) % 60 ? `${Math.floor(m)}:${String(Math.round(m * 60) % 60).padStart(2, "0")}` : Math.round(m)) : "";
  openDlg(`<form id="spf" class="sp-form sp-open"><div class="dlg-h"><h2>${isNew ? "Einheit erfassen" : "Einheit bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="sp-types" role="radiogroup" aria-label="Sportart">${Object.entries(SPORT).map(([k, m]) => `<button type="button" role="radio" data-t="${k}" style="--c:${m.c};--c2:${m.c2}">${SPI[k]}<b>${k === "other" ? "Myclubs & Co." : m.l}</b></button>`).join("")}</div>
      ${spDayStrip(x.date)}
      <div class="field"><label for="sp-m">Dauer</label><div class="sp-durrow"><input class="input n" id="sp-m" inputmode="decimal" value="${esc(minTxt(x.min))}" placeholder="Minuten, z. B. 45 oder 45:30" autocomplete="off">
        <div class="sp-chips" id="sp-mq">${[30, 45, 60, 75, 90].map(m => `<button type="button" data-m="${m}">${m}</button>`).join("")}</div></div><small class="hint" id="sp-mh"></small></div>
      <div data-for="run"><div class="row2"><div class="field"><label for="sp-k">Distanz (km)</label><input class="input n" id="sp-k" inputmode="decimal" value="${x.km ? esc(String(x.km).replace(".", ",")) : ""}" placeholder="z. B. 8,2"></div>
        <div class="field"><label for="sp-e">Höhenmeter <span class="muted">(optional)</span></label><input class="input n" id="sp-e" inputmode="numeric" value="${x.elev || ""}" placeholder="z. B. 120"></div></div>
        <div class="sp-chips" id="sp-kq" style="margin-top:8px">${[5, 7.5, 10, 15, 21.1].map(k => `<button type="button" data-k="${k}">${fmtKm(k)} km</button>`).join("")}</div>
        <div class="sp-pace" id="sp-pace" aria-live="polite"></div>
        ${spArr("shoes").length ? `<div class="field" style="margin-top:12px"><span class="lbl">Schuh</span><div class="sp-chips" id="sp-sh">${[...activeShoes(), ...spArr("shoes").filter(z => z.retired && z.id === x.shoe)].map(z => `<button type="button" data-sh="${z.id}">${esc(z.name)}</button>`).join("")}<button type="button" data-sh="">ohne</button></div></div>` : ""}</div>
      <div data-for="swim"><div class="field"><label for="sp-sm">Strecke in Metern <span class="muted">(optional)</span></label><input class="input n" id="sp-sm" inputmode="numeric" value="${x.m || ""}" placeholder="z. B. 1500"></div>
        <div class="sp-chips" id="sp-smq" style="margin-top:8px">${[500, 1000, 1500, 2000, 3000].map(m => `<button type="button" data-sm="${m}">${fmtM(m)}</button>`).join("")}</div>
        <div class="sp-pace swim" id="sp-spc" aria-live="polite"></div></div>
      <div data-for="sauna" class="field"><span class="lbl">Saunagänge</span><div class="sp-chips" id="sp-ro">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-ro="${n}">${n} ${n === 1 ? "Gang" : "Gänge"}</button>`).join("")}</div></div>
      <div data-for="gym" class="field"><span class="lbl">Fokus</span><div class="sp-chips" id="sp-fo">${GYM_FOCUS.map(f => `<button type="button" data-f="${esc(f)}">${esc(f)}</button>`).join("")}</div></div>
      <div data-for="gym" class="sp-exbox"><div class="sp-exhead"><span class="lbl">Übungen <span class="muted">(optional)</span></span><button type="button" class="btn ghost sm" id="sp-exlast" hidden>${SPI.repeat} Wie letztes Mal</button></div>
        <div id="sp-ex"></div><div class="sp-chips" id="sp-exq"></div>
        <datalist id="sp-exl">${[...new Set([...lifts.map(l => l.n), ...Object.values(SP_EX).flat()])].map(n => `<option value="${esc(n)}">`).join("")}</datalist></div>
      <div data-for="other" class="field"><label for="sp-a">Aktivität</label><input class="input" id="sp-a" value="${esc(x.act || "")}" list="sp-al" placeholder="z. B. Yoga, Boxen, Bouldern" autocomplete="off"><datalist id="sp-al">${[...new Set([...spSessions().map(z => z.act).filter(Boolean), ...OTHER_ACTS])].map(a => `<option value="${esc(a)}">`).join("")}</datalist></div>
      <div data-for="gym swim sauna other" class="sp-via-box"><label class="sp-myc"><input type="checkbox" role="switch" class="sw" id="sp-my" ${x.via === "myclubs" ? "checked" : ""}>${myclubsLogo()}<span><b>Über Myclubs</b><small>Besuch mit deiner Myclubs-Mitgliedschaft</small></span></label>
        <div class="field"><label for="sp-pl">Studio / Ort <span class="muted">(optional)</span></label><input class="input" id="sp-pl" value="${esc(x.place || "")}" list="sp-pll" placeholder="z. B. Studio, Bad, Therme" autocomplete="off"><datalist id="sp-pll">${[...new Set(spSessions().map(z => z.place).filter(Boolean))].map(a => `<option value="${esc(a)}">`).join("")}</datalist></div></div>
      ${isNew ? `<div data-for="run gym swim other" class="sp-after"><label class="sp-myc"><input type="checkbox" role="switch" class="sw" id="sp-af"><span class="sp-ic sm" style="--c:${SPORT.sauna.c};--c2:${SPORT.sauna.c2}">${SPI.sauna}</span><span><b>Danach noch Sauna</b><small>wird als Erholung am selben Tag gespeichert</small></span></label>
        <div class="sp-after-b" hidden><div class="sp-chips" id="sp-afr">${[1, 2, 3, 4].map(n => `<button type="button" data-afr="${n}">${n} ${n === 1 ? "Gang" : "Gänge"}</button>`).join("")}</div><div class="field" style="max-width:200px"><label for="sp-afm">Dauer Sauna</label><input class="input n" id="sp-afm" inputmode="decimal" value="45" placeholder="Minuten"></div></div></div>` : ""}
      <div class="field"><span class="lbl">Wie war's?</span><div class="sp-feel" id="sp-fe">${FEEL.map((f, i) => `<button type="button" data-fe="${i + 1}" aria-label="Gefühl ${i + 1} von 5">${f}</button>`).join("")}</div></div>
      <div class="field"><label for="sp-n">Notiz</label><input class="input" id="sp-n" value="${esc(x.note || "")}" placeholder="z. B. Intervalle 6×400 m, neues Bankdrück-Maximum"></div>
      <div class="hint" id="sp-msg" aria-live="polite"></div></div>
    <div class="dlg-f">${!isNew ? `<div class="inl" style="gap:6px"><button class="btn danger" type="button" data-del>Entfernen</button><button class="btn" type="button" data-again title="Mit denselben Werten heute nochmal eintragen">${SPI.repeat} Heute nochmal</button></div>` : "<span></span>"}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);

  /* exercises: rebuilt only on structural changes, typing just updates the data */
  const exSug = () => { const have = new Set(x.ex.map(e => exKey(e.n))), mine = lifts.filter(l => !x.focus.length || l.hist.some(h => (h.s.focus || []).some(f => x.focus.includes(f)))).map(l => l.n);
    const base = x.focus.length ? x.focus.flatMap(f => SP_EX[f] || []) : SP_EX.Ganzkörper;
    return [...new Set([...mine, ...base])].filter(n => !have.has(exKey(n))).slice(0, 8); };
  const prefill = n => { const l = liftOf(n); return l ? l.last.sets.map(z => ({r: z.r, w: z.w})) : [{r: 10, w: ""}, {r: 10, w: ""}, {r: 10, w: ""}]; };
  const lastGym = () => { const L = spSessions().filter(z => z.type === "gym" && z !== s && z.ex?.length); return L.find(z => x.focus.length && (z.focus || []).some(f => x.focus.includes(f))) || (x.focus.length ? null : L[0]); };
  const drawEx = () => {
    $("#sp-ex", dlg).innerHTML = x.ex.map((e, i) => { const l = liftOf(e.n);
      return `<div class="sp-exb" data-ei="${i}"><div class="sp-exh"><input class="input sp-exn" data-en value="${esc(e.n)}" list="sp-exl" placeholder="Übung, z. B. Bankdrücken" autocomplete="off" aria-label="Übung ${i + 1}"><button type="button" class="btn ghost sm icon" data-exdel aria-label="Übung entfernen">${I.x}</button></div>
        ${l ? `<small class="sp-exprev">Zuletzt ${esc(fmtDS(l.last.date))}: ${esc(setsTxt(l.last.sets))}${l.bw ? "" : ` · Rekord ≈ ${fmtKg(Math.round(l.pr.best.v))} kg`}</small>` : ""}
        <div class="sp-sets">${e.sets.map((z, j) => `<div class="sp-set" data-si="${j}"><span class="sn">${j + 1}</span><input class="input n" data-r inputmode="numeric" value="${z.r ?? ""}" placeholder="Wdh." aria-label="Wiederholungen Satz ${j + 1}"><span class="x">×</span><input class="input n" data-w inputmode="decimal" value="${z.w ? esc(String(z.w).replace(".", ",")) : ""}" placeholder="kg" aria-label="Gewicht Satz ${j + 1}"><span class="u">kg</span><button type="button" class="sp-setdel" data-sdel aria-label="Satz ${j + 1} entfernen">×</button></div>`).join("")}</div>
        <button type="button" class="sp-addset" data-sadd>+ Satz</button></div>`; }).join("");
    $("#sp-exq", dlg).innerHTML = exSug().map(n => `<button type="button" data-exa="${esc(n)}">+ ${esc(n)}</button>`).join("") + `<button type="button" data-exa="">+ Andere Übung</button>`;
    const lg = lastGym(), b = $("#sp-exlast", dlg); b.hidden = !lg || x.ex.length > 0; if (lg) b.title = `${spTitle(lg)} vom ${fmtDate(lg.date)}`;
  };
  $("#sp-exlast", dlg).onclick = () => { const lg = lastGym(); if (!lg) return; x.ex = lg.ex.map(e => ({n: e.n, sets: e.sets.map(z => ({...z}))})); if (!x.focus.length) x.focus = [...(lg.focus || [])]; drawEx(); paint(); };
  $("#sp-exq", dlg).onclick = e => { const b = e.target.closest("[data-exa]"); if (!b) return; const n = b.dataset.exa; x.ex.push({n, sets: n ? prefill(n) : [{r: 10, w: ""}]}); drawEx();
    if (!n) $$(".sp-exn", dlg).at(-1)?.focus(); };
  const exBox = $("#sp-ex", dlg);
  exBox.oninput = e => { const b = e.target.closest("[data-ei]"); if (!b) return; const E = x.ex[+b.dataset.ei];
    if (e.target.matches("[data-en]")) { E.n = e.target.value; return; }
    const st = e.target.closest("[data-si]"), z = E.sets[+st.dataset.si], v = parseNum(e.target.value);
    if (e.target.matches("[data-r]")) z.r = okNum(v) ? Math.round(v) : null; else z.w = okNum(v) ? v : ""; };
  exBox.addEventListener("change", e => { if (!e.target.matches("[data-en]")) return; const E = x.ex[+e.target.closest("[data-ei]").dataset.ei];
    if (liftOf(E.n) && E.sets.every(z => !z.w)) { E.sets = prefill(E.n); drawEx(); } });
  exBox.onclick = e => { const b = e.target.closest("[data-ei]"); if (!b) return; const i = +b.dataset.ei;
    if (e.target.closest("[data-exdel]")) { x.ex.splice(i, 1); drawEx(); }
    else if (e.target.closest("[data-sadd]")) { const S = x.ex[i].sets, l = S.at(-1); S.push(l ? {...l} : {r: 10, w: ""}); drawEx(); }
    else if (e.target.closest("[data-sdel]")) { x.ex[i].sets.splice(+e.target.closest("[data-si]").dataset.si, 1); drawEx(); } };

  let paintDay = () => {};
  const paint = () => {
    $$(".sp-types button", dlg).forEach(b => b.setAttribute("aria-checked", b.dataset.t === x.type));
    $$("[data-for]", dlg).forEach(el => el.hidden = !el.dataset.for.split(" ").includes(x.type));
    $$("#sp-ro button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.ro === x.rounds));
    $$("#sp-afr button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.afr === afterRounds));
    $$("#sp-sh button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.sh === (x.shoe || "")));
    const ab = $(".sp-after-b", dlg); if (ab) ab.hidden = !withSauna;
    const sm = parseNum($("#sp-sm", dlg).value); $$("#sp-smq button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.sm === sm));
    $$("#sp-fo button", dlg).forEach(b => b.setAttribute("aria-pressed", x.focus.includes(b.dataset.f)));
    $$("#sp-fe button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.fe === x.feel));
    const m = parseDur($("#sp-m", dlg).value), k = parseNum($("#sp-k", dlg).value);
    $$("#sp-mq button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === m));
    $$("#sp-kq button", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.k === k));
    const short = x.type !== "sauna" && m > 0 && m < th;
    $("#sp-mh", dlg).innerHTML = [m > 0 && String($("#sp-m", dlg).value).includes(":") ? "= " + fmtDur(m) : "", x.type === "sauna" ? "Sauna zählt als Erholung, nicht als Einheit." : short ? `Unter ${th} min – zählt nicht als eigene Einheit, Minuten${x.type === "run" ? " und Kilometer" : ""} zählen trotzdem.` : x.type === "swim" ? "Schwimmen nach dem Training ist ein Zusatz – als eigene Einheit zählt es nur an Tagen ohne anderes Training." : ""].filter(Boolean).join(" · ");
    const sp = m > 0 && sm > 0 ? m / (sm / 100) : null, lsp = swimPace(lastOf("swim") || {});
    $("#sp-spc", dlg).innerHTML = sp ? `<span class="sp-pv num">${fmtPace(sp)}<small> /100 m</small></span><span>${lsp && isNew ? `<b class="${sp < lsp ? "pos" : sp > lsp ? "neg" : ""}">${sp < lsp ? "schneller" : sp > lsp ? "langsamer" : "gleich schnell"}</b> als beim letzten Mal (${fmtPace(lsp)})` : "Tempo pro 100 m"}</span>` : '<span class="muted">Mit Strecke und Dauer siehst du dein Tempo pro 100 m.</span>';
    const p = m > 0 && k > 0 ? m / k : null, lp = paceOf(lastOf("run") || {});
    $("#sp-pace", dlg).innerHTML = p ? `<span class="sp-pv num">${fmtPace(p)}<small> /km</small></span><span>${(60 / p).toLocaleString("de-DE", {maximumFractionDigits: 1})} km/h${lp && isNew ? ` · <b class="${p < lp ? "pos" : p > lp ? "neg" : ""}">${p < lp ? "schneller" : p > lp ? "langsamer" : "gleich schnell"}</b> als beim letzten Lauf (${fmtPace(lp)})` : ""}</span>` : '<span class="muted">Pace erscheint, sobald Dauer und Distanz da sind.</span>';
    paintDay();
  };
  paintDay = bindDayStrip(dlg, () => x.date, d => { x.date = d; });
  $$(".sp-types button", dlg).forEach(b => b.onclick = () => { x.type = b.dataset.t; if (x.type === "other" && isNew && !x.via) x.via = "myclubs", $("#sp-my", dlg).checked = true; if (x.type === "sauna" && !x.rounds) x.rounds = 3; paint(); });
  $$("#sp-ro button", dlg).forEach(b => b.onclick = () => { x.rounds = +b.dataset.ro; paint(); });
  $$("#sp-sh button", dlg).forEach(b => b.onclick = () => { x.shoe = b.dataset.sh; paint(); });
  $$("#sp-smq button", dlg).forEach(b => b.onclick = () => { $("#sp-sm", dlg).value = b.dataset.sm; paint(); });
  $$("#sp-kq button", dlg).forEach(b => b.onclick = () => { $("#sp-k", dlg).value = String(b.dataset.k).replace(".", ","); paint(); });
  $$("#sp-afr button", dlg).forEach(b => b.onclick = () => { afterRounds = +b.dataset.afr; paint(); });
  $("#sp-af", dlg)?.addEventListener("change", e => { withSauna = e.target.checked; paint(); });
  $("#sp-sm", dlg).oninput = paint;
  $$("#sp-mq button", dlg).forEach(b => b.onclick = () => { $("#sp-m", dlg).value = b.dataset.m; paint(); });
  $$("#sp-fo button", dlg).forEach(b => b.onclick = () => { const f = b.dataset.f; x.focus = x.focus.includes(f) ? x.focus.filter(z => z !== f) : [...x.focus, f]; paint(); drawEx(); });
  $$("#sp-fe button", dlg).forEach(b => b.onclick = () => { x.feel = +b.dataset.fe; paint(); });
  ["#sp-m", "#sp-k"].forEach(q => $(q, dlg).oninput = paint);
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(sport().sessions, s, `${spTitle(s)} entfernt`, done); done(); });
  $("[data-again]", dlg)?.addEventListener("click", () => { dlg.close(); spRepeat(s, todayISO(), done); });

  $("#spf", dlg).onsubmit = e => {
    e.preventDefault();
    const min = parseDur($("#sp-m", dlg).value), km = parseNum($("#sp-k", dlg).value), date = x.date, msg = t => $("#sp-msg", dlg).innerHTML = `<span class="neg">${t}</span>`;
    if (!date) return msg("Bitte einen Tag wählen.");
    if (!(min > 0) || min > 24 * 60) return msg("Bitte die Dauer angeben – z. B. 45 oder 1:05.");
    if (x.type === "run" && !(km > 0 && km < 400)) return msg("Bitte die Distanz in km angeben.");
    const afMin = withSauna ? parseDur($("#sp-afm", dlg).value) : 0;
    if (withSauna && !(afMin > 0 && afMin < 600)) return msg("Bitte die Dauer der Sauna angeben.");
    const sm = parseNum($("#sp-sm", dlg).value), before = spStats();
    const rec = {type: x.type, date, min: Math.round(min * 100) / 100, feel: x.feel || null, note: $("#sp-n", dlg).value.trim()};
    if (x.type === "run") { rec.km = Math.round(km * 100) / 100; const el = parseNum($("#sp-e", dlg).value); if (okNum(el) && el > 0) rec.elev = Math.round(el); if (x.shoe) rec.shoe = x.shoe; }
    if (x.type === "gym") { rec.focus = x.focus; const ex = x.ex.map(e => ({n: String(e.n || "").trim(), sets: e.sets.filter(z => z.r > 0).map(z => ({r: Math.round(z.r), w: okNum(+z.w) && +z.w > 0 ? Math.round(z.w * 100) / 100 : 0}))})).filter(e => e.n && e.sets.length); if (ex.length) rec.ex = ex; }
    if (x.type === "swim" && okNum(sm) && sm > 0) rec.m = Math.round(sm);
    if (x.type === "sauna") rec.rounds = x.rounds || null;
    if (x.type === "other") rec.act = $("#sp-a", dlg).value.trim() || "Training";
    if (x.type !== "run") { rec.place = $("#sp-pl", dlg).value.trim(); rec.via = $("#sp-my", dlg).checked ? "myclubs" : ""; }
    ["src", "race"].forEach(k => { if (s?.[k] != null) rec[k] = s[k]; });
    let recs;
    if (isNew) { recs = [spPush(rec)]; if (preset.race) recs[0].race = preset.race; }
    else { ["km", "elev", "focus", "act", "place", "via", "m", "rounds", "ex", "shoe"].forEach(k => delete s[k]); Object.assign(s, rec); recs = [s]; }
    if (isNew && withSauna && isTrain(rec)) recs.push(spPush({type: "sauna", date, min: Math.round(afMin * 100) / 100, rounds: afterRounds, feel: null, note: "", place: rec.place || "", via: rec.via || ""}));
    if (isNew && preset.timer) store.set("sp-timer", null);
    save(true); dlg.close(); done();
    const sh = rec.shoe && spArr("shoes").find(z => z.id === rec.shoe), shWarn = sh && shoeKm(sh) >= shoeLimit(sh) && shoeKm(sh) - rec.km < shoeLimit(sh);
    if (!isNew) { toast("Einheit gespeichert"); return; }
    spCelebrate(before, recs, () => toast(shWarn ? `${sh.name} hat jetzt ${fmtKm(shoeKm(sh))} km – Zeit für neue Laufschuhe?` : spSavedMsg(recs), {undo: () => { recs.forEach(r => { const i = sport().sessions.indexOf(r); if (i >= 0) sport().sessions.splice(i, 1); }); save(true); done(); toast("Rückgängig gemacht"); }}));
  };
  drawEx(); paint();
  if (!preset.min) setTimeout(() => { if (!("ontouchstart" in window)) $("#sp-m", dlg)?.focus(); }, 30);
}
/** Copies a session (and the sauna right after it) to another day – the values are a good start, they can be changed afterwards. */
function spRepeat(s, date, done = () => go(true)) {
  const pick = ({type, min, km, elev, focus, m, rounds, act, via, place, shoe, ex}) => ({type, min, km, elev, focus: focus && [...focus], m, rounds, act, via, place, shoe: type === "run" ? (activeShoes().some(z => z.id === shoe) ? shoe : defaultShoe()) || undefined : undefined, ex: ex && ex.map(e => ({n: e.n, sets: e.sets.map(z => ({...z}))}))});
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ""));
  const sa = isTrain(s) ? sport().sessions.find(z => z.type === "sauna" && z.date === s.date) : null, before = spStats();
  const recs = [spPush({...clean(pick(s)), date, feel: null, note: ""})]; if (sa) recs.push(spPush({...clean(pick(sa)), date, feel: null, note: ""}));
  save(true); done();
  spCelebrate(before, recs, () => toast(spSavedMsg(recs), {action: {label: "Rückgängig", fn: () => { recs.forEach(r => { const i = sport().sessions.indexOf(r); if (i >= 0) sport().sessions.splice(i, 1); }); save(true); done(); toast("Rückgängig gemacht"); }}}));
}
/** Favourites: the combinations you do most (type, focus, course, Myclubs, place, sauna afterwards), newest values. */
function spTemplates(limit = 4) {
  const all = spSessions(), cut = addDays(todayISO(), -120), T = new Map();
  const trainDays = new Set(all.filter(isTrain).map(s => s.date)), saunaOn = new Map(all.filter(s => s.type === "sauna").map(s => [s.date, s]));
  all.forEach(s => {
    if (s.type === "sauna" && trainDays.has(s.date)) return;   // part of that day's training
    const sa = isTrain(s) ? saunaOn.get(s.date) : null;
    const key = [s.type, (s.focus || []).slice().sort().join("+"), exKey(s.act), s.via || "", exKey(s.place), sa ? "sa" : ""].join("|");
    const t = T.get(key) || {key, n: 0, recent: 0, s, sa}; t.n++; if (s.date >= cut) t.recent++; T.set(key, t);
  });
  return [...T.values()].sort((a, b) => b.recent - a.recent || b.n - a.n || b.s.date.localeCompare(a.s.date)).slice(0, limit);
}
const spTplHTML = (t, i) => { const s = t.s, title = s.type === "run" ? `${fmtKm(s.km)} km` : s.type === "gym" ? ((s.focus || []).join(" · ") || "Gym") : s.type === "swim" ? (s.m ? fmtM(s.m) : "Schwimmen") : s.type === "sauna" ? `Sauna${s.rounds ? " · " + s.rounds + " G." : ""}` : (s.act || "Training");
  return `<button type="button" class="sp-tpl" data-tpl="${i}" style="--c:${spVis(s).c};--c2:${spVis(s).c2}" title="Mit einem Tipp speichern">${spVis(s).ic}<span><b>${esc(title)}</b><small>${esc(fmtDur(s.min))}${t.sa ? " + Sauna" : ""}</small></span>${s.via === "myclubs" ? myclubsLogo() : ""}</button>`; };

/* ---------- stopwatch ---------- */
const spTimer = () => store.get("sp-timer", null);
function spTimerStart(type) { store.set("sp-timer", {type, start: Date.now()}); dlg.open && dlg.close(); toast(`${SP_SHORT[type]} läuft`); go(true); }
function spTimerStop(done = () => go(true)) {
  const t = spTimer(); if (!t) return;
  const min = Math.max(1, Math.round((Date.now() - t.start) / 60000)), d = new Date(t.start);
  sportDialog(t.type, null, done, {date: isoD(d), min, timer: true});
}
function spTimerDialog() {
  openDlg(`<div class="dlg-h"><h2>Stoppuhr starten</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><p class="sub" style="margin:0 0 12px">Was trainierst du? Die Zeit läuft weiter, auch wenn du die App schließt. Beim Beenden ist die Dauer schon eingetragen.</p>
    <div class="sp-types">${Object.entries(SPORT).map(([k, m]) => `<button type="button" data-tst="${k}" style="--c:${m.c};--c2:${m.c2}">${SPI[k]}<b>${SP_SHORT[k]}</b></button>`).join("")}</div></div>`);
  $$("[data-tst]", dlg).forEach(b => b.onclick = () => spTimerStart(b.dataset.tst));
}
const spTick = el => { const t = spTimer(); if (!t) return; const sec = Math.max(0, Math.floor((Date.now() - t.start) / 1000));
  el.textContent = `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; };
let spTickT = 0;
function spStartTicking() { clearInterval(spTickT); const go_ = () => { const els = $$("[data-tick]"); if (!els.length || !spTimer()) { clearInterval(spTickT); return; } els.forEach(spTick); }; go_(); spTickT = setInterval(go_, 1000); }
const spLiveHTML = () => { const t = spTimer(); if (!t) return ""; const long = Date.now() - t.start > 5 * 3600e3;
  return `<div class="sp-live" style="--c:${SPORT[t.type].c};--c2:${SPORT[t.type].c2}"><span class="sp-live-dot" aria-hidden="true"></span>${SPI[t.type]}<span class="t"><small>${esc(SP_SHORT[t.type])} läuft${long ? " – vergessen zu stoppen?" : ""}</small><b class="num" data-tick>0:00:00</b></span>
    <button type="button" class="sp-live-x" data-tcancel aria-label="Stoppuhr verwerfen">${I.x}</button>${slideHTML("Schieben zum Beenden", "Training beenden", "data-tstop")}</div>`; };
function bindLive(root, done = () => go(true)) {
  { const k = $("[data-tstop]", root); slideButton(k, () => { spTimerStop(done); setTimeout(() => { if (k.isConnected && spTimer()) { const s = k.parentElement; s.outerHTML = slideHTML("Schieben zum Beenden", "Training beenden", "data-tstop"); bindLive(root, done); } }, 600); }); }
  const x = $("[data-tcancel]", root); if (x) x.onclick = (() => { const t = spTimer(); store.set("sp-timer", null); done(); toast("Stoppuhr verworfen", {undo: () => { store.set("sp-timer", t); done(); }}); });
  spStartTicking();
}

function spGoalDialog(done) {
  const g = spGoals();
  openDlg(`<form id="sgf" class="sp-open"><div class="dlg-h"><h2>Deine Ziele</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="row2"><div class="field"><label for="sg-w">Einheiten pro Woche</label><input class="input n" id="sg-w" inputmode="numeric" value="${g.week}"></div>
      <div class="field"><label for="sg-k">Lauf-km pro Woche</label><input class="input n" id="sg-k" inputmode="decimal" value="${g.km}"></div></div>
      <div class="row2"><div class="field"><label for="sg-m">Aktive Minuten pro Woche</label><input class="input n" id="sg-m" inputmode="numeric" value="${g.min}"><small class="hint">Die WHO empfiehlt mindestens 150.</small></div>
      <div class="field"><label for="sg-y">Lauf-km im Jahr</label><input class="input n" id="sg-y" inputmode="numeric" value="${g.yearKm}"></div></div>
      <div class="field"><label for="sg-u">Eine Einheit zählt ab</label><div class="inl" style="gap:8px"><input class="input n" id="sg-u" inputmode="numeric" value="${g.unitMin}" style="max-width:110px"><span class="muted">Minuten</span></div>
        <small class="hint">Kürzere Trainings, Sauna und Schwimmen nach dem Training zählen nicht als eigene Einheit – ihre Minuten und Kilometer schon.</small></div></div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $("#sgf", dlg).onsubmit = e => { e.preventDefault(); const n = id => { const v = parseNum($(id, dlg).value); return okNum(v) && v > 0 ? v : null; };
    const u = parseNum($("#sg-u", dlg).value);
    sport().goals = {week: Math.round(n("#sg-w") || g.week), km: n("#sg-k") || g.km, min: Math.round(n("#sg-m") || g.min), yearKm: Math.round(n("#sg-y") || g.yearKm), unitMin: okNum(u) && u >= 0 && u <= 240 ? Math.round(u) : g.unitMin};
    save(true); dlg.close(); toast("Ziele gespeichert"); done(); };
}
/** A day from the calendar: what happened, and add something right there. */
function spDaySheet(iso, done = () => go(true)) {
  const L = spSessions().filter(s => s.date === iso), units = spUnits(spList()), tpl = spTemplates(4), future = iso > todayISO();
  openDlg(`<div class="dlg-h"><h2>${esc(WEEKDAYS[parseD(iso).getDay()])}, ${esc(fmtDate(iso))}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b sp-daysheet">${L.length ? `<div class="sp-list in-dlg">${L.map(s => spRowHTML(s, units, false)).join("")}</div>` : `<p class="muted" style="margin:0">${future ? "Dieser Tag kommt erst noch." : "An diesem Tag war kein Training."}</p>`}
      ${future ? "" : `<div class="eyebrow" style="margin-top:6px">Eintragen für diesen Tag</div>
      <div class="sp-quick light">${Object.entries(SPORT).map(([k, m]) => `<button type="button" data-dq="${k}" style="--c:${m.c};--c2:${m.c2}">${SPI[k]}<span>${SP_SHORT[k]}</span></button>`).join("")}</div>
      ${tpl.length ? `<div class="sp-tpls light">${tpl.map(spTplHTML).join("")}</div>` : ""}`}</div>`);
  $$("[data-sp]", dlg).forEach(r => r.onclick = e => { if (e.target.closest("[data-rep]")) return; sportDialog(null, sport().sessions.find(z => z.id === r.dataset.sp), done); });
  $$("[data-rep]", dlg).forEach(b => b.onclick = () => { dlg.close(); spRepeat(sport().sessions.find(z => z.id === b.dataset.rep), todayISO(), done); });
  $$("[data-dq]", dlg).forEach(b => b.onclick = () => sportDialog(b.dataset.dq, null, done, {date: iso}));
  $$("[data-tpl]", dlg).forEach(b => b.onclick = () => { dlg.close(); spRepeat(tpl[+b.dataset.tpl].s, iso, done); });
}

/* ---------- subscriptions, shoes, races, challenges ---------- */
function subDialog(x, done = () => go(true)) {
  const isNew = !x, d = x ? {...x} : {kind: "myclubs", name: "Myclubs", price: "", per: "month", single: "", from: todayISO().slice(0, 7), to: "", place: ""};
  openDlg(`<form id="sbf" class="sp-open"><div class="dlg-h"><h2>${isNew ? "Abo hinzufügen" : "Abo bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b sp-formgrid"><div class="field"><span class="lbl">Wofür?</span><div class="sp-chips" id="sb-k">${Object.entries(SUB_KINDS).map(([k, m]) => `<button type="button" data-k="${k}">${esc(m.l)}</button>`).join("")}</div><small class="hint" id="sb-kh"></small></div>
      <div class="field" id="sb-plw"><label for="sb-pl">Ort</label><input class="input" id="sb-pl" value="${esc(d.place || "")}" list="sb-pll" placeholder="wie beim Erfassen, z. B. John Harris"><datalist id="sb-pll">${[...new Set(spSessions().map(z => z.place).filter(Boolean))].map(a => `<option value="${esc(a)}">`).join("")}</datalist></div>
      <div class="field"><label for="sb-n">Name</label><input class="input" id="sb-n" value="${esc(d.name || "")}" placeholder="z. B. Myclubs Flex"></div>
      <div class="row2"><div class="field"><label for="sb-p">Preis</label><input class="input n" id="sb-p" inputmode="decimal" value="${d.price ? esc(String(d.price).replace(".", ",")) : ""}" placeholder="z. B. 69"></div>
        <div class="field"><span class="lbl">pro</span><div class="seg" id="sb-per" role="group"><button type="button" data-per="month">Monat</button><button type="button" data-per="year">Jahr</button></div></div></div>
      <div class="row2"><div class="field"><label for="sb-f">Seit</label><input class="input" type="month" id="sb-f" value="${esc(d.from || "")}"></div><div class="field"><label for="sb-t">Bis <span class="muted">(leer = läuft)</span></label><input class="input" type="month" id="sb-t" value="${esc(d.to || "")}"></div></div>
      <div class="field"><label for="sb-s">Einzeleintritt <span class="muted">(optional)</span></label><input class="input n" id="sb-s" inputmode="decimal" value="${d.single ? esc(String(d.single).replace(".", ",")) : ""}" placeholder="z. B. 15"><small class="hint">Dann zeigt Tracky, ab wie vielen Besuchen sich das Abo lohnt.</small></div>
      <div class="hint" id="sb-msg"></div></div>
    <div class="dlg-f">${isNew ? "<span></span>" : '<button class="btn danger" type="button" data-del>Entfernen</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const paint = () => { $$("#sb-k button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === d.kind)); $$("#sb-per button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.per === d.per));
    $("#sb-plw", dlg).hidden = d.kind !== "place"; $("#sb-kh", dlg).textContent = "Zählt: " + SUB_KINDS[d.kind].sub; };
  $$("#sb-k button", dlg).forEach(b => b.onclick = () => { const was = SUB_KINDS[d.kind].l; d.kind = b.dataset.k; const n = $("#sb-n", dlg); if (!n.value || n.value === was || n.value === "Myclubs") n.value = d.kind === "place" ? "" : SUB_KINDS[d.kind].l; paint(); });
  $$("#sb-per button", dlg).forEach(b => b.onclick = () => { d.per = b.dataset.per; paint(); });
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(spArr("subs"), x, `${x.name} entfernt`, done); done(); });
  $("#sbf", dlg).onsubmit = e => { e.preventDefault(); const p = parseNum($("#sb-p", dlg).value), sg = parseNum($("#sb-s", dlg).value);
    if (!(p > 0)) { $("#sb-msg", dlg).innerHTML = '<span class="neg">Bitte den Preis angeben.</span>'; return; }
    if (d.kind === "place" && !$("#sb-pl", dlg).value.trim()) { $("#sb-msg", dlg).innerHTML = '<span class="neg">Bitte den Ort angeben.</span>'; return; }
    const rec = {kind: d.kind, name: $("#sb-n", dlg).value.trim() || SUB_KINDS[d.kind].l, price: Math.round(p * 100) / 100, per: d.per, single: okNum(sg) && sg > 0 ? Math.round(sg * 100) / 100 : null,
      from: $("#sb-f", dlg).value || "", to: $("#sb-t", dlg).value || "", place: d.kind === "place" ? $("#sb-pl", dlg).value.trim() : ""};
    if (isNew) spArr("subs").push({id: "sb" + uid(), ...rec}); else Object.assign(x, rec);
    save(true); dlg.close(); toast(isNew ? "Abo gespeichert" : "Abo aktualisiert"); done(); };
  paint();
}
function shoeDialog(z, done = () => go(true)) {
  const isNew = !z, d = z ? {...z} : {name: "", price: "", since: todayISO(), limit: 700, km0: "", retired: false};
  openDlg(`<form id="shf" class="sp-open"><div class="dlg-h"><h2>${isNew ? "Laufschuh hinzufügen" : "Laufschuh bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b sp-formgrid"><div class="field"><label for="sh-n">Name</label><input class="input" id="sh-n" value="${esc(d.name)}" placeholder="z. B. Pegasus 41" required></div>
      <div class="row2"><div class="field"><label for="sh-p">Preis <span class="muted">(optional)</span></label><input class="input n" id="sh-p" inputmode="decimal" value="${d.price ? esc(String(d.price).replace(".", ",")) : ""}" placeholder="z. B. 140"></div>
        <div class="field"><label for="sh-d">Gekauft am</label><input class="input" type="date" id="sh-d" value="${esc(d.since || "")}"></div></div>
      <div class="row2"><div class="field"><label for="sh-l">Lebensdauer (km)</label><input class="input n" id="sh-l" inputmode="numeric" value="${d.limit || 700}"><small class="hint">Meist 600–800 km.</small></div>
        <div class="field"><label for="sh-k">Schon gelaufen (km)</label><input class="input n" id="sh-k" inputmode="decimal" value="${d.km0 || ""}" placeholder="0"><small class="hint">Kilometer vor Tracky.</small></div></div>
      ${isNew ? "" : `<label class="sp-myc"><input type="checkbox" role="switch" class="sw" id="sh-r" ${d.retired ? "checked" : ""}><span>${SPI.shoe}</span><span><b>Ausgemustert</b><small>wird beim Erfassen nicht mehr angeboten</small></span></label>`}
      ${isNew && sport().sessions.some(s => s.type === "run" && !s.shoe) ? `<label class="sp-myc"><input type="checkbox" role="switch" class="sw" id="sh-a"><span>${SPI.run}</span><span><b>Bisherige Läufe ohne Schuh zuordnen</b><small>${sport().sessions.filter(s => s.type === "run" && !s.shoe && s.date >= (d.since || "")).length} Läufe ab dem Kaufdatum</small></span></label>` : ""}</div>
    <div class="dlg-f">${isNew ? "<span></span>" : '<button class="btn danger" type="button" data-del>Entfernen</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $("#sh-d", dlg).onchange = () => { const a = $("#sh-a", dlg); if (a) a.closest("label").querySelector("small").textContent = `${sport().sessions.filter(s => s.type === "run" && !s.shoe && s.date >= ($("#sh-d", dlg).value || "")).length} Läufe ab dem Kaufdatum`; };
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(spArr("shoes"), z, `${z.name} entfernt`, done); done(); });
  $("#shf", dlg).onsubmit = e => { e.preventDefault(); const n = $("#sh-n", dlg).value.trim(); if (!n) return;
    const p = parseNum($("#sh-p", dlg).value), l = parseNum($("#sh-l", dlg).value), k0 = parseNum($("#sh-k", dlg).value);
    const rec = {name: n, price: okNum(p) && p > 0 ? Math.round(p * 100) / 100 : null, since: $("#sh-d", dlg).value || "", limit: okNum(l) && l > 50 ? Math.round(l) : 700, km0: okNum(k0) && k0 > 0 ? Math.round(k0 * 10) / 10 : 0, retired: !!$("#sh-r", dlg)?.checked};
    if (isNew) { const id = "sh" + uid(); spArr("shoes").push({id, ...rec}); if ($("#sh-a", dlg)?.checked) sport().sessions.filter(s => s.type === "run" && !s.shoe && s.date >= rec.since).forEach(s => s.shoe = id); }
    else Object.assign(z, rec);
    save(true); dlg.close(); toast(isNew ? `${n} angelegt – neue Läufe laufen ab jetzt darauf` : "Schuh gespeichert"); done(); };
}
function raceDialog(r, done = () => go(true)) {
  const isNew = !r, d = r ? {...r} : {name: "", date: addDays(todayISO(), 60), km: 10, goal: null};
  openDlg(`<form id="rcf" class="sp-open"><div class="dlg-h"><h2>${isNew ? "Wettkampf eintragen" : "Wettkampf bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b sp-formgrid"><div class="field"><label for="rc-n">Name</label><input class="input" id="rc-n" value="${esc(d.name)}" placeholder="z. B. Vienna City Marathon" required></div>
      <div class="field"><label for="rc-d">Datum</label><input class="input" type="date" id="rc-d" value="${esc(d.date)}" required></div>
      <div class="field"><span class="lbl">Distanz</span><div class="sp-chips" id="rc-q">${RACE_DIST.map(([k, l]) => `<button type="button" data-km="${k}">${l}</button>`).join("")}</div>
        <input class="input n" id="rc-k" inputmode="decimal" value="${esc(String(d.km).replace(".", ","))}" style="margin-top:8px;max-width:160px" aria-label="Distanz in km"></div>
      <div class="field"><label for="rc-g">Zielzeit <span class="muted">(optional)</span></label><input class="input n" id="rc-g" inputmode="decimal" value="${d.goal ? esc(fmtClock(d.goal)) : ""}" placeholder="z. B. 1:50:00 oder 49:30"><small class="hint" id="rc-h"></small></div>
      <div class="hint" id="rc-msg"></div></div>
    <div class="dlg-f">${isNew ? "<span></span>" : '<button class="btn danger" type="button" data-del>Entfernen</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const goalOf = () => { const t = $("#rc-g", dlg).value.trim(); if (!t) return null; const p = t.split(":").map(Number); if (p.some(x => !isFinite(x))) return NaN; return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p.length === 2 ? (p[0] >= 10 || +$("#rc-k", dlg).value.replace(",", ".") <= 10 ? p[0] + p[1] / 60 : p[0] * 60 + p[1]) : p[0]; };
  const paint = () => { const km = parseNum($("#rc-k", dlg).value), g = goalOf(); $$("#rc-q button", dlg).forEach(b => b.setAttribute("aria-pressed", Math.abs(+b.dataset.km - km) < .01));
    const pr = km > 0 && spPredict(km); $("#rc-h", dlg).innerHTML = [g > 0 && km > 0 ? `Dafür brauchst du <b>${fmtPace(g / km)} /km</b>.` : "", pr ? `Prognose aus deinen Läufen: <b>${fmtClock(pr.t)}</b>` : ""].filter(Boolean).join(" "); };
  $$("#rc-q button", dlg).forEach(b => b.onclick = () => { $("#rc-k", dlg).value = String(+(+b.dataset.km).toFixed(4)).replace(".", ","); paint(); });
  ["#rc-k", "#rc-g"].forEach(q => $(q, dlg).oninput = paint);
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(spArr("races"), r, `${r.name} entfernt`, done); done(); });
  $("#rcf", dlg).onsubmit = e => { e.preventDefault(); const km = parseNum($("#rc-k", dlg).value), g = goalOf(), name = $("#rc-n", dlg).value.trim(), date = $("#rc-d", dlg).value;
    const msg = t => $("#rc-msg", dlg).innerHTML = `<span class="neg">${t}</span>`;
    if (!name || !date) return msg("Bitte Name und Datum angeben."); if (!(km > 0 && km < 400)) return msg("Bitte die Distanz angeben."); if (g !== null && !(g > 0)) return msg("Die Zielzeit bitte als 1:50:00 oder 49:30 eingeben.");
    const rec = {name, date, km: Math.round(km * 10000) / 10000, goal: g ? Math.round(g * 100) / 100 : null};
    if (isNew) spArr("races").push({id: "rc" + uid(), ...rec}); else Object.assign(r, rec);
    save(true); dlg.close(); toast(isNew ? `${name} eingetragen` : "Wettkampf gespeichert"); done(); };
  paint();
}
function challengeDialog(c, done = () => go(true)) {
  const M = c?.month || todayISO().slice(0, 7), isNew = !c, pre = spChPresets(M), d = c ? {...c} : {...(pre[0] || {kind: "units", target: 12}), month: M};
  openDlg(`<form id="chf" class="sp-open"><div class="dlg-h"><h2>Challenge für ${esc(monthLabel(M))}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b sp-formgrid"><div class="field"><span class="lbl">Was?</span><div class="sp-chips" id="ch-k">${Object.entries(CH_KINDS).map(([k, m]) => `<button type="button" data-k="${k}">${esc(m.l)}</button>`).join("")}</div></div>
      <div class="field"><label for="ch-t">Ziel</label><div class="inl" style="gap:8px"><input class="input n" id="ch-t" inputmode="decimal" value="${esc(String(d.target).replace(".", ","))}" style="max-width:140px"><span class="muted" id="ch-u"></span></div><small class="hint" id="ch-h"></small></div></div>
    <div class="dlg-f">${isNew ? "<span></span>" : '<button class="btn danger" type="button" data-del>Entfernen</button>'}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const paint = () => { $$("#ch-k button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === d.kind)); $("#ch-u", dlg).textContent = CH_KINDS[d.kind].u;
    const p = pre.find(x => x.kind === d.kind); $("#ch-h", dlg).textContent = p ? `Vorschlag aus deinen letzten 3 Monaten: ${fmtKm(p.target)} ${CH_KINDS[d.kind].u}` : ""; };
  $$("#ch-k button", dlg).forEach(b => b.onclick = () => { d.kind = b.dataset.k; const p = pre.find(x => x.kind === d.kind); $("#ch-t", dlg).value = String(p ? p.target : CH_KINDS[d.kind].def).replace(".", ","); paint(); });
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(spArr("challenges"), c, "Challenge entfernt", done); done(); });
  $("#chf", dlg).onsubmit = e => { e.preventDefault(); const t = parseNum($("#ch-t", dlg).value); if (!(t > 0)) return;
    const rec = {month: M, kind: d.kind, target: Math.round(t * 10) / 10};
    if (isNew) spArr("challenges").push({id: "ch" + uid(), ...rec}); else Object.assign(c, rec);
    save(true); dlg.close(); toast("Challenge gesetzt"); done(); };
  paint();
}

/* ---------- graphics ---------- */
function spRings(vals, size = 140) {   // [{v, goal, c, c2}] outer → inner
  const R = [56, 42, 28];
  return `<svg class="sp-rings" viewBox="0 0 140 140" role="img" aria-label="Wochenziele">
    <defs>${vals.map((x, i) => `<linearGradient id="spr${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${x.c}"/><stop offset="1" stop-color="${x.c}"/></linearGradient>`).join("")}</defs>
    ${vals.map((x, i) => { const r = R[i], C = 2 * Math.PI * r, k = x.goal > 0 ? x.v / x.goal : 0, k1 = Math.min(1, k);
      return `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${x.c}" stroke-opacity=".18" stroke-width="11"/>
      <circle class="sp-ring" cx="70" cy="70" r="${r}" fill="none" stroke="url(#spr${i})" stroke-width="11" stroke-linecap="round" transform="rotate(-90 70 70)" style="--C:${C.toFixed(1)};--o:${(C * (1 - k1)).toFixed(1)};--i:${i}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - k1)).toFixed(1)}"/>
      ${k > 1 ? `<circle cx="70" cy="${70 - r}" r="4" fill="#fff" opacity=".9"/>` : ""}`; }).join("")}</svg>`;
}
/** Single progress ring (challenges, overview card). */
const spRing1 = (k, c, c2, label = "", cls = "") => { const r = 42, C = 2 * Math.PI * r, k1 = Math.max(0, Math.min(1, k)), id = "sr" + uid();
  return `<svg class="sp-ring1 ${cls}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="${c}" stroke-opacity=".16" stroke-width="10"/><circle class="sp-ring" cx="50" cy="50" r="${r}" fill="none" stroke="url(#${id})" stroke-width="10" stroke-linecap="round" transform="rotate(-90 50 50)" style="--C:${C.toFixed(1)};--o:${(C * (1 - k1)).toFixed(1)};--i:0" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - k1)).toFixed(1)}"/>
    ${label ? `<text x="50" y="55" text-anchor="middle" class="sp-ring1-t">${label}</text>` : ""}</svg>`; };

/** Sessions per day, the most important first: units, then other training, then sauna. */
function spByDay(all, units) {
  const m = {}; all.forEach(s => (m[s.date] ||= []).push(s));
  Object.values(m).forEach(L => L.sort((a, b) => units.has(b) - units.has(a) || isTrain(b) - isTrain(a) || (+b.min || 0) - (+a.min || 0)));
  return m;
}
/** One calendar day: the main session as a coloured symbol, more sessions as small dots in their colour. */
function spCalCell(iso, L, units, today, small) {
  const fut = iso > today, d = parseD(iso).getDate();
  if (!L?.length) return `<button type="button" class="sp-cd ${fut ? "fut" : ""} ${iso === today ? "today" : ""}" data-day="${iso}" ${fut ? "disabled" : ""} aria-label="${esc(fmtDate(iso))}: frei"><span class="dn">${d}</span></button>`;
  const main = L[0], rest = !units.has(main), m = spVis(main), more = [...new Set(L.slice(1).map(s => spVis(s).c))].slice(0, 3);
  return `<button type="button" class="sp-cd on ${rest ? "rest" : ""} ${iso === today ? "today" : ""}" data-day="${iso}" style="--c:${m.c};--c2:${m.c2}" aria-label="${esc(fmtDate(iso))}: ${esc(L.map(spTitle).join(", "))}" title="${esc(L.map(s => spTitle(s) + " · " + fmtDur(s.min)).join("\n"))}">
    <span class="dn">${d}</span><span class="ci">${m.ic}</span>${more.length ? `<span class="dots">${more.map(c => `<i style="--c:${c}"></i>`).join("")}</span>` : ""}${L.filter(s => units.has(s)).length > 1 ? `<b class="x2">${L.filter(s => units.has(s)).length}</b>` : ""}</button>`;
}
const spCalSummary = (L, units) => { const days = new Set(L.filter(isTrain).map(s => s.date)).size, U = L.filter(s => units.has(s)).length, km = L.filter(s => s.type === "run").reduce((t, s) => t + (+s.km || 0), 0), min = L.filter(isTrain).reduce((t, s) => t + (+s.min || 0), 0), sa = L.filter(s => s.type === "sauna").length;
  return `<div class="sp-calsum"><span><b class="num">${days}</b> Sporttage</span><span><b class="num">${U}</b> Einheiten</span>${km ? `<span><b class="num">${fmtKm(km)}</b> km</span>` : ""}<span><b class="num">${fmtHours(min)}</b> h</span>${sa ? `<span><b class="num">${sa}</b>× Sauna</span>` : ""}</div>`; };
/** Calendar layouts, one box per day; cell(iso, small) draws the box. Shared by Sport and Freunde. */
function calMonthGrid(M, cell) {
  const first = M + "-01", lead = (parseD(first).getDay() + 6) % 7, n = new Date(+M.slice(0, 4), +M.slice(5, 7), 0).getDate();
  let cells = `<span class="pad"></span>`.repeat(lead);
  for (let i = 1; i <= n; i++) { const iso = `${M}-${String(i).padStart(2, "0")}`; cells += cell(iso); }
  return `<div class="sp-cal"><div class="sp-calw">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => `<span>${d}</span>`).join("")}</div><div class="sp-calg">${cells}</div></div>`;
}
function spCalMonth(st, M) { const by = spByDay(st.all, st.unit), t = todayISO(); return calMonthGrid(M, d => spCalCell(d, by[d], st.unit, t)) + spCalSummary(st.all.filter(s => s.date.startsWith(M)), st.unit); }
function spCal90(st) { const by = spByDay(st.all, st.unit), t = todayISO(), from = addDays(t, -89); return cal90Grid(d => spCalCell(d, by[d], st.unit, t, true)) + spCalSummary(st.all.filter(s => s.date >= from), st.unit); }
function cal90Grid(cell) {
  const today = todayISO(), from = addDays(today, -89), start = weekStart(from); let rows = "";
  for (let w = start; w <= today; w = addDays(w, 7)) {
    const days = Array.from({length: 7}, (_, i) => addDays(w, i)), newM = days.find(d => d.endsWith("-01") && d >= from) || (w === start ? from : null);
    rows += `<div class="sp-c90r"><span class="ml">${newM ? esc(parseD(newM).toLocaleDateString(LOCALE, {month: "short"}).replace(".", "")) : ""}</span>${days.map(d => d < from ? `<span class="pad"></span>` : cell(d)).join("")}</div>`;
  }
  return `<div class="sp-cal c90"><div class="sp-calw"><span></span>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => `<span>${d}</span>`).join("")}</div>${rows}</div>`;
}
function spHeatmap(st) {
  const by = spByDay(st.all, st.unit), from = addDays(weekStart(todayISO()), -52 * 7);
  return calYearGrid(iso => { const L = by[iso]; if (!L) return null; const min = L.reduce((t, s) => t + (+s.min || 0), 0); return {c: spVis(L[0]).c, a: Math.min(1, .35 + min / 120), t: L.map(spTitle).join(", ") + " · " + fmtDur(min)}; }) + spCalSummary(st.all.filter(s => s.date >= from), st.unit);
}
function calYearGrid(cell) {
  const today = todayISO(), start = addDays(weekStart(today), -52 * 7);
  let cols = "", months = "", lastM = "";
  for (let w = 0; w < 53; w++) {
    const ws = addDays(start, w * 7), m = ws.slice(0, 7);
    months += `<span style="grid-column:${w + 1}">${m !== lastM && parseD(ws).getDate() <= 7 ? esc(parseD(ws).toLocaleDateString(LOCALE, {month: "short"}).replace(".", "")) : ""}</span>`; if (parseD(ws).getDate() <= 7) lastM = m;
    for (let d = 0; d < 7; d++) {
      const iso = addDays(ws, d); if (iso > today) { cols += `<i class="fut" style="grid-column:${w + 1};grid-row:${d + 1}"></i>`; continue; }
      const x = cell(iso);
      cols += `<i data-day="${iso}" style="grid-column:${w + 1};grid-row:${d + 1}${x ? `;--c:${x.c};--a:${x.a.toFixed(2)}` : ""}" class="${x ? "on" : ""} ${iso === today ? "today" : ""}" title="${esc(fmtDate(iso))}${x ? " · " + esc(x.t) : " · frei"}"></i>`;
    }
  }
  return `<div class="sp-heat-wrap"><div class="sp-heat-in"><div class="sp-heat-m">${months}</div><div class="sp-heat-row"><div class="sp-heat-d"><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div><div class="sp-heat">${cols}</div></div></div></div>`;
}
function spWeekBars(st, goal) {
  const W = Array.from({length: 12}, (_, i) => addDays(weekStart(todayISO()), -(11 - i) * 7));
  const data = W.map(w => { const m = {run: 0, gym: 0, swim: 0, other: 0}; st.S.filter(s => weekStart(s.date) === w).forEach(s => m[s.type] += +s.min || 0); return {w, m, tot: m.run + m.gym + m.swim + m.other, km: st.weeks[w]?.km || 0, n: st.weeks[w]?.n || 0}; });
  const max = Math.max(goal, ...data.map(d => d.tot), 60);
  return `<div class="sp-bars" style="--goal:${(goal / max * 100).toFixed(1)}%">${data.map((d, i) => `<div class="sp-bar ${i === 11 ? "cur" : ""}" title="KW ${isoWeekNo(d.w)}: ${fmtDur(d.tot)} · ${d.n} Einheiten${d.km ? ` · ${fmtKm(d.km)} km gelaufen` : ""}">
    <div class="st">${i === 0 ? `<em class="sp-gl">Ziel ${goal}</em>` : ""}${["other", "swim", "gym", "run"].map(k => d.m[k] ? `<span style="--h:${(d.m[k] / max * 100).toFixed(1)}%;--c:${SPORT[k].c};--i:${i}"></span>` : "").join("")}</div>
    <small>${d.km ? `<b>${fmtKm(d.km)}</b>` : "&nbsp;"}</small><small class="kw">KW${isoWeekNo(d.w)}</small></div>`).join("")}</div>`;
}
/** Smooth line chart; lowerIsBetter puts small values on top (pace). */
function spLine(pts, {color = "#FF4D6D", fmt = v => v, lowerIsBetter = false, label = "", tip = () => ""} = {}) {
  if (pts.length < 2) return "";
  const V = pts.map(p => p.v), lo = Math.min(...V), hi = Math.max(...V), pad = Math.max((hi - lo) * .15, lowerIsBetter ? .15 : Math.max(1, hi * .03)), y0 = lo - pad, y1 = hi + pad;
  const W = 600, H = 200, X = i => 44 + i * (W - 58) / (pts.length - 1), Y = v => lowerIsBetter ? 14 + (v - y0) / (y1 - y0) * (H - 40) : 14 + (y1 - v) / (y1 - y0) * (H - 40);
  const P = pts.map((p, i) => [X(i), Y(p.v)]), id = "spl" + uid();
  const d = P.map((q, i) => { if (!i) return `M${q[0]} ${q[1]}`; const p = P[i - 1], cx = (p[0] + q[0]) / 2; return `C${cx} ${p[1]} ${cx} ${q[1]} ${q[0]} ${q[1]}`; }).join("");
  const best = lowerIsBetter ? V.indexOf(lo) : V.indexOf(hi), avg = V.reduce((a, b) => a + b, 0) / V.length;
  return `<svg class="sp-pacech" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".11"/><stop offset="1" stop-color="${color}" stop-opacity=".11"/></linearGradient></defs>
    ${[lo, avg, hi].filter((t, i) => i !== 1 || Math.min(Math.abs(Y(t) - Y(lo)), Math.abs(Y(t) - Y(hi))) > 30).map(t => `<line x1="44" x2="${W - 14}" y1="${Y(t)}" y2="${Y(t)}" class="gl"/><text x="0" y="${Y(t) + 4}" class="tl">${esc(fmt(t))}</text>`).join("")}
    <path d="${d}L${P.at(-1)[0]} ${H - 26}L${P[0][0]} ${H - 26}Z" fill="url(#${id})"/>
    <path class="sp-pline" d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" pathLength="1"/>
    ${P.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${i === best ? 6 : 3.5}" class="${i === best ? "pb" : "pt"}" style="--lc:${color}"><title>${esc(tip(pts[i]))}</title></circle>`).join("")}
    <text x="${X(best)}" y="${Y(V[best]) - 12}" text-anchor="${X(best) > W - 70 ? "end" : X(best) < 90 ? "start" : "middle"}" class="pbt" style="fill:${color}">Bestwert</text>
    <text x="44" y="${H - 6}" class="tl">${fmtDS(pts[0].date)}</text><text x="${W - 14}" y="${H - 6}" text-anchor="end" class="tl">${fmtDS(pts.at(-1).date)}</text></svg>`;
}
const spPaceChart = runs => spLine(runs.filter(r => paceOf(r) && r.km >= 2).slice(-24).map(r => ({v: paceOf(r), date: r.date, r})), {lowerIsBetter: true, fmt: fmtPace, label: "Pace der letzten Läufe", tip: p => `${fmtDate(p.date)} · ${fmtKm(p.r.km)} km · ${fmtPace(p.v)} /km`});
const spLiftChart = l => spLine(l.hist.slice(-24).map(h => ({v: l.bw ? h.best.r : h.best.v, date: h.date, h})), {color: "#8B5CF6", fmt: v => l.bw ? Math.round(v) + "" : fmtKg(Math.round(v)), label: `Verlauf ${l.n}`,
  tip: p => `${fmtDate(p.date)} · ${setsTxt(p.h.sets)}${l.bw ? "" : ` · ≈ ${fmtKg(Math.round(p.v))} kg Maximalkraft`}`});
function spDonut(parts) {   // [{v, c}]
  const tot = parts.reduce((t, p) => t + p.v, 0) || 1, r = 42, C = 2 * Math.PI * r; let off = 0;
  return `<svg viewBox="0 0 110 110" class="sp-donut" aria-hidden="true">${parts.filter(p => p.v).map((p, i) => { const len = p.v / tot * C, s = `<circle cx="55" cy="55" r="${r}" fill="none" stroke="${p.c}" stroke-width="14" stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 55 55)" style="--i:${i}"/>`; off += len; return s; }).join("")}</svg>`;
}

/* ---------- page ---------- */
let spCalM = null, spFilter = "all", spMonthsShown = 3, spLiftSel = null;
const spRowHTML = (s, units, repeat = true) => {
  const p = paceOf(s), wp = swimPace(s), why = spWhyNot(s, units), shoe = s.shoe && spArr("shoes").find(z => z.id === s.shoe);
  const sub = [WEEKDAYS[parseD(s.date).getDay()].slice(0, 2) + ", " + fmtDS(s.date), fmtDur(s.min), p && fmtPace(p) + " /km", wp && fmtPace(wp) + " /100 m", s.elev && `↑ ${s.elev} m`, s.ex?.length && `${s.ex.length} Übung${s.ex.length === 1 ? "" : "en"}`, s.place, shoe && shoe.name].filter(Boolean).join(" · ");
  return `<div class="sp-row" role="button" tabindex="0" data-sp="${s.id}">${spIconS(s)}<span class="sp-rt"><b>${esc(spTitle(s))}${s.via === "myclubs" ? `<span class="sp-via">${myclubsLogo()}Myclubs</span>` : ""}${why ? `<span class="sp-tag ${why === "Erholung" ? "warm" : ""}">${esc(why)}</span>` : ""}</b><small>${esc(sub)}</small>${s.note ? `<small class="sp-note">${esc(s.note)}</small>` : ""}</span>
    <span class="sp-fe">${s.feel ? FEEL[s.feel - 1] : ""}</span>${repeat ? `<button type="button" class="sp-rep" data-rep="${s.id}" aria-label="${esc(spTitle(s))} heute nochmal eintragen" title="Heute nochmal">${SPI.repeat}</button>` : ""}</div>`;
};
/** One line under the big number: what to do this week, in plain words. */
function spHint(st, g, wk, sk) {
  const t = todayISO(), dLeft = 7 - (parseD(t).getDay() + 6) % 7, left = g.week - wk.n, last = st.U.at(-1), since = last ? Math.round((parseD(t) - parseD(last.date)) / 864e5) : null;
  if (left <= 0) return wk.n > g.week ? `Wochenziel geschafft – plus ${wk.n - g.week} Bonus-Einheit${wk.n - g.week === 1 ? "" : "en"}.` : "Wochenziel geschafft – alles ab jetzt ist Bonus.";
  if (since != null && since >= 4) return `Seit ${since} Tagen keine Einheit – heute wär ein guter Tag.`;
  if (left > dLeft) return `Noch ${left} Einheiten, aber nur ${dLeft} Tag${dLeft === 1 ? "" : "e"} – das wird knapp.`;
  if (sk.cur) return `Noch ${left} Einheit${left === 1 ? "" : "en"} bis Sonntag, dann sind es ${sk.cur + 1} Wochen in Folge.`;
  return wk.n ? `Noch ${left} bis zum Wochenziel – ${dLeft === 1 ? "heute ist der letzte Tag" : `${dLeft} Tage bleiben`}.` : `${g.week} Einheiten sind dein Ziel für diese Woche.`;
}
function spCalHTML(st) {
  const mode = store.get("sp-cal", "m"), cur = todayISO().slice(0, 7); spCalM ||= cur;
  const first = (st.all[0]?.date || cur).slice(0, 7);
  return `<div class="card-h"><h2>Kalender</h2><div class="sp-calbar">${mode === "m" ? `<div class="sp-calnav"><button type="button" class="btn ghost sm icon" data-calm="-1" aria-label="Voriger Monat" ${spCalM <= first ? "disabled" : ""}>‹</button><b>${esc(monthLabel(spCalM))}</b><button type="button" class="btn ghost sm icon" data-calm="1" aria-label="Nächster Monat" ${spCalM >= cur ? "disabled" : ""}>›</button></div>` : ""}
    <div class="seg" id="sp-calmode">${[["m", "Monat"], ["90", "90 Tage"], ["y", "Jahr"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${mode === k}">${l}</button>`).join("")}</div></div></div>
    <div class="card-b">${mode === "y" ? spHeatmap(st) : mode === "90" ? spCal90(st) : spCalMonth(st, spCalM)}
    <div class="sp-legend" style="margin-top:12px">${(() => { const K = spKinds(st).slice(0, 7), sa = st.saunas.length; return K.map(x => `<span><i style="--c:${x.v.c}"></i>${esc(x.k)}</span>`).join("") + (sa ? `<span><i style="--c:${SPORT.sauna.c}"></i>Sauna</span>` : ""); })()}<span class="muted">· Tag antippen für Details</span></div></div>`;
}
function spLiftsCard(st) {
  const L = spLifts(st.all); if (!L.length) return `<div class="card sp-liftcard"><div class="card-h"><h2>Kraft</h2></div><div class="card-b"><div class="sp-gymhead"><div class="sp-gymanim" data-lottie="spgym" aria-hidden="true"></div><p class="muted" style="margin:0">Trag beim Gym deine Übungen mit Sätzen und Gewichten ein. Beim nächsten Mal steht alles schon vorausgefüllt da – und hier siehst du deine Rekorde und wie du stärker wirst.</p></div>
    <button class="btn" type="button" data-addgym style="margin-top:12px">${SPI.gym} Gym mit Übungen erfassen</button></div></div>`;
  const sel = L.find(l => l.key === spLiftSel) || L.find(l => !l.bw && l.cnt >= 2) || L[0], cut = addDays(todayISO(), -35);
  const trend = l => { const old = [...l.hist].reverse().find(h => h.date <= cut), now = l.last; if (!old || l.bw) return ""; const d = now.best.v - old.best.v; return Math.abs(d) < .5 ? `<span class="muted">±0</span>` : `<span class="${d > 0 ? "pos" : "neg"}">${d > 0 ? "▲" : "▼"} ${fmtKg(Math.abs(Math.round(d)))} kg</span>`; };
  return `<div class="card sp-liftcard"><div class="card-h"><h2>Kraft</h2><span class="muted" style="font-size:12.5px">geschätzte Maximalkraft · oben = stärker</span></div><div class="card-b" style="display:grid;gap:14px">
    <div class="sp-chips" id="sp-lsel">${L.slice(0, 8).map(l => `<button type="button" data-lift="${esc(l.key)}" aria-pressed="${l === sel}">${esc(l.n)}</button>`).join("")}</div>
    ${spLiftChart(sel) || `<p class="muted" style="margin:0">Ab zwei Einheiten mit ${esc(sel.n)} siehst du hier den Verlauf.</p>`}
    <div class="sp-lifts">${L.slice(0, 6).map(l => `<div><span class="n"><b>${esc(l.n)}</b><small>${l.cnt}× · zuletzt ${esc(setsTxt(l.last.sets))}</small></span><span class="r"><b class="num">${l.bw ? `${l.pr.best.r} Wdh.` : `≈ ${fmtKg(Math.round(l.pr.best.v))} kg`}</b><small>${l.bw ? "beste Serie" : esc(liftVal(l.pr.best))} ${trend(l)}</small></span></div>`).join("")}</div></div></div>`;
}
function spChallengeCard() {
  const M = todayISO().slice(0, 7), C = spArr("challenges").filter(c => c.month === M), daysLeft = new Date(+M.slice(0, 4), +M.slice(5), 0).getDate() - +todayISO().slice(8) + 1;
  const pre = spChPresets(M).filter(p => !C.some(c => c.kind === p.kind)).slice(0, 4);
  const past = spArr("challenges").filter(c => c.month < M).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 6);
  return `<div class="card sp-chcard"><div class="card-h"><h2>Challenge ${esc(monthLabel(M).split(" ")[0])}</h2><button class="btn ghost sm" type="button" data-chadd>${I.plus} Challenge</button></div><div class="card-b" style="display:grid;gap:12px">
    ${C.length ? C.map(c => { const v = spChValue(c), d = CH_KINDS[c.kind], k = v / c.target, done = v >= c.target, rest = c.target - v;
      return `<button type="button" class="sp-ch ${done ? "done" : ""}" data-ch="${c.id}">${spRing1(k, done ? "#84CC16" : "#22D3EE", done ? "#ECFCCB" : "#A5F3FC", Math.min(999, Math.round(k * 100)) + "%")}<span><b class="num">${fmtKm(v)} / ${fmtKm(c.target)} ${esc(d.u)}</b><small>${done ? "Geschafft" : `noch ${fmtKm(rest)} ${esc(d.u)} in ${daysLeft} Tag${daysLeft === 1 ? "" : "en"}${daysLeft > 7 ? ` · ≈ ${fmtKm(rest / daysLeft * 7)} pro Woche` : ""}`}</small><small class="muted">${esc(d.l)}</small></span></button>`; }).join("")
      : `<p class="muted" style="margin:0">Setz dir ein Ziel für diesen Monat – ein Tipp genügt:</p>`}
    ${pre.length ? `<div class="sp-chips" id="sp-chpre">${pre.map((p, i) => `<button type="button" data-pre="${i}">${fmtKm(p.target)} ${esc(CH_KINDS[p.kind].l)}</button>`).join("")}</div>` : ""}
    ${past.length ? `<div class="sp-chpast">${past.map(c => { const ok = spChValue(c) >= c.target; return `<span class="${ok ? "ok" : ""}" title="${esc(monthLabel(c.month))}: ${fmtKm(spChValue(c))} / ${fmtKm(c.target)} ${esc(CH_KINDS[c.kind].u)}">${ok ? "✓" : "✗"} ${esc(parseD(c.month + "-01").toLocaleDateString(LOCALE, {month: "short"}).replace(".", ""))}</span>`; }).join("")}</div>` : ""}</div></div>`;
}
function spRaceCard() {
  const t = todayISO(), R = spArr("races").slice().sort((a, b) => a.date.localeCompare(b.date)), up = R.filter(r => r.date >= t), past = R.filter(r => r.date < t).reverse().slice(0, 3);
  const row = r => { const days = Math.round((parseD(r.date) - parseD(t)) / 864e5), pr = spPredict(r.km), res = spRaceResult(r), d = pr && r.goal ? pr.t - r.goal : null;
    return `<button type="button" class="sp-race ${r.date < t ? "past" : ""}" data-race="${r.id}"><span class="sp-rd"><b class="num">${r.date < t ? "✓" : days === 0 ? "Heute" : days}</b><small>${r.date < t ? "" : days === 0 ? "" : days === 1 ? "Tag" : "Tage"}</small></span>
      <span class="sp-rt"><b>${esc(r.name)}</b><small>${esc(raceDist(r.km))} · ${esc(fmtDate(r.date))}${r.goal ? ` · Ziel ${fmtClock(r.goal)} (${fmtPace(r.goal / r.km)} /km)` : ""}</small>
      ${r.date < t ? `<small>${res ? `Ergebnis <b>${fmtClock(res.min)}</b>${r.goal ? (res.min <= r.goal ? ' · <span class="pos">Ziel erreicht ✓</span>' : ` · <span class="neg">${fmtClock(res.min - r.goal)} über Ziel</span>`) : ""}` : "Kein Lauf an diesem Tag erfasst"}</small>`
        : pr ? `<small>Prognose <b>${fmtClock(pr.t)}</b>${d != null ? ` · <span class="${d <= 0 ? "pos" : "neg"}">${d <= 0 ? "auf Kurs ✓" : fmtClock(d) + " über Ziel"}</span>` : ""}</small>` : `<small class="muted">Prognose ab deinem ersten Lauf über 3 km</small>`}</span></button>`; };
  return `<div class="card sp-racecard"><div class="card-h"><h2>Wettkämpfe</h2><button class="btn ghost sm" type="button" data-raceadd>${I.plus} Wettkampf</button></div><div class="card-b" style="display:grid;gap:10px">
    ${up.length || past.length ? [...up, ...past].map(row).join("") : `<p class="muted" style="margin:0">Trag deinen nächsten Lauf ein – Tracky zählt die Tage herunter und rechnet aus deinen Läufen eine Zielzeit hoch (Formel nach Riegel).</p>`}</div></div>`;
}
function spShoeCard() {
  const S = spArr("shoes"), act = S.filter(z => !z.retired), old = S.filter(z => z.retired);
  const row = z => { const km = shoeKm(z), lim = shoeLimit(z), k = km / lim, col = k >= 1 ? "#E11D48" : k >= .8 ? "#F59E0B" : "#84CC16";
    return `<button type="button" class="sp-shoe ${z.retired ? "old" : ""}" data-shoe="${z.id}"><span class="sp-ic sm" style="--c:#FF4D6D;--c2:#FF8A5B">${SPI.shoe}</span><span class="sp-rt"><b>${esc(z.name)}${z.retired ? ' <span class="sp-tag">ausgemustert</span>' : ""}</b>
      <span class="sp-shbar"><i style="width:${Math.min(100, k * 100)}%;background:${col}"></i></span><small><b class="num">${fmtKm(km)}</b> / ${fmtKm(lim)} km${z.price && km ? ` · ${spEur(z.price / km, 2)} pro km` : ""}${k >= 1 ? " · Zeit für neue?" : ""}</small></span></button>`; };
  return `<div class="card sp-shoecard"><div class="card-h"><h2>Laufschuhe</h2><button class="btn ghost sm" type="button" data-shoeadd>${I.plus} Schuh</button></div><div class="card-b" style="display:grid;gap:10px">
    ${S.length ? act.map(row).join("") + (old.length ? `<details class="sp-old"><summary>${old.length} ausgemustert</summary>${old.map(row).join("")}</details>` : "") : `<p class="muted" style="margin:0">Leg deine Laufschuhe an: Tracky zählt die Kilometer mit, warnt rechtzeitig vor dem Tausch und zeigt dir, was ein Kilometer kostet.</p>`}</div></div>`;
}
function spCostCard() {
  const S = spArr("subs"), Y = todayISO().slice(0, 4), yc = spYearCost(Y), yU = spStats(spList().filter(s => s.date.startsWith(Y))).n;
  const row = x => { const c = subCost(x), k = x.kind === "myclubs" ? myclubsLogo("") : `<span class="sp-ic sm" style="--c:#84CC16;--c2:#BEF264">${SPI.euro}</span>`;
    return `<button type="button" class="sp-abo ${c.cur ? "" : "old"}" data-sub="${x.id}">${k}<span class="sp-rt"><b>${esc(x.name)}</b><small>${spEur(x.price)} pro ${x.per === "year" ? "Jahr" : "Monat"}${x.per === "year" ? ` (${spEur(c.mo)}/Monat)` : ""} · ${esc(SUB_KINDS[x.kind || "all"].sub)}${c.cur ? "" : " · beendet"}</small>
      ${c.cur && c.even ? `<span class="sp-shbar"><i style="width:${Math.min(100, c.vis / c.even * 100)}%;background:${c.vis >= c.even ? "#84CC16" : "#22D3EE"}"></i></span><small>${c.vis >= c.even ? `<span class="pos">lohnt sich diesen Monat ✓</span>` : `lohnt sich ab ${c.even} Besuchen – noch ${c.even - c.vis}`}</small>` : ""}
      ${c.per12 ? `<small class="muted">12 Monate: ${c.v12} Besuche · Ø ${spEur(c.per12, 2)} pro Besuch</small>` : ""}</span>
      <span class="sp-abov">${c.cur ? `<b class="num">${c.per != null ? spEur(c.per, 2) : "–"}</b><small>${c.vis ? `pro Besuch · ${c.vis}× diesen Monat` : "noch kein Besuch diesen Monat"}</small>` : ""}</span></button>`; };
  return `<section class="card sp-costcard"><div class="card-h"><h2>Was kostet mich Sport?</h2><button class="btn ghost sm" type="button" data-subadd>${I.plus} Abo</button></div><div class="card-b" style="display:grid;gap:12px">
    ${S.length || yc.tot ? `<div class="sp-costsum"><div><span class="eyebrow">${Y} bisher</span><b class="num">${spEur(Math.round(yc.tot))}</b><small>${[yc.subs && "Abos " + spEur(Math.round(yc.subs)), yc.shoes && "Schuhe " + spEur(Math.round(yc.shoes))].filter(Boolean).join(" · ")}</small></div>
      <div><span class="eyebrow">pro Einheit</span><b class="num">${yU ? spEur(yc.tot / yU, 2) : "–"}</b><small>${yU} Einheiten ${Y}</small></div><div><span class="eyebrow">pro Monat</span><b class="num">${spEur(S.filter(x => subActive(x, todayISO().slice(0, 7))).reduce((t, x) => t + subMonthly(x), 0))}</b><small>laufende Abos</small></div></div>` : ""}
    ${S.length ? `<div class="sp-abos">${S.map(row).join("")}</div>` : `<p class="muted" style="margin:0">Trag deine Abos ein (Myclubs, Fitnessstudio, Bad) – Tracky rechnet aus, was dich ein Besuch kostet und ab wann sich das Abo lohnt.</p>`}</div></section>`;
}


/* ---------- your sports & highlights ---------- */
function spKindDialog(x) {
  const L = spSessions().filter(s => isTrain(s) && spVis(s).l === x.k), byY = {}; L.forEach(s => { const y = s.date.slice(0, 4); (byY[y] ||= {n: 0, min: 0}); byY[y].n++; byY[y].min += +s.min || 0; });
  const avg = x.min / x.n, longest = L.reduce((b, s) => (+s.min || 0) > (+b.min || 0) ? s : b, L[0]);
  openDlg(`<div class="dlg-h"><h2 class="inl" style="gap:10px"><span class="sp-ic sm" style="--c:${x.v.c};--c2:${x.v.c2}">${x.v.ic}</span>${esc(x.k)}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" style="display:grid;gap:14px">
      <div class="sp-kd-hero" style="--c:${x.v.c};--c2:${x.v.c2}">${x.v.lottie ? `<div class="sp-kd-l" data-lottie="${x.v.lottie}" aria-hidden="true"><div class="sp-kd-i lt-fb">${x.v.ic}</div></div>` : `<div class="sp-kd-i">${x.v.ic}</div>`}
        <div><b class="num">${x.n}×</b><span>${fmtHours(x.min)} Stunden${x.km >= 1 ? ` · ${fmtKm(x.km)} km` : ""}</span><small>Ø ${fmtDur(avg)} · längstes ${fmtDur(longest?.min)}</small></div></div>
      <div class="sp-kd-years">${Object.entries(byY).sort((a, b) => b[0].localeCompare(a[0])).map(([y, o]) => `<div><b>${y}</b><span class="num">${o.n}× · ${fmtHours(o.min)} h</span></div>`).join("")}</div>
      <div class="sp-list" style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:var(--r-m)">${L.slice(0, 60).map(s => spRowHTML(s, spUnits(spList()), false)).join("")}</div>
    </div>`);
  playEmpties(dlg);
  $$("[data-sp]", dlg).forEach(r => r.onclick = () => sportDialog(null, sport().sessions.find(z => z.id === r.dataset.sp), () => go(true)));
}
/** Training grouped by what it looks like (Laufen, Radfahren, Yoga …) – biggest share of time first. */
function spKinds(st) {
  const M = new Map();
  st.S.forEach(s => { const v = spVis(s), k = v.l; const x = M.get(k) || {k, v, n: 0, min: 0, km: 0, last: s.date}; x.n++; x.min += +s.min || 0; x.km += +s.km || 0; if (s.date > x.last) x.last = s.date; M.set(k, x); });
  return [...M.values()].sort((a, b) => b.min - a.min || b.n - a.n);
}
function spKindsCard(st, per) {
  const K = spKinds(st); if (K.length < 2) return "";
  const top = K.slice(0, 8), rest = K.slice(8), tot = K.reduce((t, x) => t + x.min, 0) || 1;
  return `<section class="card sp-kinds"><div class="card-h"><h2>Deine Sportarten${per ? " " + spPerChip(per) : ""}</h2><span class="muted" style="font-size:12.5px">${K.length} verschiedene · nach Trainingszeit</span></div><div class="card-b">
    <div class="sp-kgrid">${top.map((x, i) => `<button type="button" class="sp-kt" data-kind="${esc(x.k)}" style="--c:${x.v.c};--c2:${x.v.c2};--i:${i}">
      <span class="sp-kt-a">${x.v.lottie ? `<span class="sp-kt-l" data-lottie="${x.v.lottie}" aria-hidden="true"><span class="sp-kt-i lt-fb">${x.v.ic}</span></span>` : `<span class="sp-kt-i">${x.v.ic}</span>`}</span>
      <span class="sp-kt-t"><b>${esc(x.k)}</b><small>${x.n}× · ${fmtHours(x.min)} h${x.km >= 1 ? ` · ${fmtKm(x.km)} km` : ""}</small><small class="muted">zuletzt ${esc(spDayLabel(x.last))}</small></span>
      <span class="sp-kt-p num">${Math.round(x.min / tot * 100)} %</span></button>`).join("")}</div>
    ${rest.length ? `<div class="sp-acts" style="margin-top:12px">${rest.map(x => `<button type="button" class="sp-kchip" data-kind="${esc(x.k)}"><span class="sp-ic xs" style="--c:${x.v.c};--c2:${x.v.c2}" aria-hidden="true">${x.v.ic}</span> ${esc(x.k)} <b>${x.n}×</b></button>`).join("")}</div>` : ""}</div></section>`;
}
/** When during the day: from the Apple-Health start time ("hk:2025-05-01 18:22:11 +0200"). */
function spDaytime(list) {
  const B = [["Morgens", 5, 11, I.sun], ["Mittags", 11, 14, I.sun], ["Nachmittags", 14, 18, I.sun], ["Abends", 18, 23, I.moon]], n = [0, 0, 0, 0]; let all = 0;
  list.forEach(s => { const m = /^hk:\d{4}-\d{2}-\d{2}[ T](\d{2})/.exec(s.src || ""); if (!m) return; const h = +m[1], i = B.findIndex(b => h >= b[1] && h < b[2]); if (i >= 0) { n[i]++; all++; } });
  if (all < 5) return null;
  const top = n.indexOf(Math.max(...n));
  return {B, n, all, top, share: n[top] / all};
}
function spHighlightsCard(st) {
  if (st.S.length < 8) return "";
  const today = todayISO(), Y = +today.slice(0, 4), md = today.slice(5);
  const byM = {}; st.S.forEach(s => { const k = s.date.slice(0, 7); byM[k] = (byM[k] || 0) + (+s.min || 0); });
  const topM = Object.entries(byM).sort((a, b) => b[1] - a[1])[0];
  const bestW = Object.entries(st.weeks).sort((a, b) => b[1].n - a[1].n || b[1].min - a[1].min)[0];
  const days = [...new Set(st.S.map(s => s.date))].sort(); let run = 1, bestRun = 1, gap = 0, gapEnd = null;
  for (let i = 1; i < days.length; i++) { const d = Math.round((parseD(days[i]) - parseD(days[i - 1])) / 864e5); run = d === 1 ? run + 1 : 1; bestRun = Math.max(bestRun, run); if (d - 1 > gap) { gap = d - 1; gapEnd = days[i]; } }
  const ytd = st.U.filter(s => s.date.startsWith(Y) ).length, ly = st.U.filter(s => s.date.startsWith(Y - 1) && s.date.slice(5) <= md).length;
  const dt = spDaytime(st.S), L = st.longestSession;
  const tile = (e, l, v, sub) => `<div class="sp-hl"><span class="sp-hl-e" aria-hidden="true">${e}</span><span class="eyebrow">${l}</span><b>${v}</b><small>${sub}</small></div>`;
  const yoy = Array.from({length: 12}, (_, i) => { const m = String(i + 1).padStart(2, "0"); return {i, a: (byM[`${Y}-${m}`] || 0) / 60, b: (byM[`${Y - 1}-${m}`] || 0) / 60}; });
  const mx = Math.max(1, ...yoy.map(x => Math.max(x.a, x.b))), hasLY = yoy.some(x => x.b > 0);
  return `<section class="card sp-hlcard"><div class="card-h"><h2>Highlights</h2><span class="muted" style="font-size:12.5px">aus ${st.S.length.toLocaleString("de-DE")} Trainings seit ${esc(monthLabel(st.S[0].date.slice(0, 7)))}</span></div><div class="card-b" style="display:grid;gap:16px">
    <div class="sp-hls">
      ${topM ? tile(I.trophy, "Aktivster Monat", esc(monthLabel(topM[0])), `${fmtHours(topM[1])} h trainiert`) : ""}
      ${bestW ? tile(I.calendar, "Stärkste Woche", `${bestW[1].n} Einheiten`, `KW ${isoWeekNo(bestW[0])} · ${parseD(bestW[0]).getFullYear()}`) : ""}
      ${L ? tile(spVis(L).ic, "Längstes Training", fmtDur(L.min), `${esc(spVis(L).l)} · ${fmtDate(L.date)}`) : ""}
      ${tile(I.flame, "Tage am Stück", `${bestRun} Tag${bestRun === 1 ? "" : "e"}`, gap ? `längste Pause ${gap} Tage (bis ${fmtDate(gapEnd)})` : "jeden Tag aktiv")}
      ${dt ? tile(dt.B[dt.top][3], "Deine Tageszeit", dt.B[dt.top][0], `${Math.round(dt.share * 100)} % deiner Workouts`) : ""}
      ${ly ? tile(ytd >= ly ? I.trendingUp : I.trendingDown, `${Y} vs. ${Y - 1}`, `${ytd >= ly ? "+" : "−"}${Math.abs(Math.round((ytd / ly - 1) * 100))} %`, `${ytd} statt ${ly} Einheiten bis heute`) : ""}
    </div>
    ${hasLY ? `<div><div class="split" style="margin-bottom:8px"><b style="font-size:14px">Stunden pro Monat</b><span class="sp-yleg"><span><i style="--c:#84CC16"></i>${Y}</span><span><i style="--c:var(--line-2)"></i>${Y - 1}</span></span></div>
      <div class="sp-yoy">${yoy.map(x => `<div title="${esc(parseD(`${Y}-${String(x.i + 1).padStart(2, "0")}-01`).toLocaleDateString(LOCALE, {month: "long"}))}: ${fmtHours(x.a * 60)} h (${Y - 1}: ${fmtHours(x.b * 60)} h)"><span class="b" style="--h:${(x.b / mx * 100).toFixed(1)}%"></span><span class="a" style="--h:${(x.a / mx * 100).toFixed(1)}%;--i:${x.i}"></span><small>${["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][x.i]}</small></div>`).join("")}</div></div>` : ""}
    ${dt ? `<div class="sp-dt">${dt.B.map((b, i) => `<div class="${i === dt.top ? "top" : ""}"><span>${b[3]} ${b[0]}</span><span class="sp-fb"><i style="--w:${(dt.n[i] / Math.max(...dt.n) * 100).toFixed(1)}%;--c:#22D3EE;--i:${i}"></i></span><b class="num">${Math.round(dt.n[i] / dt.all * 100)} %</b></div>`).join("")}</div>` : ""}
  </div></section>`;
}
/* ---------- period for the sport stats: this year (default), last year, 12 months, all ---------- */
const spPers = () => { const Y = +todayISO().slice(0, 4); return [["y", String(Y)], ["py", String(Y - 1)], ["12", "12 Monate"], ["all", "Gesamt"]]; };
const spPer = () => { const p = store.get("sp-per", "y"); return spPers().some(x => x[0] === p) ? p : "y"; };
const spPerLabel = p => spPers().find(x => x[0] === p)[1];
function spPerList(p) {
  const t = todayISO(), Y = +t.slice(0, 4), L = spList();
  return p === "y" ? L.filter(s => s.date.startsWith(Y + "-")) : p === "py" ? L.filter(s => s.date.startsWith(Y - 1 + "-")) : p === "12" ? L.filter(s => s.date > addDays(t, -365)) : L;
}
/** "1. Jänner 2026 – heute" etc., so a number never stands there without its time span. */
function spPerRange(p, st) {
  const t = todayISO(), Y = +t.slice(0, 4);
  if (p === "y") return "1. Jän – heute";
  if (p === "py") return `1. Jän – 31. Dez ${Y - 1}`;
  if (p === "12") return `${fmtDate(addDays(t, -364))} – heute`;
  return st.all.length ? `${fmtDate(st.all[0].date)} – heute` : "noch nichts";
}
const spPerChip = p => `<span class="sp-perchip">${esc(spPerLabel(p))}</span>`;
function spPerBar(p, st) {
  return `<section class="sp-perbar" id="sp-per"><div class="sp-per-t"><span class="eyebrow">Auswertung</span><b>${p === "all" ? "Alles seit Beginn" : p === "12" ? "Letzte 12 Monate" : "Jahr " + spPerLabel(p)}</b>
    <small>${spPerRange(p, st)} · ${st.n.toLocaleString("de-DE")} Einheit${st.n === 1 ? "" : "en"} · ${fmtHours(st.min)} h${st.km >= 1 ? ` · ${fmtKm(st.km)} km gelaufen` : ""}</small></div>
    <div class="seg" role="group" aria-label="Zeitraum der Auswertung">${spPers().map(([k, l]) => `<button type="button" data-per="${k}" aria-pressed="${k === p}">${esc(l)}</button>`).join("")}</div></section>`;
}
/** This year so far vs. last year up to the same day (and the whole last year), per sport. */
function spYearCmpCard() {
  const t = todayISO(), Y = +t.slice(0, 4), md = t.slice(5), L = spList();
  const cy = L.filter(s => s.date.startsWith(Y + "-")), pyAll = L.filter(s => s.date.startsWith(Y - 1 + "-")), pyTd = pyAll.filter(s => s.date.slice(5) <= md);
  if (!pyAll.some(isTrain)) return "";
  const agg = arr => { const m = new Map(); arr.filter(isTrain).forEach(s => { const v = spVis(s), x = m.get(v.l) || {k: v.l, v, n: 0, min: 0, km: 0}; x.n++; x.min += +s.min || 0; x.km += s.type === "run" ? +s.km || 0 : 0; m.set(v.l, x); }); return m; };
  const A = agg(cy), B = agg(pyTd), C = agg(pyAll), z = {n: 0, min: 0, km: 0};
  const keys = [...new Set([...A.keys(), ...C.keys()])].sort((a, b) => ((A.get(b) || z).min + (C.get(b) || z).min) - ((A.get(a) || z).min + (C.get(a) || z).min)).slice(0, 6);
  const sA = spStats(cy), sB = spStats(pyTd), sC = spStats(pyAll), dm = `${md.slice(3)}.${md.slice(0, 2)}.`;
  const pc = (a, b) => b > 0 ? `<b class="num ${a >= b ? "pos" : "neg"}">${a >= b ? "+" : "−"}${Math.abs(Math.round((a / b - 1) * 100))} %</b>` : a > 0 ? `<span class="chip pos">neu</span>` : "";
  const row = (ic, name, a, b, c, fmt, unit) => { const mx = Math.max(a, b, c, 1e-9);
    return `<div class="sp-yc-row"><div class="sp-yc-h">${ic}<b>${esc(name)}</b><span class="num">${fmt(a)} ${unit}</span>${pc(a, b)}</div>
      <div class="sp-yc-bars"><span class="sp-yc-b cy"><i style="width:${(a / mx * 100).toFixed(1)}%"></i></span><span class="sp-yc-b py"><i style="width:${(b / mx * 100).toFixed(1)}%"></i><em style="left:${(c / mx * 100).toFixed(1)}%" title="ganzes Jahr ${Y - 1}"></em></span></div>
      <small class="muted">${Y - 1} bis ${dm}: <span class="num">${fmt(b)} ${unit}</span> · ganzes ${Y - 1}: <span class="num">${fmt(c)} ${unit}</span></small></div>`; };
  const n0 = x => Math.round(x).toLocaleString("de-DE"), h = x => fmtHours(x), km = x => fmtKm(x);
  return `<section class="card sp-yc"><div class="card-h"><h2>${Y} vs. ${Y - 1}</h2><span class="muted" style="font-size:12.5px">jeweils bis ${dm} · Strich = ganzes ${Y - 1}</span></div><div class="card-b">
    <div class="sp-yc-leg"><span><i class="cy"></i>${Y}</span><span><i class="py"></i>${Y - 1} bis ${dm}</span></div>
    <div class="sp-yc-tot">${row(`<span class="sp-ic sm" style="--c:#84CC16;--c2:#BEF264" aria-hidden="true">${SPI.pulse}</span>`, "Einheiten", sA.n, sB.n, sC.n, n0, "")}
      ${row(`<span class="sp-ic sm" style="--c:#22D3EE;--c2:#A5F3FC" aria-hidden="true">${I.calendar}</span>`, "Trainingszeit", sA.min, sB.min, sC.min, h, "h")}</div>
    <div class="sp-yc-list">${keys.map(k => { const a = A.get(k) || {...z, v: (C.get(k) || {}).v}, b = B.get(k) || z, c = C.get(k) || z, v = a.v || c.v, useKm = a.km >= 1 || c.km >= 1;
      return row(`<span class="sp-ic sm" style="--c:${v.c};--c2:${v.c2}" aria-hidden="true">${v.ic}</span>`, k, useKm ? a.km : a.min, useKm ? b.km : b.min, useKm ? c.km : c.min, useKm ? km : h, useKm ? "km" : "h"); }).join("")}</div>
  </div></section>`;
}
VIEWS.sport = v => {
  const per = spPer(), stP = spStats(spPerList(per));
  const st = spStats(), g = spGoals(), today = todayISO(), ws = weekStart(today), wk = st.weeks[ws] || {n: 0, km: 0, min: 0, sauna: 0, days: new Set()};
  const sk = spStreak(st, g.week), Y = today.slice(0, 4), yrU = st.U.filter(s => s.date.startsWith(Y)), yrS = st.S.filter(s => s.date.startsWith(Y)), wkSauna = wk.sauna || 0, yrKm = yrS.filter(s => s.type === "run").reduce((t, s) => t + (+s.km || 0), 0);
  const r30 = st.runs.filter(r => r.date > addDays(today, -30) && paceOf(r)), p30 = r30.length ? r30.reduce((t, r) => t + r.min, 0) / r30.reduce((t, r) => t + r.km, 0) : null;
  const rPrev = st.runs.filter(r => r.date <= addDays(today, -30) && r.date > addDays(today, -60) && paceOf(r)), pPrev = rPrev.length ? rPrev.reduce((t, r) => t + r.min, 0) / rPrev.reduce((t, r) => t + r.km, 0) : null;
  const by = spByDay(st.all, st.unit), days = Array.from({length: 7}, (_, i) => addDays(ws, i));
  const dayDots = days.map((d, i) => { const L = by[d] || [], main = L[0], extra = L.length > 1 && L.slice(1).some(s => s.type === "sauna");
    return `<button type="button" class="sp-day ${d === today ? "today" : ""} ${d > today ? "fut" : ""}" data-day="${d}" ${d > today ? "disabled" : ""} aria-label="${esc(WEEKDAYS[parseD(d).getDay()])}${L.length ? ": " + esc(L.map(spTitle).join(", ")) : ""}"><small>${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i]}</small><i>${main ? `<em class="${st.unit.has(main) ? "" : "rest"}" style="--c:${spVis(main).c}">${spVis(main).ic}</em>` : ""}${extra && isTrain(main) ? '<b class="sp-sdot" aria-label="Sauna"></b>' : ""}${L.filter(s => st.unit.has(s)).length > 1 ? `<b class="sp-x2">${L.filter(s => st.unit.has(s)).length}</b>` : ""}</i></button>`; }).join("");
  const badges = spBadges(st), got = badges.filter(b => b.ok).length, tpl = spTemplates(4), pick = spPickDay();
  const nextRace = spArr("races").filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0], raceDays = nextRace && Math.round((parseD(nextRace.date) - parseD(today)) / 864e5);
  const kinds = spKinds(stP), mixMin = kinds.length > 5 ? [...kinds.slice(0, 4), {k: "Weitere", v: {c: "#94A3B8", c2: "#CBD5E1", ic: SPI.other}, n: kinds.slice(4).reduce((t, x) => t + x.n, 0), min: kinds.slice(4).reduce((t, x) => t + x.min, 0)}] : kinds, totMin = mixMin.reduce((t, x) => t + x.min, 0) || 1;
  v.innerHTML = `<div class="head"><div><h1>Sport</h1><p>Laufen, Gym, Schwimmen, Sauna und Myclubs – schnell erfasst, schön ausgewertet.</p></div>
      <div class="actions">${st.all.length ? `<button class="btn" type="button" id="sp-story">${I.play} Story</button>` : ""}<button class="btn primary" type="button" id="sp-add">${I.plus} Einheit</button></div></div>
    <section class="sp-hero">
      <div class="sp-anim" data-lottie="sprun" aria-hidden="true"></div>
      <div class="sp-hero-t">
        ${spLiveHTML()}
        <div class="eb">Diese Woche · KW ${isoWeekNo(today)}</div>
        <div class="sp-big"><span class="num">${wk.n}</span><small> / ${g.week} Einheiten</small></div>
        <div class="sp-sub">${esc(spHint(st, g, wk, sk))}</div>
        <div class="sp-week">${dayDots}</div>
        <div class="sp-meta">${sk.cur ? `<span class="sp-chip hot"><span class="sp-flame" data-lottie="spfire" aria-hidden="true"></span>${sk.cur} Woche${sk.cur === 1 ? "" : "n"} in Folge</span>` : `<span class="sp-chip">Serie startet mit dem Wochenziel</span>`}${sk.best > sk.cur ? `<span class="sp-chip">Beste Serie ${sk.best}</span>` : ""}${wkSauna ? `<span class="sp-chip warm">${wkSauna}× Sauna</span>` : ""}${nextRace && raceDays <= 90 ? `<span class="sp-chip">${esc(nextRace.name)} ${raceDays === 0 ? "heute" : `in ${raceDays} Tag${raceDays === 1 ? "" : "en"}`}</span>` : ""}<button type="button" class="sp-chip btn-chip" id="sp-goals">Ziele</button></div>
        <div class="sp-capture">
          <div class="sp-for" role="radiogroup" aria-label="Für welchen Tag"><span>Für</span>${["Heute", "Gestern", "Vorgestern"].map((l, i) => `<button type="button" role="radio" data-pd="${i}" aria-checked="${pick === i}">${l}</button>`).join("")}</div>
          <div class="sp-quick">${Object.entries(SPORT).map(([k, m]) => `<button type="button" data-spq="${k}" style="--c:${m.c};--c2:${m.c2}">${SPI[k]}<span>${SP_SHORT[k]}</span></button>`).join("")}${spTimer() ? "" : `<button type="button" class="sp-tbtn" id="sp-timer" title="Stoppuhr: Training starten, beim Ende ist die Dauer schon eingetragen">${SPI.timer}<span>Stoppuhr</span></button>`}</div>
          ${tpl.length ? `<div class="sp-tplh">Favoriten – ein Tipp speichert für ${["heute", "gestern", "vorgestern"][pick]}</div><div class="sp-tpls">${tpl.map(spTplHTML).join("")}</div>` : ""}
        </div>
      </div>
      <div class="sp-ringbox">${spRings([{v: wk.n, goal: g.week, c: "#A3E635", c2: "#ECFCCB"}, {v: wk.km, goal: g.km, c: "#FF4D6D", c2: "#FFB199"}, {v: wk.min, goal: g.min, c: "#22D3EE", c2: "#A5F3FC"}])}
        <div class="sp-rl"><span><i style="--c:#A3E635"></i>${wk.n}/${g.week} Einheiten</span><span><i style="--c:#FF4D6D"></i>${fmtKm(wk.km)}/${fmtKm(g.km)} km</span><span><i style="--c:#22D3EE"></i>${Math.round(wk.min)}/${g.min} min</span></div></div>
    </section>
    <section class="kpis sp-kpis">
      ${kpi(`Einheiten ${Y}`, yrU.length.toLocaleString("de-DE"), (() => { const md = today.slice(5), n = spStats(spList().filter(s => s.date.startsWith(Y - 1 + "-") && s.date.slice(5) <= md)).n; return n ? `<span class="${yrU.length >= n ? "pos" : "neg"}">${yrU.length >= n ? "▲" : "▼"} ${Y - 1} bis heute: ${n}</span>` : `<span class="muted">${st.n} insgesamt</span>`; })(), SPI.pulse)}
      ${kpi(`Gelaufen ${Y}`, fmtKm(yrKm) + " km", `<span class="sp-mini"><i style="width:${Math.min(100, yrKm / g.yearKm * 100)}%"></i></span><span class="muted">${Math.round(yrKm / g.yearKm * 100)} % von ${g.yearKm.toLocaleString("de-DE")} km</span>`, SPI.run)}
      ${kpi(`Aktiv ${Y}`, fmtHours(yrS.reduce((t, s) => t + (+s.min || 0), 0)) + " h", `<span class="muted">Ø ${(yrU.length / Math.max(1, Math.ceil((parseD(today) - parseD(Y + "-01-01") + 864e5) / 6048e5))).toLocaleString("de-DE", {maximumFractionDigits: 1})} Einheiten pro Woche</span>`, I.calendar)}
      ${kpi("Ø Pace 30 Tage", p30 ? fmtPace(p30) + " /km" : "–", p30 && pPrev ? `<span class="${p30 < pPrev ? "pos" : "neg"}">${p30 < pPrev ? "▲ " + fmtPace(pPrev - p30) + " schneller" : "▼ " + fmtPace(p30 - pPrev) + " langsamer"}</span> <span class="muted">als davor</span>` : '<span class="muted">aus deinen Läufen</span>', I.trendingUp)}
    </section>
    ${st.all.length ? `<section class="card sp-calcard" id="sp-cal">${spCalHTML(st)}</section>
    ${spPerBar(per, stP)}${spYearCmpCard()}${spKindsCard(stP, per)}${spHighlightsCard(st)}
    <section class="grid-2">
      <div class="card sp-volcard"><div class="card-h"><h2>Wochen-Volumen</h2><span class="muted" style="font-size:12.5px">Minuten pro Woche · km gelaufen</span></div><div class="card-b">${spWeekBars(st, g.min)}</div></div>
      <div class="card"><div class="card-h"><h2>Mix ${spPerChip(per)}</h2><span class="muted" style="font-size:12.5px">Anteil an deiner Trainingszeit</span></div><div class="card-b"><div class="sp-mix">${spDonut(mixMin.map(x => ({v: x.min, c: x.v.c})))}<div class="sp-mix-c"><b class="num">${fmtHours(stP.min)}</b><small>Stunden</small></div></div>
        <div class="sp-mixl">${mixMin.map(x => `<div><span class="sp-ic sm" style="--c:${x.v.c};--c2:${x.v.c2}" aria-hidden="true">${x.v.ic}</span><span><b>${esc(x.k)}</b><small>${x.n}× · ${fmtHours(x.min)} h</small></span><b class="num">${Math.round(x.min / totMin * 100)} %</b></div>`).join("")}${stP.saunas.length ? `<div class="sp-mix-rest">${spIcon("sauna", "sm")}<span><b>Sauna</b><small>${stP.saunas.length}× · ${fmtHours(stP.saunaMin)} h · zählt als Erholung</small></span><b class="num"></b></div>` : ""}</div></div></div>
    </section>
    <section class="grid-2e">
      <div class="card sp-runcard"><div class="card-h"><h2>Laufen</h2><span class="muted" style="font-size:12.5px">Pace der letzten Läufe · oben = schneller</span></div><div class="card-b" style="display:grid;gap:14px">
        ${spPaceChart(st.runs) || emptyAnim("sprun", st.runs.length ? "Ab zwei Läufen siehst du hier deinen Pace-Verlauf." : "Noch kein Lauf erfasst.", 110)}
        <div class="sp-prh">Bestwerte ${spPerChip(per)}</div><div class="sp-pr">${[["Längster Lauf", stP.longest ? fmtKm(stP.longest.km) + " km" : "–", stP.longest && fmtDate(stP.longest.date)], ["Schnellste Pace", stP.fastest ? fmtPace(paceOf(stP.fastest)) + " /km" : "–", stP.fastest && `${fmtKm(stP.fastest.km)} km · ${fmtDate(stP.fastest.date)}`], ["Bester 5er", stP.best5 ? fmtDur(stP.best5.time) : "–", stP.best5 && "hochgerechnet aus Pace"], ["Bester 10er", stP.best10 ? fmtDur(stP.best10.time) : "–", stP.best10 && "hochgerechnet aus Pace"], ["Meiste km / Woche", stP.bestWeekKm ? fmtKm(stP.bestWeekKm) + " km" : "–", ""], ["Gesamt", fmtKm(stP.km) + " km", `${stP.runs.length} Läufe`]].map(([l, val, sub]) => `<div><span class="eyebrow">${l}</span><b class="num">${val}</b><small>${sub || "&nbsp;"}</small></div>`).join("")}</div></div></div>
      ${spLiftsCard(st)}
    </section>
    <section class="grid-2e">
      <div class="card sp-gymcard"><div class="card-h"><h2>Gym & Kurse ${spPerChip(per)}</h2>${stP.myclubs ? `<span class="sp-via">${myclubsLogo()}${stP.myclubs}× Myclubs</span>` : ""}</div><div class="card-b" style="display:grid;gap:14px">
        <div class="sp-gymhead"><div class="sp-gymanim" data-lottie="spgym" aria-hidden="true"></div><div><b class="num" style="font-size:28px">${stP.gyms.length}×</b><span class="muted"> im Gym</span><br><span class="muted">${stP.others.length}× Myclubs & Co. · längste Einheit ${stP.longestSession ? fmtDur(stP.longestSession.min) : "–"}</span></div></div>
        ${Object.keys(stP.focus).length ? `<div class="sp-fbars">${Object.entries(stP.focus).sort((a, b) => b[1] - a[1]).map(([f, n], i, A) => `<div><span>${esc(f)}</span><span class="sp-fb"><i style="--w:${n / A[0][1] * 100}%;--c:${SPORT.gym.c};--i:${i}"></i></span><b class="num">${n}×</b></div>`).join("")}</div>` : '<p class="muted" style="margin:0">Wähle beim Erfassen einen Fokus (Push, Pull, Beine …), dann siehst du hier deine Verteilung.</p>'}
        ${Object.keys(stP.acts).length ? `<div class="sp-acts">${Object.entries(stP.acts).sort((a, b) => b[1] - a[1]).map(([a, n]) => `<span>${spIconS({type: "other", act: a}, "xs")} ${esc(a)} <b>${n}×</b></span>`).join("")}</div>` : ""}
        <div class="sp-wd">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${d === stP.topDay ? "top" : ""}"><span style="--h:${stP.wd[d] / Math.max(1, ...stP.wd) * 100}%"></span><small>${WEEKDAYS[d].slice(0, 2)}</small></div>`).join("")}</div>
        <p class="hint" style="margin:0">Dein Sporttag: <b>${WEEKDAYS[stP.topDay]}</b></p></div></div>
      ${spChallengeCard()}
    </section>
    <section class="grid-2e">${spRaceCard()}${spShoeCard()}</section>
    <section class="grid-2e">
      <div class="card sp-water"><div class="card-h"><h2>Schwimmen ${spPerChip(per)}</h2></div><div class="card-b" style="display:grid;gap:14px">
        <div class="sp-gymhead"><div class="sp-gymanim water" data-lottie="spswim" aria-hidden="true"></div><div><b class="num" style="font-size:28px">${stP.swims.length}×</b><span class="muted"> im Wasser</span><br><span class="muted">${stP.swimM ? fmtM(stP.swimM) + " geschwommen · " : ""}${fmtHours(stP.swims.reduce((t, w) => t + (+w.min || 0), 0))} h</span></div></div>
        ${stP.swims.length ? `<div class="sp-pr two">${[["Längste Strecke", stP.longestSwim ? fmtM(stP.longestSwim.m) : "–", stP.longestSwim && fmtDate(stP.longestSwim.date)], ["Bestes Tempo", stP.fastestSwim ? fmtPace(swimPace(stP.fastestSwim)) + " /100 m" : "–", stP.fastestSwim ? `${fmtM(stP.fastestSwim.m)} · ${fmtDate(stP.fastestSwim.date)}` : "ab 400 m mit Strecke"]].map(([l, val, sub]) => `<div><span class="eyebrow">${l}</span><b class="num">${val}</b><small>${sub || "&nbsp;"}</small></div>`).join("")}</div>` : '<p class="muted" style="margin:0">Noch keine Schwimmeinheit. Mit Strecke siehst du hier dein Tempo pro 100 m.</p>'}</div></div>
      <div class="card sp-warm"><div class="card-h"><h2>Sauna ${spPerChip(per)}</h2><span class="muted" style="font-size:12.5px">Erholung · zählt nicht als Einheit</span></div><div class="card-b" style="display:grid;gap:14px">
        <div class="sp-gymhead"><div class="sp-gymanim warm" data-lottie="spsauna" aria-hidden="true"></div><div><b class="num" style="font-size:28px">${stP.saunas.length}×</b><span class="muted"> geschwitzt</span><br><span class="muted">${fmtHours(stP.saunaMin)} h${stP.rounds ? ` · ${stP.rounds} Gänge` : ""}</span></div></div>
        ${stP.saunas.length ? `<div class="sp-pr two">${[["Nach dem Training", `${stP.saunaAfter}×`, `${Math.round(stP.saunaAfter / stP.saunas.length * 100)} % deiner Saunabesuche`], ["Ø Gänge", stP.rounds ? (stP.rounds / stP.saunas.filter(x => x.rounds).length).toLocaleString("de-DE", {maximumFractionDigits: 1}) : "–", `Ø ${Math.round(stP.saunaMin / stP.saunas.length)} min pro Besuch`]].map(([l, val, sub]) => `<div><span class="eyebrow">${l}</span><b class="num">${val}</b><small>${sub || "&nbsp;"}</small></div>`).join("")}</div>` : '<p class="muted" style="margin:0">Tipp: Beim Erfassen von Gym oder Schwimmen einfach „Danach noch Sauna“ anhaken.</p>'}</div></div>
    </section>` : `<section class="card">${emptyAnim("sprun", "Noch keine Einheit – tippe oben auf Laufen, Gym, Schwimmen, Sauna oder Myclubs. Oder hol deine Workouts aus Apple Health (ganz unten).", 150)}</section>
    <section class="grid-2e">${spChallengeCard()}${spRaceCard()}</section>`}
    ${spCostCard()}
    <section class="card"><div class="card-h"><h2>Abzeichen</h2><span class="chip txt">${got} von ${badges.length}</span></div><div class="card-b"><div class="sp-badges" id="sp-badges">${[...badges.filter(b => b.ok), ...badges.filter(b => !b.ok).sort((a, b) => b.have / b.need - a.have / a.need)].map((b, i) => spBadgeHTML(b).replace('class="sp-badge', `class="sp-badge${i >= Math.ceil((got + 3) / 3) * 3 ? " more" : ""}`)).join("")}</div>${badges.length > Math.ceil((got + 3) / 3) * 3 ? `<button type="button" class="btn ghost sm sp-bmore" id="sp-bmore" aria-expanded="false">Alle ${badges.length} zeigen</button>` : ""}</div></section>
    ${st.all.length ? `<section class="card"><div class="card-h"><h2>Verlauf</h2><span class="muted" style="font-size:12.5px">${st.n} Einheiten${st.saunas.length ? ` · ${st.saunas.length}× Sauna` : ""}</span></div><div class="sp-filter" id="sp-filter"></div><div class="sp-list" id="sp-list"></div></section>` : ""}
    <section class="card sp-hk"><div class="card-b"><div class="sp-hkrow"><span class="sp-ic" style="--c:#FF2D55;--c2:#FF6B8B">${SPI.heart}</span><span><b>Aus Apple Health übernehmen</b><small>Läufe, Schwimmen und Workouts deiner Apple Watch – doppelte werden übersprungen. In der Health-App: Profilbild → „Alle Gesundheitsdaten exportieren“ → Datei sichern, dann hier auswählen.</small></span>
      ${(() => { const n = sport().sessions.filter(spHidden).length; return n ? `<button class="btn ghost sm" type="button" id="sp-walkclean" title="${n} Spaziergänge unter einer Stunde endgültig entfernen">${n} kurze Spaziergänge ausgeblendet · entfernen</button>` : ""; })()}
      <label class="btn" for="sp-hkf">${I.upload} Export wählen</label><input type="file" id="sp-hkf" accept=".zip,.xml,application/zip,text/xml" hidden></div></div></section>`;

  const done = () => go(true);
  const drawList = () => {
    const el = $("#sp-list"); if (!el) return;
    const all = spSessions(), F = [["all", "Alle"], ["run", "Laufen"], ["gym", "Gym"], ["swim", "Schwimmen"], ["sauna", "Sauna"], ["other", "Kurse"], ["myclubs", "Myclubs"]].filter(([k]) => k === "all" || all.some(s => k === "myclubs" ? s.via === "myclubs" : s.type === k));
    if (!F.some(f => f[0] === spFilter)) spFilter = "all";
    $("#sp-filter").innerHTML = F.length > 2 ? `<div class="sp-chips">${F.map(([k, l]) => `<button type="button" data-flt="${k}" aria-pressed="${k === spFilter}">${l}</button>`).join("")}</div>` : "";
    const list = all.filter(s => spFilter === "all" || (spFilter === "myclubs" ? s.via === "myclubs" : s.type === spFilter)), months = [...new Set(list.map(s => s.date.slice(0, 7)))], shown = months.slice(0, spMonthsShown);
    el.innerHTML = shown.map(M => { const L = list.filter(s => s.date.startsWith(M)), U = L.filter(s => st.unit.has(s)).length, km = L.filter(s => s.type === "run").reduce((t, s) => t + (+s.km || 0), 0), min = L.filter(isTrain).reduce((t, s) => t + (+s.min || 0), 0);
      return `<div class="sp-mh"><span>${esc(monthLabel(M))}</span><span class="sp-mhs">${[U && `${U} Einheit${U === 1 ? "" : "en"}`, km && `${fmtKm(km)} km`, min && `${fmtHours(min)} h`].filter(Boolean).join(" · ")}</span></div>` + L.map(s => spRowHTML(s, st.unit)).join(""); }).join("")
      + (months.length > spMonthsShown ? `<button class="btn ghost sm" type="button" id="sp-more" style="margin:8px 12px 12px">Ältere Monate anzeigen (${months.length - spMonthsShown})</button>` : "")
      + (!list.length ? `<p class="muted" style="padding:14px 18px;margin:0">Keine Einträge.</p>` : "");
    $$("[data-flt]", $("#sp-filter")).forEach(b => b.onclick = () => { spFilter = b.dataset.flt; spMonthsShown = 3; drawList(); });
    $$("[data-sp]", el).forEach(r => { const s = sport().sessions.find(z => z.id === r.dataset.sp), open = () => sportDialog(null, s);
      r.onclick = e => { if (!e.target.closest("[data-rep]")) open(); }; r.onkeydown = e => { if (e.target === r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); } };
      swipeRow(r, () => removeWithUndo(sport().sessions, s, `${spTitle(s)} entfernt`)); });
    $$("[data-rep]", el).forEach(b => b.onclick = e => { e.stopPropagation(); spRepeat(sport().sessions.find(z => z.id === b.dataset.rep), todayISO()); });
    $("#sp-more", el)?.addEventListener("click", () => { spMonthsShown += 6; drawList(); });
  };
  drawList();
  const bindCal = () => {
    const c = $("#sp-cal"); if (!c) return;
    $$("#sp-calmode button", c).forEach(b => b.onclick = () => { store.set("sp-cal", b.dataset.v); c.innerHTML = spCalHTML(spStats()); bindCal(); });
    $$("[data-calm]", c).forEach(b => b.onclick = () => { spCalM = shiftMonth(spCalM, +b.dataset.calm); c.innerHTML = spCalHTML(spStats()); bindCal(); });
    const hw = $(".sp-heat-wrap", c); if (hw && hw.scrollWidth > hw.clientWidth + 8) hw.scrollLeft = hw.scrollWidth;
  };
  bindCal();
  [$(".sp-week", v), $("#sp-cal", v)].filter(Boolean).forEach(el => el.addEventListener("click", e => { const d = e.target.closest("[data-day]"); if (d && !d.disabled) spDaySheet(d.dataset.day); }));
  $("#sp-add").onclick = () => sportDialog(spSessions()[0]?.type || "run", null);
  $$("[data-spq]", v).forEach(b => b.onclick = () => sportDialog(b.dataset.spq, null, done, {date: spPickDate()}));
  $$("[data-pd]", v).forEach(b => b.onclick = () => { store.set("sp-day", {d: +b.dataset.pd, at: todayISO()}); go(true); });
  $$(".sp-hero [data-tpl]", v).forEach(b => b.onclick = () => spRepeat(tpl[+b.dataset.tpl].s, spPickDate()));
  $("#sp-timer")?.addEventListener("click", spTimerDialog);
  bindLive(v);
  $("#sp-goals").onclick = () => spGoalDialog(done);
  $("#sp-story")?.addEventListener("click", () => openSportStory());
  $("#sp-bmore")?.addEventListener("click", e => { const o = $("#sp-badges").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); e.currentTarget.textContent = o ? "Weniger zeigen" : `Alle ${badges.length} zeigen`; });
  const bindLift = () => { $$("[data-lift]", v).forEach(b => b.onclick = () => { spLiftSel = b.dataset.lift; $(".sp-liftcard", v).outerHTML = spLiftsCard(spStats()); bindLift(); });
    $$("[data-addgym]", v).forEach(b => b.onclick = () => sportDialog("gym", null, done, {date: spPickDate()})); };
  bindLift();
  const C = spArr("challenges"), pre = spChPresets().filter(p => !C.some(c => c.month === todayISO().slice(0, 7) && c.kind === p.kind)).slice(0, 4);
  $$("[data-pre]", v).forEach(b => b.onclick = () => { const p = pre[+b.dataset.pre]; C.push({id: "ch" + uid(), month: todayISO().slice(0, 7), ...p}); save(true); toast(`Challenge: ${fmtKm(p.target)} ${CH_KINDS[p.kind].l}`); done(); });
  $$("[data-chadd]", v).forEach(b => b.onclick = () => challengeDialog(null, done));
  $$("[data-ch]", v).forEach(b => b.onclick = () => challengeDialog(C.find(c => c.id === b.dataset.ch), done));
  $$("[data-raceadd]", v).forEach(b => b.onclick = () => raceDialog(null, done));
  $$("[data-race]", v).forEach(b => b.onclick = () => raceDialog(spArr("races").find(r => r.id === b.dataset.race), done));
  $$("[data-shoeadd]", v).forEach(b => b.onclick = () => shoeDialog(null, done));
  $$("[data-shoe]", v).forEach(b => b.onclick = () => shoeDialog(spArr("shoes").find(z => z.id === b.dataset.shoe), done));
  $$("[data-subadd]", v).forEach(b => b.onclick = () => subDialog(null, done));
  $$("[data-sub]", v).forEach(b => b.onclick = () => subDialog(spArr("subs").find(z => z.id === b.dataset.sub), done));
  $("#sp-hkf").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) healthImport(f); };
  const wc = $("#sp-walkclean"); if (wc) wc.onclick = () => { const old = sport().sessions, gone = old.filter(spHidden); sport().sessions = old.filter(x => !spHidden(x)); save(true); done();
    toast(`${gone.length} kurze Spaziergänge entfernt`, {undo: () => { sport().sessions = old; save(true); done(); toast("Wiederhergestellt"); }}); };
  $$("[data-per]", v).forEach(b => b.onclick = () => { store.set("sp-per", b.dataset.per); haptic(); const y = scrollY; go(true); requestAnimationFrame(() => scrollTo(0, y)); });
  $$("[data-kind]", v).forEach(b => b.onclick = () => { const x = spKinds(spStats()).find(z => z.k === b.dataset.kind); if (x) spKindDialog(x); });
  playEmpties(v);
};
/** Small card on the overview: this week, streak, a running stopwatch, one tap to add. */
function spOvCard(el) {
  if (!el) return;
  const st = spStats(), g = spGoals(), ws = weekStart(todayISO()), wk = st.weeks[ws] || {n: 0, km: 0, min: 0}, sk = spStreak(st, g.week), by = spByDay(st.all, st.unit), today = todayISO();
  const days = Array.from({length: 7}, (_, i) => addDays(ws, i));
  el.innerHTML = `<div class="card-h"><h2>Sport</h2><a class="btn ghost sm" href="#sport">Öffnen ${I.chev}</a></div><div class="card-b sp-ov">
    ${spTimer() ? spLiveHTML() : ""}
    <div class="sp-ovrow">${spRing1(wk.n / g.week, "#84CC16", "#D9F99D", `${wk.n}/${g.week}`, "big")}
      <div class="sp-ovt"><b>${wk.n >= g.week ? "Wochenziel geschafft" : `Noch ${g.week - wk.n} Einheit${g.week - wk.n === 1 ? "" : "en"} diese Woche`}</b>
        <small>${[wk.km && `${fmtKm(wk.km)} km gelaufen`, wk.min && `${Math.round(wk.min)} min aktiv`, sk.cur && `${sk.cur} Woche${sk.cur === 1 ? "" : "n"} in Folge`].filter(Boolean).join(" · ") || "Diese Woche noch nichts erfasst."}</small>
        <div class="sp-ovdays">${days.map((d, i) => { const m = by[d]?.[0]; return `<span class="${d === today ? "today" : ""}" title="${esc(fmtDate(d))}">${m ? `<em class="${st.unit.has(m) ? "" : "rest"}" style="--c:${spVis(m).c}">${spVis(m).ic}</em>` : `<small>${["M", "D", "M", "D", "F", "S", "S"][i]}</small>`}</span>`; }).join("")}</div></div>
      <button class="btn primary sm" type="button" data-ovsp>${I.plus} Einheit</button></div></div>`;
  $("[data-ovsp]", el).onclick = () => sportDialog(spSessions()[0]?.type || "run", null, () => spOvCard(el));
  bindLive(el, () => spOvCard(el));
}

/* ---------- story ---------- */
const spPeriods = () => { const ms = [...new Set(spList().map(s => s.date.slice(0, 7)))].sort().reverse(), ys = [...new Set(ms.map(m => m.slice(0, 4)))];
  return [...ms.slice(0, 3).map(m => [m, parseD(m + "-01").toLocaleDateString(LOCALE, {month: "long", year: "numeric"})]), ...ys.map(y => [y, "Jahr " + y]), ["all", "Alles"]]; };
const spPeriodList = P => P === "all" ? spList() : spList().filter(s => s.date.startsWith(P));
const spDefaultPeriod = () => { const t = todayISO(), cur = t.slice(0, 7), prev = prevMonth(cur), has = m => spList().some(s => s.date.startsWith(m));
  return t.slice(8) <= "07" && has(prev) ? prev : has(cur) ? cur : spPeriods()[0]?.[0] || "all"; };
const KM_TRIPS = [[42.195, "einen Marathon"], [60, "einmal rund um den Neusiedler See (ca. 60 km)"], [185, "von Wien nach Linz (ca. 185 km)"], [300, "von Wien nach Salzburg (ca. 300 km)"], [435, "von Wien nach München (ca. 435 km)"], [680, "von Wien nach Berlin (ca. 680 km)"], [1240, "von Wien nach Paris (ca. 1.240 km)"]];
function spType(st) {
  const n = st.S.length || 1, r = st.runs.length / n, g = st.gyms.length / n, o = st.others.length / n, w = st.swims.length / n;
  if (st.saunaAfter >= 3 && st.saunas.length >= n * .3) return ["🧖", "Der Genießer", "Erst Vollgas, dann Sauna – du weißt, wie Erholung geht."];
  if (w >= .5) return ["🏊", "Die Wasserratte", "Bahn für Bahn – im Wasser bist du zu Hause."];
  if (o >= .3 && Object.keys(st.acts).length >= 3) return ["🧭", "Der Entdecker", "Du probierst alles aus – Myclubs ist dein Spielplatz."];
  if (r >= .6) return ["🏃", "Die Ausdauer-Maschine", "Laufen ist dein Ding. Kilometer für Kilometer."];
  if (g >= .6) return ["🦾", "Das Kraftpaket", "Eisen statt Asphalt – du baust Stärke auf."];
  return ["⚡", "Der Allrounder", "Laufen, Gym und Neues – du bist überall zu Hause."];
}
function openSportStory(P = spDefaultPeriod()) {
  const list = spPeriodList(P), st = spStats(list); if (!st.all.length) { toast("In diesem Zeitraum gibt es noch keine Einheit."); return; }
  const label = P === "all" ? "Alles bisher" : /^\d{4}$/.test(P) ? "Jahr " + P : parseD(P + "-01").toLocaleDateString(LOCALE, {month: "long", year: "numeric"});
  const cnt = (v, f = "n") => `<span class="num" data-count="${v}" data-f="${f}">0</span>`;
  const S = [], trip = [...KM_TRIPS].reverse().find(t => st.km >= t[0]), [te, tn, tt] = spType(st), sk = spStreak(spStats(), spGoals().week);
  S.push({bg: "sp1", lottie: "sprun", loop: true, html: `<div class="st-top st-in" style="--d:.1s">Deine Sport-Story</div>
    <h1 class="st-hero st-in" style="--d:.25s">${esc(label)}<small>${st.n} Einheit${st.n === 1 ? "" : "en"}</small></h1>
    <div class="st-anim" data-anim></div>
    <div class="st-months st-in" style="--d:.5s">${spPeriods().map(([k, l]) => `<button type="button" data-spp="${k}" class="${k === P ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`});
  S.push({bg: "sp2", html: `<div class="st-top st-in" style="--d:.1s">In Bewegung</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(Math.round(st.min / 60))}<small style="font-size:.4em"> Stunden</small></div>
    <p class="st-lead st-in" style="--d:.6s">aktiv in <b>${st.n}</b> Einheiten – das sind <b>${Math.round(st.min).toLocaleString("de-DE")}</b> Minuten, in denen du etwas für dich getan hast.</p>
    <div class="st-card st-in" style="--d:.9s"><span class="eb">Aufgeteilt</span>${spKinds(st).slice(0, 6).map(x => `<div class="row"><b>${x.v.e} ${esc(x.k)}</b><span class="num">${x.n}×</span></div>`).join("")}${st.saunas.length ? `<div class="row"><b>🧖 Sauna</b><span class="num">${st.saunas.length}×</span></div>` : ""}</div>`});
  if (st.runs.length) S.push({bg: "sp3", html: `<div class="st-top st-in" style="--d:.1s">Gelaufen</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(Math.round(st.km))}<small style="font-size:.4em"> km</small></div>
    <p class="st-lead st-in" style="--d:.6s">${trip ? `Das ist so weit wie <b>${esc(trip[1])}</b>. 🗺️` : `Noch ${fmtKm(42.195 - st.km)} km bis zur Marathon-Distanz.`}</p>
    <div class="st-card st-in" style="--d:.9s"><span class="eb">Rekorde</span><div class="row"><b>Längster Lauf</b><span class="num">${fmtKm(st.longest.km)} km</span></div>${st.fastest ? `<div class="row"><b>Schnellste Pace</b><span class="num">${fmtPace(paceOf(st.fastest))} /km</span></div>` : ""}${st.best5 ? `<div class="row"><b>Bester 5er</b><span class="num">${fmtDur(st.best5.time)}</span></div>` : ""}</div>`});
  if (st.gyms.length) { const F = Object.entries(st.focus).sort((a, b) => b[1] - a[1]), mF = F[0]?.[1] || 1;
    S.push({bg: "sp4", lottie: "spgym", loop: true, html: `<div class="st-top st-in" style="--d:.1s">Im Gym</div>
    <div class="st-big st-in" style="--d:.25s">${cnt(st.gyms.length)}<small style="font-size:.4em">×</small></div>
    <div class="st-anim" data-anim></div>
    ${F.length ? `<div class="st-poslist">${F.slice(0, 4).map(([f, n], i) => `<div class="st-pos st-in" style="--d:${.4 + i * .12}s"><span class="st-rank">${i + 1}</span><span class="n"><b>${esc(f)}</b><span class="st-mini"><i style="--w:${n / mF * 100}%"></i></span></span><b class="num">${n}×</b></div>`).join("")}</div>` : ""}`}); }
  const L = spLifts(list).filter(l => !l.bw).sort((a, b) => b.pr.best.v - a.pr.best.v).slice(0, 4);
  if (L.length) S.push({bg: "sp4", html: `<div class="st-top st-in" style="--d:.1s">Deine Kraft</div>
    <h2 class="st-h st-in" style="--d:.2s">${L.reduce((t, l) => t + l.hist.reduce((u, h) => u + h.vol, 0), 0) >= 1000 ? `${spNum(L.reduce((t, l) => t + l.hist.reduce((u, h) => u + h.vol, 0), 0) / 1000)} Tonnen bewegt` : "Deine stärksten Übungen"}</h2>
    <div class="st-card st-in" style="--d:.45s"><span class="eb">Beste Sätze</span>${L.map(l => `<div class="row"><b>${esc(l.n)}</b><span class="num">${esc(liftVal(l.pr.best))}</span></div>`).join("")}</div>`});
  if (st.others.length) { const A = Object.entries(st.acts).sort((a, b) => b[1] - a[1]);
    S.push({bg: "sp5", html: `<div class="st-top st-in" style="--d:.1s">Myclubs & Co.</div>
    <h2 class="st-h st-in" style="--d:.2s">${A.length > 1 ? `${A.length} verschiedene Sportarten` : esc(A[0][0])}</h2>
    <div class="st-list">${A.slice(0, 5).map(([a, n], i) => `<div class="st-in" style="--d:${.35 + i * .12}s">${spVis({type: "other", act: a}).e} ${esc(a)} · ${n}×</div>`).join("")}</div>`}); }
  if (st.swims.length || st.saunas.length) S.push({bg: "sp7", lottie: st.swims.length >= st.saunas.length ? "spswim" : "spsauna", loop: true, html: `<div class="st-top st-in" style="--d:.1s">Wasser & Wärme</div>
    <div class="st-anim" data-anim></div>
    <div class="st-card st-in" style="--d:.4s">${st.swims.length ? `<div class="row"><b>🏊 Schwimmen</b><span class="num">${st.swims.length}×${st.swimM ? " · " + fmtM(st.swimM) : ""}</span></div>` : ""}${st.saunas.length ? `<div class="row"><b>🧖 Sauna</b><span class="num">${st.saunas.length}× · ${fmtHours(st.saunaMin)} h</span></div>` : ""}${st.rounds ? `<div class="row"><b>♨️ Saunagänge</b><span class="num">${st.rounds}</span></div>` : ""}</div>
    ${st.saunaAfter ? `<p class="st-lead st-in" style="--d:.8s"><b>${st.saunaAfter}×</b> bist du nach dem Training noch in die Sauna – so geht Erholung. 💦</p>` : ""}`});
  const days = [1, 2, 3, 4, 5, 6, 0], mW = Math.max(...st.wd, 1);
  S.push({bg: "sp2", html: `<div class="st-top st-in" style="--d:.1s">Dein Rhythmus</div>
    <h2 class="st-h st-in" style="--d:.2s">${WEEKDAYS[st.topDay]} ist dein Sporttag</h2>
    <div class="st-cols st-in" style="--d:.4s;--pos:1">${days.map((d, i) => `<div class="c ${d === st.topDay ? "cur" : ""}"><div class="up">${st.wd[d] ? `<span style="--h:${st.wd[d] / mW * 100}%;--i:${i}"></span>` : ""}</div><div class="dn"></div><small>${WEEKDAYS[d].slice(0, 2)}</small></div>`).join("")}</div>
    ${sk.best ? `<p class="st-lead st-in" style="--d:.8s">Beste Serie: <b>${sk.best} Woche${sk.best === 1 ? "" : "n"}</b> in Folge mit erreichtem Wochenziel. 🔥</p>` : ""}`});
  S.push({bg: "sp6", fx: true, html: `<div class="st-top st-in" style="--d:.1s">Dein Sport-Typ</div>
    <div class="sp-st-type st-in" style="--d:.3s"><span>${te}</span></div>
    <h2 class="st-h st-in" style="--d:.5s">${esc(tn)}</h2><p class="st-lead st-in" style="--d:.7s">${esc(tt)}</p>`});
  const BA = spBadges(), B = BA.filter(b => b.ok);
  if (B.length) S.push({bg: "sp3", html: `<div class="st-top st-in" style="--d:.1s">Deine Abzeichen</div><h2 class="st-h st-in" style="--d:.2s">${B.length} von ${BA.length} freigeschaltet</h2>
    <div class="sp-st-badges">${B.slice(-6).map((b, i) => `<div class="st-in" style="--d:${.35 + i * .1}s">${spBadgeHTML(b, true)}</div>`).join("")}</div>`});
  S.push({bg: "sp1", html: `<div class="st-top st-in" style="--d:.1s">Das war ${esc(label)}</div>
    <div class="st-list">${[`💪 ${st.n} Einheiten`, `⏱️ ${fmtHours(st.min)} Stunden`, st.km && `🏃 ${fmtKm(st.km)} km`, st.gyms.length && `🏋️ ${st.gyms.length}× Gym`, st.swims.length && `🏊 ${st.swims.length}× Schwimmen`, st.saunas.length && `🧖 ${st.saunas.length}× Sauna`, st.myclubs && `🎟️ ${st.myclubs}× Myclubs`, `${te} ${tn}`].filter(Boolean).map((x, i) => `<div class="st-in" style="--d:${.25 + i * .12}s">${esc(x)}</div>`).join("")}</div>
    <div class="st-actions st-in" style="--d:.9s"><button class="st-btn" type="button" data-again>Nochmal</button><button class="st-btn primary" type="button" data-close>Fertig</button></div>`});
  return openStory(S, {label: "Sport-Story", cls: "sp", bind: (slide, api) => {
    $$("[data-spp]", slide).forEach(b => b.onclick = e => { e.stopPropagation(); api.close(true); openSportStory(b.dataset.spp); });
  }});
}

/* ---------- Apple Health import ---------- */
/* The export (export.zip from the Health app) can be hundreds of MB: it is unzipped and read as a stream, only <Workout> elements are kept. */
async function zipFind(file, test) {
  const u8 = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
  const tailLen = Math.min(file.size, 65557), tail = await u8(file.size - tailLen, file.size), tv = new DataView(tail.buffer);
  let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (tv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error("Das ist keine gültige ZIP-Datei.");
  let cdSize = tv.getUint32(e + 12, true), cdOff = tv.getUint32(e + 16, true);
  const u64 = (v, o) => v.getUint32(o, true) + v.getUint32(o + 4, true) * 2 ** 32;
  if (cdOff === 0xFFFFFFFF || cdSize === 0xFFFFFFFF) {   // ZIP64
    const locPos = file.size - tailLen + e - 20, loc = new DataView((await u8(locPos, locPos + 20)).buffer);
    if (loc.getUint32(0, true) !== 0x07064b50) throw new Error("ZIP64-Verzeichnis nicht gefunden.");
    const z64 = u64(loc, 8), rec = new DataView((await u8(z64, z64 + 56)).buffer); cdSize = u64(rec, 40); cdOff = u64(rec, 48);
  }
  const cd = await u8(cdOff, cdOff + cdSize), v = new DataView(cd.buffer), dec = new TextDecoder();
  for (let p = 0; p + 46 <= cd.length && v.getUint32(p, true) === 0x02014b50;) {
    const method = v.getUint16(p + 10, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    let csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nl));
    if (test(name)) {
      for (let q = p + 46 + nl, end = q + xl; q + 4 <= end;) { const id = v.getUint16(q, true), sz = v.getUint16(q + 2, true);
        if (id === 1) { let r = q + 4; if (usize === 0xFFFFFFFF) { usize = u64(v, r); r += 8; } if (csize === 0xFFFFFFFF) { csize = u64(v, r); r += 8; } if (off === 0xFFFFFFFF) off = u64(v, r); }
        q += 4 + sz; }
      const lh = new DataView((await u8(off, off + 30)).buffer);
      return {name, method, csize, usize, start: off + 30 + lh.getUint16(26, true) + lh.getUint16(28, true)};
    }
    p += 46 + nl + xl + cl;
  }
  return null;
}
const HK_ACTS = {Cycling: "Radfahren", Yoga: "Yoga", Pilates: "Pilates", Boxing: "Boxen", Kickboxing: "Kickboxen", Climbing: "Klettern", Hiking: "Wandern", Walking: "Spazieren", Rowing: "Rudern", Tennis: "Tennis", PaddleSports: "Paddeln",
  Dance: "Tanzen", SocialDance: "Tanzen", CardioDance: "Tanzen", Elliptical: "Crosstrainer", MixedCardio: "Cardio", HighIntensityIntervalTraining: "HIIT", CrossTraining: "Crosstraining", Cooldown: "Cooldown", FlexibilityTraining: "Dehnen",
  DownhillSkiing: "Skifahren", CrossCountrySkiing: "Langlauf", Snowboarding: "Snowboarden", StairClimbing: "Treppensteigen", Stairs: "Treppensteigen", Soccer: "Fußball", Basketball: "Basketball", Volleyball: "Volleyball",
  Badminton: "Badminton", TableTennis: "Tischtennis", Squash: "Squash", Pickleball: "Pickleball", MartialArts: "Kampfsport", Barre: "Barre", MindAndBody: "Mind & Body", JumpRope: "Seilspringen", Golf: "Golf", Skating: "Skaten"};
const hkAttr = (s, n) => { const m = s.match(new RegExp(`\\s${n}="([^"]*)"`)); return m ? m[1] : null; };
/** One <Workout> element → a session (or null). Distances come from the attribute (older iOS) or from WorkoutStatistics (iOS 16+). */
function hkWorkout(el) {
  const tag = el.slice(0, el.indexOf(">") + 1), raw = (hkAttr(tag, "workoutActivityType") || "").replace("HKWorkoutActivityType", ""), start = hkAttr(tag, "startDate") || "";
  let min = +hkAttr(tag, "duration") || 0; const du = hkAttr(tag, "durationUnit"); if (du === "s") min /= 60; else if (du === "h" || du === "hr") min *= 60;
  const date = start.slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(min > 0)) return null;
  const dist = (re) => { let v = null, u = null; const a = hkAttr(tag, "totalDistance"); if (a) { v = +a; u = hkAttr(tag, "totalDistanceUnit"); }
    const m = el.match(new RegExp(`<WorkoutStatistics[^>]*type="HKQuantityTypeIdentifier${re}"[^>]*>`)); if (m) { v = +hkAttr(m[0], "sum"); u = hkAttr(m[0], "unit"); }
    if (!(v > 0)) return null; return u === "m" ? v / 1000 : u === "mi" ? v * 1.609344 : u === "yd" ? v * .0009144 : u === "ft" ? v * .0003048 : v; };   // km
  const base = {date, min: Math.round(min * 100) / 100, src: "hk:" + start, feel: null, note: "Apple Health", raw};
  if (raw === "Running") { const km = dist("DistanceWalkingRunning"); return km ? {...base, type: "run", km: Math.round(km * 100) / 100} : {...base, type: "other", act: "Laufen"}; }
  if (raw === "Swimming") { const km = dist("DistanceSwimming"); return {...base, type: "swim", ...(km ? {m: Math.round(km * 1000)} : {})}; }
  if (raw === "TraditionalStrengthTraining" || raw === "FunctionalStrengthTraining") return {...base, type: "gym", focus: []};
  if (raw === "CoreTraining") return {...base, type: "gym", focus: ["Core"]};
  return {...base, type: "other", act: HK_ACTS[raw] || raw.replace(/([a-z])([A-Z])/g, "$1 $2") || "Training"};
}
async function hkRead(file, onProg = () => {}) {
  let src, total;
  if (/\.xml$/i.test(file.name)) { src = file.stream(); total = file.size; }
  else {
    const e = await zipFind(file, n => /(^|\/)export\.xml$/i.test(n)); if (!e) throw new Error("In der ZIP-Datei ist keine export.xml – bitte den Export aus der Health-App wählen.");
    if (e.method !== 0 && e.method !== 8) throw new Error("Unbekannte Kompression in der ZIP-Datei.");
    if (e.method === 8 && typeof DecompressionStream === "undefined") throw new Error("Dieser Browser kann ZIP-Dateien nicht entpacken. Bitte export.xml auswählen.");
    src = file.slice(e.start, e.start + e.csize).stream(); total = e.csize; if (e.method === 8) { let read = 0; src = src.pipeThrough(new TransformStream({transform(c, ctl) { read += c.byteLength; onProg(read / total); ctl.enqueue(c); }})).pipeThrough(new DecompressionStream("deflate-raw")); }
  }
  const reader = src.pipeThrough(new TextDecoderStream()).getReader(), out = [];
  let buf = "", got = 0;
  for (;;) {
    const {done, value} = await reader.read(); if (done) break;
    buf += value; if (/\.xml$/i.test(file.name)) { got += value.length; onProg(Math.min(1, got / total)); }
    for (;;) {
      const i = buf.indexOf("<Workout "); if (i < 0) { buf = buf.slice(-12); break; }
      const j = buf.indexOf(">", i); if (j < 0) { buf = buf.slice(i); break; }
      let end; if (buf[j - 1] === "/") end = j + 1; else { const k = buf.indexOf("</Workout>", j); if (k < 0) { buf = buf.slice(i); break; } end = k + 10; }
      const w = hkWorkout(buf.slice(i, end)); if (w) out.push(w); buf = buf.slice(end);
    }
  }
  return out;
}
/** Already there: same Apple-Health start time, or the same kind of session on that day with about the same duration. */
const hkDupe = (w, list) => list.some(s => s.src === w.src || (s.date === w.date && s.type === w.type && Math.abs((+s.min || 0) - w.min) <= 5 && (w.type !== "run" || Math.abs((+s.km || 0) - w.km) < .3)));
async function healthImport(file) {
  openDlg(`<div class="dlg-h"><h2>Apple Health</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" id="hk-b"><p class="sub" style="margin:0 0 10px">Workouts werden gelesen … große Exporte brauchen einen Moment.</p><div class="sp-shbar"><i id="hk-p" style="width:2%;background:#FF2D55"></i></div></div>`);
  let W; const box = () => $("#hk-b", dlg);
  try { W = await hkRead(file, k => { const p = $("#hk-p", dlg); if (p) p.style.width = Math.max(2, Math.round(k * 100)) + "%"; }); }
  catch (e) { if (box()) box().innerHTML = `<p class="neg" style="margin:0">${esc(e.message || "Die Datei konnte nicht gelesen werden.")}</p>`; return; }
  if (!box()) return;
  const have = sport().sessions, shortWalks = W.filter(spHidden), fresh = W.filter(w => !spHidden(w) && !hkDupe(w, have)), groups = {};
  fresh.forEach(w => { const k = w.type === "other" ? spVis(w).l : SPORT[w.type].l; (groups[k] ||= {k, w, type: w.type, list: []}).list.push(w); });
  const G = Object.values(groups).sort((a, b) => b.list.length - a.list.length), first = W.map(w => w.date).sort()[0], last = W.map(w => w.date).sort().at(-1);
  if (!W.length) { box().innerHTML = `<p style="margin:0">In diesem Export sind keine Workouts.</p>`; return; }
  box().innerHTML = `<p style="margin:0 0 4px"><b>${W.length} Workouts</b> gefunden (${esc(fmtDate(first))} – ${esc(fmtDate(last))}).</p>
    <p class="muted" style="margin:0 0 12px">${W.length - fresh.length - shortWalks.length ? `${W.length - fresh.length - shortWalks.length} davon sind schon in Tracky und werden übersprungen.` : "Keines davon ist schon in Tracky."}${shortWalks.length ? ` ${shortWalks.length === 1 ? "1 Spaziergang unter einer Stunde ist" : shortWalks.length + " Spaziergänge unter einer Stunde sind"} kein Workout und ${shortWalks.length === 1 ? "bleibt" : "bleiben"} draußen.` : ""}</p>
    ${G.length ? `<div class="sp-hkg">${G.map((g, i) => `<label class="sp-myc"><input type="checkbox" data-hg="${i}" checked>${spIconS(g.w, "sm")}<span><b>${esc(g.k)}</b><small>${g.list.length}× · ${fmtHours(g.list.reduce((t, w) => t + w.min, 0))} h${g.type === "run" ? " · " + fmtKm(g.list.reduce((t, w) => t + w.km, 0)) + " km" : ""}</small></span></label>`).join("")}</div>
    <div class="field" style="margin-top:12px"><label for="hk-from">Erst ab</label><input class="input" type="date" id="hk-from" value="${esc(first)}" min="${esc(first)}" max="${esc(last)}"></div>` : ""}`;
  if (!G.length) return;
  dlg.querySelector(".dlg-b").insertAdjacentHTML("afterend", `<div class="dlg-f"><span class="muted" id="hk-n"></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" id="hk-go">Importieren</button></div></div>`);
  $$("[data-x]", dlg).forEach(b => b.onclick = () => dlg.close());
  const sel = () => { const from = $("#hk-from", dlg).value || first; return G.filter((g, i) => $(`[data-hg="${i}"]`, dlg).checked).flatMap(g => g.list).filter(w => w.date >= from); };
  const count = () => { const n = sel().length; $("#hk-n", dlg).textContent = `${n} werden übernommen`; const b = $("#hk-go", dlg); b.dataset.t ||= b.textContent; b.disabled = !n; b.textContent = n ? b.dataset.t : "Nichts ausgewählt"; };
  $$("[data-hg], #hk-from", dlg).forEach(c => c.onchange = count); count();
  $("#hk-go", dlg).onclick = () => {
    const at = new Date().toISOString(), add = sel().map(({raw, ...w}) => ({id: "sp" + uid(), added: at, ...w}));
    sport().sessions.push(...add); save(true); dlg.close(); go(true);
    toast(`${add.length} Workouts aus Apple Health übernommen`, {undo: () => { const ids = new Set(add.map(s => s.id)); sport().sessions = sport().sessions.filter(s => !ids.has(s.id)); save(true); go(true); }});
  };
}
/* ================= View: Lieferando ================= */
const WEEKDAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
function lfStats(orders) {
  if (!orders.length) return null;
  const rows = orders.map(o => ({o, c: orderCalc(o)}));
  const sum = rows.reduce((t, r) => t + r.c.B, 0);
  const byRest = {}, byPerson = {}, wd = Array(7).fill(0);
  rows.forEach(({o, c}) => {
    const k = o.restaurant || "Unbekannt"; const r = byRest[k] ||= {n: 0, sum: 0}; r.n++; r.sum += c.B;
    (o.participants || []).forEach((x, i) => { const p = byPerson[x.code] ||= {n: 0, food: 0}; p.n++; p.food += x.food ?? c.owes[i]; });
    wd[parseD(o.date).getDay()]++;
  });
  const sorted = rows.slice().sort((a, b) => b.c.B - a.c.B);
  const people = Object.entries(byPerson).map(([code, x]) => ({code, ...x, avg: x.food / x.n})).sort((a, b) => b.n - a.n || b.food - a.food);
  const bigGroup = rows.slice().sort((a, b) => (b.o.participants || []).length - (a.o.participants || []).length)[0];
  return {count: rows.length, sum, avg: sum / rows.length, max: sorted[0], min: sorted.at(-1), fees: rows.reduce((t, r) => t + r.c.fee, 0),
    restaurants: Object.entries(byRest).map(([name, x]) => ({name, ...x})).sort((a, b) => b.n - a.n || b.sum - a.sum), people,
    eater: people.filter(p => p.n >= 2).sort((a, b) => b.avg - a.avg)[0] || people.slice().sort((a, b) => b.avg - a.avg)[0],
    weekdays: wd, topDay: wd.indexOf(Math.max(...wd)), persons: rows.reduce((t, r) => t + (r.o.participants || []).length + 1, 0) / rows.length, bigGroup};
}
let lfPeriod = "month";
VIEWS.lieferando = v => {
  const team = store.get("lf-tab", "me") === "team";
  v.innerHTML = `<div class="head"><div><h1 class="inl" style="gap:12px">${typeIc("lieferando")}Lieferando</h1><p>Gruppenbestellungen erfassen, Texte für Teams kopieren, Zahlungen abhaken. Dazu eine Statistik, die du mit deinen Kollegen teilen kannst.</p></div>
      <div class="actions"><div class="seg lf-tabs" id="lf-tab" role="tablist" aria-label="Ansicht"><button type="button" role="tab" data-v="me" aria-pressed="${!team}">${I.user} Für mich</button><button type="button" role="tab" data-v="team" aria-pressed="${team}">${I.users} Für Kollegen</button></div></div></div>
    <section class="lf-hero"><div class="lf-hero-t"><span class="eb">${team ? "Unser Lieferando · dieser Monat" : "Dieser Monat"}</span><b class="lf-big" id="lf-h-n"></b><span class="lf-sub" id="lf-h-sub"></span>
      <div class="lf-act">${team ? `<button class="btn lf-white" type="button" id="lf-story">${I.play} Story</button><button class="btn lf-glass" type="button" id="lf-share-top">${I.download} Als Bild teilen</button>`
        : `<button class="btn lf-white" type="button" id="lf-new">${I.plus} Neue Bestellung</button><button class="btn lf-glass" type="button" id="lf-story">${I.play} Story</button>`}</div></div>
      <div class="lf-hero-a" aria-hidden="true"><div id="lf-anim"></div></div></section>
    <section class="kpis" id="lf-kpis"></section>
    ${team ? "" : `<section class="grid-2e">
      <div class="card"><div class="card-h"><h2>Offene Zahlungen</h2><span class="inl" style="gap:8px"><span class="muted" style="font-size:12.5px" id="lf-open-sum"></span><button class="btn ghost sm" type="button" id="lf-bank" title="Bankverbindung für QR-Codes">${I.landmark} Bank</button></span></div><div class="card-b" id="lf-open"></div></div>`}
      <div class="card"><div class="card-h"><h2>Letzte Bestellungen</h2>${team ? "" : `<button class="btn ghost sm" type="button" id="lf-rest">Restaurants</button>`}</div><div class="card-b" id="lf-orders" style="padding-top:8px"></div></div>
    ${team ? "" : `</section>`}
    ${team ? "" : `<section class="card" id="lf-vouchers-card"><div class="card-h"><h2>Gutscheine</h2><span class="muted" style="font-size:12.5px">nur für dich sichtbar</span></div><div class="card-b" id="lf-vouchers"></div></section>`}
    ${team ? "" : `<section class="card" id="lf-free-card"><div class="card-h"><h2>Gratis gegessen</h2><span class="muted" style="font-size:12.5px">nur für dich sichtbar</span></div><div class="card-b" id="lf-free"></div></section>`}
    <section class="card"><div class="card-h"><h2>Statistik</h2><div class="actions"><div class="seg" id="lf-period"><button type="button" data-v="month">Dieser Monat</button><button type="button" data-v="year">Dieses Jahr</button><button type="button" data-v="all">Gesamt</button></div></div></div>
      <div class="card-b" id="lf-stats"></div></section>`;
  const render = () => {
    const orders = DB.income.orders, now = todayISO(), M = now.slice(0, 7);
    const debts = openDebts(), openSum = debts.reduce((t, x) => t + x.sum, 0);
    const mo = orders.filter(o => monthOf(o.date) === M), moC = mo.map(orderCalc);
    const moFree = mo.reduce((t, o) => t + freeFood(orderCalc(o)).free, 0);
    $("#lf-h-n").textContent = `${mo.length} Bestellung${mo.length === 1 ? "" : "en"}`;
    const moPeople = new Set(mo.flatMap(o => (o.participants || []).map(z => z.code))).size, moSum = moC.reduce((t, c) => t + c.B, 0);
    if (team) $("#lf-h-sub").innerHTML = mo.length ? `${eur(moSum)} zusammen bestellt · ${moPeople} Kolleg${moPeople === 1 ? "e" : "en"} dabei` : "Diesen Monat noch nichts bestellt – Zeit für eine Runde?";
    else $("#lf-h-sub").innerHTML = mo.length ? `${eur(moC.reduce((t, c) => t + c.profit, 0))} Gewinn${moFree > .005 ? ` · ${eur(moFree)} gratis gegessen` : ""}${openSum > .005 ? ` · ${eur(openSum)} noch offen` : ""}` : "Noch nichts bestellt – Zeit für eine Runde?";
    if (team) $("#lf-kpis").innerHTML = kpi("Bestellungen", String(mo.length), `<span class="muted">im ${monthLabel(M).split(" ")[0]}</span>`, I.utensils) +
      kpi("Zusammen bestellt", eur0(moSum), `<span class="muted">im ${monthLabel(M).split(" ")[0]}</span>`, I.coins) +
      kpi("Ø pro Bestellung", mo.length ? eur(moSum / mo.length) : "–", `<span class="muted">inkl. Gebühren</span>`, I.chartColumn) +
      kpi("Mitbesteller", String(moPeople), `<span class="muted">diesen Monat dabei</span>`, I.users || I.utensils);
    else $("#lf-kpis").innerHTML = kpi("Noch offen", eur(openSum), `<span class="muted">${debts.length} Kolleg${debts.length === 1 ? "e" : "en"} · ${debts.reduce((t, d) => t + d.items.length, 0)} Posten</span>`, I.wallet) +
      kpi("Bestellungen", String(mo.length), `<span class="muted">im ${monthLabel(M).split(" ")[0]}</span>`, I.utensils) +
      kpi("Gewinn diesen Monat", eur(moC.reduce((t, c) => t + c.profit, 0)), `<span class="muted">nur für dich sichtbar</span>`, I.trendingUp) +
      kpi("Gewinn gesamt", eur(orders.map(orderCalc).reduce((t, c) => t + c.profit, 0)), `<span class="muted">aus ${orders.length} Bestellung${orders.length === 1 ? "" : "en"}</span>`, I.coins);
    // open debts (only in your own view)
    if (!team) {
    $("#lf-open-sum").textContent = openSum ? eur(openSum) : "";
    $("#lf-open").innerHTML = debts.length ? debts.map(d => `<div class="debt" data-debt="${esc(d.code)}"><div class="split"><span class="inl"><span class="code">${esc(d.code)}</span><b class="num debt-sum">${eur(d.sum)}</b></span>
        <span class="actions"><button class="btn sm" type="button" data-copyqrd="${esc(d.code)}" title="Text und QR-Code in einem kopieren">Text + QR</button><button class="btn sm" type="button" data-qrd="${esc(d.code)}">QR</button><button class="btn sm" type="button" data-remind="${esc(d.code)}">Text</button></span></div>
        ${d.items.map(x => `<div class="debt-item"><span>${esc(x.o.restaurant || "Lieferando")} <span class="muted">· ${fmtDay(x.o.date)}</span></span><span class="num">${eur(x.amount)}</span>${d.items.length > 1 ? `<button class="btn sm debt-one" type="button" data-pay="${x.o.id}:${x.i}" aria-label="${esc(x.o.restaurant || "Lieferando")} vom ${fmtDate(x.o.date)} bezahlt">${TODO}Bezahlt</button>` : ""}</div>`).join("")}
        <button class="btn paybig" type="button" data-allpaid="${esc(d.code)}">${TODO}<span>${esc(d.code)} hat ${d.items.length > 1 ? "alles " : ""}bezahlt</span></button></div>`).join("")
      : emptyAnim("thumbs", "Alle haben bezahlt.", 84, false);
    const remindText = d => d.items.length === 1 ? payText(d.items[0].amount, d.items[0].o.restaurant) : `Bitte ${eurPlain(d.sum)} überweisen (${d.items.map(x => `${x.o.restaurant || "Lieferando"} ${parseD(x.o.date).toLocaleDateString(LOCALE, {day: "2-digit", month: "2-digit"})}`).join(", ")})`;
    $$("[data-copyqrd]").forEach(b => b.onclick = () => { const d = debts.find(x => x.code === b.dataset.copyqrd); copyTextQR(d.code, d.sum, `${d.code} ${debtPurpose(d.items)}`, remindText(d), b); });
    $$("[data-qrd]").forEach(b => b.onclick = () => { const d = debts.find(x => x.code === b.dataset.qrd); payQRDialog(d.code, d.sum, `${d.code} ${debtPurpose(d.items)}`, render); });
    $$("[data-remind]").forEach(b => b.onclick = () => copyText(remindText(debts.find(d => d.code === b.dataset.remind)), b));
    /** Marks as paid, plays the animation on the card (or the single order), then closes it. Redraws once the last one is through. */
    const pay = (items, el, code, title) => {
      if (el.classList.contains("paying")) return;
      const X = items.map(x => x.o.participants[x.i]); X.forEach(x => { x.paid = true; x.paidAt = todayISO(); }); save();
      const all = !openDebts().length;
      payFx(el, title, eur(items.reduce((t, x) => t + x.amount, 0)), code);
      toast(title, {undo: () => { X.forEach(x => { x.paid = false; delete x.paidAt; }); save(); render(); }});
      setTimeout(() => {
        if (!el.isConnected) return;
        el.style.height = el.offsetHeight + "px"; el.offsetHeight; el.classList.add("pay-out");
        setTimeout(() => {
          el.classList.add("pay-gone"); if (!el.isConnected || $("#lf-open .paying:not(.pay-gone)")) return;
          render(); if (all && !openDebts().length) celebrate("Alle haben bezahlt!", "Keine offenen Beträge mehr", true, "coins");
        }, 320);
      }, 1350);
    };
    $$("[data-pay]").forEach(b => b.onclick = () => { const [id, i] = b.dataset.pay.split(":"), d = debts.find(d => d.items.some(x => x.o.id === id && x.i === +i));
      pay(d.items.filter(x => x.o.id === id && x.i === +i), b.closest(".debt-item"), d.code, `${d.code} hat bezahlt`); });
    $$("[data-allpaid]").forEach(b => b.onclick = () => { const d = debts.find(d => d.code === b.dataset.allpaid), left = d.items.filter(x => !x.o.participants[x.i].paid);
      if (left.length) pay(left, b.closest(".debt"), d.code, `${d.code} hat ${d.items.length > 1 ? "alles " : ""}bezahlt`); });
    }
    if (!team) drawVouchers($("#lf-vouchers"), render);
    // recent orders
    const recent = orders.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    $("#lf-orders").innerHTML = recent.length ? recent.map(o => { const c = orderCalc(o); return `<div class="pos-row" data-o="${o.id}" style="cursor:${team ? "default" : "pointer"}"><span class="nm with-logo">${o.restaurant ? restLogo(o.restaurant) : lfIcon()}<span>${esc(o.restaurant || "Lieferando")}</span></span><span class="r num">${eur(c.B)}</span>
        <span class="sub2"><span class="codes" style="display:inline-flex">${(o.participants || []).map(z => `<span class="code ${z.paid && !team ? "paid" : ""}">${esc(z.code)}</span>`).join("")}</span></span><span class="sub2 r">${fmtDay(o.date)}${team ? "" : ` · <button class="btn ghost sm" type="button" data-texts="${o.id}" style="height:22px;padding:0 6px">Texte</button>`}</span></div>`; }).join("")
      : emptyAnim("delivery", "Noch keine Bestellungen. Leg mit „Neue Bestellung“ los.");
    $("#lf-rest")?.addEventListener("click", () => restDialog(render));
    playEmpties($("#lf-orders")); playEmpties($("#lf-open"));
    if (!team) $$("#lf-orders [data-o]").forEach(r => { r.onclick = e => { if (e.target.closest("[data-texts]")) return; orderDialog(orders.find(o => o.id === r.dataset.o), render); };
      swipeRow(r, () => { const o = orders.find(x => x.id === r.dataset.o); removeWithUndo(DB.income.orders, o, `Bestellung ${o.restaurant || ""} gelöscht`.replace("  ", " "), render); render(); });
    });
    $$("[data-texts]").forEach(b => b.onclick = () => messagesDialog(orders.find(o => o.id === b.dataset.texts), render));
    // stats
    $$("#lf-period button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === lfPeriod));
    const sel = orders.filter(o => lfPeriod === "all" || (lfPeriod === "year" ? o.date.slice(0, 4) === now.slice(0, 4) : monthOf(o.date) === M));
    // free food (private, never part of the shared statistics)
    if (!team) {
      const ff = sel.map(o => freeFood(orderCalc(o))), F = ff.reduce((t, x) => t + x.free, 0), own = ff.reduce((t, x) => t + x.own, 0), paid = ff.reduce((t, x) => t + x.paid, 0), surplus = ff.reduce((t, x) => t + x.surplus, 0);
      const full = ff.filter(x => x.own > 0 && x.paid < .005).length;
      const byM = {}; orders.forEach(o => { const k = monthOf(o.date); byM[k] = (byM[k] || 0) + freeFood(orderCalc(o)).free; });
      const ms = Object.keys(byM).sort().slice(-6), mx = Math.max(...ms.map(k => byM[k]), 1);
      const mShort = k => parseD(k + "-01").toLocaleDateString(LOCALE, {month: "short", year: "2-digit"});
      const per = lfPeriod === "all" ? "insgesamt" : lfPeriod === "year" ? "in " + now.slice(0, 4) : "im " + monthLabel(M).split(" ")[0];
      $("#lf-free").innerHTML = !sel.length ? `<p class="muted" style="margin:0">Noch keine Bestellungen in diesem Zeitraum (Zeitraum unten bei der Statistik wählen).</p>` : `<div class="stat-grid">
          <div class="stat"><span>Essen gratis ${per}</span><b class="num pos" data-free>${eur(F)}</b><span>${own ? fmtPs.format(F / own) : "–"} deines eigenen Essens</span></div>
          <div class="stat"><span>Dein Essen im Wert von</span><b class="num">${eur(own)}</b><span>inkl. deinem Anteil an den Gebühren</span></div>
          <div class="stat"><span>Selbst bezahlt</span><b class="num" data-paid>${eur(paid)}</b><span>${full} von ${ff.length} Bestellung${ff.length === 1 ? "" : "en"} komplett gratis</span></div>
          ${surplus >= .005 ? `<div class="stat"><span>Darüber hinaus verdient</span><b class="num">${eur(surplus)}</b><span>mehr, als dein Essen gekostet hat</span></div>` : ""}
        </div>
        ${ms.length > 1 ? `<div style="margin-top:16px"><div class="eyebrow" style="margin-bottom:8px">Gratis-Essen pro Monat</div>${ms.map(k => `<div class="bar-row" style="grid-template-columns:64px minmax(0,1fr) auto"><span class="muted">${esc(mShort(k))}</span><span class="bar-track"><span class="bar-fill" style="width:${byM[k] / mx * 100}%;background:var(--pos)"></span></span><span class="num">${eur(byM[k])}</span></div>`).join("")}</div>` : ""}
        <p class="hint" style="margin:12px 0 0">So gerechnet: Du zahlst mit vergünstigten Gutscheinen, deine Kollegen zahlen den vollen Preis. Was dabei übrig bleibt, deckt dein eigenes Essen – dieser Teil ist gratis. Es ist dasselbe Geld wie der „Gewinn“, nur anders betrachtet.</p>`;
    }
    const st = lfStats(sel), plabel = lfPeriod === "all" ? "Gesamt" : lfPeriod === "year" ? now.slice(0, 4) : monthLabel(M);
    if (!st) { $("#lf-stats").innerHTML = `<p class="muted" style="margin:0">Noch keine Bestellungen in diesem Zeitraum.</p>`; return; }
    const maxR = Math.max(...st.restaurants.map(r => r.n)), maxW = Math.max(...st.weekdays, 1), maxP = Math.max(...st.people.map(p => p.n), 1);
    const days = [1, 2, 3, 4, 5, ...[6, 0].filter(d => st.weekdays[d])];
    $("#lf-stats").innerHTML = `<div class="stat-grid">
        <div class="stat"><span>Bestellungen</span><b class="num">${st.count}</b><span>Ø ${st.persons.toLocaleString(LOCALE, {maximumFractionDigits: 1})} Personen</span></div>
        <div class="stat"><span>Gesamt bestellt</span><b class="num">${eur0(st.sum)}</b><span>Ø ${eur(st.avg)} pro Bestellung</span></div>
        <div class="stat"><span>Lieblingsrestaurant</span><b class="with-logo" style="gap:8px">${restLogo(st.restaurants[0].name)}<span>${esc(st.restaurants[0].name)}</span></b><span>${st.restaurants[0].n}× bestellt</span></div>
        <div class="stat"><span>Höchste Bestellung</span><b class="num">${eur(st.max.c.B)}</b><span>${esc(st.max.o.restaurant || "")} · ${fmtDate(st.max.o.date)}</span></div>
        <div class="stat"><span>Niedrigste Bestellung</span><b class="num">${eur(st.min.c.B)}</b><span>${esc(st.min.o.restaurant || "")} · ${fmtDate(st.min.o.date)}</span></div>
        <div class="stat"><span>Lieblingstag</span><b>${WEEKDAYS[st.topDay]}</b><span>${st.weekdays[st.topDay]}× bestellt</span></div>
      </div>
      <div class="grid-2e" style="margin-top:18px;gap:24px">
        <div><div class="eyebrow" style="margin-bottom:8px">Restaurants</div>${st.restaurants.slice(0, 6).map(r => `<div class="bar-row"><span class="nm with-logo" style="gap:8px">${restLogo(r.name)}<span>${esc(r.name)}</span></span><span class="bar-track"><span class="bar-fill" style="width:${r.n / maxR * 100}%;background:${INC_TYPES.lieferando.color}"></span></span><span class="num muted">${r.n}×</span></div>`).join("")}</div>
        <div><div class="eyebrow" style="margin-bottom:8px">Mitbesteller</div>${st.people.slice(0, 6).map(p => `<div class="bar-row" style="grid-template-columns:56px minmax(0,1fr) auto"><span class="code" style="justify-self:start">${esc(p.code)}</span><span class="bar-track"><span class="bar-fill" style="width:${p.n / maxP * 100}%"></span></span><span class="num muted">${p.n}× · Ø ${eur(p.avg)}</span></div>`).join("") || '<p class="muted">Noch niemand.</p>'}</div>
      </div>
      <div style="margin-top:18px"><div class="eyebrow" style="margin-bottom:8px">Wochentage</div><div style="display:grid;grid-template-columns:repeat(${days.length},1fr);gap:8px;align-items:end;height:90px">${days.map(d => `<div style="display:grid;gap:4px;justify-items:center;align-self:end"><span class="num muted" style="font-size:12px">${st.weekdays[d]}</span><span style="display:block;width:100%;max-width:56px;height:${Math.max(4, st.weekdays[d] / maxW * 56)}px;border-radius:var(--r-s) var(--r-s) 0 0;background:${d === st.topDay ? INC_TYPES.lieferando.color : "var(--surface-3)"}"></span><span style="font-size:12px">${WEEKDAYS[d].slice(0, 2)}</span></div>`).join("")}</div></div>
      <div class="actions" style="margin-top:18px"><button class="btn primary" type="button" id="lf-img">${I.download} Als Bild teilen</button><button class="btn" type="button" id="lf-txt">Als Text kopieren</button>${team ? "" : `<span class="hint">Ohne Gewinn und Rabatt, nur Bestellungen, Restaurants und Kürzel.</span>`}</div>`;
    $("#lf-txt").onclick = e => copyText(statsText(st, plabel), e.currentTarget);
    $("#lf-img").onclick = () => shareStatsImage(st, plabel);
  };
  $$("#lf-period button").forEach(b => b.onclick = () => { lfPeriod = b.dataset.v; render(); });
  $("#lf-new")?.addEventListener("click", () => orderDialog(null, render));
  $("#lf-bank")?.addEventListener("click", () => bankDialog(render));
  $$("#lf-tab button").forEach(b => b.onclick = () => { store.set("lf-tab", b.dataset.v); go(true); window.scrollTo({top: 0}); });
  $("#fab").hidden = team;
  $("#lf-share-top")?.addEventListener("click", () => { const now = todayISO(), M = now.slice(0, 7), sel = DB.income.orders.filter(o => lfPeriod === "all" || (lfPeriod === "year" ? o.date.slice(0, 4) === now.slice(0, 4) : monthOf(o.date) === M));
    const st = lfStats(sel.length ? sel : DB.income.orders); if (!st) { toast("Noch keine Bestellungen."); return; } shareStatsImage(st, sel.length ? (lfPeriod === "all" ? "Gesamt" : lfPeriod === "year" ? now.slice(0, 4) : monthLabel(M)) : "Gesamt"); });
  $("#lf-story").onclick = () => { const now = todayISO(), M = now.slice(0, 7), ords = DB.income.orders, sel = ords.filter(o => lfPeriod === "all" || (lfPeriod === "year" ? o.date.slice(0, 4) === now.slice(0, 4) : monthOf(o.date) === M));
    let P = lfPeriod === "all" ? "all" : lfPeriod === "year" ? now.slice(0, 4) : M;
    if (!lfPeriodOrders(P).length) P = lfPeriodOrders(now.slice(0, 4)).length ? now.slice(0, 4) : "all";
    openLfStory(lfPeriodOrders(P), lfPeriodLabel(P), team, P); };
  playLottie($("#lf-anim"), "lfhero", true);
  render();
};
function statsText(st, label) {
  return [`🍕 Lieferando-Statistik · ${label}`, ``,
    `Bestellungen: ${st.count} (Ø ${st.persons.toLocaleString(LOCALE, {maximumFractionDigits: 1})} Personen)`,
    `Gesamt bestellt: ${eurPlain(st.sum)} · Ø ${eurPlain(st.avg)}`,
    `Lieblingsrestaurant: ${st.restaurants[0].name} (${st.restaurants[0].n}×)`,
    `Höchste Bestellung: ${eurPlain(st.max.c.B)} (${st.max.o.restaurant || "–"}, ${fmtDate(st.max.o.date)})`,
    `Niedrigste Bestellung: ${eurPlain(st.min.c.B)} (${st.min.o.restaurant || "–"}, ${fmtDate(st.min.o.date)})`,
    `Lieblingstag: ${WEEKDAYS[st.topDay]}`,
    st.people.length ? `Top-Mitbesteller: ${st.people.slice(0, 3).map(p => `${p.code} ${p.n}×`).join(", ")}` : "",
    st.eater ? `Größter Hunger: ${st.eater.code} (Ø ${eurPlain(st.eater.avg)})` : ""].filter(x => x !== "").join("\n");
}
async function shareStatsImage(st, label) {
  const W = 1080, H = 1350, cv = Object.assign(document.createElement("canvas"), {width: W, height: H}), g = cv.getContext("2d");
  try { await Promise.all(["400 30px Inter", "600 30px Inter", "700 30px Inter"].map(f => document.fonts.load(f))); } catch {}
  const F = (w, sz) => `${w} ${sz}px Inter, system-ui, sans-serif`;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = "#0B0F1A"; g.fillRect(0, 0, W, H);
  // logo
  rr(72, 72, 64, 64, 15); g.fillStyle = "#121826"; g.fill();
  g.strokeStyle = "#34D399"; g.lineWidth = 6; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  [[15, 43.5], [26.5, 30.5], [35, 37.5], [49, 21]].forEach(([x, y], i) => i ? g.lineTo(72 + x, 72 + y) : g.moveTo(72 + x, 72 + y)); g.stroke();
  g.fillStyle = "#F1F5F9"; g.font = F(700, 40); g.fillText("Tracky", 156, 118);
  g.fillStyle = "#F97316"; g.font = F(600, 26); g.fillText("LIEFERANDO-STATISTIK", 72, 210);
  g.fillStyle = "#F1F5F9"; g.font = F(700, 64); g.fillText(label, 72, 284);
  // tiles
  const tiles = [["Bestellungen", String(st.count)], ["Gesamt bestellt", eur0(st.sum)], ["Ø Bestellung", eur(st.avg)]];
  tiles.forEach(([l, v], i) => { const x = 72 + i * 318, y = 330; rr(x, y, 294, 150, 22); g.fillStyle = "#121826"; g.fill(); g.fillStyle = "#7D8AA0"; g.font = F(500, 24); g.fillText(l, x + 26, y + 50); g.fillStyle = "#F1F5F9"; g.font = F(700, 46); g.fillText(v, x + 26, y + 112); });
  const line = (y, l, v, sub) => { rr(72, y, 936, 112, 22); g.fillStyle = "#121826"; g.fill(); g.fillStyle = "#7D8AA0"; g.font = F(500, 24); g.fillText(l, 100, y + 44); g.fillStyle = "#F1F5F9"; g.font = F(700, 34); g.fillText(v, 100, y + 88); if (sub) { g.fillStyle = "#A9B4C6"; g.font = F(500, 26); const w = g.measureText(sub).width; g.fillText(sub, 980 - w, y + 88); } };
  line(510, "Lieblingsrestaurant", st.restaurants[0].name.slice(0, 32), `${st.restaurants[0].n}× bestellt`);
  line(640, "Höchste Bestellung", eur(st.max.c.B), `${(st.max.o.restaurant || "").slice(0, 22)} · ${fmtDate(st.max.o.date)}`);
  line(770, "Niedrigste Bestellung", eur(st.min.c.B), `${(st.min.o.restaurant || "").slice(0, 22)} · ${fmtDate(st.min.o.date)}`);
  // top people
  g.fillStyle = "#7D8AA0"; g.font = F(600, 24); g.fillText("TOP-MITBESTELLER", 72, 950);
  const maxN = Math.max(...st.people.map(p => p.n), 1);
  st.people.slice(0, 5).forEach((p, i) => { const y = 980 + i * 52; g.fillStyle = "#F1F5F9"; g.font = F(700, 28); g.fillText(p.code, 72, y + 30); rr(170, y + 10, 640, 24, 12); g.fillStyle = "#1F293D"; g.fill(); rr(170, y + 10, Math.max(24, 640 * p.n / maxN), 24, 12); g.fillStyle = "#F97316"; g.fill(); g.fillStyle = "#A9B4C6"; g.font = F(500, 24); g.fillText(`${p.n}×`, 840, y + 31); });
  g.fillStyle = "#7D8AA0"; g.font = F(500, 24); g.fillText(`Lieblingstag: ${WEEKDAYS[st.topDay]}${st.eater ? `  ·  Größter Hunger: ${st.eater.code}` : ""}`, 72, 1290);
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const file = new File([blob], `lieferando-statistik-${todayISO()}.png`, {type: "image/png"});
  try { if (navigator.canShare?.({files: [file]})) { await navigator.share({files: [file], title: "Lieferando-Statistik"}); return; } } catch (e) { if (e?.name === "AbortError") return; }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {href: url, download: file.name}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Bild gespeichert, jetzt in Teams einfügen");
}
function dealDialog(x, done) {
  const isNew = !x;
  const platforms = uniqVals(["willhaben", ...DB.income.deals.map(z => z.platform)]);
  openDlg(`<form id="df"><div class="dlg-h"><h2 class="inl">${typeIc("deal")}${isNew ? "Deal anlegen" : "Deal bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="row2"><div class="field"><label for="x-i">Produkt</label><input class="input" id="x-i" required value="${esc(x?.item || "")}" placeholder="z. B. iPhone 13, 128 GB"></div>
        <div class="field"><label for="x-pl">Plattform</label><input class="input" id="x-pl" list="x-pll" value="${esc(x?.platform || "willhaben")}"><datalist id="x-pll">${platforms.map(z => `<option value="${esc(z)}">`).join("")}</datalist></div></div>
      <div class="row2"><div class="field"><label for="x-bd">Gekauft am</label><input class="input" type="date" id="x-bd" value="${x?.buyDate || todayISO()}"></div>
        <div class="field"><label for="x-bp">Einkaufspreis</label><input class="input n" id="x-bp" inputmode="decimal" value="${x?.buyPrice != null ? fmtN.format(x.buyPrice) : ""}" placeholder="0,00"></div></div>
      <div class="row2"><div class="field"><label for="x-sd">Verkauft am</label><input class="input" type="date" id="x-sd" value="${x?.sellDate || ""}"></div>
        <div class="field"><label for="x-sp">Verkaufspreis</label><input class="input n" id="x-sp" inputmode="decimal" value="${x?.sellPrice != null ? fmtN.format(x.sellPrice) : ""}" placeholder="leer = noch nicht verkauft"></div></div>
      <div class="row2"><div class="field"><label for="x-f">Kosten (Versand, Gebühren)</label><input class="input n" id="x-f" inputmode="decimal" value="${x?.fees ? fmtN.format(x.fees) : ""}" placeholder="0,00"></div>
        <div class="field"><label for="x-n">Notiz</label><input class="input" id="x-n" value="${esc(x?.note || "")}"></div></div>
      <div class="calc" id="x-calc"></div>
    </div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Löschen</button>' : ""}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const read = () => {
    const sp = parseNum($("#x-sp", dlg).value), sd = $("#x-sd", dlg).value;
    return {item: $("#x-i", dlg).value.trim(), platform: $("#x-pl", dlg).value.trim() || "willhaben", buyDate: $("#x-bd", dlg).value, buyPrice: parseNum($("#x-bp", dlg).value) || 0,
      sellDate: okNum(sp) ? (sd || todayISO()) : "", sellPrice: okNum(sp) ? sp : null, fees: parseNum($("#x-f", dlg).value) || 0, note: $("#x-n", dlg).value.trim()};
  };
  const calc = () => { const r = read(); $("#x-calc", dlg).innerHTML = r.sellPrice == null ? `<div class="r"><span>Noch nicht verkauft</span><span class="num">${eur(r.buyPrice)} gebunden</span></div>` :
    `<div class="r"><span>Verkauf − Einkauf − Kosten</span><span class="num">${eur(r.sellPrice)} − ${eur(r.buyPrice)} − ${eur(r.fees)}</span></div><div class="r total"><span>Gewinn</span><span class="num ${cls(dealProfit(r))}">${sEur(dealProfit(r))}</span></div>`; };
  $$("input", dlg).forEach(i => i.addEventListener("input", calc)); calc();
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(DB.income.deals, x, "Deal gelöscht", done); done(); });
  $("#df", dlg).onsubmit = ev => {
    ev.preventDefault();
    const r = read(); if (!r.item) return;
    if (isNew) DB.income.deals.push({id: "d" + uid(), ...r}); else Object.assign(x, r);
    if (r.sellDate) incMonth = monthOf(r.sellDate);
    save(true); dlg.close(); toast(r.sellPrice == null ? "Deal angelegt" : `Deal gespeichert · ${sEur(dealProfit(r))}`); done();
  };
  $("#x-i", dlg).focus();
}
VIEWS.krypto = v => catView(v, "krypto");
VIEWS.edelmetalle = v => catView(v, "edelmetalle");

/* ================= View: Verlauf ================= */
VIEWS.verlauf = v => {
  const S = [...DB.snapshots].reverse();
  if (!S.length) { v.innerHTML = `<div class="head"><h1>Verlauf</h1></div><div class="card empty" style="display:grid;justify-items:center;gap:8px"><div data-lottie="growth" style="width:140px;height:140px"></div>Noch keine Bewertungen. <a href="#bewertung">Erste Bewertung erfassen</a></div>`; playEmpties(v); return; }
  const expanded = new Set(store.get("hist-open", []));
  v.innerHTML = `<div class="head"><div><h1>Verlauf</h1><p>${S.length} Bewertungen von ${fmtDate(S.at(-1).date)} bis ${fmtDate(S[0].date)}. Klick auf eine Kategorie, um die einzelnen Konten zu sehen, oder auf das Stift-Symbol, um eine Bewertung zu ändern.</p></div>
    <button class="btn" type="button" id="h-recap">${I.play} Rückblick</button><button class="btn" type="button" id="h-csv" data-more="Als CSV für Excel">${I.download} Als CSV für Excel</button></div>
    <div class="card"><div class="tbl-wrap"><table class="matrix" id="mx"></table></div></div>`;
  const ctAll = S.map(catTotals);
  const render = () => {
    let h = `<thead><tr><th>Kategorie / Konto</th>${S.map(s => `<th class="n"><div class="hd"><span>${fmtDate(s.date)}</span><button class="btn ghost sm" type="button" data-edit="${s.id}" aria-label="Bewertung ${fmtDate(s.date)} bearbeiten" title="${esc(s.note || "Bearbeiten")}">${I.pencil}</button></div></th>`).join("")}</tr></thead><tbody>`;
    DB.categories.forEach(c => {
      const accs = DB.accounts.filter(a => a.cat === c.key && S.some(s => s.values[a.id]));
      if (!accs.length && !ctAll.some(t => t[c.key])) return;
      const ex = expanded.has(c.key);
      h += `<tr class="cat"><td><button class="toggle" type="button" data-cat="${c.key}" aria-expanded="${ex}">${I.chev}${catChip(c.key, "sm")}${esc(c.label)}</button></td>${ctAll.map(t => `<td class="n">${eur0(t[c.key])}</td>`).join("")}</tr>`;
      if (ex) accs.forEach(a => h += `<tr class="acc"><td title="${esc(a.name)}">${esc(a.name)}</td>${S.map(s => `<td class="n">${s.values[a.id] != null ? eur(s.values[a.id]) : '<span class="muted">–</span>'}</td>`).join("")}</tr>`);
    });
    h += `<tr class="total"><td>Nettovermögen</td>${S.map(s => `<td class="n">${eur0(total(s))}</td>`).join("")}</tr>`;
    h += `<tr><td class="muted">Veränderung</td>${S.map((s, i) => { const p = S[i + 1]; if (!p) return '<td class="n muted">–</td>'; const d = total(s) - total(p); return `<td class="n ${cls(d)}">${sEur0(d)}<br><small>${pct(total(s) / total(p) - 1)}</small></td>`; }).join("")}</tr></tbody>`;
    $("#mx").innerHTML = h;
    $$("#mx [data-cat]").forEach(b => b.onclick = () => { const k = b.dataset.cat; expanded.has(k) ? expanded.delete(k) : expanded.add(k); store.set("hist-open", [...expanded]); render(); });
    $$("#mx [data-edit]").forEach(b => b.onclick = () => { editId = b.dataset.edit; location.hash = "#bewertung"; });
  };
  render();
  $("#h-recap").onclick = () => openRecap();
  $("#h-csv").onclick = () => {
    const A = DB.snapshots, n = x => x == null ? "" : String(round2(x)).replace(".", ",");
    const rows = [["Kategorie", "Konto", ...A.map(s => s.date)]];
    DB.categories.forEach(c => {
      rows.push([c.label, "Summe", ...A.map(s => n(catTotals(s)[c.key]))]);
      DB.accounts.filter(a => a.cat === c.key).forEach(a => rows.push([c.label, a.name, ...A.map(s => n(s.values[a.id]))]));
    });
    rows.push(["Gesamt", "Nettovermögen", ...A.map(s => n(total(s)))]);
    download(`tracky-verlauf-${todayISO()}.csv`, "﻿" + rows.map(r => r.map(x => /[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x).join(";")).join("\r\n"), "text/csv");
  };
};

/* ================= View: Konten ================= */
/** Current value: live from positions for automatic accounts, else the last valuation. */
const accNow = a => { const l = isLive(a) ? accLive(a) : null; return l ? l.value : round2((latest()?.values[a.id] ?? 0) + (transferAdj(latest()?.date)[a.id] || 0)); };
/** Accounts that showed up since the last valuation with money in them – maybe moved from another account. */
const newMoney = () => { const L = latest(); if (!L) return [];
  return DB.accounts.filter(a => !a.archived && !a.newOk && !DB.snapshots.some(s => s.values[a.id] != null) && !(DB.transfers || []).some(t => t.to === a.id) && accNow(a) > 0.5); };
const newMoneyMsg = () => newMoney().map(a => `<div class="msg info msg-row" data-nm="${a.id}"><span><b>${esc(a.provider || a.name)}</b> ist neu dazugekommen (<b class="num">${eur(accNow(a))}</b>). Hast du das Geld von einem anderen Konto überwiesen? Dann zählt es nicht doppelt.</span>
  <span class="actions"><button class="btn sm primary" type="button" data-nmt="${a.id}">Umbuchung erfassen</button><button class="btn sm" type="button" data-nmok="${a.id}">Ist neues Geld</button></span></div>`).join("");
function bindNewMoney(root, done) {
  $$("[data-nmt]", root).forEach(b => b.onclick = () => { const a = accById(b.dataset.nmt); transferDialog({to: a.id, amount: accNow(a)}, done); });
  $$("[data-nmok]", root).forEach(b => b.onclick = () => { accById(b.dataset.nmok).newOk = true; save(true); done(); });
}
/** Move money between own accounts (e.g. Girokonto → Wirex): no gain, no loss. */
function transferDialog(preset = {}, done = () => go(true)) {
  const acts = DB.accounts.filter(a => !a.archived);
  const opts = sel => platforms().map(p => `<optgroup label="${esc(p.name)}">${p.accs.filter(a => !a.archived).map(a => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(p.name)} · ${esc(catLabel(a.cat))}${a.name !== p.name ? " (" + esc(a.name) + ")" : ""}</option>`).join("")}</optgroup>`).join("");
  const L = latest(), recent = (DB.transfers || []).filter(t => !L || t.date > L.date);
  const from0 = preset.from || acts.find(a => a.id !== preset.to && a.cat === "konten" && !isLive(a))?.id || acts.find(a => a.id !== preset.to)?.id;
  openDlg(`<form id="tf"><div class="dlg-h"><h2>Umbuchung</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><p class="sub" style="margin:0">Geld zwischen deinen eigenen Konten verschoben? Dann ist es kein Gewinn: Tracky zieht den Betrag beim einen Konto ab und rechnet ihn beim anderen dazu.</p>
      <div class="field"><label for="t-from">Von</label><select class="input" id="t-from">${opts(from0)}</select></div>
      <div class="field"><label for="t-to">Nach</label><select class="input" id="t-to">${opts(preset.to)}</select></div>
      <div class="row2"><div class="field"><label for="t-amt">Betrag</label><input class="input n" id="t-amt" inputmode="decimal" value="${preset.amount ? fmtN.format(round2(preset.amount)) : ""}" placeholder="0,00"><small class="hint" id="t-hint"></small></div>
        <div class="field"><label for="t-date">Datum</label><input class="input" type="date" id="t-date" value="${preset.date || todayISO()}"></div></div>
      <div class="hint" id="t-msg" aria-live="polite"></div>
      ${recent.length ? `<div><div class="eyebrow" style="margin:6px 0">Seit der letzten Bewertung</div>${recent.map(t => `<div class="plat-row" style="cursor:default"><span class="nm"><b>${esc(accById(t.from)?.provider || "?")} → ${esc(accById(t.to)?.provider || "?")}</b><small>${fmtDay(t.date)}</small></span><span class="inl" style="gap:6px"><b class="num">${eur(t.amount)}</b><button class="btn ghost sm icon" type="button" data-tdel="${t.id}" aria-label="Umbuchung entfernen">${I.trash}</button></span></div>`).join("")}</div>` : ""}
    </div>
    <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Umbuchung speichern</button></div></div></form>`);
  const amt = $("#t-amt", dlg);
  amt.oninput = () => { const n = parseNum(amt.value); $("#t-hint", dlg).textContent = /\d\s*[-+*\/×x:]\s*\d/.test(amt.value) && okNum(n) ? "= " + fmtN.format(n) : ""; };
  $$("[data-tdel]", dlg).forEach(b => b.onclick = () => { const t = DB.transfers.find(x => x.id === b.dataset.tdel); dlg.close(); removeWithUndo(DB.transfers, t, "Umbuchung entfernt", done); done(); });
  $("#tf", dlg).onsubmit = e => {
    e.preventDefault();
    const from = $("#t-from", dlg).value, to = $("#t-to", dlg).value, n = parseNum(amt.value), date = $("#t-date", dlg).value;
    if (from === to) { $("#t-msg", dlg).innerHTML = '<span class="neg">Von und Nach müssen verschiedene Konten sein.</span>'; return; }
    if (!okNum(n) || n <= 0) { $("#t-msg", dlg).innerHTML = '<span class="neg">Bitte einen Betrag größer 0 eingeben.</span>'; return; }
    const t = {id: "t" + uid(), date, from, to, amount: round2(n)};
    DB.transfers.push(t); save(true); dlg.close(); preset.onSaved?.(t); done();
    toast(`Umbuchung ${eur(t.amount)}: ${accById(from).provider || accById(from).name} → ${accById(to).provider || accById(to).name}`, {undo: () => { DB.transfers = DB.transfers.filter(x => x !== t); save(true); done(); }});
  };
  (preset.amount ? $("#t-from", dlg) : amt).focus();
}
function setAuto(a, on, done) {
  if (on) {
    delete a.manual;
    if (a.holdings.length) { save(true); toast(`${a.name}: wird jetzt automatisch bewertet`); done(); }
    else { save(true); platformDialog(platKey(a), done, a.id); toast("Erfasse die Positionen – dann bewertet Tracky das Konto automatisch."); }
  } else { a.manual = true; save(true); toast(`${a.name}: Wert pflegst du jetzt händisch`); done(); }
}
/** Vermögen page: income since the last valuation, per type, with a switch to (not) count it. */
function incSinceCard(el, done) {
  const S = incSince(); if (!el) return;
  if (!S.items.length) { el.innerHTML = ""; return; }
  const on = incNwOn(), types = Object.entries(S.by).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  el.innerHTML = `<div class="inc-since ${on ? "on" : ""}"><span class="is-ic" aria-hidden="true">${I.coins}</span>
    <div class="is-t"><b>${on ? "Eingerechnet" : "Nicht eingerechnet"}: <span class="num ${cls(S.sum)}">${sEur0(S.sum)}</span> Einkommen seit der Bewertung vom ${fmtDate(S.date)}</b>
      <small>${types.map(([t, v]) => `<span class="is-ty"><i style="background:${INC_TYPES[t]?.color || "var(--ink-3)"}"></i>${esc(INC_TYPES[t]?.label || t)} <span class="num">${eur0(v)}</span></span>`).join("")}<span class="muted">${S.items.length} Buchung${S.items.length === 1 ? "" : "en"}${on ? " · bei der nächsten Bewertung steckt es in den Kontoständen" : ""}</span></small></div>
    <label class="switch" title="${on ? "Einkommen nicht mehr dazurechnen" : "Einkommen zum Vermögen dazurechnen"}"><input type="checkbox" role="switch" id="is-sw" ${on ? "checked" : ""} aria-label="Einkommen seit der letzten Bewertung zum Vermögen dazurechnen"><span></span></label></div>`;
  $("#is-sw", el).onchange = e => { DB.income.settings.nwInc = e.target.checked; save(true); done(); };
}
VIEWS.konten = v => {
  v.innerHTML = `<div class="head"><div><h1>Vermögen</h1><p>Alles an einem Ort: Plattformen (z. B. Trade Republic), darin Kategorien (Aktien, Krypto …) und darin Positionen. <b>Automatisch</b> heißt: der Wert kommt aus den Positionen mit Live-Kurs. <b>Händisch</b> heißt: du trägst einen Betrag bei der Bewertung ein. Umstellen kannst du das mit dem Schalter.</p></div>
    <div class="actions"><button class="btn icon" type="button" id="k-q" data-refresh aria-label="Kurse aktualisieren" title="Kurse aktualisieren">${I.refresh}</button><button class="btn" type="button" id="k-tr" data-more="Umbuchung zwischen Konten">${I.swap} Umbuchung</button><button class="btn" type="button" id="k-imp" data-more="Depot einfügen">${I.paste} Depot einfügen</button><button class="btn primary" type="button" id="k-add">${I.plus} Plattform</button></div></div>
    <div id="k-nm"></div>
    <section class="kpis" id="k-kpis"></section>
    <div id="k-inc"></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="seg" id="k-mode"><button type="button" data-v="plat">Nach Plattform</button><button type="button" data-v="cat">Nach Kategorie</button></div>
      <div class="seg" id="k-filter" data-more-hide><button type="button" data-v="active">Aktiv</button><button type="button" data-v="all">Inkl. archiviert</button></div>
      <button class="btn ghost sm" type="button" id="k-all"></button><button class="btn ghost sm" type="button" id="k-cat" data-more="Kategorien bearbeiten">Kategorien bearbeiten</button><button class="menu-only" type="button" id="k-arch" data-more></button></div>
    <p class="k-legend"><span class="mode auto">${I.refresh} Automatisch</span> Wert aus Positionen mit Live-Kurs <span class="mode man">${I.pencil} Händisch</span> Wert trägst du bei der Bewertung ein</p>
    <div id="k-list" style="display:grid;gap:14px"></div>`;
  let filter = store.get("k-filter", "active"), mode = store.get("k-mode", "plat");
  const st = store.get("k-open", {});
  const isOpen = k => st[k] ?? k.startsWith("c:");
  const L = latest();
  const unit = h => h.type === "metal" ? " oz" : h.type === "stock" ? " Stk." : "";
  const row = (a, inPlat, platName) => {
    const auto = isLive(a), has = a.holdings.length, k = "a:" + a.id, open = has && isOpen(k), l = auto ? accLive(a) : null;
    const title = inPlat ? catLabel(a.cat) : a.name;
    const sub = [inPlat ? (a.name !== platName ? a.name : "") : (a.provider && a.provider !== a.name ? a.provider : ""),
      auto ? `Automatisch · ${has} Position${has === 1 ? "" : "en"}${l && !l.fresh ? " · letzter Kurs" : ""}` : `Händisch${has ? ` · ${has} Position${has === 1 ? "" : "en"} nicht gezählt` : L?.values[a.id] != null ? " · Stichtag " + fmtDate(L.date) : ""}`].filter(Boolean).join(" · ");
    return `<div class="acc-row ${a.archived ? "arch" : ""}" data-id="${a.id}">
      <button class="acc-main" type="button" ${has ? `data-tog="${k}" aria-expanded="${open}"` : `data-page="${a.id}"`} title="${has ? "Positionen ein-/ausklappen" : "Konto öffnen"}">${has ? I.chev : I.chev.replace('class="ic chev"', 'class="ic chev ph"')}${inPlat ? catChip(a.cat) : accLogo(a, "lg")}<span class="t"><b>${esc(title)}${a.archived ? ' <span class="chip">archiviert</span>' : ""}</b><small>${esc(sub)}</small></span></button>
      <span class="mode ${auto ? "auto" : "man"} hide-sm">${auto ? I.refresh + " Automatisch" : I.pencil + " Händisch"}</span>
      <label class="switch" title="${auto ? "Automatisch – zum händischen Pflegen ausschalten" : "Händisch – zum automatischen Bewerten einschalten"}"><input type="checkbox" role="switch" data-auto="${a.id}" ${auto ? "checked" : ""} aria-label="${esc(a.name)} ${esc(catLabel(a.cat))} automatisch bewerten"><span></span></label>
      <span class="num val">${eur(accNow(a))}</span></div>
      ${has ? `<div class="fold ${open ? "open" : ""}" data-fold="${k}"><div><div class="acc-pos">${a.holdings.map(h => { const x = hVal(h); return `<div class="plat-row" data-h="${h.id}" data-a="${a.id}" role="button" tabindex="0"><span class="nm with-logo">${holdingLogo(h)}<span><b>${esc(h.name || h.symbol)}</b><small class="num">${h.type === "cash" ? (cashTxt(h) || (h.neg ? "Schuld" : "Betrag")) : qtyTxt(x.qty) + unit(h)}</small></span></span><span class="num">${x.value != null ? eur(x.value) : "–"}${plLine(x)}</span></div>`; }).join("")}
        <button class="btn ghost sm" type="button" data-page="${a.id}" style="margin:4px 0 0 -8px">${I.plus} Position</button></div></div></div>` : ""}`;
  };
  const kpis = () => {
    const act = DB.accounts.filter(a => !a.archived), inc = incAdd(), all = act.reduce((t, a) => t + accNow(a), 0) + inc;
    const liveAcc = act.filter(isLive), liveV = liveAcc.reduce((t, a) => t + accNow(a), 0);
    const rows = liveAcc.flatMap(a => a.holdings.map(hVal)), P_ = plSum(rows);
    const day = rows.reduce((t, r) => t + (r.value != null && r.change != null ? r.value - r.value / (1 + r.change) : 0), 0);
    $("#k-kpis").innerHTML = kpi("Gesamt aktuell", eur0(all), inc ? `<span class="pos">inkl. ${sEur0(inc)} Einkommen</span> <span class="muted">seit ${fmtDate(latest().date)}</span>` : `<span class="muted">${platforms().length} Plattformen</span>`, I.wallet) +
      kpi("Automatisch", eur0(liveV), `<span class="muted">${all ? fmtPs.format(liveV / all) : "–"} live bewertet${quotesAt ? " · " + quotesAt.toLocaleTimeString(LOCALE, {hour: "2-digit", minute: "2-digit"}) : ""}</span>`, I.refresh) +
      kpi("Kursgewinn", P_.n ? sEur0(P_.pl) : "–", P_.n ? `<span class="${cls(P_.pl)}">${pct(P_.pct)}</span> <span class="muted">auf ${eur0(P_.cost)}</span>` : '<span class="muted">Einstand bei Positionen eintragen</span>', I.trendingUp) +
      kpi("Heute", rows.some(r => r.change != null) ? sEur0(day) : "–", rows.some(r => r.change != null) ? `<span class="${cls(day)}">${pct(day / (liveV - day || 1))}</span> <span class="muted">Kursbewegung</span>` : '<span class="muted">nach dem Laden der Kurse</span>', I.chartColumn);
  };
  const render = () => {
    kpis();
    $("#k-nm").innerHTML = newMoneyMsg(); bindNewMoney($("#k-nm"), render);
    incSinceCard($("#k-inc"), render);
    $$("#k-filter button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === filter));
    $("#k-arch").dataset.more = filter === "all" ? "Archivierte ausblenden" : "Archivierte anzeigen";
    $$("#k-mode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === mode));
    const byVal = (x, y) => accNow(y) - accNow(x);
    let keys = [];
    if (mode === "plat") {
      const ps = platforms(filter === "all").map(p => ({p, sum: p.accs.reduce((t, a) => t + accNow(a), 0)})).sort((x, y) => y.sum - x.sum || x.p.name.localeCompare(y.p.name));
      keys = ps.map(({p}) => "p:" + p.key);
      $("#k-list").innerHTML = ps.map(({p, sum}) => {
        const k = "p:" + p.key, open = isOpen(k), nAuto = p.accs.filter(isLive).length, nPos = p.accs.reduce((t, a) => t + a.holdings.length, 0);
        return `<div class="card plat-card ${open ? "open" : ""}" data-card="${k}">
          <button class="plat-head" type="button" data-tog="${k}" aria-expanded="${open}">${I.chev}${platLogo(p, "lg")}<span class="t"><b>${esc(p.name)}</b><small>${[...new Set(p.accs.map(a => catLabel(a.cat)))].join(" · ")}${nPos ? ` · ${nPos} Positionen` : ""} · ${nAuto === p.accs.length ? "automatisch" : nAuto ? `${nAuto} von ${p.accs.length} automatisch` : "händisch"}</small></span><span class="num sum">${eur(sum)}</span></button>
          <div class="fold ${open ? "open" : ""}" data-fold="${k}"><div>${p.accs.slice().sort(byVal).map(a => row(a, true, p.name)).join("") + `<div class="plat-foot"><button class="btn sm" type="button" data-plat="${p.key}">${I.plus} Position</button><button class="btn ghost sm" type="button" data-imp="${p.key}">${I.paste} Depot einfügen</button></div>`}</div></div></div>`;
      }).join("") || '<div class="card empty">Noch keine Konten.</div>';
    } else {
      const cs = DB.categories.map(c => ({c, list: DB.accounts.filter(a => a.cat === c.key && (filter === "all" || !a.archived))})).filter(x => x.list.length)
        .map(x => ({...x, sum: x.list.reduce((t, a) => t + accNow(a), 0)})).sort((x, y) => y.sum - x.sum);
      keys = cs.map(({c}) => "c:" + c.key);
      $("#k-list").innerHTML = cs.map(({c, list, sum}) => {
        const k = "c:" + c.key, open = isOpen(k), nAuto = list.filter(isLive).length;
        return `<div class="card plat-card ${open ? "open" : ""}" data-card="${k}">
          <button class="plat-head" type="button" data-tog="${k}" aria-expanded="${open}">${I.chev}${catChip(c.key)}<span class="t"><b>${esc(c.label)}</b><small>${list.length} ${list.length === 1 ? "Konto" : "Konten"} · ${nAuto === list.length ? "automatisch" : nAuto ? `${nAuto} von ${list.length} automatisch` : "händisch"}</small></span><span class="num sum">${eur(sum)}</span></button>
          <div class="fold ${open ? "open" : ""}" data-fold="${k}"><div>${list.slice().sort(byVal).map(a => row(a, false)).join("")}</div></div></div>`;
      }).join("") || '<div class="card empty">Noch keine Konten.</div>';
    }
    const setOpen = (k, o) => { st[k] = o; $$(`#k-list [data-fold="${k}"]`).forEach(f => f.classList.toggle("open", o)); $$(`#k-list [data-tog="${k}"]`).forEach(b => b.setAttribute("aria-expanded", o)); $(`#k-list [data-card="${k}"]`)?.classList.toggle("open", o); };
    const paintAll = () => { $("#k-all").textContent = keys.length && keys.every(isOpen) ? "Alle zuklappen" : "Alle aufklappen"; };
    paintAll();
    $("#k-all").onclick = () => { const o = !(keys.length && keys.every(isOpen)); keys.forEach(k => setOpen(k, o)); store.set("k-open", st); paintAll(); };
    $$("#k-list [data-tog]").forEach(b => b.onclick = () => { setOpen(b.dataset.tog, !isOpen(b.dataset.tog)); store.set("k-open", st); paintAll(); });
    $$("#k-list [data-page]").forEach(b => b.onclick = () => { const a = accById(b.dataset.page); platformDialog(platKey(a), render, a.id); });
    $$("#k-list [data-plat]").forEach(b => b.onclick = () => platformDialog(b.dataset.plat, render));
    $$("#k-list [data-imp]").forEach(b => b.onclick = () => { const p = platByKey(b.dataset.imp); importDepotDialog(render, (p.accs.find(a => a.cat === "wertpapiere" && !a.archived) || p.accs.find(a => a.cat === "edelmetalle"))?.id); });
    $$("#k-list [data-auto]").forEach(inp => inp.onchange = () => setAuto(accById(inp.dataset.auto), inp.checked, () => setTimeout(render, reduced() ? 0 : 220)));
    $$("#k-list .plat-row[data-h]").forEach(r => { const f = () => { const a = accById(r.dataset.a); holdingDialog(a, a.holdings.find(h => h.id === r.dataset.h), render); }; r.onclick = f; r.onkeydown = e => { if (e.key === "Enter") f(); };
      swipeRow(r, () => { const a = accById(r.dataset.a), h = a.holdings.find(x => x.id === r.dataset.h); removeWithUndo(a.holdings, h, `${h.name || h.symbol || "Position"} entfernt`, render); render(); });
    });
  };
  $$("#k-filter button").forEach(b => b.onclick = () => { filter = b.dataset.v; store.set("k-filter", filter); render(); });
  $("#k-arch").onclick = () => { filter = filter === "all" ? "active" : "all"; store.set("k-filter", filter); render(); };
  $$("#k-mode button").forEach(b => b.onclick = () => { mode = b.dataset.v; store.set("k-mode", mode); render(); });
  $("#k-add").onclick = () => accountDialog(null, a => { render(); if (a) platformDialog(platKey(a), render, a.id); });
  $("#k-q").onclick = () => refreshQuotes(false);
  $("#k-cat").onclick = () => categoryDialog(render);
  $("#k-imp").onclick = () => importDepotDialog(render);
  $("#k-tr").onclick = () => transferDialog({}, render);
  render(); onQuotes = render;
};

/* ================= View: Ziele & Planung ================= */
function xirr(flows) {
  if (flows.length < 2) return NaN;
  const t0 = parseD(flows[0].date);
  const f = r => flows.reduce((s, c) => s + c.amount / Math.pow(1 + r, (parseD(c.date) - t0) / (365 * 864e5)), 0);
  let lo = -0.99, hi = 10, flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) return NaN;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2, fm = f(mid); if (Math.abs(fm) < 1e-7) return mid; (flo * fm < 0) ? (hi = mid, fhi = fm) : (lo = mid, flo = fm); }
  return (lo + hi) / 2;
}
/* Financial freedom: target = yearly expenses / withdrawal rate; months simulated with monthly compounding. */
function fireCalc({nw, exp, wr, ret, save}) {
  const target = wr > 0 ? exp * 12 / wr : Infinity, rm = Math.pow(1 + (ret || 0), 1 / 12) - 1;
  const run = (start, add) => { let v = start, m = 0; const path = [v]; while (v < target && m < 1200) { v = v * (1 + rm) + add; m++; if (m % 12 === 0) path.push(v); } if (m % 12) path.push(v); return {months: v >= target ? m : Infinity, path}; };
  const main = run(nw, save || 0), coast = run(nw, 0), more = run(nw, (save || 0) + 100);
  return {target, prog: target > 0 && isFinite(target) ? Math.max(0, nw / target) : 0, months: main.months, path: main.path, coastMonths: coast.months, moreMonths: more.months, passive: nw * wr / 12, cover: exp > 0 ? nw * wr / 12 / exp : 0};
}
/* ================= Vermögensziele ================= */
/* "1 Million mit 40": a target amount and a deadline – a date, or an age once the birth date is known. Each goal keeps the
   day it was set and the net worth on that day, so it can say how far ahead of or behind its own plan you are today. */
const GOAL_AMTS = [[100000, "100.000"], [250000, "250.000"], [500000, "500.000"], [1000000, "1 Mio."], [2000000, "2 Mio."]];
const GOAL_ST = {done: ["pos", "Erreicht"], on: ["pos", "Auf Kurs"], close: ["warn", "Knapp dran"], off: ["neg", "Hinter Plan"], late: ["neg", "Frist vorbei"]};
const GOAL_C = {pos: "#10B981", warn: "#F59E0B", neg: "#EF4444"};
const mDiff = (a, b) => { const [y1, m1, d1] = a.split("-").map(Number), [y2, m2, d2] = b.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1) + (d2 - d1) / 30.436875; };   // calendar months
const monY = d => parseD(d).toLocaleDateString(LOCALE, {month: "long", year: "numeric"});
const durL = m => { m = Math.max(0, Math.round(m)); const y = Math.floor(m / 12), r = m % 12; return [y ? `${y} Jahr${y > 1 ? "e" : ""}` : "", r ? `${r} Monat${r > 1 ? "e" : ""}` : ""].filter(Boolean).join(" ") || "unter 1 Monat"; };
const durS = m => { m = Math.max(0, Math.round(m)); const y = Math.floor(m / 12), r = m % 12; return y ? `${y}\u00a0J.${r ? `\u00a0${r}\u00a0M.` : ""}` : `${r}\u00a0M.`; };
const nwLive = () => { const est = liveEstimate(), L = latest(); return (est ? total({values: est.values}) : L ? total(L) : 0) + (L ? incAdd() : 0); };
/** The savings rate and return the plan works with – the same numbers as „Finanzielle Freiheit“. */
function planPace() {
  const P = DB.plan, F = P.fire || {}, G = growthStats(), exp = +P.budget?.expenses || 0, inc = +P.budget?.income || 0;
  return {save: F.save ?? Math.round(inc - exp > 0 ? inc - exp : Math.max(0, G ? G.perMonth : 0)), ret: F.ret ?? .05};
}
const goalBy = g => g.age != null && DB.plan.birth ? addMonths(DB.plan.birth, Math.round(g.age * 12)) : g.by;
const ageAt = d => { const b = DB.plan.birth; if (!b || !d) return null; const [y1, m1, d1] = b.split("-").map(Number), [y2, m2, d2] = d.split("-").map(Number); return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0); };
const goalsSorted = () => [...(DB.plan.goals || [])].sort((a, b) => (goalBy(a) || "").localeCompare(goalBy(b) || "") || a.amount - b.amount);
const goalAutoName = a => a === 1e6 ? "Erste Million" : a >= 1e6 ? `${(a / 1e6).toLocaleString("de-DE", {maximumFractionDigits: 2})} Millionen` : `${fmtN.format(a)} €`;
const pctGoal = p => (p * 100).toLocaleString("de-DE", {maximumFractionDigits: p < .1 ? 1 : 0}) + " %";
function goalCalc(g, nw = nwLive(), pace = planPace()) {
  const today = todayISO(), by = goalBy(g) || today, ret = g.ret ?? pace.ret, i = Math.pow(1 + ret, 1 / 12) - 1, A = g.amount;
  const grow = (pv, pmt, k) => i ? pv * Math.pow(1 + i, k) + pmt * (Math.pow(1 + i, k) - 1) / i : pv + pmt * k;
  const need = (pv, k) => k <= 0 ? Math.max(0, A - pv) : i ? (A - pv * Math.pow(1 + i, k)) * i / (Math.pow(1 + i, k) - 1) : (A - pv) / k;
  const n = Math.max(0, mDiff(today, by)), save = pace.save;
  const required = Math.ceil(Math.max(0, need(nw, n)) / 10) * 10, proj = grow(nw, save, n);
  let v = nw, m = 0; while (v < A && m < 1200) { v = v * (1 + i) + save; m++; }
  const reach = nw >= A ? 0 : v >= A ? m : Infinity;
  // the plan you set yourself on the day of the goal: start value, then the rate needed back then
  const c0 = g.created && g.created < by ? g.created : today, s0 = g.start ?? nw, N = Math.max(1, mDiff(c0, by)), pmt0 = Math.max(0, need(s0, N));
  const plan = k => Math.min(A, grow(s0, pmt0, Math.max(0, Math.min(N, k))));
  const soll = plan(mDiff(c0, today));
  const status = nw >= A ? "done" : n < .5 ? "late" : proj >= A - .5 ? "on" : proj >= .9 * A ? "close" : "off";
  return {A, by, n, ret, i, save, required, proj, reach, soll, delta: nw - soll, nw, prog: Math.max(0, nw / A), projProg: Math.max(0, proj / A), status, c0, plan, grow};
}
function goalRing(R, st) {
  const r = 46, c = 2 * Math.PI * r, a = Math.min(1, R.prog), p = Math.min(1, Math.max(a, R.projProg)), col = GOAL_C[GOAL_ST[st][0]], gid = "gr" + uid();
  return `<svg viewBox="0 0 112 112" width="112" height="112" role="img" aria-label="${pctGoal(R.prog)} erreicht, Prognose ${pctGoal(R.projProg)}"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="1"/><stop offset="1" stop-color="${col}"/></linearGradient></defs>
    <circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="10"/>
    ${p > a ? `<circle class="gr-proj" cx="56" cy="56" r="${r}" fill="none" stroke="${col}" stroke-opacity=".22" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 56 56)"/>` : ""}
    <circle class="gr-now" cx="56" cy="56" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="10" stroke-linecap="round" stroke-dasharray="${Math.max(.01, c * a).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 56 56)"/>
    <text x="56" y="57" text-anchor="middle" font-size="${R.prog >= 1 ? 17 : 20}" font-weight="800" fill="currentColor">${R.prog >= 1 ? "✓" : pctGoal(R.prog)}</text><text x="56" y="74" text-anchor="middle" font-size="10.5" fill="var(--ink-3)">${R.prog >= 1 ? "geschafft" : "erreicht"}</text></svg>`;
}
const goalBar = (R, st) => `<div class="goal-bar" style="--gc:${GOAL_C[GOAL_ST[st][0]]}" aria-hidden="true"><span class="gb-proj" style="width:${Math.min(100, R.projProg * 100).toFixed(1)}%"></span><span class="gb-now" style="width:${Math.min(100, R.prog * 100).toFixed(1)}%"></span>${st === "done" ? "" : `<i class="gb-soll" style="left:${Math.min(100, Math.max(0, R.soll / R.A * 100)).toFixed(1)}%" title="Soll heute"></i>`}</div>`;
function goalWhen(g, R) {
  const a = g.age != null && DB.plan.birth ? g.age : ageAt(R.by);
  return `bis ${monY(R.by)}${a != null ? ` · mit ${a}` : ""}`;
}
function goalCoach(g, R) {
  const ag = d => { const a = ageAt(d); return a != null ? ` (mit ${a})` : ""; };
  if (R.status === "done") return `Geschafft! Du hast ${eur0(g.amount)} erreicht. Zeit für das nächste Ziel?`;
  if (R.status === "late") return `Die Frist ist vorbei – ${pctGoal(R.prog)} hast du geschafft. Verschieb die Frist oder setz dir ein neues Ziel.`;
  const reachD = isFinite(R.reach) ? addMonths(todayISO(), R.reach) : null;
  if (R.status === "on") {
    const early = R.n - R.reach;
    return early >= 2 ? `Stark! Mit ${eur0(R.save)} im Monat erreichst du dein Ziel voraussichtlich im ${monY(reachD)}${ag(reachD)} – ${durL(early)} vor deiner Frist.`
      : `Punktlandung: Bleib bei ${eur0(R.save)} im Monat, dann erreichst du dein Ziel rechtzeitig.`;
  }
  return `In der Prognose fehlen dir ${eur0(Math.max(0, g.amount - R.proj))}. Mit ${eur0(Math.max(0, R.required - R.save))} mehr im Monat – also ${eur0(R.required)} – schaffst du es rechtzeitig.`
    + (reachD ? ` Mit deiner jetzigen Sparrate klappt es im ${monY(reachD)}${ag(reachD)}.` : " Mit deiner jetzigen Sparrate ist es nicht absehbar.");
}
function goalChart(el, g, R) {
  const today = todayISO(), pts = new Map(), put = (d, k, v) => { const o = pts.get(d) || {}; o[k] = v; pts.set(d, o); };
  DB.snapshots.filter(s => s.date <= today).forEach(s => put(s.date, "h", total(s)));
  put(today, "h", R.nw); put(today, "p", R.nw);
  const end = R.status === "off" || R.status === "close" ? (isFinite(R.reach) ? Math.min(R.reach, R.n + 240) : R.n + 60) : R.status === "on" ? R.n : 0;
  const step = end > 180 ? 6 : end > 48 ? 3 : 1;
  for (let k = step; k < end + step; k += step) { const kk = Math.min(k, end), d = addMonths(today, Math.round(kk)); put(d, "p", R.grow(R.nw, R.save, kk)); if (kk >= end) break; }
  if (R.status !== "done" && R.status !== "late") put(R.by, "p", R.proj);
  if (R.c0 < today) put(R.c0, "s", R.plan(0));
  const dates = [...pts.keys()].sort();
  dates.forEach(d => { if (d >= R.c0 && d <= R.by && R.c0 < R.by) put(d, "s", R.plan(mDiff(R.c0, d))); });
  if (!pts.get(R.by)) { dates.push(R.by); dates.sort(); }
  const col = GOAL_C[GOAL_ST[R.status][0]], val = k => dates.map(d => pts.get(d)?.[k] ?? null);
  const series = [{label: "Vermögen", color: "var(--chart)", values: val("h")}];
  if (R.status !== "done") series.push({label: "Prognose", color: col, values: val("p"), dash: "1 6", w: 2.6});
  if (R.c0 < R.by && R.status !== "done") series.push({label: "Dein Plan", color: "var(--ink-3)", values: val("s"), dash: "6 5", w: 1.4});
  series.push({label: "Ziel", color: "#F59E0B", values: dates.map(() => g.amount), dash: "4 4", w: 1.4});
  const fa = ageAt(R.by), marks = R.status === "done" ? [] : [{date: R.by, label: `Frist${fa != null ? ` · ${fa}` : ""}`}];
  lineChart(el, {dates, series, marks, tipTitle: d => `${d <= today ? fmtDateL(d) : monY(d)}${ageAt(d) != null ? ` · mit ${ageAt(d)}` : ""}`});
  return series;
}
/** Planung: the goal cards. */
function drawGoalList(box, onChange) {
  const gs = goalsSorted();
  if (!gs.length) {
    box.innerHTML = `<div class="goal-empty"><div class="ge-ic" aria-hidden="true">${I.target}</div><div><b>Wo willst du hin?</b><p>Setz dir ein Ziel wie „1 Million mit 40“. Tracky zeigt dir jederzeit, ob du auf Kurs bist, wie viel du dafür im Monat brauchst und wann du es erreichst.</p></div>
      <div class="goal-presets">${[[1e6, 40, "1 Mio. mit 40"], [5e5, 35, "500.000 mit 35"], [1e5, null, "100.000 in 5 Jahren"]].map(([a, ag, l]) => `<button type="button" data-gp="${a}" data-ga="${ag ?? ""}">${l}</button>`).join("")}<button type="button" data-gp="">Eigenes Ziel …</button></div></div>`;
    $$("[data-gp]", box).forEach(b => b.onclick = () => goalDialog(null, b.dataset.gp ? {amount: +b.dataset.gp, age: b.dataset.ga ? +b.dataset.ga : null, by: b.dataset.ga ? null : addMonths(todayISO(), 60)} : {}, onChange));
    return;
  }
  const nw = nwLive(), base = planPace();
  box.innerHTML = gs.map(g => `<article class="goal" data-g="${g.id}"><div class="goal-dyn"></div>
      <div class="goal-sim"><div class="split"><label for="gs-${g.id}">Sparrate durchspielen</label><b class="num" data-gsv></b></div>
        <div class="gs-track"><input class="rng" type="range" id="gs-${g.id}" min="0" step="50"><span class="gs-need" hidden></span></div>
        <div class="goal-sim-f"><span class="hint" data-gsh></span><button class="btn sm" type="button" data-gsok hidden>Als Sparrate übernehmen</button></div></div>
      <div class="chart goal-ch"></div><div class="goal-leg"></div>
      <p class="hint goal-foot"></p></article>`).join("");
  gs.forEach(g => {
    const el = $(`[data-g="${g.id}"]`, box), sl = $("input[type=range]", el);
    const R0 = goalCalc(g, nw, base);
    sl.max = Math.max(3000, Math.ceil(Math.max(R0.required * 1.6, base.save * 2) / 500) * 500); sl.value = Math.round(base.save / 50) * 50;
    let first = true;
    const paint = (save, chart = true) => {
      const R = goalCalc(g, nw, {...base, save}), st = R.status, [sc, sl_] = GOAL_ST[st], reachD = isFinite(R.reach) ? addMonths(todayISO(), R.reach) : null;
      const near = Math.abs(R.delta) < Math.max(g.amount * .002, 100), ag = ageAt(R.by);
      $(".goal-dyn", el).innerHTML = `<div class="goal-top"><span class="goal-ic" aria-hidden="true">${I.target}</span><div class="gt-id"><h3>${esc(g.name)}</h3><small>${goalWhen(g, R)}${st === "done" || st === "late" ? "" : ` · noch ${durS(R.n)}`}</small></div>
          <span class="chip ${sc} goal-st">${sl_}</span><button class="btn ghost sm icon" type="button" data-gedit aria-label="Ziel bearbeiten" title="Bearbeiten">${I.pencil}</button></div>
        <div class="goal-hero"><div class="goal-ring">${goalRing(R, st)}</div>
          <div class="goal-main"><div class="eyebrow">Aktuell</div><div class="goal-big num">${eur0(R.nw)}</div><div class="goal-of">von <b class="num">${eur0(g.amount)}</b> · noch ${eur0(Math.max(0, g.amount - R.nw))}</div>
            ${st === "done" ? "" : `<div class="goal-plan"><span class="muted">Soll heute ${eur0(R.soll)}</span><span class="chip txt ${near ? "" : R.delta > 0 ? "pos" : st === "on" ? "warn" : "neg"} sm">${near ? "genau im Plan" : `${eur0(Math.abs(R.delta))} ${R.delta > 0 ? "vor" : "hinter"} Plan`}</span></div>`}</div></div>
        ${st === "done" ? "" : `<div class="goal-kpis">
          <div class="goal-kpi"><span class="eyebrow">Nötig pro Monat</span><b class="num">${st === "late" ? "–" : eur0(R.required)}</b><small>bis ${monY(R.by)}</small></div>
          <div class="goal-kpi"><span class="eyebrow">Du sparst</span><b class="num">${eur0(R.save)}</b><small class="num ${R.save >= R.required ? "pos" : "neg"}">${st === "late" ? "&nbsp;" : R.save >= R.required ? `${eur0(R.save - R.required)} Puffer` : `${eur0(R.required - R.save)} zu wenig`}</small></div>
          <div class="goal-kpi"><span class="eyebrow">Prognose ${ag != null ? `mit ${ag}` : monY(R.by)}</span><b class="num">${eur0(st === "late" ? R.nw : R.proj)}</b><small>${pctGoal(st === "late" ? R.prog : R.projProg)} vom Ziel</small></div>
          <div class="goal-kpi"><span class="eyebrow">Ziel erreicht</span><b>${reachD ? monY(reachD) : "nicht absehbar"}</b><small>${reachD ? (ageAt(reachD) != null ? `mit ${ageAt(reachD)} · ` : "") + "in " + durS(R.reach) : "Sparrate erhöhen"}</small></div></div>`}
        <div class="goal-coach t-${sc}"><span aria-hidden="true">${st === "done" ? I.trophy : st === "on" ? I.okCircle : I.compass}</span><p>${goalCoach(g, R)}</p></div>`;
      el.classList.toggle("still", !first); first = false;
      $("[data-gedit]", el).onclick = () => goalDialog(g, {}, onChange);
      $("[data-gsv]", el).textContent = eur0(save);
      sl.style.setProperty("--p", (Math.min(1, save / +sl.max) * 100).toFixed(1) + "%");
      const nd = $(".gs-need", el), rq = R0.required, show = R0.status !== "done" && R0.status !== "late" && rq > 0 && rq <= +sl.max;
      nd.hidden = !show; if (show) { nd.style.left = `calc(12px + (100% - 24px) * ${(rq / +sl.max).toFixed(4)})`; nd.textContent = `nötig ${eur0(rq)}`; nd.classList.toggle("ok", save >= rq); }
      const diff = save - base.save;
      $("[data-gsh]", el).textContent = Math.abs(diff) < 1 ? "deine aktuelle Sparrate" : `${diff > 0 ? "+" : "−"}${eur0(Math.abs(diff))} ggü. heute${reachD && isFinite(R0.reach) && R0.reach !== R.reach ? ` · ${R.reach < R0.reach ? durS(R0.reach - R.reach) + " früher" : durS(R.reach - R0.reach) + " später"}` : ""}`;
      $("[data-gsok]", el).hidden = Math.abs(diff) < 1;
      if (chart) {
        const ser = goalChart($(".goal-ch", el), g, R);
        $(".goal-leg", el).innerHTML = ser.map(s => `<span><i style="border-top:2px ${s.dash ? (s.dash === "1 6" ? "dotted" : "dashed") : "solid"} ${s.color}"></i>${esc(s.label)}</span>`).join("");
      }
      $(".goal-foot", el).textContent = `Annahmen: ${fmtPs.format(R.ret)} Rendite p. a.${g.ret == null ? " (wie bei „Finanzielle Freiheit“)" : ""}, monatliche Sparrate ${eur0(save)}. Ziel gesetzt am ${fmtDate(R.c0)}${g.start != null ? ` bei ${eur0(g.start)}` : ""}.`;
    };
    let raf = 0;
    sl.oninput = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(+sl.value)); };
    $("[data-gsok]", el).onclick = () => { (DB.plan.fire ||= {}).save = +sl.value; save(); toast(`Sparrate auf ${eur0(+sl.value)} im Monat gesetzt`); haptic(); onChange(); };
    paint(base.save);
    if (R0.status === "done" && !g.cel) { g.cel = todayISO(); save(); celebrate(`Ziel „${g.name}“ erreicht!`, `Nettovermögen ${eur0(R0.nw)}`, true); }
  });
}
/** Übersicht: the nearest goals in one compact card. */
/* ================= Holding periods & bonuses =================
   Money that has to stay somewhere for a while (deposit bonus: "5.000 € 90 Tage halten → 200 €") or tokens/shares that
   are locked until a date (vesting, lock-up). A bar shows how much of the time is done and how long it still takes. */
const lockList = () => DB.plan.locks || (DB.plan.locks = []);
const LOCK_KIND = {bonus: [I.gift, "Bonus-Aktion", "#8B5CF6"], lock: [I.lockIc, "Sperrfrist", "#0EA5E9"]};
const daysL = n => `${n} Tag${n === 1 ? "" : "e"}`;
function lockState(x) {
  const total = Math.max(1, daysUntil(x.end) - daysUntil(x.start)), left = Math.max(0, daysUntil(x.end)), done = Math.min(total, Math.max(0, total - daysUntil(x.end)));
  const st = x.done ? "done" : daysUntil(x.start) > 0 ? "soon" : left <= 0 ? "end" : "run";
  return {total, left, done, prog: st === "soon" ? 0 : Math.min(1, done / total), st};
}
/** Current value of what is held: the linked position, else the linked account, else the amount typed in. */
function lockValue(x) {
  const pos = x.hold && allHoldings().find(z => z.h.id === x.hold);
  if (pos) { const v = hVal(pos.h); return {value: v.value, qty: v.qty, sym: pos.h.symbol || pos.h.name, a: pos.a}; }
  const a = x.acc && accById(x.acc);
  if (a) { const v = accLive(a)?.value ?? latest()?.values?.[a.id] ?? null; return {value: v, a}; }
  return {value: null, a: null};
}
function lockRow(x, compact) {
  const S = lockState(x), V = lockValue(x), [ic, kl, c] = LOCK_KIND[x.kind] || LOCK_KIND.lock;
  const short = x.kind === "bonus" && x.amount > 0 && V.value != null && V.value < x.amount - .5;
  const pa = x.kind === "bonus" && x.bonus > 0 && x.amount > 0 ? x.bonus / x.amount * 365 / S.total : null;
  const when = S.st === "done" ? `erledigt ${fmtDate(x.done)}` : S.st === "end" ? (x.kind === "bonus" ? "Frist vorbei – Bonus da?" : "frei verfügbar") : S.st === "soon" ? `startet ${fmtDate(x.start)}` : `noch ${daysL(S.left)}`;
  const what = [x.kind === "bonus" && x.amount ? `${eur0(x.amount)} halten` : "", (x.qty || V.qty) ? `${fmtQ.format(x.qty || V.qty)} ${esc(x.sym || V.sym || "")}`.trim() : "", V.value != null && (x.qty || x.hold) ? `aktuell ${eur0(V.value)}` : "", ].filter(Boolean).join(" · ") + (x.kind === "bonus" && x.bonus ? ` → <b class="pos">+${eur0(x.bonus)} Bonus</b>` : "");
  return `<div class="lk-row ${S.st}" data-lk="${x.id}" style="--lc:${S.st === "end" ? "#10B981" : c}" role="button" tabindex="0">
    <div class="lk-top"><span class="lk-ic" aria-hidden="true">${V.a ? accLogo(V.a) : ic}</span><span class="lk-nm"><b>${esc(x.name)}</b><small>${what || kl}</small></span><span class="lk-when ${S.st}">${when}</span></div>
    <div class="lk-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${S.total}" aria-valuenow="${S.done}" aria-label="${esc(x.name)}: ${S.done} von ${S.total} Tagen"><span style="width:${(S.st === "done" ? 100 : S.prog * 100).toFixed(1)}%"></span></div>
    <div class="lk-sub"><span class="num">${S.st === "soon" ? `${daysL(S.total)} ab ${fmtDate(x.start)}` : `Tag ${S.done} von ${S.total} · ${Math.round(S.prog * 100)} %`}</span><span class="num">${fmtDate(x.start)} → ${fmtDate(x.end)}</span></div>
    ${short && S.st !== "done" ? `<div class="lk-warn">Auf dem Konto sind gerade nur ${eur0(V.value)} – für den Bonus müssen ${eur0(x.amount)} drauf bleiben.</div>` : ""}
    ${!compact && pa != null && S.st !== "done" ? `<div class="lk-pa">Der Bonus entspricht ${fmtPs.format(pa)} Zinsen p. a. auf ${eur0(x.amount)}.</div>` : ""}
    ${S.st === "end" ? `<div class="lk-act"><button class="btn sm primary" type="button" data-lkdone="${x.id}">${x.kind === "bonus" ? "Bonus erhalten" : "Erledigt"}</button></div>` : ""}
  </div>`;
}
function bindLocks(root, redraw) {
  $$("[data-lk]", root).forEach(r => { const open = e => { if (e.target.closest("[data-lkdone]")) return; lockDialog(lockList().find(x => x.id === r.dataset.lk), redraw); };
    r.onclick = open; r.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } }; });
  $$("[data-lkdone]", root).forEach(b => b.onclick = e => { e.stopPropagation(); lockDone(lockList().find(x => x.id === b.dataset.lkdone), redraw); });
}
/** Ticked off. A bonus can go straight into the income (as „Sonstiges“, source = the provider) – undo takes both back. */
function lockDone(x, redraw) {
  if (!x) return;
  const V = lockValue(x), src = V.a ? (V.a.provider || V.a.name) : x.name;
  x.done = todayISO();
  let entry = null;
  if (x.kind === "bonus" && x.bonus > 0) { entry = {id: "e" + uid(), type: "sonstiges", date: todayISO(), amount: x.bonus, source: src, note: `Bonus: ${x.name}`}; DB.income.entries.push(entry); }
  save(true); haptic(); redraw();
  if (x.kind === "bonus" && x.bonus > 0) celebrate("Bonus geschafft", `+${eur0(x.bonus)} von ${src}`, false, "confetti", "coins");
  toast(entry ? `Erledigt · ${eur0(x.bonus)} als Einkommen gebucht` : "Erledigt", {undo: () => { delete x.done; if (entry) DB.income.entries = DB.income.entries.filter(e => e !== entry); save(true); redraw(); }});
}
function drawLockList(el, redraw) {
  const L = lockList(), open = L.filter(x => !x.done).sort((a, b) => a.end.localeCompare(b.end)), done = L.filter(x => x.done).sort((a, b) => b.done.localeCompare(a.done));
  const bonusOpen = open.filter(x => x.kind === "bonus").reduce((t, x) => t + (+x.bonus || 0), 0), held = open.filter(x => x.kind === "bonus").reduce((t, x) => t + (+x.amount || 0), 0);
  el.innerHTML = !L.length ? `<button class="ovg-cta lk-cta" type="button" data-lknew><span class="ge-ic sm" aria-hidden="true">${I.hourglass}</span><span><b>Haltefrist oder Bonus eintragen</b><small>z. B. Robinhood: 5.000 € für 90 Tage halten und Bonus kassieren – oder Token, die bis zu einem Datum gesperrt sind</small></span>${I.chev}</button>`
    : `${open.length ? `<div class="lk-sum"><span><b class="num">${open.length}</b> laufend</span>${held ? `<span><b class="num">${eur0(held)}</b> gebunden</span>` : ""}${bonusOpen ? `<span><b class="num pos">+${eur0(bonusOpen)}</b> Boni in Aussicht</span>` : ""}${(n => n ? `<span>nächste Frist <b>${fmtDate(n.end)}</b></span>` : "")(open.find(x => x.end > todayISO()))}</div>` : ""}
      <div class="lk-list">${open.map(x => lockRow(x)).join("") || `<p class="muted" style="margin:0">Gerade läuft nichts.</p>`}</div>
      ${done.length ? `<details class="lk-done"><summary>Erledigt (${done.length})${done.some(x => x.bonus) ? ` · ${eur0(done.reduce((t, x) => t + (x.kind === "bonus" ? +x.bonus || 0 : 0), 0))} Boni kassiert` : ""}</summary><div class="lk-list">${done.map(x => lockRow(x, true)).join("")}</div></details>` : ""}`;
  $$("[data-lknew]", el).forEach(b => b.onclick = () => lockDialog(null, redraw));
  bindLocks(el, redraw);
}
function ovLocksCard(el) {
  if (!el) return;
  const open = lockList().filter(x => !x.done).sort((a, b) => (lockState(a).st === "end" ? -1 : 0) - (lockState(b).st === "end" ? -1 : 0) || a.end.localeCompare(b.end));
  if (!open.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="card-h"><h2 class="inl">${I.lockIc}Haltefristen & Boni</h2><a class="link" href="#planung">Alle</a></div><div class="card-b lk-list">${open.slice(0, 3).map(x => lockRow(x, true)).join("")}${open.length > 3 ? `<a class="link" href="#planung" style="font-size:13px">+ ${open.length - 3} weitere</a>` : ""}</div>`;
  bindLocks(el, () => go(true));
}
function lockDialog(x, after = () => go(true)) {
  const isNew = !x, d = x ? {...x} : {kind: "bonus", name: "", start: todayISO(), end: addDays(todayISO(), 90), amount: null, bonus: null, qty: null, acc: "", hold: "", note: ""};
  const accs = DB.accounts.filter(a => !a.archived), holds = allHoldings().filter(({h}) => h.type !== "cash");
  const days0 = Math.max(1, daysUntil(d.end) - daysUntil(d.start));
  openDlg(`<div class="dlg-h"><h2>${isNew ? "Haltefrist eintragen" : "Haltefrist bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b lk-dlg">
      <div class="seg" id="lk-k" role="group" aria-label="Art"><button type="button" data-k="bonus">Bonus fürs Halten</button><button type="button" data-k="lock">Gesperrt bis</button></div>
      <p class="hint" id="lk-kh" style="margin:0"></p>
      <div class="field"><label for="lk-n">Name</label><input class="input" id="lk-n" value="${esc(d.name)}" maxlength="50" placeholder="z. B. Robinhood Einzahlungsbonus"></div>
      <div class="row2"><div class="field"><label for="lk-acc">Konto <span class="muted">(optional)</span></label><select class="input" id="lk-acc"><option value="">–</option>${accs.map(a => `<option value="${a.id}" ${a.id === d.acc ? "selected" : ""}>${esc(a.name)}${a.provider && a.provider !== a.name ? " · " + esc(a.provider) : ""}</option>`).join("")}</select></div>
        <div class="field" id="lk-hold-f"><label for="lk-hold">Position <span class="muted">(optional)</span></label><select class="input" id="lk-hold"><option value="">–</option>${holds.map(({h, a}) => `<option value="${h.id}" data-acc="${a.id}" ${h.id === d.hold ? "selected" : ""}>${esc(h.name || h.symbol)} · ${esc(a.provider || a.name)}</option>`).join("")}</select></div></div>
      <div class="row2"><div class="field" id="lk-amt-f"><label for="lk-amt">Betrag, der drauf bleiben muss</label><input class="input n" id="lk-amt" inputmode="decimal" value="${d.amount != null ? fmtN.format(d.amount) : ""}" placeholder="z. B. 5.000"></div>
        <div class="field" id="lk-bon-f"><label for="lk-bon">Bonus</label><input class="input n" id="lk-bon" inputmode="decimal" value="${d.bonus != null ? fmtN.format(d.bonus) : ""}" placeholder="z. B. 200"></div>
        <div class="field" id="lk-qty-f"><label for="lk-qty">Menge <span class="muted">(optional)</span></label><input class="input n" id="lk-qty" inputmode="decimal" value="${d.qty != null ? fmtN.format(d.qty) : ""}" placeholder="z. B. 1.200"></div>
        <div class="field" id="lk-sym-f"><label for="lk-sym">Token / Aktie <span class="muted">(optional)</span></label><input class="input" id="lk-sym" value="${esc(d.sym || "")}" maxlength="20" placeholder="z. B. KUKA"></div></div>
      <div class="row3"><div class="field"><label for="lk-s">Ab</label><input class="input" type="date" id="lk-s" value="${d.start}"></div>
        <div class="field"><label for="lk-d">Dauer in Tagen</label><input class="input n" id="lk-d" inputmode="numeric" value="${days0}"></div>
        <div class="field"><label for="lk-e">Bis</label><input class="input" type="date" id="lk-e" value="${d.end}"></div></div>
      <div class="sp-chips" id="lk-dur">${[[30, "30 Tage"], [60, "60 Tage"], [90, "90 Tage"], [182, "6 Monate"], [365, "1 Jahr"]].map(([n, l]) => `<button type="button" data-dd="${n}">${l}</button>`).join("")}</div>
      <div class="field"><label for="lk-note">Notiz <span class="muted">(optional)</span></label><input class="input" id="lk-note" value="${esc(d.note || "")}" maxlength="120" placeholder="z. B. Bedingungen, Aktionscode"></div>
      <div class="goal-prev" id="lk-prev" aria-live="polite"></div>
    </div>
    <div class="dlg-f">${isNew ? "" : `<button class="btn danger" type="button" id="lk-del">Löschen</button>`}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" id="lk-ok">${isNew ? "Eintragen" : "Speichern"}</button></div></div>`);
  const q = sel => $(sel, dlg);
  let kind = d.kind;
  const num = sel => { const v = parseNum(q(sel).value); return okNum(v) ? v : null; };
  const prev = () => {
    $$("#lk-k button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === kind));
    q("#lk-kh").textContent = kind === "bonus" ? "Du musst einen Betrag eine Zeit lang auf einem Konto lassen und bekommst dafür einen Bonus." : "Token oder Aktien sind bis zu einem Datum gesperrt (Vesting, Lock-up) und erst dann frei handelbar.";
    q("#lk-amt-f").hidden = q("#lk-bon-f").hidden = kind !== "bonus"; q("#lk-qty-f").hidden = q("#lk-sym-f").hidden = kind !== "lock";
    q("#lk-n").placeholder = kind === "bonus" ? "z. B. Robinhood Einzahlungsbonus" : "z. B. KUKA-Token gesperrt";
    const s0 = q("#lk-s").value, e0 = q("#lk-e").value, n = s0 && e0 ? daysUntil(e0) - daysUntil(s0) : null;
    $$("[data-dd]", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.dd === n));
    const amt = num("#lk-amt"), bon = num("#lk-bon");
    q("#lk-prev").innerHTML = !(n > 0) ? `<span class="neg">„Bis“ muss nach „Ab“ liegen.</span>`
      : `<div class="split"><span>${daysL(n)} · bis <b>${fmtDateL(e0)}</b></span><span class="muted">${daysUntil(e0) > 0 ? `noch ${daysL(daysUntil(e0))}` : "schon vorbei"}</span></div>${kind === "bonus" && amt > 0 && bon > 0 ? `<div class="gp-r"><span>Entspricht</span><b class="num">${fmtPs.format(bon / amt * 365 / n)} p. a.</b></div>` : ""}`;
  };
  const setEnd = () => { const s0 = q("#lk-s").value, n = parseNum(q("#lk-d").value); if (s0 && okNum(n) && n > 0) q("#lk-e").value = addDays(s0, Math.round(n)); prev(); };
  const setDays = () => { const s0 = q("#lk-s").value, e0 = q("#lk-e").value; if (s0 && e0) q("#lk-d").value = daysUntil(e0) - daysUntil(s0); prev(); };
  $$("#lk-k button", dlg).forEach(b => b.onclick = () => { kind = b.dataset.k; prev(); });
  $$("[data-dd]", dlg).forEach(b => b.onclick = () => { q("#lk-d").value = b.dataset.dd; setEnd(); });
  q("#lk-s").addEventListener("input", setEnd); q("#lk-d").addEventListener("input", setEnd); q("#lk-e").addEventListener("input", setDays);
  ["#lk-amt", "#lk-bon"].forEach(sel => q(sel).addEventListener("input", prev));
  q("#lk-hold").onchange = () => { const o = q("#lk-hold").selectedOptions[0]; if (o?.dataset.acc) q("#lk-acc").value = o.dataset.acc; if (!q("#lk-n").value.trim() && o?.value) q("#lk-n").value = o.textContent.split(" · ")[0] + " gesperrt"; };
  prev();
  q("#lk-ok").onclick = () => {
    const name = q("#lk-n").value.trim(), start = q("#lk-s").value, end = q("#lk-e").value; let bad = null;
    if (!name) bad = "#lk-n"; else if (!start) bad = "#lk-s"; else if (!end || end <= start) bad = "#lk-e";
    else if (kind === "bonus" && q("#lk-amt").value.trim() && !(num("#lk-amt") > 0)) bad = "#lk-amt";
    if (bad) { q(bad).setAttribute("aria-invalid", "true"); q(bad).focus(); return; }
    const t = x || {id: "lk" + uid(), created: todayISO()};
    Object.assign(t, {kind, name, start, end, acc: q("#lk-acc").value || "", hold: q("#lk-hold").value || "", note: q("#lk-note").value.trim(),
      amount: kind === "bonus" ? num("#lk-amt") : null, bonus: kind === "bonus" ? num("#lk-bon") : null, qty: kind === "lock" ? num("#lk-qty") : null, sym: kind === "lock" ? q("#lk-sym").value.trim() : ""});
    if (t.done && end > todayISO()) delete t.done;
    if (isNew) lockList().push(t);
    save(true); dlg.close(); haptic(); toast(isNew ? `„${name}“ eingetragen` : "Gespeichert"); after();
  };
  if (!isNew) q("#lk-del").onclick = () => { dlg.close(); removeWithUndo(lockList(), x, `„${x.name}“ gelöscht`, after); after(); };
}
/* ================= Savings goal of the month =================
   Counts only what is really known: amounts you log, a standing order from its day on, and (switchable) income besides the salary.
   Price moves never count. Logged amounts do not change the net worth – they are your own money already. */
const SAVE_IC = svg('<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/>');
function saveMonth(M) {
  const c = DB.plan.saveGoal || {}, today = todayISO(), cur = today.slice(0, 7);
  const list = (DB.plan.saves || []).filter(x => monthOf(x.date) === M).sort((a, b) => b.date.localeCompare(a.date));
  const day = Math.min(c.day || 1, +monthEnd(M).slice(8)), due = c.auto > 0 && M >= (c.since || cur) && M <= cur;
  const auto = due && (M < cur || +today.slice(8) >= day) ? c.auto : 0;
  const inc = c.inc === false ? 0 : Math.max(0, incomeItems().filter(x => x.type !== "gehalt" && monthOf(x.date) === M).reduce((t, x) => t + x.amount, 0));
  const own = list.reduce((t, x) => t + x.amount, 0), sum = round2(own + auto + inc);
  return {list, own, auto, soon: due && !auto ? c.auto : 0, day, inc, sum, goal: c.goal || 0, p: c.goal ? sum / c.goal : 0};
}
function saveRing(R, size = 76) {
  const r = 31, C = 2 * Math.PI * r, k = Math.min(1, R.p);
  return `<span class="sv-ring${k >= 1 ? " done" : ""}" role="img" aria-label="${Math.floor(R.p * 100)} % vom Sparziel"><svg viewBox="0 0 76 76" width="${size}" height="${size}" aria-hidden="true"><circle cx="38" cy="38" r="${r}"/>${k > 0 ? `<circle class="on" cx="38" cy="38" r="${r}" style="stroke-dasharray:${(k * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/>` : ""}</svg><b class="num">${Math.floor(R.p * 100)} %</b></span>`;
}
function drawSave(el, full = false) {
  if (!el) return;
  const again = () => drawSave(el, full), M = todayISO().slice(0, 7), mon = monthLabel(M).split(" ")[0];
  if (!DB.plan.saveGoal) {
    el.innerHTML = `<button class="ovg-cta" type="button" data-svset><span class="ge-ic sm" aria-hidden="true">${SAVE_IC}</span><span><b>Sparziel für den Monat</b><small>z. B. 500 € zurücklegen – der Ring zeigt, wie weit du bist</small></span>${I.chev}</button>`;
    $("[data-svset]", el).onclick = () => saveGoalDialog(again); return;
  }
  const R = saveMonth(M), left = Math.max(0, R.goal - R.sum), days = -Math.round((parseD(todayISO()) - parseD(monthEnd(M))) / 864e5);
  const parts = [R.own && `${eur0(R.own)} eingetragen`, R.auto && `${eur0(R.auto)} Dauerauftrag`, R.inc >= .5 && `${eur0(R.inc)} Nebeneinkommen`, R.soon && `${eur0(R.soon)} kommen am ${R.day}.`].filter(Boolean);
  let hist = "";
  if (full) {
    const ms = Array.from({length: 6}, (_, i) => shiftMonth(M, i - 5)).map(m => ({m, R: saveMonth(m)})), mx = Math.max(R.goal, ...ms.map(x => x.R.sum), 1);
    hist = `<div class="sv-hist" style="--g:${(R.goal / mx * 100).toFixed(1)}%">${ms.map(x => `<div title="${monthLabel(x.m)}: ${eur0(x.R.sum)}"><span class="sv-b"><i class="${x.R.sum >= R.goal ? "ok" : ""}" style="height:${(Math.max(0, x.R.sum) / mx * 100).toFixed(1)}%"></i></span><b class="num">${eur0(x.R.sum)}</b><small>${parseD(x.m + "-01").toLocaleDateString(LOCALE, {month: "short"})}</small></div>`).join("")}</div>
      ${R.list.length ? `<div class="sv-list">${R.list.map(x => `<div class="split"><span>${esc(x.note || "Zurückgelegt")} <span class="muted num">· ${fmtDay(x.date)}</span></span><span class="inl"><b class="num">${eur(x.amount)}</b><button class="btn ghost sm icon" type="button" data-svrm="${esc(x.id)}" aria-label="Eintrag löschen">${I.trash}</button></span></div>`).join("")}</div>` : ""}`;
  }
  el.innerHTML = `<div class="card-h"><h2>Sparziel ${mon}</h2><button class="btn ghost sm" type="button" data-svset>${I.pencil} Ziel</button></div>
    <div class="card-b"><div class="sv">${saveRing(R)}<div class="sv-t"><b class="num">${eur0(R.sum)} <span class="muted">von ${eur0(R.goal)}</span></b>
      <span>${left ? `noch ${eur0(left)} · ${days > 0 ? `${days} Tag${days === 1 ? "" : "e"} übrig` : "letzter Tag"}` : `<span class="pos">Geschafft${R.sum - R.goal >= 1 ? ` – ${eur0(R.sum - R.goal)} drüber` : ""}</span>`}</span></div>
      <button class="btn primary sv-add" type="button" data-svadd>${I.plus} Betrag</button></div>
      ${parts.length ? `<p class="hint sv-parts">${parts.join(" · ")}</p>` : ""}${hist}</div>`;
  $("[data-svset]", el).onclick = () => saveGoalDialog(again);
  $("[data-svadd]", el).onclick = () => saveAddDialog(again);
  $$("[data-svrm]", el).forEach(b => b.onclick = () => { const old = DB.plan.saves; DB.plan.saves = old.filter(x => x.id !== b.dataset.svrm); save(true); again(); toast("Eintrag gelöscht", {undo: () => { DB.plan.saves = old; save(true); again(); }}); });
}
function saveAddDialog(after = () => go(true)) {
  if (!DB.plan.saveGoal) return saveGoalDialog(after);
  const R = saveMonth(todayISO().slice(0, 7)), left = round2(R.goal - R.sum);
  openDlg(`<form id="sv-f"><div class="dlg-h"><h2>Zurückgelegt</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="field"><label for="sv-a">Betrag</label><input class="input n goal-amt-in" id="sv-a" inputmode="decimal" placeholder="0,00" enterkeyhint="done">
        <div class="sp-chips">${[25, 50, 100, 200].map(a => `<button type="button" data-sva="${a}">${a} €</button>`).join("")}${left > 0 && !PRIV ? `<button type="button" data-sva="${left}">Rest: ${eur(left)}</button>` : ""}</div></div>
      <div class="row2"><div class="field"><label for="sv-d">Datum</label><input class="input" type="date" id="sv-d" value="${todayISO()}" max="${todayISO()}"></div><div class="field"><label for="sv-n">Notiz <span class="muted">(optional)</span></label><input class="input" id="sv-n" maxlength="40" placeholder="z. B. Tagesgeld"></div></div>
      <p class="hint" style="margin:0">Zählt nur für dein Sparziel. Dein Vermögen ändert sich dadurch nicht.</p></div>
    <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Eintragen</button></div></div></form>`);
  $$("[data-sva]", dlg).forEach(b => b.onclick = () => { $("#sv-a", dlg).value = (+b.dataset.sva).toLocaleString("de-DE", {maximumFractionDigits: 2}); haptic(); });
  $("#sv-f", dlg).onsubmit = e => {
    e.preventDefault();
    const a = parseNum($("#sv-a", dlg).value), d = $("#sv-d", dlg).value;
    if (!okNum(a) || a <= 0) return $("#sv-a", dlg).setAttribute("aria-invalid", "true");
    if (!d) return $("#sv-d", dlg).setAttribute("aria-invalid", "true");
    const M = todayISO().slice(0, 7), was = saveMonth(M), x = {id: "sv" + uid(), date: d, amount: round2(a), note: $("#sv-n", dlg).value.trim()};
    (DB.plan.saves ||= []).push(x); save(true); dlg.close(); after(); haptic();
    const now = saveMonth(M);
    if (was.p < 1 && now.p >= 1) celebrate("Sparziel geschafft!", `${eur0(now.sum)} im ${monthLabel(M).split(" ")[0]} zurückgelegt`, true);
    toast(`${eur0(x.amount)} eingetragen`, {undo: () => { DB.plan.saves = DB.plan.saves.filter(y => y.id !== x.id); save(true); after(); }});
  };
}
function saveGoalDialog(after = () => go(true)) {
  const c = DB.plan.saveGoal, g0 = c?.goal || Math.max(0, Math.round(planPace().save / 50) * 50) || 300, n = x => (+x).toLocaleString("de-DE", {maximumFractionDigits: 2});
  openDlg(`<form id="sg-f"><div class="dlg-h"><h2>Sparziel für den Monat</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b"><div class="field"><label for="sg-g">So viel will ich jeden Monat zurücklegen</label><input class="input n goal-amt-in" id="sg-g" inputmode="decimal" value="${n(g0)}">
        <div class="sp-chips">${[200, 300, 500, 1000].map(a => `<button type="button" data-sgg="${a}">${n(a)} €</button>`).join("")}</div></div>
      <div class="row2"><div class="field"><label for="sg-a">Dauerauftrag / Sparplan</label><input class="input n" id="sg-a" inputmode="decimal" placeholder="0" value="${c?.auto ? n(c.auto) : ""}"></div><div class="field"><label for="sg-d">läuft am (Tag)</label><input class="input n" id="sg-d" inputmode="numeric" value="${c?.day || 1}"></div></div>
      <div class="split"><span><b>Nebeneinkommen mitzählen</b><br><small class="muted">Zinsen, Dividenden, Cashback, Deals, Lieferando, Geschenke und Sonstiges. Gehalt zählt nie automatisch.</small></span><label class="switch"><input type="checkbox" role="switch" id="sg-i" ${c?.inc === false ? "" : "checked"} aria-label="Nebeneinkommen mitzählen"><span></span></label></div>
      <p class="hint" style="margin:0">Der Dauerauftrag zählt ab seinem Tag von selbst. Kursgewinne zählen nicht.</p></div>
    <div class="dlg-f">${c ? `<button class="btn ghost danger" type="button" id="sg-x">Ziel entfernen</button>` : ""}<div class="r"><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $$("[data-sgg]", dlg).forEach(b => b.onclick = () => { $("#sg-g", dlg).value = n(b.dataset.sgg); haptic(); });
  const put = v => { const old = DB.plan.saveGoal; if (v) DB.plan.saveGoal = v; else delete DB.plan.saveGoal; save(true); dlg.close(); after(); return old; };
  if (c) $("#sg-x", dlg).onclick = () => { const old = put(null); toast("Sparziel entfernt", {undo: () => { DB.plan.saveGoal = old; save(true); after(); }}); };
  $("#sg-f", dlg).onsubmit = e => {
    e.preventDefault();
    const g = parseNum($("#sg-g", dlg).value), at = $("#sg-a", dlg).value.trim(), a = at ? parseNum(at) : 0, d = parseNum($("#sg-d", dlg).value);
    const bad = [["#sg-g", !okNum(g) || g <= 0], ["#sg-a", !okNum(a) || a < 0], ["#sg-d", !okNum(d) || d < 1 || d > 31]].filter(x => x[1]);
    if (bad.length) return bad.forEach(x => $(x[0], dlg).setAttribute("aria-invalid", "true"));
    put({goal: round2(g), auto: round2(a), day: Math.round(d), since: c?.auto ? c.since : todayISO().slice(0, 7), inc: $("#sg-i", dlg).checked});
    toast("Sparziel gespeichert");
  };
}
function ovGoalCard(el) {
  if (!el) return;
  const gs = goalsSorted();
  if (!gs.length) {
    el.innerHTML = `<button class="ovg-cta" type="button" id="ovg-new"><span class="ge-ic sm" aria-hidden="true">${I.target}</span><span><b>Setz dir ein Vermögensziel</b><small>z. B. 1 Million mit 40 – und sieh jederzeit, ob du auf Kurs bist</small></span>${I.chev}</button>`;
    $("#ovg-new", el).onclick = () => goalDialog(null, {amount: 1e6, age: 40}, () => { location.hash = "#planung"; });
    return;
  }
  const nw = nwLive(), pace = planPace(), open = gs.filter(g => nw < g.amount), show = (open.length ? open : gs).slice(0, 2);
  el.innerHTML = `<div class="card-h"><h2>Vermögensziel${show.length > 1 ? "e" : ""}</h2><a class="link" href="#planung">Alle Ziele</a></div><div class="card-b ovg">${show.map(g => {
    const R = goalCalc(g, nw, pace), [sc, sl] = GOAL_ST[R.status];
    return `<a class="ovg-row" href="#planung" data-ovg="${g.id}"><div class="split"><b>${esc(g.name)}</b><span class="chip ${sc} goal-st">${sl}</span></div>${goalBar(R, R.status)}
      <div class="split ovg-sub"><span class="num">${eur0(R.nw)} von ${eur0(g.amount)} · ${pctGoal(R.prog)}</span><span>${R.status === "done" ? "geschafft" : R.status === "late" ? "Frist vorbei" : goalWhen(g, R).replace("bis ", "")}</span></div></a>`;
  }).join("")}</div>`;
}
function goalDialog(g, pre = {}, after = () => go(true)) {
  const P = DB.plan, pace = planPace(), isNew = !g;
  const d = g ? {...g} : {name: "", amount: pre.amount || 1e6, age: pre.age === undefined ? 40 : pre.age, by: pre.by || addMonths(todayISO(), 120), ret: null};
  if (d.age == null && !d.by) d.by = addMonths(todayISO(), 120);
  let mode = d.age != null ? "age" : "date";
  const by0 = goalBy(d) || addMonths(todayISO(), 120);
  openDlg(`<div class="dlg-h"><h2>${isNew ? "Neues Vermögensziel" : "Ziel bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b goal-dlg">
      <div class="field"><label for="g-amt">Wie viel Vermögen willst du haben?</label><input class="input n goal-amt-in" id="g-amt" inputmode="decimal" value="${d.amount.toLocaleString("de-DE", {maximumFractionDigits: 2})}">
        <div class="sp-chips" id="g-chips">${GOAL_AMTS.map(([a, l]) => `<button type="button" data-amt="${a}">${l}</button>`).join("")}</div></div>
      <div class="field"><span class="lbl">Bis wann?</span><div class="seg" id="g-mode" role="group" aria-label="Frist"><button type="button" data-m="age">Mit einem Alter</button><button type="button" data-m="date">Bis zu einem Datum</button></div></div>
      <div class="goal-dlg-2" id="g-age-row"><div class="field"><label for="g-age">Alter</label><input class="input n" id="g-age" inputmode="numeric" value="${d.age ?? 40}"></div><div class="field"><label for="g-birth">Dein Geburtsdatum</label><input class="input" type="date" id="g-birth" value="${P.birth || ""}"></div></div>
      <div class="field" id="g-date-row"><label for="g-by">Datum</label><input class="input" type="date" id="g-by" value="${by0}" min="${addDays(todayISO(), 1)}"></div>
      <div class="field"><label for="g-name">Name <span class="muted">(optional)</span></label><input class="input" id="g-name" value="${esc(d.name || "")}" placeholder="${esc(goalAutoName(d.amount))}" maxlength="40"></div>
      <div class="field"><label for="g-ret">Erwartete Rendite p. a. <b class="num" id="g-ret-v"></b></label><input class="rng" type="range" id="g-ret" min="0" max="10" step="0.5" value="${(d.ret ?? pace.ret) * 100}"></div>
      <div class="goal-prev" id="g-prev" aria-live="polite"></div>
    </div>
    <div class="dlg-f">${isNew ? "" : `<button class="btn danger" type="button" id="g-del">Löschen</button>`}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" id="g-ok">${isNew ? "Ziel setzen" : "Speichern"}</button></div></div>`);
  const q = s => $(s, dlg);
  const read = () => {
    const amount = parseNum(q("#g-amt").value), ret = +q("#g-ret").value / 100, birth = q("#g-birth").value, age = parseNum(q("#g-age").value);
    const by = mode === "age" ? (birth && okNum(age) ? addMonths(birth, Math.round(age * 12)) : null) : q("#g-by").value || null;
    return {amount, ret, birth, age, by};
  };
  const prev = () => {
    const x = read(), box = q("#g-prev");
    $$("#g-mode button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode));
    q("#g-age-row").hidden = mode !== "age"; q("#g-date-row").hidden = mode !== "date";
    q("#g-ret-v").textContent = fmtPs.format(x.ret); q("#g-ret").style.setProperty("--p", x.ret * 1000 + "%");
    $$("[data-amt]", dlg).forEach(b => b.setAttribute("aria-pressed", +b.dataset.amt === x.amount));
    q("#g-name").placeholder = okNum(x.amount) && x.amount > 0 ? goalAutoName(x.amount) : "z. B. Erste Million";
    if (!(okNum(x.amount) && x.amount > 0)) { box.innerHTML = `<span class="muted">Trag einen Zielbetrag ein.</span>`; return; }
    if (mode === "age" && !x.birth) { box.innerHTML = `<span class="muted">Mit deinem Geburtsdatum rechne ich aus, wann du ${okNum(x.age) ? x.age : "…"} wirst. Es bleibt in deinen Daten.</span>`; return; }
    if (!x.by || x.by <= todayISO()) { box.innerHTML = `<span class="neg">Die Frist muss in der Zukunft liegen.</span>`; return; }
    const tmp = {amount: x.amount, by: x.by, ret: x.ret, created: todayISO()}, R = goalCalc(tmp, nwLive(), pace), [sc, sl] = GOAL_ST[R.status];
    box.innerHTML = `<div class="split"><span><b>${monY(x.by)}</b> · in ${durL(R.n)}</span><span class="chip ${sc} goal-st">${sl}</span></div>
      <div class="gp-r"><span>Dafür nötig</span><b class="num">${eur0(R.required)} / Monat</b></div>
      <div class="gp-r"><span>Mit deiner Sparrate (${eur0(pace.save)})</span><b class="num">${eur0(R.proj)} · ${pctGoal(R.projProg)}</b></div>`;
  };
  $$("#g-mode button", dlg).forEach(b => b.onclick = () => { mode = b.dataset.m; prev(); });
  $$("[data-amt]", dlg).forEach(b => b.onclick = () => { q("#g-amt").value = (+b.dataset.amt).toLocaleString("de-DE"); prev(); });
  ["#g-amt", "#g-age", "#g-birth", "#g-by", "#g-ret"].forEach(s => q(s).addEventListener("input", prev));
  prev();
  q("#g-ok").onclick = () => {
    const x = read(); let bad = null;
    if (!(okNum(x.amount) && x.amount > 0)) bad = "#g-amt";
    else if (mode === "age" && !x.birth) bad = "#g-birth";
    else if (mode === "age" && !(okNum(x.age) && x.age > 0 && x.age < 120)) bad = "#g-age";
    else if (!x.by || x.by <= todayISO()) bad = mode === "age" ? "#g-age" : "#g-by";
    if (bad) { q(bad).setAttribute("aria-invalid", "true"); q(bad).focus(); return; }
    const t = g || {id: "g" + uid(), created: todayISO(), start: Math.round(nwLive())};
    Object.assign(t, {name: q("#g-name").value.trim() || goalAutoName(x.amount), amount: x.amount, ret: Math.abs(x.ret - pace.ret) < 1e-9 ? null : x.ret});
    if (mode === "age") { P.birth = x.birth; t.age = Math.round(x.age * 12) / 12; delete t.by; } else { t.by = x.by; delete t.age; }
    if (t.cel && x.amount > (g?.amount || 0)) delete t.cel;
    if (isNew) (P.goals ||= []).push(t);
    save(true); dlg.close(); haptic();
    toast(isNew ? `Ziel „${t.name}“ gesetzt` : "Ziel gespeichert");
    after();
  };
  if (!isNew) q("#g-del").onclick = () => { dlg.close(); removeWithUndo(P.goals, g, `Ziel „${g.name}“ gelöscht`, after); after(); };
}
VIEWS.planung = v => {
  const L = latest(), P = DB.plan;
  if (!L) { v.innerHTML = `<div class="head"><h1>Ziele & Planung</h1></div><div class="card empty" style="display:grid;justify-items:center;gap:8px"><div data-lottie="growth" style="width:140px;height:140px"></div>Erfasse zuerst eine Bewertung. <a class="link" href="#bewertung">Zur Bewertung</a></div>`; playEmpties(v); return; }
  const tot = total(L), ct = catTotals(L), G = growthStats();
  v.innerHTML = `<div class="head"><div><h1>Ziele & Planung</h1><p>Deine Vermögensziele, Soll-Aufteilung, Prognose und deine echte Rendite. Grundlage ist die Bewertung vom ${fmtDate(L.date)} mit ${eur0(tot)}. Alle Eingaben werden sofort gespeichert.</p></div></div>
    <div class="seg plan-tabs" id="plan-tabs" role="group" aria-label="Bereich">${PLAN_TABS.map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join("")}</div>
    <section class="card ov-save" id="save-goal" data-pt="ziele"></section>
    <section class="card goals" id="goals" data-pt="ziele"><div class="card-h"><h2>Vermögensziele</h2><button class="btn sm primary" type="button" id="g-add">${I.plus} Ziel</button></div><div class="card-b goal-list" id="goals-b"></div></section>
    <section class="card locks" id="locks" data-pt="ziele"><div class="card-h"><h2 class="inl">${I.lockIc}Haltefristen & Boni</h2><button class="btn sm primary" type="button" id="lk-add">${I.plus} Frist</button></div><div class="card-b" id="locks-b"></div></section>
    <section class="card" data-pt="ziele"><div class="card-h"><h2>Meilensteine</h2><span class="muted" style="font-size:12.5px">bei Ø ${G ? eur0(G.perMonth) : "–"} pro Monat</span></div><div class="card-b" id="miles"></div></section>
    <section class="card fire" id="fire" data-pt="freiheit"><div class="card-h"><h2>Finanzielle Freiheit</h2><span class="chip txt" id="fire-chip"></span></div>
      <div class="card-b" style="display:grid;gap:16px">
        <div class="fire-hero"><div><div class="eyebrow">Dein Freiheits-Ziel</div><div class="fire-big num" id="fire-target"></div><div class="muted" id="fire-sub"></div></div><div class="fire-ring" id="fire-ring"></div></div>
        <div class="fire-in">
          <div class="field"><label for="fi-exp">Ausgaben pro Monat</label><input class="input n" id="fi-exp" inputmode="decimal"></div>
          <div class="field"><label for="fi-save">Sparrate pro Monat</label><input class="input n" id="fi-save" inputmode="decimal"></div>
          <div class="field"><label for="fi-ret">Rendite p. a. (real) <b class="num" id="fi-ret-v"></b></label><input type="range" id="fi-ret" min="0" max="10" step="0.5"></div>
          <div class="field"><label for="fi-wr">Entnahmerate <b class="num" id="fi-wr-v"></b></label><input type="range" id="fi-wr" min="2.5" max="5" step="0.25"></div>
        </div>
        <div class="kpis flat" id="fire-kpis"></div>
        <div id="ch-fire" class="chart"></div>
        <p class="hint" style="margin:0">Faustregel: Mit 4 % Entnahme pro Jahr hat ein breit gestreutes Depot historisch meist 30 Jahre und länger gereicht. Für sehr frühe Freiheit sind 3–3,5 % vorsichtiger. Rechne die Rendite nach Inflation, dann sind alle Beträge in heutiger Kaufkraft.</p>
      </div></section>
    <section class="card" data-pt="planung"><div class="card-h"><h2>Soll- und Ist-Aufteilung</h2><span id="t-sum" class="chip"></span></div><div class="tbl-wrap" style="margin-top:8px"><table id="tgt"></table></div></section>
    <section class="card" data-pt="planung"><div class="card-h"><h2>Monatliches Budget</h2></div><div class="card-b struct" id="budget"></div></section>
    <section class="card" data-pt="planung"><div class="card-h"><h2>Prognose</h2><div class="actions" style="align-items:center"><label class="lbl" for="f-years">Jahre</label><input class="input sm n" id="f-years" style="width:70px" value="${P.years}"></div></div>
      <div class="card-b" style="display:grid;gap:16px"><div id="ch-fc" class="chart"></div><div class="legend" id="fc-legend" style="padding:0"></div><div class="tbl-wrap"><table id="fc"></table></div></div></section>
    <section class="card" data-pt="planung"><div class="card-h"><h2>Einzahlungen & echte Rendite</h2></div>
      <div class="card-b" style="display:grid;gap:14px"><p class="sub" style="margin:0">Trag hier ein, wie viel du von außen eingezahlt hast (Gehalt aufs Sparkonto, Überweisungen ins Depot) oder entnommen hast (negativ). Dann rechnet die App, wie viel dein Vermögen ohne deine Sparleistung gewachsen ist.</p>
      <div class="kpis flat" id="cf-kpis"></div>
      <div class="row3" style="align-items:end"><div class="field"><label for="cf-d">Datum</label><input class="input" type="date" id="cf-d" value="${todayISO()}"></div><div class="field"><label for="cf-a">Betrag</label><input class="input n" id="cf-a" inputmode="decimal" placeholder="z. B. 3.000"></div><div class="field"><label for="cf-n">Notiz</label><div style="display:flex;gap:8px"><input class="input" id="cf-n" placeholder="optional"><button class="btn" type="button" id="cf-add">${I.plus} Hinzufügen</button></div></div></div>
      <div class="tbl-wrap"><table id="cf"></table></div></div></section>`;

  const showTab = () => { $$("[data-pt]", v).forEach(x => x.hidden = x.dataset.pt !== planTab); $$("#plan-tabs button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === planTab)); };
  $$("#plan-tabs button").forEach(x => x.onclick = () => { planTab = x.dataset.v; showTab(); resizeFns.forEach(f => f()); });
  showTab(); drawSave($("#save-goal"), true);

  // financial freedom
  const nwNow = nwLive() || tot;
  P.fire ||= {};
  const F = P.fire, defExp = +P.budget?.expenses || 0, defSave = (+P.budget?.income || 0) - defExp > 0 ? (+P.budget.income - defExp) : Math.max(0, G ? G.perMonth : 0);
  const fv = () => ({exp: F.exp ?? defExp, save: F.save ?? Math.round(defSave), ret: F.ret ?? .05, wr: F.wr ?? .04});
  const yrs = m => !isFinite(m) ? "nicht absehbar" : m <= 0 ? "erreicht" : m < 12 ? `${m} Monat${m > 1 ? "e" : ""}` : `${(m / 12).toLocaleString("de-DE", {maximumFractionDigits: 1})} Jahre`;
  const drawFire = () => {
    const c = fv(); $("#fi-exp").value = fmtN.format(c.exp); $("#fi-save").value = fmtN.format(c.save);
    $("#fi-ret").value = c.ret * 100; $("#fi-wr").value = c.wr * 100;
    $("#fi-ret-v").textContent = fmtPs.format(c.ret); $("#fi-wr-v").textContent = fmtPs.format(c.wr);
    if (!(c.exp > 0)) {
      $("#fire-target").textContent = "–"; $("#fire-sub").textContent = "Trag deine monatlichen Ausgaben ein, dann rechne ich dein Ziel aus.";
      $("#fire-ring").innerHTML = ""; $("#fire-kpis").innerHTML = ""; $("#ch-fire").innerHTML = ""; $("#fire-chip").textContent = ""; return;
    }
    const R = fireCalc({nw: nwNow, ...c}), pct = Math.min(1, R.prog);
    const when = m => isFinite(m) && m > 0 ? parseD(addMonths(todayISO(), m)).toLocaleDateString(LOCALE, {month: "long", year: "numeric"}) : "";
    $("#fire-target").textContent = eur0(R.target);
    $("#fire-sub").textContent = `= ${eur0(c.exp * 12)} Ausgaben im Jahr ÷ ${fmtPs.format(c.wr)} Entnahme`;
    const rr = 34, cc = 2 * Math.PI * rr;
    $("#fire-ring").innerHTML = `<svg viewBox="0 0 84 84" width="96" height="96" role="img" aria-label="${fmtPs.format(pct)} erreicht"><circle cx="42" cy="42" r="${rr}" fill="none" stroke="var(--surface-2)" stroke-width="9"/><circle cx="42" cy="42" r="${rr}" fill="none" stroke="url(#fire-g)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${cc * pct} ${cc}" transform="rotate(-90 42 42)"/><defs><linearGradient id="fire-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F59E0B"/><stop offset="1" stop-color="#EF4444"/></linearGradient></defs><text x="42" y="47" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor">${Math.floor(R.prog * 100)} %</text></svg>`;
    const chip = $("#fire-chip"); chip.textContent = R.months <= 0 ? "frei!" : isFinite(R.months) ? "frei " + when(R.months) : "Sparrate erhöhen"; chip.className = "chip txt " + (R.months <= 0 ? "pos" : isFinite(R.months) ? "" : "warn");
    const gain = isFinite(R.months) && isFinite(R.moreMonths) ? R.months - R.moreMonths : NaN;
    $("#fire-kpis").innerHTML = kpi("Noch", R.months <= 0 ? "erreicht" : eur0(Math.max(0, R.target - nwNow)), `${fmtPs.format(pct)} von ${eur0(R.target)}`)
      + kpi("Frei in", yrs(R.months), when(R.months) || "&nbsp;")
      + kpi("Passives Einkommen heute", eur0(R.passive) + " / Monat", `deckt ${fmtPs.format(R.cover)} deiner Ausgaben`)
      + kpi("Ohne weiteres Sparen", yrs(R.coastMonths), gain > 0 ? `+100 € Sparrate = ${yrs(gain)} früher` : "&nbsp;");
    const n = Math.min(R.path.length, 60), path = R.path.slice(0, n);
    const extra = Math.min(5, 60 - n); let v = path.at(-1); const rm = Math.pow(1 + c.ret, 1 / 12) - 1;
    for (let i = 0; i < extra && isFinite(R.months); i++) { for (let k = 0; k < 12; k++) v = v * (1 + rm) + c.save; path.push(v); }
    const dates = path.map((_, y) => addMonths(todayISO(), 12 * y));
    lineChart($("#ch-fire"), {dates, series: [{label: "Vermögen", color: "var(--chart)", values: path}, {label: "Freiheits-Ziel", color: "#EF4444", values: path.map(() => R.target), dash: true}],
      tipTitle: (d, i) => i === 0 ? "Heute" : `In ${i} Jahr${i > 1 ? "en" : ""} (${parseD(d).getFullYear()})`});
  };
  const fset = (k, val) => { F[k] = val; save(); drawFire(); drawGoals(); };
  $("#fi-exp").onchange = e => { const n = parseNum(e.target.value); okNum(n) && n >= 0 ? fset("exp", n) : e.target.setAttribute("aria-invalid", "true"); };
  $("#fi-save").onchange = e => { const n = parseNum(e.target.value); okNum(n) ? fset("save", n) : e.target.setAttribute("aria-invalid", "true"); };
  $("#fi-ret").oninput = e => fset("ret", +e.target.value / 100);
  $("#fi-wr").oninput = e => fset("wr", +e.target.value / 100);
  drawFire(); resizeFns.push(drawFire);

  // wealth goals
  const drawLocks = () => { drawLockList($("#locks-b"), drawLocks); };
  drawLocks(); $("#lk-add").onclick = () => lockDialog(null, drawLocks);
  function drawGoals() { drawGoalList($("#goals-b"), () => { drawGoals(); drawFire(); }); $("#g-add").hidden = !(P.goals || []).length; }
  $("#g-add").onclick = () => goalDialog(null, {}, drawGoals);
  drawGoals(); resizeFns.push(drawGoals);

  // targets
  const drawTargets = () => {
    let sumT = 0;
    $("#tgt").innerHTML = `<thead><tr><th>Kategorie</th><th class="n hide-sm">Ist</th><th class="n">Ist %</th><th class="n">Ziel %</th><th class="n hide-sm">Ziel</th><th class="n">Abweichung</th><th class="hide-sm">Maßnahme</th></tr></thead><tbody>` +
      DB.categories.map(c => {
        const ist = ct[c.key] || 0, t = P.targets[c.key] ?? 0; sumT += t;
        const goal = t * tot, dev = goal - ist, band = Math.max(.02 * tot, 250);
        const act = Math.abs(dev) <= band ? '<span class="chip">im Rahmen</span>' : dev > 0 ? '<span class="chip pos">aufbauen</span>' : '<span class="chip warn">reduzieren</span>';
        return `<tr><td><span class="inl">${catChip(c.key, "sm")}${esc(c.label)}</span></td><td class="n hide-sm">${eur0(ist)}</td><td class="n">${fmtPs.format(tot ? ist / tot : 0)}</td>
          <td class="n"><input class="input sm n cell-in" data-t="${c.key}" value="${(t * 100).toLocaleString("de-DE", {maximumFractionDigits: 2})}" aria-label="Ziel in Prozent ${esc(c.label)}"> %</td>
          <td class="n hide-sm">${eur0(goal)}</td><td class="n ${cls(dev)}">${sEur0(dev)}</td><td class="hide-sm">${act}</td></tr>`;
      }).join("") + "</tbody>";
    const s = $("#t-sum"); s.textContent = `Summe der Ziele ${fmtPs.format(sumT)}`; s.className = "chip " + (Math.abs(sumT - 1) < .001 ? "pos" : "warn");
    $$("[data-t]").forEach(inp => inp.onchange = () => { const n = parseNum(inp.value); if (okNum(n)) { P.targets[inp.dataset.t] = n / 100; save(); drawTargets(); } else inp.setAttribute("aria-invalid", "true"); });
  };
  drawTargets();

  // milestones
  const drawMiles = () => {
    const ms = [...P.milestones].sort((a, b) => a - b);
    $("#miles").innerHTML = `<div style="display:grid;gap:14px">${ms.map(m => {
      const prog = Math.min(1, tot / m), missing = Math.max(0, m - tot), months = G && G.perMonth > 0 ? missing / G.perMonth : Infinity;
      const eta = missing <= 0 ? "erreicht" : isFinite(months) ? "ca. " + parseD(addMonths(L.date, Math.ceil(months))).toLocaleDateString(LOCALE, {month: "long", year: "numeric"}) : "–";
      return `<div style="display:grid;gap:6px"><div class="split"><b class="num">${eur0(m)}</b><span class="${missing <= 0 ? "pos" : "muted"}">${eta}</span><button class="btn ghost sm" type="button" data-rm="${m}" aria-label="Meilenstein ${eur0(m)} entfernen">${I.x}</button></div>
        <div class="progress"><span style="width:${prog * 100}%"></span></div>
        <div class="split hint"><span>${fmtPs.format(prog)}</span><span>${missing > 0 ? "noch " + eur0(missing) : ""}</span></div></div>`;
    }).join("")}
    <div style="display:flex;gap:8px"><input class="input n" id="ms-new" inputmode="decimal" placeholder="Neues Ziel, z. B. 2.000.000" aria-label="Neuer Meilenstein"><button class="btn" type="button" id="ms-add">${I.plus}</button></div></div>`;
    $$("[data-rm]", $("#miles")).forEach(b => b.onclick = () => { P.milestones = P.milestones.filter(x => x !== +b.dataset.rm); save(); drawMiles(); });
    $("#ms-add").onclick = () => { const n = parseNum($("#ms-new").value); if (okNum(n) && n > 0) { P.milestones.push(n); save(); drawMiles(); } };
  };
  drawMiles();

  // budget & forecast
  const fcCats = DB.categories.filter(c => P.forecast[c.key] || ct[c.key]);
  const drawBudget = () => {
    const inc = +P.budget.income || 0, exp = +P.budget.expenses || 0, rate = inc - exp;
    const planned = Object.values(P.forecast).reduce((s, f) => s + (+f.monthly || 0), 0), gap = rate - planned;
    $("#budget").innerHTML = `<div class="r" style="align-items:center"><label for="b-inc">Einkommen</label><input class="input sm n" id="b-inc" style="width:120px;text-align:right" value="${fmtN.format(inc)}"></div>
      <div class="r" style="align-items:center"><label for="b-exp">Ausgaben</label><input class="input sm n" id="b-exp" style="width:120px;text-align:right" value="${fmtN.format(exp)}"></div>
      <div class="r total"><span>Sparrate</span><span class="num">${eur(rate)}</span></div>
      <div class="r"><span>davon in der Prognose verplant</span><span class="num">${eur(planned)}</span></div>
      <div class="r"><span>${gap >= 0 ? "noch frei" : "nicht gedeckt"}</span><b class="num ${gap >= 0 ? "pos" : "neg"}">${eur(gap)}</b></div>
      ${gap < 0 ? `<p class="msg" style="margin:0">Du verplanst monatlich ${eur0(-gap)} mehr, als du sparst. Passe die monatlichen Beträge in der Prognose oder dein Budget an.</p>` : ""}`;
    $("#b-inc").onchange = e => { const n = parseNum(e.target.value); if (okNum(n)) { P.budget.income = n; save(); drawBudget(); } };
    $("#b-exp").onchange = e => { const n = parseNum(e.target.value); if (okNum(n)) { P.budget.expenses = n; save(); drawBudget(); } };
  };
  const project = () => {
    const years = Math.max(1, Math.min(40, Math.round(P.years || 15)));
    const rows = fcCats.map(c => { const f = P.forecast[c.key] || {rate: 0, monthly: 0}; let val = ct[c.key] || 0; const out = [val]; for (let y = 1; y <= years; y++) { val = (val + (+f.monthly || 0) * 12) * (1 + (+f.rate || 0)); out.push(val); } return {c, f, out}; });
    const rest = tot - fcCats.reduce((s, c) => s + (ct[c.key] || 0), 0);
    const totals = Array.from({length: years + 1}, (_, y) => rows.reduce((s, r) => s + r.out[y], 0) + rest);
    return {years, rows, totals};
  };
  const drawForecast = () => {
    const {years, rows, totals} = project();
    const dates = Array.from({length: years + 1}, (_, y) => addMonths(L.date, 12 * y));
    const series = [{label: "Gesamt (Prognose)", color: "var(--chart)", values: totals}, ...rows.filter(r => (+r.f.rate || +r.f.monthly) && r.out.some(x => Math.abs(x) > 1)).map(r => ({label: r.c.label, color: catColor(r.c.key), values: r.out, dash: true}))];
    lineChart($("#ch-fc"), {dates, series, tipTitle: (d, i) => i === 0 ? "Heute" : `In ${i} Jahr${i > 1 ? "en" : ""} (${parseD(d).getFullYear()})`});
    $("#fc-legend").innerHTML = series.map(s => `<span style="display:inline-flex;gap:6px;align-items:center"><i class="sw" style="background:${s.color}"></i>${esc(s.label)}</span>`).join("");
    const cols = [1, 5, 10, years].filter((y, i, a) => y <= years && a.indexOf(y) === i);
    $("#fc").innerHTML = `<thead><tr><th>Kategorie</th><th class="n">Heute</th><th class="n">Rendite p. a.</th><th class="n">Monatlich</th>${cols.map(y => `<th class="n">in ${y} J.</th>`).join("")}</tr></thead><tbody>` +
      rows.map(r => `<tr><td><span class="inl">${catChip(r.c.key, "sm")}${esc(r.c.label)}</span></td><td class="n">${eur0(r.out[0])}</td>
        <td class="n"><input class="input sm n cell-in" style="width:70px" data-fr="${r.c.key}" value="${((r.f.rate || 0) * 100).toLocaleString("de-DE", {maximumFractionDigits: 2})}" aria-label="Rendite ${esc(r.c.label)}"> %</td>
        <td class="n"><input class="input sm n cell-in" data-fm="${r.c.key}" value="${fmtN.format(r.f.monthly || 0)}" aria-label="Monatlich ${esc(r.c.label)}"></td>
        ${cols.map(y => `<td class="n">${eur0(r.out[y])}</td>`).join("")}</tr>`).join("") +
      `<tr class="total"><td>Gesamt</td><td class="n">${eur0(totals[0])}</td><td></td><td class="n">${eur0(Object.values(P.forecast).reduce((s, f) => s + (+f.monthly || 0), 0))}</td>${cols.map(y => `<td class="n">${eur0(totals[y])}</td>`).join("")}</tr></tbody>`;
    const upd = (k, field, val) => { P.forecast[k] ||= {rate: 0, monthly: 0}; P.forecast[k][field] = val; save(); drawForecast(); drawBudget(); };
    $$("[data-fr]").forEach(i => i.onchange = () => { const n = parseNum(i.value); okNum(n) ? upd(i.dataset.fr, "rate", n / 100) : i.setAttribute("aria-invalid", "true"); });
    $$("[data-fm]").forEach(i => i.onchange = () => { const n = parseNum(i.value); okNum(n) ? upd(i.dataset.fm, "monthly", n) : i.setAttribute("aria-invalid", "true"); });
  };
  $("#f-years").onchange = e => { const n = parseNum(e.target.value); if (okNum(n) && n >= 1) { P.years = Math.min(40, Math.round(n)); save(); drawForecast(); } };
  drawBudget(); drawForecast(); resizeFns.push(drawForecast);

  // cashflows & XIRR
  const drawCF = () => {
    const S = DB.snapshots, f = S[0];
    const cfs = [...P.cashflows].sort((a, b) => a.date.localeCompare(b.date));
    const inflow = cfs.filter(c => c.date > f.date && c.date <= L.date).reduce((s, c) => s + c.amount, 0);
    const flows = [{date: f.date, amount: -total(f)}, ...cfs.filter(c => c.date > f.date && c.date <= L.date).map(c => ({date: c.date, amount: -c.amount})), {date: L.date, amount: tot}];
    const r = xirr(flows), gain = tot - total(f) - inflow;
    $("#cf-kpis").innerHTML = kpi("Startwert", eur0(total(f)), `<span class="muted">${fmtDate(f.date)}</span>`) + kpi("Einzahlungen", sEur0(inflow), `<span class="muted">${cfs.length} Buchung${cfs.length === 1 ? "" : "en"}</span>`) +
      kpi("Wertzuwachs ohne Einzahlungen", sEur0(gain), `<span class="muted">bis ${fmtDate(L.date)}</span>`) + kpi("Echte Rendite p. a.", isFinite(r) ? pct(r) : "–", `<span class="muted">Wachstum inkl. Einzahlungen ${G ? pct(G.cagr) : "–"}</span>`);
    $("#cf").innerHTML = cfs.length ? `<thead><tr><th>Datum</th><th class="n">Betrag</th><th>Notiz</th><th></th></tr></thead><tbody>${cfs.map(c => `<tr><td class="num">${fmtDate(c.date)}</td><td class="n ${cls(c.amount)}">${sEur(c.amount)}</td><td>${esc(c.note || "")}</td><td class="n"><button class="btn ghost sm" type="button" data-cfrm="${c.id}" aria-label="Löschen">${I.trash}</button></td></tr>`).join("")}</tbody>` : `<tbody><tr><td class="muted" style="white-space:normal">Noch keine Ein- oder Auszahlungen erfasst. Ohne Einzahlungen entspricht die echte Rendite dem Gesamtwachstum.</td></tr></tbody>`;
    $$("[data-cfrm]").forEach(b => b.onclick = () => { P.cashflows = P.cashflows.filter(c => c.id !== b.dataset.cfrm); save(); drawCF(); });
  };
  $("#cf-add").onclick = () => {
    const d = $("#cf-d").value, a = parseNum($("#cf-a").value);
    if (!d || !okNum(a) || !a) { $("#cf-a").setAttribute("aria-invalid", "true"); return; }
    P.cashflows.push({id: "c" + uid(), date: d, amount: a, note: $("#cf-n").value.trim()}); save(); $("#cf-a").value = ""; $("#cf-n").value = ""; drawCF();
  };
  drawCF();
};

/* ================= View: Daten ================= */
VIEWS.daten = v => {
  setTimeout(async () => {
    const el = $("#ver-info"); if (!el) return;
    const l = await Updater.check(true), mine = APP_VERSION.replace("tracky-v", "");
    if (!$("#ver-info")) return;
    el.textContent = l == null ? `Version ${mine} · Online-Stand gerade nicht erreichbar` : l === APP_VERSION ? `Version ${mine} · aktuell` : `Version ${mine} · neu verfügbar: ${l.replace("tracky-v", "")}`;
  }, 0);
  setTimeout(() => { const b = $("#ver-reload"); if (b) b.onclick = () => { b.classList.add("spin"); Updater.reload(true); }; }, 0);
  setTimeout(() => { const el = $("#rp-list"); if (el) drawRestorePoints(el); const hc = $("#hc-card"); if (hc) { drawHealth(hc); $("#hc-re").onclick = () => { drawHealth(hc); toast("Neu geprüft"); }; } }, 0);
  v.innerHTML = `<div class="head"><div><h1>Daten & Einstellungen</h1><p>Darstellung wählen und Daten sichern. ${MODE === "server" ? "Der Server legt zusätzlich jeden Tag eine Sicherung im Ordner „backups“ an." : ""}</p></div></div>
    <div class="card"><div class="card-h"><h2>Gesundheitscheck</h2><button class="btn ghost sm" type="button" id="hc-re">${I.refresh} Neu prüfen</button></div><div class="card-b" id="hc-card"></div></div>
    <section class="set-g"><h2 class="set-h">App</h2><div class="set-l">
    <div class="card"><div class="card-h"><h2>Darstellung</h2></div><div class="card-b" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <span class="sub">Hell, dunkel oder wie dein Gerät eingestellt ist. Die Auswahl bleibt gespeichert.</span><div class="seg theme-seg" data-labels="1" role="group" aria-label="Darstellung"></div></div></div>
    <div class="card" id="lock-card"></div>
    <div class="card"><div class="card-b" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0 0 2px">App-Version</h3><p class="sub" style="margin:0" id="ver-info">Version ${APP_VERSION.replace("tracky-v", "")} · wird geprüft …</p></div><button class="btn" type="button" id="ver-reload">${I.refresh} Aktualisieren</button></div></div>
    </div></section>
    <section class="set-g"><h2 class="set-h">Daten sichern</h2><div class="set-l">
    <div class="card" id="sync-card"></div>
      <div class="card"><div class="card-h"><h2>Sichern & Wiederherstellen</h2></div><div class="card-b actions">
        <button class="btn primary" type="button" id="d-exp">${I.download} Sichern</button>
        <button class="btn" type="button" id="d-imp">${I.upload} Importieren</button>
        <button class="btn danger" type="button" id="d-reset">Alles löschen</button>
      </div></div>
    <div class="card"><div class="card-h"><h2>Wiederherstellungspunkte</h2><span class="muted" style="font-size:12.5px">nur auf diesem Gerät</span></div><div class="card-b"><p class="sub" style="margin:0 0 10px">Tracky sichert automatisch einmal am Tag und vor jedem Import, jeder Bewertung, „Depot einfügen“ und vor dem Übernehmen vom anderen Gerät. Die letzten ${RP.max} bleiben.</p><div id="rp-list"><p class="muted" style="margin:0">Wird geladen …</p></div></div></div>
      <div class="card"><div class="card-h"><h2>Speicherort</h2></div><div class="card-b" style="display:grid;gap:10px">
        ${MODE === "server" ? `<p style="margin:0">Alle Daten liegen in der Datei <b>data.json</b> im Programmordner auf deinem Computer.</p>`
          : `<p style="margin:0">Deine Daten liegen nur in diesem Browser auf diesem Gerät. Sie werden nirgends hochgeladen, auch nicht zu GitHub. Die App fragt nur Kurse und Wallet-Guthaben bei Yahoo Finance, CoinGecko und den Blockchain-Diensten ab.</p>
             <div class="msg">Wenn du die Browserdaten löschst, sind auch deine Bewertungen weg. Lade deshalb regelmäßig ein Backup herunter. Mit dem Backup kannst du die Daten auch auf einem anderen Gerät importieren, zum Beispiel am Handy.</div>`}
        <p class="muted" style="margin:0">${DB.accounts.length} Konten · ${DB.accounts.filter(a => !a.archived).length} aktiv · ${allHoldings().length} Live-Positionen · ${DB.snapshots.length} Bewertungen</p>
      </div></div>
    </div></section>
    <section class="set-g"><h2 class="set-h">Inhalte</h2><div class="set-l">
    <div class="card"><div class="card-h"><h2>Einkommensquellen</h2><span class="muted" style="font-size:12.5px">Webseite eintragen, dann erscheint das Logo</span></div><div class="card-b" id="src-list"></div></div>
    </div></section>`;
  applyTheme();
  drawSyncCard(); drawLockCard();
  const drawSources = () => {
    const st = DB.income.settings, groups = [["gehalt", st.employer ? [st.employer] : []], ["zinsen", knownSources("zinsen").map(x => x.name)], ["cashback", knownSources("cashback").map(x => x.name)], ["dividende", knownSources("dividende").map(x => x.name)], ["geschenk", knownSources("geschenk").map(x => x.name)], ["sonstiges", knownSources("sonstiges").map(x => x.name)]];
    $("#src-list").innerHTML = groups.filter(([, l]) => l.length).map(([ty, list]) => `<div class="eyebrow inl" style="gap:8px;margin:10px 0 6px">${typeIc(ty)}${INC_TYPES[ty].label}</div>` +
      list.map(nm => `<div class="m-row" style="grid-template-columns:minmax(0,1fr) minmax(110px,40%) 36px"><span class="with-logo" data-logo="${esc(nm)}">${sourceLogo(nm)}<span>${esc(nm)}</span></span>
        <input class="input sm" data-dom="${esc(nm)}" value="${esc(st.sourceDomains[nm] || "")}" placeholder="${esc(decodeURIComponent((sourceLogo(nm).match(/domain=([^&"]+)/) || [])[1] || "") || "z. B. firma.at")}" aria-label="Webseite ${esc(nm)}" spellcheck="false" autocomplete="off">
        ${ty === "gehalt" ? "<span></span>" : `<button class="btn ghost sm icon" type="button" data-rmsrc="${ty}|${esc(nm)}" aria-label="${esc(nm)} aus der Liste entfernen" title="Aus der Liste entfernen">${I.x}</button>`}</div>`).join("")).join("")
      || '<p class="muted" style="margin:0">Noch keine Quellen. Sie entstehen automatisch, sobald du Gehalt, Zinsen oder Cashback erfasst.</p>';
    $$("[data-dom]").forEach(inp => inp.onchange = () => {
      const nm = inp.dataset.dom, d = cleanDomain(inp.value);
      if (d) st.sourceDomains[nm] = d; else delete st.sourceDomains[nm];
      save(); $(`[data-logo="${CSS.escape(nm)}"]`).innerHTML = sourceLogo(nm) + `<span>${esc(nm)}</span>`; toast(d ? `Logo für ${nm} gespeichert` : "Webseite entfernt");
    });
    $$("[data-rmsrc]").forEach(b => b.onclick = () => {
      const [ty, nm] = b.dataset.rmsrc.split("|");
      st.sources[ty] = (st.sources[ty] || []).filter(x => x !== nm);
      const used = DB.income.entries.some(e => e.type === ty && e.source === nm);
      toast(used ? `${nm} hat noch Einträge und bleibt deshalb in der Liste` : `${nm} entfernt`); drawSources();
    });
  };
  drawSources();
  $("#d-exp").onclick = () => { download(`tracky-backup-${todayISO()}.json`, JSON.stringify(DB, null, 1), "application/json"); store.set("last-backup", new Date().toISOString()); setStoreStatus(); };
  $("#d-imp").onclick = () => $("#file-in").click();
  $("#d-reset").onclick = () => confirmDialog("Alle Daten löschen?", "Konten, Positionen und Bewertungen werden entfernt. Lade vorher ein Backup herunter.", "Endgültig löschen", () => { DB = emptyDB(); migrate(); save(true); go(); });
};
$("#file-in").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const obj = JSON.parse(await f.text());
    if (!obj.accounts || !obj.snapshots) throw 0;
    if (DB?.snapshots?.length) await RP.save("Vor dem Import einer Datei");
    const doIt = () => { DB = obj; migrate(); store.set("last-backup", new Date().toISOString()); save(true); toast("Daten importiert"); if (location.hash !== "#uebersicht") location.hash = "#uebersicht"; else go(); refreshQuotes(true); };
    if (!DB.snapshots.length) return doIt();
    openDlg(`<div class="dlg-h"><h2>Datei importieren</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><p class="sub" style="margin:0">Die Datei enthält ${obj.accounts.length} Konten und ${obj.snapshots.length} Bewertungen. Wie soll sie übernommen werden?</p>
        <div class="msg info"><b>Nur Logos und Zuordnungen</b> übernimmt Webseiten, Coin-Zuordnungen und Kategorien der Konten sowie Arbeitgeber und Einkommensquellen. Deine Bewertungen, Positionen, Einträge und Ziele bleiben unverändert.</div></div>
      <div class="dlg-f"><button class="btn danger" type="button" data-all><span>Alles ersetzen</span></button><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" data-meta>Nur Logos und Zuordnungen</button></div></div>`);
    holdButton($("[data-all]", dlg), () => { dlg.close(); doIt(); });
    $("[data-meta]", dlg).onclick = () => {
      let n = 0;
      obj.accounts.forEach(src => {
        const a = accById(src.id); if (!a) return;
        let ch = false;
        ["domain", "cat", "provider"].forEach(f => { if (src[f] != null && a[f] !== src[f]) { a[f] = src[f]; ch = true; } });
        if (JSON.stringify(a.coin || null) !== JSON.stringify(src.coin || null)) { if (src.coin) a.coin = src.coin; else delete a.coin; delete a.coinLogo; ch = true; }
        if (ch) n++;
      });
      const fs = obj.income?.settings;
      if (fs) {
        const ls = DB.income.settings;
        if (fs.employer && !ls.employer) ls.employer = fs.employer;
        Object.entries(fs.sources || {}).forEach(([ty, list]) => (list || []).forEach(nm => rememberSource(ty, nm)));
        Object.entries(fs.sourceDomains || {}).forEach(([k, d]) => { if (!ls.sourceDomains[k]) ls.sourceDomains[k] = d; });
      }
      save(true); dlg.close(); toast(`${n} ${n === 1 ? "Konto" : "Konten"} aktualisiert`); go(); refreshQuotes(true);
    };
  } catch { toast("Die Datei ist kein gültiges Backup"); }
};
const privSwitch = () => `<label class="check" style="margin-top:4px"><input type="checkbox" role="switch" class="sw" id="priv-open" ${store.get("priv-on-open", true) ? "checked" : ""}> Am Handy beim Öffnen und Entsperren Beträge ausblenden</label>`;
function bindPrivSwitch() { const c = $("#priv-open"); if (c) c.onchange = () => { store.set("priv-on-open", c.checked); toast(c.checked ? "Am Handy starten die Beträge ab jetzt ausgeblendet" : "Beträge starten wie zuletzt eingestellt"); }; }
async function drawLockCard() {
  const el = $("#lock-card"); if (!el) return;
  const sup = await Lock.supported(), c = Lock.cfg;
  if (!el.isConnected) return; // the page was redrawn meanwhile – the new card draws itself
  const bioName = /iPhone|iPad/.test(navigator.userAgent) ? "Face ID" : /Mac/.test(navigator.userAgent) ? "Touch ID" : "Windows Hello bzw. Fingerabdruck";
  if (!Lock.on()) {
    el.innerHTML = `<div class="card-h"><h2 class="inl">${I.lockIc}App-Sperre</h2><span class="chip">aus</span></div>
      <div class="card-b" style="display:grid;gap:12px"><p class="sub" style="margin:0">Beim Öffnen fragt Tracky nach ${sup ? bioName : "einer PIN"}${sup ? ", falls das nicht klappt nach einer PIN" : ""}. Praktisch, wenn dein Handy mal entsperrt herumliegt.</p>
        <div class="actions"><button class="btn primary" type="button" id="lock-on">${I.lockIc} Einschalten</button></div>${privSwitch()}
        ${!sup ? `<p class="hint" style="margin:0">${bioName} ist in diesem Browser nicht verfügbar. Auf dem iPhone funktioniert es in der installierten Tracky-App.</p>` : ""}</div>`;
    bindPrivSwitch();
    $("#lock-on").onclick = () => {
      openDlg(`<form id="lf"><div class="dlg-h"><h2>App-Sperre einschalten</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
        <div class="dlg-b">${sup ? `<div class="seg" id="l-mode" role="group" aria-label="Art der Sperre"><button type="button" data-v="pin" aria-pressed="true">Nur PIN</button><button type="button" data-v="bio" aria-pressed="false">${bioName} + PIN</button></div>
          <p class="sub" id="l-info" style="margin:0"></p>` : `<p class="sub" style="margin:0">Leg eine PIN fest.</p>`}
          <div class="row2"><div class="field"><label for="lp1">PIN (4 Ziffern empfohlen)</label><input class="input n" id="lp1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" required></div>
            <div class="field"><label for="lp2">PIN wiederholen</label><input class="input n" id="lp2" type="password" inputmode="numeric" autocomplete="new-password" required></div></div>
          <div class="field"><label for="la">Sperren, wenn Tracky im Hintergrund war für</label><select class="input" id="la"><option value="0">sofort</option><option value="60" selected>1 Minute</option><option value="300">5 Minuten</option><option value="1800">30 Minuten</option></select></div>
          <div id="l-msg"></div></div>
        <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Einschalten</button></div></div></form>`);
      let useBio = false;   // PIN is the default – Face ID (passkey) only on purpose
      const info = () => { const el = $("#l-info", dlg); if (!el) return;
        $$("#l-mode button", dlg).forEach(b => b.setAttribute("aria-pressed", (b.dataset.v === "bio") === useBio));
        el.innerHTML = useBio ? `Websites dürfen ${bioName} nur über einen <b>Passkey</b> nutzen. Nach „Einschalten“ fragt dein Gerät einmal, ob der Passkey <b>„Tracky App-Sperre“</b> gesichert werden soll – einfach bestätigen. Er dient nur zum Entsperren, enthält keine Daten und liegt in der Passwörter-App. Danach reicht beim Öffnen ein Blick; die PIN ist der Ersatz.`
          : "Kein Passkey: Tracky fragt beim Öffnen nur nach deiner PIN."; };
      $$("#l-mode button", dlg).forEach(b => b.onclick = () => { useBio = b.dataset.v === "bio"; info(); });
      info();
      $("#lf", dlg).onsubmit = async e => {
        e.preventDefault();
        const p1 = $("#lp1", dlg).value, p2 = $("#lp2", dlg).value, m = $("#l-msg", dlg);
        if (!/^\d{4,8}$/.test(p1)) { m.innerHTML = '<div class="msg">Die PIN braucht 4 bis 8 Ziffern.</div>'; return; }
        if (p1 !== p2) { m.innerHTML = '<div class="msg">Die PINs stimmen nicht überein.</div>'; return; }
        try { await Lock.enable(p1, +$("#la", dlg).value, useBio); dlg.close(); toast("App-Sperre eingeschaltet"); drawLockCard(); }
        catch (err) { m.innerHTML = `<div class="msg">${esc(err?.name === "NotAllowedError" ? bioName + " wurde abgebrochen. Bitte nochmal versuchen." : "Einschalten nicht möglich: " + (err?.message || err))}</div>`; }
      };
      $("#lp1", dlg).focus();
    };
    return;
  }
  const label = {0: "sofort", 60: "nach 1 Minute", 300: "nach 5 Minuten", 1800: "nach 30 Minuten"}[c.after] || "nach 1 Minute";
  el.innerHTML = `<div class="card-h"><h2 class="inl">${I.lockIc}App-Sperre</h2><span class="chip pos">aktiv</span></div>
    <div class="card-b" style="display:grid;gap:12px"><p class="sub" style="margin:0">${c.credId ? bioName + " und PIN" : "PIN"} · sperrt ${label} im Hintergrund und bei jedem Öffnen.</p>
      ${c.credId ? `<p class="hint" style="margin:0">${bioName} läuft über den Passkey „Tracky App-Sperre“ (Passwörter-App). Den kannst du jederzeit löschen – dann entsperrst du mit der PIN.</p>` : ""}
      <div class="actions"><button class="btn" type="button" id="lock-now">${I.lockIc} Jetzt sperren</button><button class="btn" type="button" id="lock-chpin">PIN ändern</button>${c.credId ? `<button class="btn" type="button" id="lock-pinonly">Nur noch PIN</button>` : sup ? `<button class="btn" type="button" id="lock-addbio">${bioName} hinzufügen</button>` : ""}<button class="btn danger" type="button" id="lock-off">Ausschalten</button></div>${privSwitch()}</div>`;
  bindPrivSwitch();
  $("#lock-now").onclick = () => Lock.show();
  $("#lock-chpin").onclick = () => {
    openDlg(`<form id="cp"><div class="dlg-h"><h2>PIN ändern</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><div class="field"><label for="cp0">Aktuelle PIN</label><input class="input n" id="cp0" type="password" inputmode="numeric" autocomplete="off" required></div>
        <div class="row2"><div class="field"><label for="cp1">Neue PIN (4 Ziffern)</label><input class="input n" id="cp1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" required></div>
          <div class="field"><label for="cp2">Wiederholen</label><input class="input n" id="cp2" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" required></div></div>
        <p class="hint" style="margin:0">Mit genau 4 Ziffern entsperrt Tracky sofort nach der letzten Ziffer – ohne OK.</p><div id="cp-m"></div></div>
      <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
    $("#cp", dlg).onsubmit = async e => {
      e.preventDefault(); const cf = Lock.cfg, m = $("#cp-m", dlg), p1 = $("#cp1", dlg).value, p2 = $("#cp2", dlg).value;
      if (await Lock.pinHash($("#cp0", dlg).value, cf.salt) !== cf.pinHash) { m.innerHTML = '<div class="msg">Die aktuelle PIN stimmt nicht.</div>'; return; }
      if (!/^\d{4,8}$/.test(p1)) { m.innerHTML = '<div class="msg">Bitte 4 bis 8 Ziffern.</div>'; return; }
      if (p1 !== p2) { m.innerHTML = '<div class="msg">Die neuen PINs stimmen nicht überein.</div>'; return; }
      cf.salt = b64(crypto.getRandomValues(new Uint8Array(16))); cf.pinHash = await Lock.pinHash(p1, cf.salt); cf.pinLen = p1.length; Lock.cfg = cf;
      dlg.close(); toast("PIN geändert"); drawLockCard();
    };
    $("#cp0", dlg).focus();
  };
  const pb = $("#lock-pinonly"); if (pb) pb.onclick = () => { const cf = Lock.cfg; cf.credId = null; Lock.cfg = cf; toast("Entsperren nur noch mit PIN. Den Passkey kannst du in der Passwörter-App löschen."); drawLockCard(); };
  const ab = $("#lock-addbio"); if (ab) ab.onclick = async () => { try { const id = await Lock.createPasskey(); const cf = Lock.cfg; cf.credId = id; Lock.cfg = cf; toast(bioName + " hinzugefügt"); drawLockCard(); } catch (err) { toast(err?.name === "NotAllowedError" ? "Abgebrochen" : "Nicht möglich: " + (err?.message || err)); } };
  $("#lock-off").onclick = () => {
    openDlg(`<form id="lo"><div class="dlg-h"><h2>App-Sperre ausschalten</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><div class="field"><label for="lo-p">PIN zur Bestätigung</label><input class="input n" id="lo-p" type="password" inputmode="numeric" autocomplete="off" required></div><div id="lo-m"></div></div>
      <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn danger" type="submit">Ausschalten</button></div></div></form>`);
    $("#lo", dlg).onsubmit = async e => { e.preventDefault(); const cf = Lock.cfg; if (await Lock.pinHash($("#lo-p", dlg).value, cf.salt) !== cf.pinHash) { $("#lo-m", dlg).innerHTML = '<div class="msg">Falsche PIN.</div>'; return; } Lock.disable(); dlg.close(); toast("App-Sperre ausgeschaltet"); drawLockCard(); };
    $("#lo-p", dlg).focus();
  };
}
function drawSyncCard() {
  const el = $("#sync-card"); if (!el) return;
  if (MODE === "server") { el.innerHTML = `<div class="card-h"><h2>Sync zwischen Geräten</h2></div><div class="card-b"><p class="sub" style="margin:0">Im lokalen Server-Modus liegen die Daten in data.json. Der Sync ist für die Web-App gedacht.</p></div>`; return; }
  if (!Sync.on()) {
    el.innerHTML = `<div class="card-h"><h2>Sync zwischen Geräten</h2><span class="chip">aus</span></div>
      <div class="card-b" style="display:grid;gap:12px">
        <p class="sub" style="margin:0">Damit Laptop und iPhone dieselben Daten haben, speichert Tracky eine <b>verschlüsselte</b> Kopie in einem privaten Gist deines GitHub-Kontos. Verschlüsselt wird auf deinem Gerät mit einem Passwort, das nur du kennst. GitHub sieht nur Zeichensalat.</p>
        <div class="actions"><button class="btn primary" type="button" id="sync-new">Einrichten</button><button class="btn" type="button" id="sync-join">Verbinden</button></div>
        <p class="hint" style="margin:0">Einrichten machst du einmal auf dem Gerät mit deinen Daten (Laptop). Auf dem iPhone wählst du danach „Verbinden“, und zwar in der installierten Tracky-App, nicht in Safari: Beide haben getrennte Speicher.</p>
      </div>`;
    $("#sync-new").onclick = syncSetupDialog; $("#sync-join").onclick = syncJoinDialog;
    return;
  }
  el.innerHTML = `<div class="card-h"><h2>Sync zwischen Geräten</h2><span class="chip pos">aktiv</span></div>
    <div class="card-b" style="display:grid;gap:12px">
      <p class="sub" style="margin:0" id="sync-state"></p>
      <div class="actions"><button class="btn" type="button" id="sync-now">${I.refresh} Jetzt synchronisieren</button><button class="btn primary" type="button" id="sync-pair">Weiteres Gerät verbinden</button><button class="btn" type="button" id="sync-tok">Token ersetzen</button><button class="btn danger" type="button" id="sync-off">Auf diesem Gerät beenden</button></div>
    </div>`;
  Sync.state.dirty ? Sync.status("", "Änderungen werden synchronisiert …") : Sync.showOk();
  $("#sync-now").onclick = () => { Sync.status("", "Wird synchronisiert …"); Sync.state.dirty ? Sync.push() : Sync.pull(); };
  $("#sync-pair").onclick = syncPairDialog;
  $("#sync-tok").onclick = () => {
    openDlg(`<form id="tf"><div class="dlg-h"><h2>Token ersetzen</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b"><ol class="steps"><li>Bei GitHub unter <a class="link" href="https://github.com/settings/tokens" target="_blank" rel="noopener">Settings → Personal access tokens</a> den alten Token „Tracky Sync“ löschen (Delete).</li>
        <li><a class="link" href="${TOKEN_URL}" target="_blank" rel="noopener">Neuen Token erstellen</a> (Häkchen bei gist ist gesetzt) und hier einfügen.</li><li>Danach jedes andere Gerät mit dem neuen Verbindungscode neu verbinden.</li></ol>
        <div class="field"><label for="t-t">Neuer GitHub-Token</label><input class="input mono" id="t-t" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ghp_…" required></div><div id="t-msg"></div></div>
      <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
    $("#tf", dlg).onsubmit = async e => {
      e.preventDefault(); const t = $("#t-t", dlg).value.replace(/\s+/g, ""), msg = $("#t-msg", dlg);
      msg.innerHTML = '<div class="msg info">Wird geprüft …</div>';
      try { await Sync.readGist(Sync.state.gistId, t); Sync.state.token = t; Sync.persist(); dlg.close(); toast("Neuer Token gespeichert"); drawSyncCard(); setTimeout(syncPairDialog, 300); }
      catch (err) { msg.innerHTML = `<div class="msg">${esc(err.message)}</div>`; }
    };
    $("#t-t", dlg).focus();
  };
  $("#sync-off").onclick = () => confirmDialog("Sync auf diesem Gerät beenden?", "Deine Daten bleiben auf diesem Gerät und in der verschlüsselten Kopie erhalten. Dieses Gerät synchronisiert nur nicht mehr.", "Beenden", () => { Sync.disconnect(); drawSyncCard(); toast("Sync beendet"); });
}
const TOKEN_URL = "https://github.com/settings/tokens/new?scopes=gist&description=Tracky%20Sync";
function syncSetupDialog() {
  openDlg(`<form id="sf"><div class="dlg-h"><h2>Sync einrichten</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <ol class="steps"><li><a class="link" href="${TOKEN_URL}" target="_blank" rel="noopener">Token bei GitHub erstellen</a>. Das Häkchen bei <b>gist</b> ist schon gesetzt. Bei „Expiration“ am besten „No expiration“ wählen, dann unten auf „Generate token“ klicken.</li>
        <li>Den Token (beginnt mit <span class="mono">ghp_</span>) hier einfügen.</li><li>Ein Passwort für die Verschlüsselung festlegen und gut merken. Ohne Passwort kommt niemand an die Daten, auch du nicht.</li></ol>
      <div class="field"><label for="s-t">GitHub-Token</label><input class="input mono" id="s-t" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ghp_…" required></div>
      <div class="row2"><div class="field"><label for="s-p">Sync-Passwort</label><input class="input" id="s-p" type="password" autocomplete="new-password" minlength="8" required></div>
        <div class="field"><label for="s-p2">Passwort wiederholen</label><input class="input" id="s-p2" type="password" autocomplete="new-password" required></div></div>
      <div id="s-msg"></div>
    </div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Einrichten</button></div></div></form>`);
  $("#sf", dlg).onsubmit = async e => {
    e.preventDefault();
    const t = $("#s-t", dlg).value.trim(), p1 = $("#s-p", dlg).value, p2 = $("#s-p2", dlg).value, msg = $("#s-msg", dlg);
    if (p1.length < 8) { msg.innerHTML = '<div class="msg">Das Passwort braucht mindestens 8 Zeichen.</div>'; return; }
    if (p1 !== p2) { msg.innerHTML = '<div class="msg">Die Passwörter stimmen nicht überein.</div>'; return; }
    msg.innerHTML = '<div class="msg info">Wird eingerichtet …</div>';
    try { await Sync.create(t, p1); dlg.close(); celebrate("Sync eingerichtet", "Deine Daten sind verschlüsselt gesichert", false, "confetti", "sync"); go(); setTimeout(syncPairDialog, 2200); }
    catch (err) { msg.innerHTML = `<div class="msg">${esc(err.message || "Einrichten fehlgeschlagen.")}</div>`; }
  };
  $("#s-t", dlg).focus();
}
async function syncPairDialog() {
  const code = Sync.pairCode();
  openDlg(`<div class="dlg-h"><h2>Weiteres Gerät verbinden</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <ol class="steps"><li>Auf dem iPhone Tracky öffnen und zum Home-Bildschirm hinzufügen (Teilen → „Zum Home-Bildschirm“). Dann die <b>App</b> öffnen.</li>
        <li>In der App: <b>Daten &amp; Einstellungen → Verbinden → Mit Kamera scannen</b> und diesen QR-Code scannen. Nicht mit der Kamera-App, die kann mit dem Code nichts anfangen.</li>
        <li>Dein Sync-Passwort eingeben, fertig. Alternativ den Code unten kopieren, per AirDrop schicken und einfügen.</li></ol>
      <div style="display:grid;justify-items:center;gap:10px"><div id="qr" style="background:#fff;padding:12px;border-radius:var(--r-m);width:244px;height:244px"></div></div>
      <div class="field"><label for="pc">Verbindungscode</label><div style="display:flex;gap:8px"><input class="input mono" id="pc" readonly value="${esc(code)}"><button class="btn" type="button" id="pc-copy">Kopieren</button></div>
        <span class="hint">Der Code enthält den Zugang zum Speicher (GitHub-Token), aber nicht dein Passwort. Teile ihn mit niemandem und poste ihn nirgends.</span></div>
      <p class="hint" style="margin:0">Für die Eingabe von Hand: Gist-ID <span class="mono">${esc(Sync.state.gistId)}</span> plus dein Token.</p>
    </div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
  $("#pc-copy", dlg).onclick = e => copyText(code, e.currentTarget);
  try {
    await new Promise((res, rej) => { if (window.QRCode) return res(); const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
    new QRCode($("#qr", dlg), {text: code, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.L});
  } catch { $("#qr", dlg).outerHTML = '<p class="hint">QR-Code gerade nicht verfügbar. Nutze den Code darunter.</p>'; }
}
/** Reads a QR code with the device camera. onCode(text) returns true to stop. Returns a stop function. */
async function scanQR(video, box, onCode) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Dieses Gerät erlaubt hier keinen Kamerazugriff. Bitte den Code kopieren und einfügen.");
  if (!window.jsQR) await new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"; sc.onload = res; sc.onerror = () => rej(new Error("Der Scanner konnte nicht geladen werden. Besteht eine Internetverbindung?")); document.head.append(sc); });
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}, width: {ideal: 1280}, height: {ideal: 720}}, audio: false}); }
  catch (e) { throw new Error(e?.name === "NotAllowedError" ? "Kamerazugriff wurde abgelehnt. Erlaube ihn in den iPhone-Einstellungen oder füge den Code per Kopieren ein." : "Die Kamera konnte nicht gestartet werden."); }
  video.srcObject = stream; box.hidden = false; await video.play().catch(() => {});
  const cv = document.createElement("canvas"), g = cv.getContext("2d", {willReadFrequently: true});
  let live = true;
  const stop = () => { if (!live) return; live = false; stream.getTracks().forEach(t => t.stop()); video.srcObject = null; box.hidden = true; };
  const tick = () => {
    if (!live) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const w = Math.min(960, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth);
      cv.width = w; cv.height = h; g.drawImage(video, 0, 0, w, h);
      const res = window.jsQR(g.getImageData(0, 0, w, h).data, w, h, {inversionAttempts: "dontInvert"});
      if (res?.data && onCode(res.data)) { stop(); navigator.vibrate?.(30); return; }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return stop;
}
function syncJoinDialog() {
  openDlg(`<form id="jf"><div class="dlg-h"><h2>Mit anderem Gerät verbinden</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <p class="sub" style="margin:0">Den Verbindungscode findest du auf dem anderen Gerät unter <b>Daten &amp; Einstellungen → Weiteres Gerät verbinden</b>.</p>
      <button class="btn primary" type="button" id="j-scan" style="justify-self:start">${I.camera} Mit Kamera scannen</button>
      <div class="scan" id="j-scanbox" hidden><video id="j-video" playsinline muted autoplay></video><div class="scan-frame"></div><button class="btn sm" type="button" id="j-scanstop" style="position:absolute;right:10px;bottom:10px">Abbrechen</button></div>
      <div class="field"><label for="j-c">Verbindungscode</label><textarea class="input mono" id="j-c" rows="3" style="min-height:84px" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="TRACKY1:…"></textarea>
        <button type="button" class="link-btn" id="j-man" style="justify-self:start">Code klappt nicht? Gist-ID und Token einzeln eingeben</button></div>
      <div class="row2" id="j-manual" hidden><div class="field"><label for="j-g">Gist-ID</label><input class="input mono" id="j-g" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
        <div class="field"><label for="j-t">GitHub-Token</label><input class="input mono" id="j-t" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ghp_…"></div></div>
      <div class="field"><label for="j-p">Sync-Passwort</label><input class="input" id="j-p" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required></div>
      <div id="j-msg"></div>
    </div>
    <div class="dlg-f"><span></span><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Verbinden</button></div></div></form>`);
  $("#jf", dlg).onsubmit = async e => {
    e.preventDefault();
    const msg = $("#j-msg", dlg);
    msg.innerHTML = '<div class="msg info">Wird verbunden …</div>';
    try {
      const manual = !$("#j-manual", dlg).hidden && $("#j-g", dlg).value.trim();
      const o = manual ? {g: $("#j-g", dlg).value.replace(/\s+/g, "").replace(/^.*gist\.github\.com\/(?:[^/]+\/)?/, ""), t: $("#j-t", dlg).value.replace(/\s+/g, "")} : Sync.parseCode($("#j-c", dlg).value);
      const {data, file} = await Sync.connect(o.t, o.g, $("#j-p", dlg).value);
      const localHas = DB.snapshots.length || DB.income.entries.length || DB.income.orders.length;
      const takeRemote = () => { dlg.close(); Sync.apply(data, Sync.state.lastRemote, file.h); celebrate("Geräte verbunden", `Daten von ${file.device || "anderem Gerät"} übernommen`, false, "confetti", "sync"); };
      if (!localHas) return takeRemote();
      openDlg(`<div class="dlg-h"><h2>Welche Daten sollen gelten?</h2></div><div class="dlg-b"><p class="sub" style="margin:0">Auf diesem Gerät gibt es schon Daten. Normalerweise übernimmst du die Daten vom anderen Gerät.</p>
        <div class="struct"><div class="r"><span>Dieses Gerät</span><span class="num">${DB.snapshots.length} Bewertungen · ${DB.income.entries.length + DB.income.orders.length} Einkommenseinträge</span></div>
        <div class="r"><span>${esc(file.device || "Anderes Gerät")}</span><span class="num">${data.snapshots?.length || 0} Bewertungen · ${(data.income?.entries?.length || 0) + (data.income?.orders?.length || 0)} Einkommenseinträge</span></div></div></div>
        <div class="dlg-f"><button class="btn" type="button" data-local>Daten dieses Geräts hochladen</button><div class="r"><button class="btn primary" type="button" data-remote>Daten vom anderen Gerät übernehmen</button></div></div>`);
      $("[data-remote]", dlg).onclick = takeRemote;
      $("[data-local]", dlg).onclick = () => { dlg.close(); Sync.push(true); toast("Verbunden · Daten dieses Geräts werden hochgeladen"); go(); };
    } catch (err) { msg.innerHTML = `<div class="msg">${esc(err.message || "Verbinden fehlgeschlagen.")}</div>`; }
  };
  $("#j-man", dlg).onclick = () => { $("#j-manual", dlg).hidden = false; $("#j-g", dlg).focus(); };
  let stopScan = null;
  $("#j-scan", dlg).onclick = async () => {
    const msg = $("#j-msg", dlg);
    try {
      stopScan = await scanQR($("#j-video", dlg), $("#j-scanbox", dlg), text => {
        if (!/TRACKY1/i.test(text)) { msg.innerHTML = '<div class="msg">Das ist kein Tracky-Code. Scanne den Code aus „Weiteres Gerät verbinden“ am Laptop.</div>'; return false; }
        $("#j-c", dlg).value = text.trim(); msg.innerHTML = '<div class="msg info">Code erkannt. Jetzt dein Sync-Passwort eingeben.</div>';
        $("#j-p", dlg).focus(); return true;
      });
    } catch (err) { msg.innerHTML = `<div class="msg">${esc(err.message)}</div>`; }
  };
  $("#j-scanstop", dlg).onclick = () => stopScan?.();
  dlg.addEventListener("close", () => stopScan?.(), {once: true});
  $("#j-c", dlg).focus();
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const a = Object.assign(document.createElement("a"), {href: url, download: name}); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ================= Dialogs ================= */
const dlg = $("#dlg");
/* Closing plays a short animation; opening something new meanwhile simply takes over the open dialog. */
const dlgCloseNow = HTMLDialogElement.prototype.close;
let dlgCloseT = null;
dlg.close = function (...a) {
  if (!dlg.open || dlgCloseT) return;
  if (reduced()) return dlgCloseNow.apply(dlg, a);
  const end = () => { dlg.classList.add("closing"); dlgCloseT = setTimeout(() => { dlgCloseT = null; dlg.classList.remove("closing", "saved", "grow"); dlg.style.transform = ""; dlgCloseNow.apply(dlg, a); }, 190); };
  // saved: the button you pressed closes into a circle with a tick, then the dialog leaves
  const p = lastPrimary; lastPrimary = null;
  if (!p || performance.now() - p.t > 700 || !p.b.isConnected || p.b._why) return end();
  const b = p.b, h = b.offsetHeight, w = b.offsetWidth; dlg.classList.add("saved");
  b.innerHTML = CK; b.classList.add("circle"); b.animate([{width: w + "px"}, {width: h + "px"}], {duration: 170, easing: "cubic-bezier(.3,0,.2,1)"}); b.style.width = h + "px";
  dlgCloseT = setTimeout(end, 320);
};
dlg.closeNow = () => { clearTimeout(dlgCloseT); dlgCloseT = null; dlg.classList.remove("closing", "saved", "grow"); dlg.style.transform = ""; if (dlg.open) dlgCloseNow.call(dlg); };
/* on its way out: a second tap or Enter must not save twice */
["click", "submit", "keydown"].forEach(t => dlg.addEventListener(t, e => { if (dlg.classList.contains("saved") && (t !== "keydown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); } }, true));
dlg.addEventListener("cancel", e => { e.preventDefault(); lastPrimary = null; dlg.close(); });
function openDlg(html, wide) {
  if (dlgCloseT) { clearTimeout(dlgCloseT); dlgCloseT = null; }
  const p = !dlg.open && !reduced() && press && performance.now() - press.t < 900 && press.r.width ? press : null, grow = p || (dlg.open && dlg.classList.contains("grow")); press = null; lastPrimary = null;
  dlg.className = [wide && "wide", grow && "grow"].filter(Boolean).join(" "); dlg.innerHTML = html; dlg.style.transform = "";
  if (!dlg.open) { dlg.showModal(); if (p) growFrom(p); if (document.activeElement?.matches?.("[data-x]")) dlg.focus({preventScroll: true}); }
  $$("[data-x]", dlg).forEach(b => b.onclick = () => dlg.close());
  const head = $(".dlg-h", dlg);
  if (head && window.matchMedia("(max-width: 760px)").matches) {
    let y0 = null, dy = 0;
    head.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; dy = 0; dlg.style.transition = "none"; }, {passive: true});
    head.addEventListener("touchmove", e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); dlg.style.transform = `translateY(${dy}px)`; }, {passive: true});
    head.addEventListener("touchend", () => { dlg.style.transition = "transform .18s ease-out"; if (dy > 90) { dlg.style.transform = "translateY(100%)"; setTimeout(() => dlg.close(), 160); } else dlg.style.transform = ""; y0 = null; });
  }
}
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
/** Removes a platform category at once – archived when it has history (valuations stay complete), otherwise deleted. Undo restores it. */
function removeArea(a, after, onUndo = () => go(true)) {
  const used = DB.snapshots.some(s => s.values[a.id] != null), name = `${catLabel(a.cat)} bei ${a.provider || a.name}`;
  if (used) {
    a.archived = true; save(true); after();
    toast(`${name} archiviert – Verlauf bleibt erhalten`, {undo: () => { a.archived = false; save(true); onUndo(); toast("Wiederhergestellt"); }});
  } else { const i = DB.accounts.indexOf(a); DB.accounts.splice(i, 1); save(true); after();
    toast(`${name} entfernt`, {undo: () => { DB.accounts.splice(Math.min(i, DB.accounts.length), 0, a); save(true); onUndo(); toast("Wiederhergestellt"); }}); }
}
function confirmDialog(title, text, cta, onOk, danger = true) {
  openDlg(`<div class="dlg-h"><h2>${esc(title)}</h2></div><div class="dlg-b"><p style="margin:0" class="sub">${esc(text)}</p></div>
    <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn ${danger ? "danger" : "primary"}" type="button" data-ok><span>${esc(cta)}</span></button></div></div>`);
  const ok = $("[data-ok]", dlg), run = () => { dlg.close(); onOk(); };
  if (danger) holdButton(ok, run); else ok.onclick = run;
}
const cleanDomain = v => String(v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
const catOptions = sel => DB.categories.map(c => `<option value="${c.key}" ${c.key === sel ? "selected" : ""}>${esc(c.label)}</option>`).join("");
const slugId = (cat, name) => (cat + "-" + name).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) + "-" + uid().slice(0, 4);

function accountDialog(acc, done) {
  const isNew = !acc;
  const a = acc ? {...acc} : {name: "", provider: "", cat: DB.categories[0]?.key, holdings: [], archived: false};
  const used = acc && DB.snapshots.some(s => s.values[acc.id] != null);
  openDlg(`<form id="af"><div class="dlg-h"><h2>${isNew ? "Plattform hinzufügen" : "Bearbeiten"}</h2><button class="btn ghost sm" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="row2"><div class="field"><label for="a-name">Name</label><input class="input" id="a-name" required value="${esc(a.name)}" placeholder="z. B. Flatex Depot"></div>
      <div class="field"><label for="a-prov">Anbieter</label><input class="input" id="a-prov" value="${esc(a.provider || "")}" placeholder="z. B. Flatex" list="prov-list"><datalist id="prov-list">${[...new Set(DB.accounts.map(x => x.provider).filter(Boolean))].sort().map(p => `<option value="${esc(p)}">`).join("")}</datalist></div></div>
      <div class="row2"><div class="field"><label for="a-cat">Kategorie</label><select class="input" id="a-cat">${catOptions(a.cat)}</select></div>
      <div class="field"><label for="a-dom">Webseite (für das Logo)</label><div class="with-logo"><span id="a-logo">${accLogo(a)}</span><input class="input" id="a-dom" value="${esc(a.domain || "")}" placeholder="${esc(guessDomain(a.provider || a.name) || "z. B. flatex.at")}" spellcheck="false" autocomplete="off"></div></div></div>
      ${!isNew ? `<div class="msg info">${isLive(acc) ? `Dieses Konto wird aus ${acc.holdings.length} Position${acc.holdings.length > 1 ? "en" : ""} live bewertet. Positionen änderst du unter <a class="link" href="#konten">Vermögen</a>.` : `Dieses Konto bewertest du von Hand. <button class="btn sm" type="button" id="a-live" style="margin-left:6px">${I.refresh} Live bewerten</button>`}</div>
        <label class="check"><input type="checkbox" role="switch" class="sw" id="a-arch" ${a.archived ? "checked" : ""}> Archiviert (Konto existiert nicht mehr, bleibt im Verlauf erhalten)</label>` : ""}
    </div>
    <div class="dlg-f">${!isNew && !used ? '<button class="btn danger" type="button" data-del>Löschen</button>' : ""}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  $$("a[href='#konten']", dlg).forEach(l => l.onclick = () => dlg.close());
  $("#a-live", dlg)?.addEventListener("click", () => {
    const t = acc.coin?.wallet ? "wallet" : {krypto: "crypto", edelmetalle: "metal"}[acc.cat] || "stock";
    const preset = acc.coin?.wallet ? {type: "wallet", chain: acc.coin.wallet} : acc.coin ? {type: "crypto", symbol: acc.coin.id, name: acc.coin.name, src: acc.coin.src || "", autoQty: true} : {type: t, autoQty: true};
    holdingDialog(acc, null, done, preset);
  });
  const prevLogo = () => { $("#a-logo", dlg).innerHTML = accLogo({...a, name: $("#a-name", dlg).value, provider: $("#a-prov", dlg).value, cat: $("#a-cat", dlg).value, domain: cleanDomain($("#a-dom", dlg).value)}); $("#a-dom", dlg).placeholder = guessDomain($("#a-prov", dlg).value || $("#a-name", dlg).value) || "z. B. flatex.at"; };
  ["#a-name", "#a-prov", "#a-dom"].forEach(sel => $(sel, dlg).addEventListener("input", debounce(prevLogo, 300))); $("#a-cat", dlg).onchange = prevLogo;
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(DB.accounts, acc, "Konto gelöscht", done); done(); });
  $("#af", dlg).onsubmit = e => {
    e.preventDefault();
    a.name = $("#a-name", dlg).value.trim(); if (!a.name) return;
    a.provider = $("#a-prov", dlg).value.trim() || a.name; a.cat = $("#a-cat", dlg).value; a.domain = cleanDomain($("#a-dom", dlg).value); a.archived = $("#a-arch", dlg)?.checked || false;
    if (isNew) { a.id = slugId(a.cat, a.name); DB.accounts.push(a); } else Object.assign(acc, a);
    save(true); dlg.close(); toast(isNew ? "Konto angelegt" : "Konto gespeichert"); setLiveStatus(); done(isNew ? a : acc);
  };
  $("#a-name", dlg).focus();
}

/** Add or edit one live position (share/ETF, crypto, precious metal, wallet). */
/** Account page: one platform/provider with all its areas (one account per category) and their assets.
    Assets are added per category and land in the matching area; missing areas are created. */
const AUTO_TYPE = {wertpapiere: "stock", krypto: "crypto", edelmetalle: "metal"};
function platformDialog(key, done = () => go(true), focusId) {
  const p = platByKey(key); if (!p) return;
  dlg.onclose = null;
  const L = latest(), back = () => platformDialog(key, done, focusId);
  const accs = p.accs.filter(a => !a.archived || a.id === focusId).sort((x, y) => catIdx(x.cat) - catIdx(y.cat));
  const valOf = a => accLive(a)?.value ?? L?.values[a.id] ?? 0;
  const tot = accs.reduce((t, a) => t + valOf(a), 0);
  const unit = h => h.type === "metal" ? " oz" : h.type === "stock" ? " Stk." : "";
  const sub = h => h.type === "cash" ? (cashTxt(h) || (h.neg ? "Schuld" : "Betrag")) : `${qtyTxt(hVal(h).qty)}${unit(h)}`;
  const title = accs.length === 1 && accs[0].name !== p.name ? accs[0].name : p.name;
  const secSt = store.get("sec-open", {});
  const secOpen = a => !!a.holdings.length && (secSt[a.id] ?? (a.id === focusId || a.holdings.length <= 6));
  openDlg(`<div class="dlg-h"><h2 class="inl" style="gap:10px;min-width:0">${platLogo(p)}<span style="overflow:hidden;text-overflow:ellipsis">${esc(title)}</span></h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b" style="display:grid;gap:14px">
      <div class="split"><span class="muted">${accs.length} Kategorie${accs.length === 1 ? "" : "n"} · ${accs.reduce((t, a) => t + a.holdings.length, 0)} Positionen</span><b class="num" style="font-size:20px">${eur(tot)}</b></div>
      <div><button class="btn sm" type="button" id="pl-addtog" aria-expanded="${!(accs.reduce((t, a) => t + a.holdings.length, 0))}" style="width:100%">${I.plus} Position</button>
        <div class="fold ${accs.reduce((t, a) => t + a.holdings.length, 0) ? "" : "open"}" id="pl-addfold"><div><div class="plat-cats" style="margin-top:10px">${DB.categories.map(c => `<button class="plat-cat" type="button" data-pcat="${esc(c.key)}">${catChip(c.key, "sm")}<span>${esc(c.label)}</span></button>`).join("")}</div>
        <p class="hint" style="margin:6px 0 2px">Aktien, Krypto und Edelmetalle suchst du mit Live-Kurs; bei allen anderen trägst du einen Betrag ein. Jede Position landet in der passenden Kategorie, fehlende Kategorien legt Tracky an.</p></div></div></div>
      ${accs.map(a => `<div class="plat-sec" data-sec="${a.id}">
        <div class="plat-h"><button class="sec-tog" type="button" data-stog="${a.id}" aria-expanded="${secOpen(a)}" ${a.holdings.length ? "" : 'tabindex="-1" style="cursor:default"'}>${a.holdings.length ? I.chev : ""}${catChip(a.cat, "sm")}<b>${esc(catLabel(a.cat))}</b>${a.name !== title ? `<span class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name)}</span>` : ""}${a.archived ? '<span class="chip">archiviert</span>' : ""}${a.holdings.length ? `<span class="muted" style="font-weight:500;font-size:12.5px;white-space:nowrap">${a.holdings.length}</span>` : ""}</button>
          <span class="inl" style="gap:6px"><span class="seg mini" role="group" aria-label="Wie erfassen?" style="margin:0"><button type="button" data-pm="${a.id}" data-m="amount" aria-pressed="${!isLive(a) && !LIVE_PENDING.has(a.id)}">Betrag</button><button type="button" data-pm="${a.id}" data-m="live" aria-pressed="${isLive(a) || LIVE_PENDING.has(a.id)}">Live</button></span><b class="num">${LIVE_PENDING.has(a.id) && !a.holdings.length ? "–" : eur(valOf(a))}</b><button class="btn ghost sm icon" type="button" data-pedit="${a.id}" aria-label="${esc(a.name)} bearbeiten" title="Bearbeiten">${I.pencil}</button>${a.archived ? "" : `<button class="btn ghost sm icon v-rm" type="button" data-pdel="${a.id}" style="margin:0" aria-label="${esc(catLabel(a.cat))} entfernen" title="Bereich entfernen">${I.trash}</button>`}</span></div>
        <div class="fold ${secOpen(a) ? "open" : ""}" data-sfold="${a.id}"><div>${a.holdings.filter(h => h.qty || h.type === "wallet" || h.type === "cash" || !(isLive(a) && AUTO_TYPE[a.cat])).map(h => `<div class="plat-row" data-ph="${h.id}" data-pa="${a.id}" role="button" tabindex="0"><span class="nm with-logo">${holdingLogo(h)}<span><b>${esc(h.name || h.symbol)}</b><small class="num">${sub(h)}</small></span></span><span class="num">${hVal(h).value != null ? eur(hVal(h).value) : "–"}</span></div>`).join("")}</div></div>
        ${LIVE_PENDING.has(a.id) && !a.holdings.length ? `<div style="margin:0 -20px 8px">${posEditor(a, L?.values[a.id] || 0)}</div>`
          : a.manual && a.holdings.length ? `<p class="hint" style="margin:0 0 8px">Händisch gepflegt – diese Positionen zählen nicht. Umstellen mit „Betrag / Live“.</p>`
          : a.holdings.length ? "" : `<p class="hint" style="margin:0 0 8px">Betrag – den Wert trägst du bei der Bewertung ein. Mit „Live“ erfasst du stattdessen einzelne Positionen.</p>`}
        ${isLive(a) && AUTO_TYPE[a.cat] && a.holdings.every(h => TYPE_CAT[h.type] === a.cat || h.type === "wallet") ? posEditor(a, 0, true) : LIVE_PENDING.has(a.id) && !a.holdings.length ? "" : `<button class="btn ghost sm" type="button" data-pcat="${esc(a.cat)}" style="margin:2px 0 6px -8px">${I.plus} ${esc(catLabel(a.cat))} hinzufügen</button>`}
      </div>`).join("")}
    </div>
    <div class="dlg-f"><button class="btn" type="button" id="pl-imp">${I.paste} Depot einfügen</button><div class="r"><button class="btn primary" type="button" data-x>Fertig</button></div></div>`);
  $("#pl-imp", dlg).onclick = () => importDepotDialog(() => { done(); setTimeout(back, 30); }, (accs.find(a => a.id === focusId && ["wertpapiere", "edelmetalle"].includes(a.cat)) || accs.find(a => a.cat === "wertpapiere"))?.id);
  $$("[data-pdel]", dlg).forEach(b => b.onclick = () => {
    const a = accById(b.dataset.pdel);
    removeArea(a, () => { done(); if (platByKey(key)?.accs.some(x => !x.archived)) platformDialog(key, done); else dlg.close(); }, () => { done(); if (dlg.open) platformDialog(key, done); });
  });
  const reDone = debounce(done, 400);
  accs.forEach(a => bindPosEditor(dlg, a, {prevAmt: L?.values[a.id] || 0, onValue: reDone, redraw: () => { done(); back(); }}));
  $$("[data-pm]", dlg).forEach(b => b.onclick = () => {
    const a = accById(b.dataset.pm), live = b.dataset.m === "live";
    if (live === (isLive(a) || LIVE_PENDING.has(a.id))) return;
    if (!live) { LIVE_PENDING.delete(a.id); a.manual = true; save(true); done(); back(); return; }
    delete a.manual; save(true); done();
    if (a.holdings.length) { refreshQuotes(true); back(); }
    else if (AUTO_TYPE[a.cat]) { LIVE_PENDING.add(a.id); back(); setTimeout(() => $(`[data-ih="${a.id}"] [data-ihs]`, dlg)?.focus(), 60); }
    else cashDialog(a, null, done, {back});
  });
  $("#pl-addtog", dlg).onclick = e => { const f = $("#pl-addfold", dlg), o = !f.classList.contains("open"); f.classList.toggle("open", o); e.currentTarget.setAttribute("aria-expanded", o); };
  $$("[data-stog]", dlg).forEach(b => b.onclick = () => {
    const id = b.dataset.stog, a = accById(id); if (!a?.holdings.length) return;
    const o = !secOpen(a); secSt[id] = o; store.set("sec-open", secSt);
    b.setAttribute("aria-expanded", o); $(`[data-sfold="${id}"]`, dlg).classList.toggle("open", o);
  });
  $$("[data-pcat]", dlg).forEach(b => b.onclick = () => {
    const cat = b.dataset.pcat, type = AUTO_TYPE[cat];
    if (type) holdingDialog(null, null, done, {type, platform: key, back});
    else cashDialog(null, null, done, {platform: key, cat, back});
  });
  $$("[data-ph]", dlg).forEach(r => { const f = () => { const a = accById(r.dataset.pa); holdingDialog(a, a.holdings.find(h => h.id === r.dataset.ph), done, {back}); }; r.onclick = f; r.onkeydown = e => { if (e.key === "Enter") f(); };
    swipeRow(r, () => { const a = accById(r.dataset.pa), h = a.holdings.find(x => x.id === r.dataset.ph); removeWithUndo(a.holdings, h, `${h.name || h.symbol || "Position"} entfernt`, () => { done(); if (dlg.open) back(); }); done(); back(); });
  });
  $$("[data-pedit]", dlg).forEach(b => b.onclick = () => { accountDialog(accById(b.dataset.pedit), () => { done(); }); dlg.onclose = () => { dlg.onclose = null; setTimeout(back, 30); }; });
  if (focusId && accs.length > 1) { const el = $(`[data-sec="${focusId}"]`, dlg); if (el) { el.classList.add("focus"); el.scrollIntoView({block: "nearest"}); } }
}
const CASH_HINT = {liquiditaet: "z. B. Verrechnungskonto, Tagesgeld, USD-Guthaben", bargeld: "z. B. Geldbörse, Tresor", guthaben: "z. B. Gutschein, Cashback", sachwerte: "z. B. Uhr, Auto, Sammlung", kredite: "z. B. Kreditkarte, Ratenkredit"};
/** An asset without a market price: a name and an amount in euros (debts in "Kreditkarten & Kredite" count negative). */
function cashDialog(acc, h, done, preset = {}) {
  const isNew = !h, plat = preset.platform ? platByKey(preset.platform) : null;
  const cat = acc?.cat || preset.cat, neg = cat === "kredite";
  let chain = false;
  openDlg(`<form id="cf"><div class="dlg-h"><h2>${isNew ? esc(catLabel(cat)) + (plat ? " · " + esc(plat.name) : "") : "Position bearbeiten"}</h2><button class="btn ghost sm icon" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <div class="field"><label for="c-n">Bezeichnung</label><input class="input" id="c-n" value="${esc(h?.name || "")}" placeholder="${esc(CASH_HINT[cat] || "z. B. Guthaben")}" autocomplete="off"></div>
      <div class="field"><label for="c-a">${neg ? "Offener Betrag" : "Betrag"}</label><div style="display:flex;gap:8px"><input class="input n" id="c-a" inputmode="decimal" value="${h ? fmtN.format(h.qty) : ""}" placeholder="0,00" autocomplete="off" style="flex:1"><select class="input" id="c-ccy" aria-label="Währung" style="width:96px">${CCYS.map(c => `<option ${(h?.ccy || "EUR") === c ? "selected" : ""}>${c}</option>`).join("")}</select></div><span class="hint">Fremdwährungen rechnet Tracky laufend in Euro um.</span></div>
      ${neg ? '<p class="hint" style="margin:0">Wird als Schuld vom Vermögen abgezogen.</p>' : ""}
      <div id="c-msg"></div></div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Entfernen</button>' : "<span></span>"}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button>${isNew ? '<button class="btn" type="button" id="c-next">Speichern & weitere</button>' : ""}<button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  dlg.onclose = preset.back ? () => { dlg.onclose = null; setTimeout(preset.back, 30); } : null;
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(acc.holdings, h, `${h.name || "Position"} entfernt`, done); done(); });
  $("#c-n", dlg).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#c-a", dlg).focus(); } });
  $("#c-next", dlg)?.addEventListener("click", () => { chain = true; $("#cf", dlg).requestSubmit(); chain = false; });
  $("#cf", dlg).onsubmit = e => {
    e.preventDefault();
    const amt = parseNum($("#c-a", dlg).value), msg = $("#c-msg", dlg);
    if (!okNum(amt) || !$("#c-a", dlg).value.trim()) { msg.innerHTML = '<div class="msg">Bitte einen Betrag eingeben.</div>'; $("#c-a", dlg).focus(); return; }
    const ccy = $("#c-ccy", dlg).value;
    const item = {type: "cash", symbol: "", name: $("#c-n", dlg).value.trim() || catLabel(cat), qty: round2(Math.abs(amt)), ...(neg ? {neg: true} : {}), ...(ccy !== "EUR" ? {ccy} : {})};
    if (isNew) {
      let target = acc || plat.accs.find(a => a.cat === cat && !a.archived);
      if (!target) { const src = plat.accs.find(a => a.domain) || plat.accs[0]; target = {id: slugId(cat, plat.name), name: plat.name, provider: src.provider || plat.name, ...(src.domain ? {domain: src.domain} : {}), cat, holdings: [], archived: false}; DB.accounts.push(target); }
      target.holdings.push({id: "h" + uid(), ...item});
    } else { delete h.neg; delete h.ccy; Object.assign(h, item); }
    save(true); done(); if (ccy !== "EUR") refreshQuotes(true);
    if (chain) { toast(`${item.name} gespeichert – nächste Position`); cashDialog(plat ? null : acc, null, done, preset); }
    else { dlg.close(); toast(isNew ? "Position hinzugefügt" : "Position gespeichert"); }
  };
  (isNew ? $("#c-n", dlg) : $("#c-a", dlg)).focus();
}

function holdingDialog(acc, h, done, preset) {
  if (h?.type === "cash") return cashDialog(acc, h, done, preset || {});
  const isNew = !h;
  const st = h ? {...h} : {type: "stock", symbol: "", name: "", qty: null, isin: "", ...(preset || {})};
  const liveAccs = DB.accounts.filter(a => !a.archived);
  const defAcc = acc || DB.accounts.find(a => !a.archived && isLive(a) && a.cat === "wertpapiere") || DB.accounts.find(a => !a.archived && a.cat === "wertpapiere");
  const plat = isNew && preset?.platform ? platByKey(preset.platform) : null;
  let chain = false;
  openDlg(`<form id="hf"><div class="dlg-h"><h2>${isNew ? (plat ? `Position bei ${esc(plat.name)}` : "Position hinzufügen") : "Position bearbeiten"}</h2><button class="btn ghost sm" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      ${isNew ? `<div class="seg" id="h-type"><button type="button" data-v="stock">Aktie / ETF / Fonds</button><button type="button" data-v="crypto">Krypto</button><button type="button" data-v="metal">Edelmetall</button><button type="button" data-v="wallet">Wallet-Adresse</button></div>` : ""}
      <div id="h-search" class="field"><label for="h-q" id="h-q-l">Suche</label><input class="input" id="h-q" autocomplete="off"><div class="results" id="h-res" hidden></div></div>
      <div id="h-metal" class="row2"><div class="field"><label for="h-mt">Metall</label><select class="input" id="h-mt">${Object.entries(METALS).map(([k, m]) => `<option value="${k}" ${st.symbol === k ? "selected" : ""}>${m.name}</option>`).join("")}</select></div>
        <div class="field"><label for="h-unit">Einheit</label><select class="input" id="h-unit"><option value="oz">Feinunzen (oz)</option><option value="g">Gramm</option></select></div></div>
      <div class="field" id="h-coin-f"><label for="h-coin">Form (für das Bild)</label><div style="display:flex;gap:10px;align-items:center"><span class="logo metal lg round" id="h-coin-img" aria-hidden="true"></span><select class="input" id="h-coin" style="flex:1">${Object.entries(COINS).map(([k, c]) => `<option value="${k}" ${(st.coin || "") === k ? "selected" : ""}>${c.name}</option>`).join("")}</select></div></div>
      <div id="h-wallet" class="row2"><div class="field"><label for="h-chain">Blockchain</label><select class="input" id="h-chain">${Object.entries(CHAINS).map(([k, c]) => `<option value="${k}" ${st.chain === k ? "selected" : ""}>${c.name} (${c.ticker})</option>`).join("")}</select></div>
        <div class="field"><label for="h-addr">Öffentliche Adresse</label><input class="input mono" id="h-addr" value="${esc(st.address || "")}" placeholder="z. B. bc1q… oder 0x…" autocomplete="off" spellcheck="false"></div></div>
      <div class="row2"><div class="field" id="h-sym-f"><label for="h-sym">Symbol</label><input class="input" id="h-sym" value="${esc(st.symbol || "")}" placeholder="z. B. EUNL.DE oder bitcoin" spellcheck="false"></div>
        <div class="field" id="h-qty-f"><label for="h-qty" id="h-qty-l">Stückzahl</label><input class="input n" id="h-qty" inputmode="decimal" value="${st.qty != null ? fmtQ.format(st.qty) : ""}" placeholder="0"></div></div>
      <div class="field" id="h-cost-f"><span class="lbl">Einstand (optional, für Gewinn/Verlust)</span>
        <div style="display:flex;gap:8px;align-items:center"><input class="input n" id="h-cost" inputmode="decimal" aria-label="Einstand in Euro" style="flex:1" value="${st.cost?.per != null ? fmtN.format(st.cost.per) : st.cost?.total != null ? fmtN.format(st.cost.total) : ""}" placeholder="0,00">
          <div class="seg" id="h-cmode"><button type="button" data-v="per">pro Stück</button><button type="button" data-v="total">gesamt</button></div></div>
        <span class="hint">Pro Stück: dein durchschnittlicher Kaufkurs (bei Flatex „Einstandskurs“). Gesamt: wie viel du insgesamt investiert hast.</span></div>
      <div class="field"><label for="h-acc">Gehört zu Konto</label><select class="input" id="h-acc">${DB.categories.map(c => { const l = liveAccs.filter(a => a.cat === c.key); return l.length ? `<optgroup label="${esc(c.label)}">${l.map(a => `<option value="${a.id}" ${a === defAcc ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</optgroup>` : ""; }).join("")}<option value="__new">+ Neues Konto anlegen …</option></select></div>
      <div class="hint" id="h-px" aria-live="polite"></div>
    </div>
    <div class="dlg-f">${!isNew ? '<button class="btn danger" type="button" data-del>Entfernen</button>' : ""}<div class="r"><button class="btn" type="button" data-x>Abbrechen</button>${isNew ? '<button class="btn" type="button" id="h-next">Speichern & weitere</button>' : ""}<button class="btn primary" type="submit">Speichern</button></div></div></form>`);
  const form = $("#hf", dlg);
  dlg.onclose = preset?.back ? () => { dlg.onclose = null; setTimeout(preset.back, 30); } : null;
  let cmode = st.cost?.total != null && st.cost?.per == null ? "total" : st.type === "wallet" ? "total" : "per";
  const paintCmode = () => $$("#h-cmode button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === cmode));
  $$("#h-cmode button", dlg).forEach(b => b.onclick = () => { cmode = b.dataset.v; paintCmode(); check(); });
  const readCost = () => { const v = parseNum($("#h-cost", dlg).value); return okNum(v) && $("#h-cost", dlg).value.trim() ? (cmode === "per" && st.type !== "wallet" ? {per: v} : {total: v}) : null; };
  const setType = t => {
    st.type = t;
    if (t === "wallet") cmode = "total";
    $("#h-cmode", dlg).hidden = t === "wallet"; paintCmode();
    $$("#h-type button", dlg).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === t));
    $("#h-search", dlg).hidden = !(t === "stock" || t === "crypto");
    $("#h-metal", dlg).hidden = t !== "metal"; $("#h-coin-f", dlg).hidden = t !== "metal";
    $("#h-wallet", dlg).hidden = t !== "wallet";
    $("#h-sym-f", dlg).hidden = t === "metal" || t === "wallet";
    $("#h-qty-f", dlg).hidden = t === "wallet";
    $("#h-q-l", dlg).textContent = t === "crypto" ? "Kryptowährung suchen" : "Suche nach Name, Ticker, ISIN oder WKN";
    $("#h-q", dlg).placeholder = t === "crypto" ? "z. B. Bitcoin, Coca, Pluton oder Vertragsadresse 0x…" : "z. B. MSCI World, Apple, IE00B4L5Y983";
    $("#h-qty-l", dlg).textContent = t === "metal" ? "Menge" : "Stückzahl";
    if (isNew && acc == null) {
      const want = TYPE_CAT[t];
      const sel = $("#h-acc", dlg), cur = accById(sel.value);
      $("#h-plat-opt", dlg)?.remove();
      if (plat) {
        const pa = plat.accs.find(a => a.cat === want && !a.archived);
        if (pa) sel.value = pa.id;
        else { sel.insertAdjacentHTML("afterbegin", `<option id="h-plat-opt" value="__plat">${esc(plat.name)} · ${esc(catLabel(want))} (wird angelegt)</option>`); sel.value = "__plat"; }
      } else if (!cur || cur.cat !== want) { const pick = DB.accounts.find(a => !a.archived && a.cat === want && isLive(a)) || DB.accounts.find(a => !a.archived && a.cat === want); if (pick) sel.value = pick.id; }
    }
    $("#h-px", dlg).textContent = t === "wallet" ? "Nur die öffentliche Adresse, niemals Seed-Phrase oder privaten Schlüssel eingeben. Das Guthaben wird direkt aus der Blockchain gelesen." : "";
    if (t === "metal" && isNew) st.name = METALS[$("#h-mt", dlg).value].name;
  };
  $$("#h-type button", dlg).forEach(b => b.onclick = () => { setType(b.dataset.v); $("#h-res", dlg).hidden = true; });
  setType(st.type);
  const check = async () => {
    const el = $("#h-px", dlg), item = collect(true); if (!item) return;
    el.textContent = "Kurs wird geprüft …";
    const j = await MARKET.quotes([item]).catch(() => ({quotes: {}}));
    if (!form.isConnected) return; // dialog was replaced meanwhile
    const q = j.quotes[hKey(item)];
    if (!q) { el.innerHTML = `<span class="neg">${item.type === "wallet" ? "Guthaben konnte nicht gelesen werden. Prüfe Adresse und Blockchain." : `Kein Kurs gefunden für „${esc(item.symbol)}“. Prüfe das Symbol oder versuch es später nochmal.`}</span>`; return; }
    QUOTES[hKey(item)] = q;
    const qty = item.type === "wallet" ? q.balance : item.qty || 0;
    const target = accById($("#h-acc", dlg).value), lastV = target ? latest()?.values[target.id] || 0 : 0;
    if (st.autoQty && !item.qty && lastV > 0 && item.type !== "wallet") { st.autoQty = false; $("#h-qty", dlg).value = fmtQ.format(+(lastV / q.priceEur).toPrecision(8)); return check(); }
    el.innerHTML = item.type === "wallet" ? `Guthaben: <b class="num">${fmtQ.format(q.balance)} ${CHAINS[item.chain].ticker}</b> · Wert <b class="num">${eur(q.balance * q.priceEur)}</b>`
      : `Aktueller Kurs: <b class="num">${fmtPx(q.priceEur)} €</b>${q.currency && q.currency !== "EUR" && q.price ? ` (${fmtPx(q.price)} ${esc(q.currency)})` : ""}${item.type === "metal" ? " je Feinunze" : ""}${qty ? ` · Wert <b class="num">${eur(qty * q.priceEur)}</b>` : ""}${(() => { const c_ = item.cost ? (item.cost.per != null ? item.cost.per * qty : item.cost.total) : null; return c_ != null && qty ? ` · <b class="num ${cls(qty * q.priceEur - c_)}">${sEur(qty * q.priceEur - c_)} (${pct(c_ ? (qty * q.priceEur - c_) / c_ : 0)})</b>` : ""; })()}${q.source ? ` <span class="muted">· ${esc(q.source)}</span>` : ""}` +
        (item.type !== "wallet" && lastV > 0 && Math.abs(qty * q.priceEur - lastV) > 1 ? `<div style="margin-top:8px"><button class="btn sm" type="button" id="h-fromval">Stückzahl aus Kontowert ${eur0(lastV)} berechnen</button></div>` : "");
    $("#h-fromval", dlg)?.addEventListener("click", () => { $("#h-qty", dlg).value = fmtQ.format(+(lastV / q.priceEur).toPrecision(8)); check(); });
    if (q.logo && !st.logo) st.logo = q.logo;
    if (!$("#h-sym", dlg).dataset.named && q.name && item.type === "stock" && !st.name) st.name = q.name;
  };
  const collect = quiet => {
    const t = st.type;
    const cost = readCost();
    if (t === "wallet") { const addr = $("#h-addr", dlg).value.trim(), chain = $("#h-chain", dlg).value; if (!addr) return null; return {type: t, chain, address: addr, name: CHAINS[chain].name + " Wallet", cost}; }
    if (t === "metal") { const sym = $("#h-mt", dlg).value, q = parseNum($("#h-qty", dlg).value); const oz = okNum(q) ? ($("#h-unit", dlg).value === "g" ? q / OZ_G : q) : null; const coin = $("#h-coin", dlg).value; return {type: t, symbol: sym, name: METALS[sym].name, qty: oz, cost, coin: coin || undefined}; }
    const sym = $("#h-sym", dlg).value.trim(); if (!sym) return null; const q = parseNum($("#h-qty", dlg).value);
    const src = t === "crypto" ? (st.src === "dex" || isAddr(sym) ? "dex" : "cg") : "";
    return {type: t, symbol: sym, name: st.name || sym, isin: st.isin || "", logo: st.logo || "", qty: okNum(q) ? q : null, cost, ov: st.ov || undefined, ticker: st.ticker || undefined, ...(src ? {src} : {})};
  };
  const runSearch = debounce(async q => {
    const res = $("#h-res", dlg);
    if (q.length < 2) { res.hidden = true; return; }
    res.hidden = false; res.innerHTML = '<div style="padding:6px 10px;display:flex;align-items:center;gap:8px" class="muted"><span data-lottie="dots" style="width:44px;height:22px"></span>Suche …</div>'; playEmpties(res);
    try {
      const list = await MARKET.search(q, st.type);
      if (!form.isConnected) return;
      res.innerHTML = list.length ? list.map((x, i) => `<button type="button" data-i="${i}"><span class="with-logo">${st.type === "crypto" ? logoBox(x.logo, x.name, "", true) : holdingLogo({type: "stock", symbol: x.symbol, name: x.name})}<span><b>${esc(x.name)}</b><br><small>${esc([x.ticker, x.type, x.exchange].filter(Boolean).join(" · "))}</small></span></span><small class="num">${esc(x.symbol)}</small></button>`).join("") : emptyAnim("search", "Keine Treffer. Versuch es mit ISIN, WKN oder Kürzel.", 90);
      playEmpties(res);
      $$("button", res).forEach(b => b.onclick = () => {
        const x = list[+b.dataset.i]; $("#h-sym", dlg).value = x.symbol; st.name = x.name; st.logo = x.logo || ""; st.src = x.src || ""; st.ov = x.ov || null; st.ticker = x.ticker || ""; st.isin = x.isin || (isIsin(q.trim()) ? q.trim() : "");
        res.hidden = true; $("#h-qty", dlg).focus(); check();
      });
    } catch { res.innerHTML = '<div style="padding:10px" class="neg">Suche gerade nicht erreichbar. Du kannst das Symbol auch direkt eintragen.</div>'; }
  }, 350);
  $("#h-q", dlg).oninput = e => runSearch(e.target.value.trim());
  const coinImg = () => { const c = $("#h-coin", dlg).value, el = $("#h-coin-img", dlg); el.classList.toggle("round", c !== "bar"); el.innerHTML = metalIcon($("#h-mt", dlg).value, c); };
  $("#h-coin", dlg).addEventListener("change", coinImg); $("#h-mt", dlg).addEventListener("change", coinImg); coinImg();
  $("#h-sym", dlg).addEventListener("input", () => { st.ov = null; st.ticker = ""; st.isin = ""; });
  ["#h-sym", "#h-qty", "#h-mt", "#h-unit", "#h-chain", "#h-addr", "#h-cost"].forEach(s => $(s, dlg).addEventListener("change", check));
  if (!isNew) { check(); $("#h-sym", dlg).dataset.named = "1"; }
  else if (preset && (preset.symbol || preset.type === "metal")) check();
  if (preset?.chain) $("#h-chain", dlg).value = preset.chain;
  $("[data-del]", dlg)?.addEventListener("click", () => { dlg.close(); removeWithUndo(acc.holdings, h, `${h.name || h.symbol || "Position"} entfernt`, done); done(); refreshQuotes(true); });
  $("#hf", dlg).onsubmit = e => {
    e.preventDefault();
    const item = collect(); const px = $("#h-px", dlg);
    if (!item) { px.innerHTML = '<span class="neg">Bitte ein Wertpapier wählen bzw. eine Adresse eingeben.</span>'; return; }
    if (item.type === "wallet" && !CHAINS[item.chain].re.test(item.address)) { px.innerHTML = `<span class="neg">Das sieht nicht nach einer gültigen ${CHAINS[item.chain].name}-Adresse aus.</span>`; return; }
    if (item.type !== "wallet" && !(item.qty > 0)) { px.innerHTML = '<span class="neg">Bitte eine Menge größer 0 eingeben.</span>'; return; }
    const finish = target => {
      if (isNew) target.holdings.push({id: "h" + uid(), ...item});
      else { Object.assign(h, item); if (target !== acc) { acc.holdings = acc.holdings.filter(x => x !== h); target.holdings.push(h); } }
      save(true); refreshQuotes(true); done();
      if (chain) {
        toast(`${item.name || item.symbol} gespeichert – nächste Position`);
        holdingDialog(plat ? null : target, null, done, {type: item.type, ...(plat ? {platform: plat.key} : {}), ...(preset?.back ? {back: preset.back} : {})});
      } else { dlg.close(); toast(isNew ? "Position hinzugefügt" : "Position gespeichert"); }
    };
    const sel = $("#h-acc", dlg).value;
    if (sel === "__plat") {
      const cat = TYPE_CAT[item.type], src = plat.accs.find(a => a.domain) || plat.accs[0];
      const na = {id: slugId(cat, plat.name), name: plat.name, provider: src.provider || plat.name, ...(src.domain ? {domain: src.domain} : {}), cat, holdings: [], archived: false};
      DB.accounts.push(na); finish(na);
    } else if (sel === "__new") {
      const cat = {stock: "wertpapiere", crypto: "krypto", metal: "edelmetalle", wallet: "krypto"}[item.type];
      const name = item.type === "wallet" ? item.name : item.type === "metal" ? "Edelmetalle" : "Depot";
      const na = {id: slugId(cat, name), name, provider: name, cat, holdings: [], archived: false}; DB.accounts.push(na); finish(na);
    } else finish(accById(sel));
  };
  $("#h-next", dlg)?.addEventListener("click", () => { chain = true; $("#hf", dlg).requestSubmit(); chain = false; });
  (isNew && !preset?.symbol ? $(preset?.type === "wallet" ? "#h-addr" : preset?.type === "metal" ? "#h-qty" : "#h-q", dlg) : $("#h-qty", dlg)).focus();
}

/** Paste a holdings list from online banking: ISIN + quantity per line. */
function parseDepotText(text) {
  const out = new Map(), lines = text.split(/\r?\n/);
  const num = s => parseNum(s);
  let acct = null;
  lines.forEach((line, i) => {
    const h = line.match(/^\s*(?:#+\s*)?Konto\s*:\s*(.+?)\s*$/i); if (h) { acct = h[1]; return; }
    // "Betrag | Name | 15.044,45 EUR" and "Krypto | Name | coin id or contract address | quantity"
    const k = line.match(/^\s*(Betrag|Krypto)\s*\|(.*)$/i);
    if (k) {
      const parts = k[2].split("|").map(x => x.trim()), kind = k[1].toLowerCase() === "betrag" ? "cash" : "crypto";
      if (kind === "cash") {
        const am = (parts[1] || "").match(/(-?[\d.]+(?:,\d+)?)\s*(EUR|USD|GBP|CHF|€|\$)?/i), v = am ? num(am[1]) : null;
        const ccy = {"€": "EUR", "$": "USD"}[am?.[2]] || (am?.[2] || "EUR").toUpperCase();
        if (parts[0] && okNum(v)) out.set("cash:" + (acct || "") + ":" + parts[0], {kind, isin: "", name: parts[0], qty: Math.abs(v), ccy, ...(acct ? {acct} : {})});
      } else if (parts[1]) {
        const q = num(parts[2] || "");
        out.set("crypto:" + (acct || "") + ":" + parts[0] + ":" + parts[1], {kind, isin: "", name: parts[0] || parts[1], sym: parts[1], qty: okNum(q) ? q : null, ...(acct ? {acct} : {})});
      }
      return;
    }
    const m = line.match(/\b([A-Z]{2}[A-Z0-9]{9}\d)\b/); if (!m) return;
    const isin = m[1];
    let rest = line.slice(m.index + isin.length);
    let cand = rest.match(/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)\s*(?:Stk\.?|Stück|St\.)/i) || line.match(/(?:Stk\.?|Stück|St\.)\s*:?\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)/i);
    if (!cand) { const nums = (rest.match(/-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:[.,]\d+)?/g) || []).filter(x => !/^[A-Z0-9]{6}$/.test(x)); if (nums.length) cand = [null, nums[0]]; }
    if (!cand && lines[i + 1]) { const n2 = lines[i + 1].match(/(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:[.,]\d+)?)/); if (n2) cand = [null, n2[1]]; }
    const name = line.slice(0, m.index).replace(/[\t|;]+/g, " ").trim() || (lines[i - 1] && !/\d{3}/.test(lines[i - 1]) && !/^\s*(?:#+\s*)?Konto\s*:/i.test(lines[i - 1]) ? lines[i - 1].trim() : "");
    const q = cand ? num(cand[1]) : null;
    const cm = line.match(/(?:Einstand(?:skurs)?|Kaufkurs|Ø\s*Kurs)\s*:?\s*(?:€|EUR)?\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)/i);
    const c = cm ? num(cm[1]) : null;
    out.set(isin, {isin, name, qty: okNum(q) ? q : null, ...(okNum(c) && c > 0 ? {costPer: c} : {}), ...(acct ? {acct} : {})});
  });
  return [...out.values()];
}
/** "Trade Republic · Edelmetalle" → that account; {create} when the platform exists but not this area yet; null if unknown. */
function depotTarget(label) {
  if (!label) return null;
  const [pl, ca] = label.split(/\s*[·|\/–-]\s*(?=[^·|\/–-]*$)/), np = norm(pl), nc = norm(ca || "");
  const p = platforms().find(x => norm(x.name) === np) || platforms().find(x => norm(x.name).startsWith(np) || np.startsWith(norm(x.name)));
  const cat = nc ? DB.categories.find(c => norm(c.label).startsWith(nc) || nc.startsWith(norm(c.label).split(/[^a-z0-9]+/)[0])) : DB.categories.find(c => c.key === "wertpapiere");
  if (!cat) return null;
  if (!p) { const name = pl.trim(); return {create: {plat: {key: platKey({name}), name, accs: []}, cat: cat.key}, label: `${name} · ${cat.label} (neu)`}; }
  const a = p.accs.find(x => x.cat === cat.key && !x.archived);
  return a ? {id: a.id, label: `${a.name} · ${catLabel(a.cat)}`} : {create: {plat: p, cat: cat.key}, label: `${p.name} · ${cat.label} (wird angelegt)`};
}
function importDepotDialog(done, preAcc) {
  const accs = DB.accounts.filter(a => !a.archived && (["wertpapiere", "edelmetalle"].includes(a.cat) || isLive(a)));
  openDlg(`<div class="dlg-h"><h2>Depot einfügen</h2><button class="btn ghost sm" type="button" data-x aria-label="Schließen">${I.x}</button></div>
    <div class="dlg-b">
      <p class="sub" style="margin:0">Öffne die Depotübersicht bei Flatex (oder einem anderen Broker), markiere die Tabelle mit allen Positionen, kopiere sie und füge sie hier ein. Die App sucht in jeder Zeile die ISIN und die Stückzahl, optional auch den Einstandskurs („Einstand 56,08“). Vor dem Übernehmen kannst du alles prüfen.</p>
      <div class="field"><label for="dp-acc">In welches Konto?</label><select class="input" id="dp-acc">${accs.map(a => `<option value="${a.id}" ${a.id === preAcc ? "selected" : ""}>${esc(a.name)} · ${esc(catLabel(a.cat))}</option>`).join("")}</select>
        <span class="hint">Eine Zeile „Konto: Trade Republic · Edelmetalle“ schickt die Positionen darunter in ein anderes Konto.</span></div>
      <div class="field"><span class="lbl" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><label for="dp-txt">Bestandsliste</label><button class="btn sm" type="button" id="dp-paste">${I.paste} Aus Zwischenablage einfügen</button></span><textarea class="input" id="dp-txt" placeholder="iShares Core MSCI World   IE00B4L5Y983   125 Stk.&#10;Apple Inc.   US0378331005   10"></textarea></div>
      <div id="dp-prev"></div>
    </div>
    <div class="dlg-f"><label class="check"><input type="checkbox" id="dp-repl"> Bestehende Positionen der Zielkonten ersetzen</label><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="button" id="dp-ok" disabled>Übernehmen</button></div></div>`, true);
  let rows = [];
  const drawPrev = () => {
    let lastT = null;
    const head = r => { const t = r.target?.label || (r.acct ? `„${r.acct}“ nicht gefunden – kommt ins gewählte Konto` : "Gewähltes Konto"); if (!rows.some(x => x.acct) || t === lastT) return ""; lastT = t; return `<tr><td colspan="4" style="white-space:normal"><b>→ ${esc(t)}</b></td></tr>`; };
    $("#dp-prev", dlg).innerHTML = rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>ISIN</th><th>Wertpapier</th><th class="n">Stück</th><th>Kurs</th></tr></thead><tbody>${rows.map((r, i) => `${head(r)}<tr><td class="mono">${r.kind ? `<span class="type-badge">${r.kind === "cash" ? "Betrag" : "Krypto"}</span>` : r.isin}</td><td style="white-space:normal">${esc(r.name || "")}${r.costPer ? ` <small class="muted num">· Einstand ${fmtN.format(r.costPer)} €</small>` : ""}${r.symbol ? (r.symbol !== r.isin ? `<br><small class="muted">${esc(r.symbol)}</small>` : "") : r.state === "busy" ? '<br><small class="muted">wird gesucht …</small>' : r.state === "fail" ? '<br><small class="neg">nicht gefunden, wird übersprungen</small>' : ""}</td><td class="n"><input class="input sm n cell-in" data-q="${i}" value="${r.qty != null ? fmtQ.format(r.qty) : ""}" aria-label="Stück ${r.isin}"></td><td class="num">${r.price != null ? fmtPx(r.price) + " €" : "–"}</td></tr>`).join("")}</tbody></table></div>`
      : $("#dp-txt", dlg).value.trim() ? '<p class="msg" style="margin:0">Keine ISIN gefunden. Jede Position braucht ihre 12-stellige ISIN, zum Beispiel IE00B4L5Y983.</p>' : "";
    $$("[data-q]", dlg).forEach(inp => inp.onchange = () => { const n = parseNum(inp.value); rows[+inp.dataset.q].qty = okNum(n) ? n : null; okBtn(); });
    okBtn();
  };
  const okBtn = () => { const b = $("#dp-ok", dlg), no = !rows.some(r => r.symbol && r.qty > 0); b.dataset.t ||= b.textContent; b.disabled = no; b.textContent = !no ? b.dataset.t : !rows.length ? "Liste fehlt noch" : !rows.some(r => r.symbol) ? "Keine Position erkannt" : "Stückzahl fehlt"; };
  const resolve = debounce(async () => {
    rows = parseDepotText($("#dp-txt", dlg).value).map(r => ({...r, target: depotTarget(r.acct), state: "busy"})); drawPrev();
    const mine = rows, queue = [...rows];
    await Promise.all(Array.from({length: 6}, async () => { for (let r; (r = queue.shift());) {
      if (rows !== mine) return;
      if (r.kind === "cash") {
        try { r.price = await fxToEur(r.ccy); r.symbol = "cash"; r.state = "ok"; } catch { r.state = "fail"; }
        if (rows === mine) drawPrev(); continue;
      }
      if (r.kind === "crypto") {
        try { const it = {type: "crypto", symbol: r.sym, ...(isAddr(r.sym) ? {src: "dex"} : {})}, j = await MARKET.quotes([it]), q = j.quotes[hKey(it)];
          if (q) { r.price = q.priceEur; r.symbol = r.sym; r.logo = q.logo || ""; r.state = "ok"; QUOTES[hKey(it)] = q; } else r.state = "fail"; } catch { r.state = "fail"; }
        if (rows === mine) drawPrev(); continue;
      }
      try {
        const list = await MARKET.search(r.isin, "stock");
        const x = list.length ? pickListing(list) : null;
        if (x) { r.symbol = x.symbol; r.ov = x.ov; r.name = r.name || x.name; r.state = "ok"; try { const j = await MARKET.quotes([{type: "stock", symbol: x.symbol, isin: x.isin || r.isin, ov: x.ov}]); const q = j.quotes["stock:" + x.symbol]; if (q) { r.price = q.priceEur; QUOTES["stock:" + x.symbol] = q; if (!r.name || r.name.length < 3) r.name = q.name; } } catch {} }
        else r.state = "fail";
      } catch { r.state = "fail"; }
      if (rows === mine) drawPrev();
    } }));
  }, 500);
  $("#dp-paste", dlg).onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t.trim()) throw 0; $("#dp-txt", dlg).value = t; resolve(); }
    catch { toast("Einfügen nicht erlaubt – tippe lange ins Feld und wähle „Einsetzen“."); $("#dp-txt", dlg).focus(); }
  };
  $("#dp-txt", dlg).oninput = resolve;
  $("#dp-ok", dlg).onclick = () => {
    RP.save("Vor „Depot einfügen“");
    const def = accById($("#dp-acc", dlg).value), touched = new Set(), created = {};
    const accFor = r => {
      const t = r.target;
      if (t?.id) return accById(t.id) || def;
      if (t?.create) {
        const k = t.create.plat.key + ":" + t.create.cat;
        if (!created[k]) { const src = t.create.plat.accs.find(a => a.domain) || t.create.plat.accs[0] || {}; created[k] = {id: slugId(t.create.cat, t.create.plat.name), name: t.create.plat.name, provider: src.provider || t.create.plat.name, ...(src.domain ? {domain: src.domain} : {}), cat: t.create.cat, holdings: [], archived: false}; DB.accounts.push(created[k]); }
        return created[k];
      }
      return def;
    };
    let n = 0;
    rows.filter(r => r.symbol && r.qty > 0).forEach(r => {
      const a = accFor(r); if (!a) return;
      if ($("#dp-repl", dlg).checked && !touched.has(a)) { const kinds = new Set(rows.filter(x => accFor(x) === a).map(x => x.kind || "stock")); a.holdings = a.holdings.filter(h => !kinds.has(h.type)); }
      touched.add(a);
      if (r.kind === "cash") {
        const ex = a.holdings.find(h => h.type === "cash" && h.name === r.name), item = {type: "cash", symbol: "", name: r.name, qty: round2(r.qty), ...(r.ccy !== "EUR" ? {ccy: r.ccy, rateEur: r.price} : {}), ...(a.cat === "kredite" ? {neg: true} : {})};
        if (ex) { delete ex.ccy; Object.assign(ex, item); } else a.holdings.push({id: "h" + uid(), ...item});
        n++; return;
      }
      if (r.kind === "crypto") {
        const ex = a.holdings.find(h => h.type === "crypto" && h.symbol === r.sym && h.name === r.name), item = {type: "crypto", symbol: r.sym, name: r.name, qty: r.qty, logo: r.logo || "", lastPrice: r.price, ...(isAddr(r.sym) ? {src: "dex"} : {})};
        if (ex) Object.assign(ex, item); else a.holdings.push({id: "h" + uid(), ...item});
        n++; return;
      }
      const ex = a.holdings.find(h => h.isin === r.isin || h.symbol === r.symbol);
      const cost = r.costPer ? {cost: {per: r.costPer}} : {};
      if (ex) Object.assign(ex, {qty: r.qty}, cost); else a.holdings.push({id: "h" + uid(), type: "stock", symbol: r.symbol, isin: r.isin, ...(r.ov ? {ov: r.ov} : {}), name: r.name || r.symbol, qty: r.qty, ...cost});
      n++;
    });
    save(true); dlg.close(); toast(`${n} Position${n === 1 ? "" : "en"} übernommen${touched.size > 1 ? ` in ${touched.size} Konten` : ""}`); done(); refreshQuotes(true);
  };
  if (!accs.length) $("#dp-prev", dlg).innerHTML = '<p class="msg" style="margin:0">Lege zuerst ein Konto in der Kategorie „Aktien & ETFs“ an.</p>';
}
function categoryDialog(done) {
  const cats = DB.categories.map(c => ({...c}));
  const draw = () => {
    openDlg(`<form id="cf"><div class="dlg-h"><h2>Kategorien</h2><button class="btn ghost sm" type="button" data-x aria-label="Schließen">${I.x}</button></div>
      <div class="dlg-b">${cats.map((c, i) => `<div class="mv-row" data-mv="${esc(c.key)}" style="display:flex;gap:8px;align-items:center">${GRIP}${catChip(c.key)}<input class="input" data-i="${i}" value="${esc(c.label)}" aria-label="Kategorie ${i + 1}">
        <button class="btn ghost sm" type="button" data-up="${i}" ${i ? "" : "disabled"} aria-label="Nach oben">↑</button>
        ${DB.accounts.some(a => a.cat === c.key) ? "" : `<button class="btn ghost sm danger" type="button" data-rm="${i}" aria-label="Entfernen">${I.x}</button>`}</div>`).join("")}
        <button class="btn sm" type="button" id="c-add" style="justify-self:start">${I.plus} Kategorie</button>
        <p class="hint" style="margin:0">Jede Kategorie hat eine feste Farbe und ein festes Symbol. Kategorien mit Konten können nicht entfernt werden.</p></div>
      <div class="dlg-f"><div class="r"><button class="btn" type="button" data-x>Abbrechen</button><button class="btn primary" type="submit">Speichern</button></div></div></form>`);
    const sync = () => $$("input[data-i]", dlg).forEach(i => cats[+i.dataset.i].label = i.value);
    $$("[data-up]", dlg).forEach(b => b.onclick = () => { sync(); rowsMove({root: dlg}); const i = +b.dataset.up; [cats[i - 1], cats[i]] = [cats[i], cats[i - 1]]; draw(); });
    dragRows($(".dlg-b", dlg), (a, b) => { sync(); cats.splice(0, cats.length, ...moved(cats, a, b)); draw(); });
    $$("[data-rm]", dlg).forEach(b => b.onclick = () => { sync(); cats.splice(+b.dataset.rm, 1); draw(); });
    $("#c-add", dlg).onclick = () => { sync(); cats.push({key: "k" + uid(), label: "Neue Kategorie"}); draw(); };
    $("#cf", dlg).onsubmit = e => { e.preventDefault(); sync(); DB.categories = cats.filter(c => c.label.trim()).map(c => ({...c, label: c.label.trim()})); save(true); dlg.close(); toast("Kategorien gespeichert"); done(); };
  };
  draw();
}

/* ================= Motion: small movements that show what changed =================
   Every one starts from where things are on screen right now, so changing your mind halfway turns it around at once.
   With "Bewegung reduzieren" switched on, nothing here runs. */
const EASE = "cubic-bezier(.2,.8,.2,1)";
/* -- Lists: rows travel to their new place (sorting, filtering, deleting, undo) -- */
const ROWS = ':is([role="button"][tabindex="0"],.plat-row,tr.click,.fr-mh,.gc,.mv-row)';
function rowSnap(root) {
  const m = new Map(), n = {};
  $$(ROWS, root).forEach(el => { if (el.parentElement.closest(ROWS)) return; const r = el.getBoundingClientRect(); if (!r.height || r.bottom < -300 || r.top > innerHeight + 300) return;
    const k = el.dataset.mv || el.className.split(" ")[0] + "|" + (el.classList.contains("fr-mh") && $("b", el) || el).textContent.replace(/\s+/g, " "), i = n[k] = (n[k] || 0) + 1; m.set(k + "#" + i, {el, r}); });
  return m;
}
/** Call before the list changes; the rows are moved after it has been drawn again. out: removed rows leave to the left. back: returned rows come from there. */
function rowsMove({root = $("#view"), out = false, back = false} = {}) {
  if (reduced() || !root) return;
  const old = rowSnap(root), at = route;
  requestAnimationFrame(() => {
    if (route !== at || !root.isConnected) return;
    $$(ROWS, root).forEach(el => el.getAnimations().forEach(a => { if (a.id === "mv") a.cancel(); }));
    const now = rowSnap(root), run = (el, kf, d) => { const a = el.animate(kf, {duration: d, easing: EASE}); a.id = "mv"; return a; };
    now.forEach((x, k) => { const o = old.get(k);
      if (o) { const dx = o.r.left - x.r.left, dy = o.r.top - x.r.top; if (Math.abs(dx) + Math.abs(dy) > 1) run(x.el, [{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], 340); }
      else run(x.el, back ? [{opacity: 0, transform: "translateX(-60px)"}, {opacity: 1, transform: "none"}] : [{opacity: 0}, {opacity: 1}], back ? 340 : 220); });
    if (!out) return;
    const gone = [...old].filter(([k, o]) => !now.has(k) && o.r.right > 20 && o.el.tagName !== "TR"); if (gone.length > 3) return;
    gone.forEach(([, o]) => { const g = o.el.cloneNode(true); g.removeAttribute("id"); $$("[id]", g).forEach(e => e.removeAttribute("id")); g.setAttribute("aria-hidden", "true"); g.inert = true; g.classList.add("mv-ghost"); g.style.cssText += `;left:${o.r.left}px;top:${o.r.top}px;width:${o.r.width}px;height:${o.r.height}px;transform:none`;
      document.body.append(g); const end = () => g.remove(); g.animate([{opacity: 1, transform: "none"}, {opacity: 0, transform: "translateX(-60px)"}], {duration: 240, easing: "ease-in", fill: "forwards"}).onfinish = end; setTimeout(end, 500); });
  });
}
/* -- Highlight of a switch or menu: slides from the old choice to the new one -- */
const chosen = box => $('[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"],[aria-current="page"]', box);
const thumbRect = box => ($(":scope > .thumb", box) || chosen(box))?.getBoundingClientRect();
function slideThumb(box, from) {
  const to = chosen(box); $(":scope > .thumb", box)?.remove(); if (!to || !from?.width || reduced()) return;
  const b = box.getBoundingClientRect(), r = to.getBoundingClientRect(); if (!r.width || (Math.abs(r.left - from.left) < 1 && Math.abs(r.top - from.top) < 1)) return;
  to.style.transition = "none"; const cs = getComputedStyle(to), bg = cs.backgroundColor, t = document.createElement("i"); t.className = "thumb"; t.setAttribute("aria-hidden", "true");
  t.style.cssText = `left:${r.left - b.left - box.clientLeft + box.scrollLeft}px;top:${r.top - b.top - box.clientTop + box.scrollTop}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius};background:${bg};box-shadow:${cs.boxShadow}`;
  box.append(t);
  const o = {duration: 300, easing: EASE}; to.animate([{backgroundColor: "transparent", boxShadow: "none"}, {backgroundColor: "transparent", boxShadow: "none"}], o);
  t.animate([{transformOrigin: "0 0", transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(${from.width / r.width},${from.height / r.height})`}, {transformOrigin: "0 0", transform: "none"}], o).onfinish = () => t.remove();
  requestAnimationFrame(() => to.style.transition = "");
}
document.addEventListener("click", e => {
  const b = e.target.closest?.(".seg button"), seg = b?.closest(".seg"); if (!b || reduced()) return;
  const from = thumbRect(seg), was = chosen(seg); if (!from || was === b) return;
  const id = seg.id, at = seg.getBoundingClientRect(), names = seg.textContent, inView = !!seg.closest("#view"); if (inView && !seg.closest("#hero-rng")) rowsMove();
  requestAnimationFrame(() => { const s = seg.isConnected ? seg : id ? document.getElementById(id) : $$(".seg").filter(x => x.textContent === names).sort((x, y) => Math.abs(x.getBoundingClientRect().top - at.top) - Math.abs(y.getBoundingClientRect().top - at.top))[0]; if (s) slideThumb(s, from); });
}, true);
/* -- Opening in place: height grows from where it is; tapping again turns it around -- */
function growHeight(el, open, finish) {
  const h = el.getBoundingClientRect().height, a0 = el._grow; el._grow = null; a0?.cancel();
  el._open = open; el.style.overflow = "hidden"; const to = open === true ? el.getBoundingClientRect().height : open;
  const a = el._grow = el.animate([{height: h + "px"}, {height: to + "px"}], {duration: Math.min(360, 180 + Math.abs(to - h) * .35), easing: EASE});
  a.onfinish = () => { el._grow = null; el.style.overflow = ""; finish(); };
}
document.addEventListener("click", e => {
  const s = e.target.closest?.("summary"), d = s?.parentElement; if (!d?.matches("details") || e.defaultPrevented || reduced()) return;
  e.preventDefault(); const open = d._grow ? d._open !== true : !d.open;
  if (open) { const h = d.getBoundingClientRect().height, a0 = d._grow; d._grow = null; a0?.cancel(); d.open = true; const to = d.getBoundingClientRect().height; d._open = true; d.style.overflow = "hidden";
    const a = d._grow = d.animate([{height: h + "px"}, {height: to + "px"}], {duration: 280, easing: EASE}); a.onfinish = () => { d._grow = null; d.style.overflow = ""; }; }
  else { const cs = getComputedStyle(d), shut = s.getBoundingClientRect().height + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth); growHeight(d, shut, () => { d.open = false; }); }
});
/* -- Numbers count from the old value to the new one -- */
const SHOWN = new Map();
function rollNumber(el, from, to, final) {
  const m = /[−-]?\d[\d.]*(?:,(\d+))?/.exec(final); if (!m) return;
  const dec = m[1]?.length || 0, put = v => { const [i, f] = Math.abs(v).toFixed(dec).split("."); return final.slice(0, m.index) + i.replace(/\B(?=(\d{3})+$)/g, ".") + (f ? "," + f : "") + final.slice(m.index + m[0].length); };
  const t0 = performance.now(), step = t => { if (!el.isConnected || PRIV) { el._roll = false; if (el.isConnected) el.textContent = final; return; } const p = Math.min(1, Math.max(0, t - t0) / 450), v = from + (to - from) * (1 - (1 - p) ** 3);
    SHOWN.set(el._key, {v, sign: final.slice(0, m.index)}); if (p < 1) { el.textContent = put(v); requestAnimationFrame(step); } else { el.textContent = final; el._roll = false; } };
  el._roll = true; el.setAttribute("aria-label", final); step(t0);
}
function watchNumbers() {
  if (reduced()) return;
  $$("#view .kpis .kpi").forEach(k => { const el = $(".v", k); if (!el || el._roll || el.childElementCount) return;
    const s = el.textContent; if (el._seen === s) return; el._seen = s; const m = /\d[\d.]*(?:,\d+)?/.exec(s); if (!m || PRIV) return;
    const key = route + "|" + $(".eyebrow", k)?.textContent, v = +m[0].replace(/\./g, "").replace(",", "."), sign = s.slice(0, m.index), old = SHOWN.get(key); el._key = key; SHOWN.set(key, {v, sign});
    if (old && old.v !== v && old.sign === sign && !/\d/.test(s.slice(m.index + m[0].length))) rollNumber(el, old.v, v, s); });
}
new MutationObserver(watchNumbers).observe($("#view"), {childList: true, subtree: true});
/* -- Months: later ones come from the right, earlier ones from the left -- */
document.addEventListener("click", e => {
  const b = e.target.closest?.(".month-nav button"), nav = b?.parentElement; if (!b || b.disabled || reduced()) return;
  const dir = /-prev$/.test(b.id) ? -1 : /-next$/.test(b.id) ? 1 : 0; if (!dir) return;
  requestAnimationFrame(() => [$("b", nav), nav.nextElementSibling].forEach(el => el?.animate([{opacity: .2, transform: `translateX(${dir * 28}px)`}, {opacity: 1, transform: "none"}], {duration: 240, easing: EASE})));
}, true);
/* -- Eye: the stroke is drawn across instead of swapping the picture -- */
const EYE = I.eye.replace('class="ic"', 'class="ic eye-m"').replace("</svg>", '<path class="eye-x" pathLength="1" d="m3 3 18 18"/></svg>');
function morphEye(b, off, was = off) {
  let s = $(".eye-m", b);
  if (!s) { $("svg", b)?.remove(); b.insertAdjacentHTML("afterbegin", EYE); s = $(".eye-m", b); s.classList.toggle("off", was); if (was !== off) s.getBoundingClientRect(); }
  s.classList.toggle("off", off);
}
/* -- Drag to reorder: the others make room while you drag. handle = .grip; the arrows keep working -- */
function dragRows(box, onDrop) {
  const rows = $$(":scope > .mv-row", box);
  rows.forEach((row, i) => { const g = $(".grip", row); if (!g) return;
    g.onpointerdown = e => {
      if (e.button) return; e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch {}
      const R = rows.map(r => { const b = r.getBoundingClientRect(); return {t: b.top, h: b.height}; }), gap = rows.length > 1 ? R[1].t - R[0].t - R[0].h : 0, y0 = e.clientY, s0 = box.scrollTop; let to = i, dy = 0;
      box.classList.add("dragging"); row.classList.add("drag"); haptic();
      const move = ev => { dy = ev.clientY - y0 + box.scrollTop - s0; row.style.transform = `translateY(${dy}px)`;
        const mid = R[i].t + R[i].h / 2 + dy, n = rows.filter((_, j) => j !== i && R[j].t + R[j].h / 2 < mid).length; if (n !== to) { to = n; haptic(); }
        rows.forEach((r, j) => { if (j !== i) r.style.transform = j > i && j <= to ? `translateY(${-R[i].h - gap}px)` : j < i && j >= to ? `translateY(${R[i].h + gap}px)` : ""; }); };
      const end = ev => { g.onpointermove = g.onpointerup = g.onpointercancel = null; const drop = ev.type === "pointerup" && to !== i;
        const clear = () => { rows.forEach(r => { r.style.transition = "none"; r.style.transform = ""; }); row.classList.remove("drag"); box.classList.remove("dragging"); requestAnimationFrame(() => rows.forEach(r => r.style.transition = "")); };
        if (drop) { rowsMove({root: dlg}); clear(); onDrop(i, to); } else { row.classList.remove("drag"); rows.forEach(r => r.style.transform = ""); setTimeout(clear, 240); } };
      g.onpointermove = move; g.onpointerup = g.onpointercancel = end;
    }; });
}
const GRIP = `<span class="grip" aria-hidden="true" title="Ziehen zum Sortieren">${svg('<path d="M5 9h14M5 15h14"/>')}</span>`;
const moved = (a, from, to) => { const b = [...a]; b.splice(to, 0, b.splice(from, 1)[0]); return b; };
/* -- Mouse only: main buttons lean towards the pointer, and a soft light follows it -- */
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
  let spot = null, raf = 0, last = null; const lean = new Set();
  const step = () => { raf = 0; const {x, y} = last;
    if (reduced()) return;
    if (!spot) { spot = document.createElement("div"); spot.className = "spot"; spot.setAttribute("aria-hidden", "true"); document.body.append(spot); }
    spot.style.transform = `translate(${x}px,${y}px)`; spot.classList.add("on");
    const near = new Set();
    $$(".btn.primary", dlg.open ? dlg : $("#view")).forEach(b => { const r = b.getBoundingClientRect(); if (!r.width) return; const [ox, oy] = b._lean || [0, 0], l = r.left - ox, t = r.top - oy;
      if (Math.max(l - x, x - l - r.width, t - y, y - t - r.height) > 36) return;
      const c = (v, m) => Math.max(-m, Math.min(m, v)), p = [c((x - l - r.width / 2) * .12, 5), c((y - t - r.height / 2) * .18, 4)]; near.add(b); lean.add(b); b._lean = p; b.style.translate = `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`; });
    lean.forEach(b => { if (!near.has(b)) { b.style.translate = ""; b._lean = null; lean.delete(b); } }); };
  document.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; last = {x: e.clientX, y: e.clientY}; raf ||= requestAnimationFrame(step); }, {passive: true});
  document.documentElement.addEventListener("pointerleave", () => { spot?.classList.remove("on"); lean.forEach(b => { b.style.translate = ""; b._lean = null; }); lean.clear(); });
}

/* ================= Theme & boot ================= */
const THEMES = [["light", "Hell", I.sun], ["dark", "Dunkel", I.moon], ["system", "System", I.monitor]];
let theme = store.get("theme", "system");
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme());
function applyTheme() {
  theme === "system" ? document.documentElement.removeAttribute("data-theme") : document.documentElement.setAttribute("data-theme", theme);
  $('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  $$(".theme-seg").forEach(el => {
    el.innerHTML = THEMES.map(([k, l, ic]) => `<button type="button" data-theme-set="${k}" aria-pressed="${theme === k}" title="${l}" aria-label="Darstellung ${l}">${ic}${el.dataset.labels ? l : ""}</button>`).join("");
    $$("button", el).forEach(b => b.onclick = () => { theme = b.dataset.themeSet; store.set("theme", theme); applyTheme(); resizeFns.forEach(f => f()); });
  });
}
applyTheme();
/* Updates: an installed iPhone app is usually resumed, not reloaded – so Tracky checks version.json on start
   and whenever it comes back to the foreground, and reloads itself when a newer version is online. */
const APP_VERSION = "tracky-v92";
let swReg = null;
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}).then(r => swReg = r).catch(() => {}));
}
const Updater = {
  checkedAt: 0, latest: null,
  async check(force = false) {
    if (!force && Date.now() - this.checkedAt < 10000) return this.latest;
    this.checkedAt = Date.now();
    try { const j = await getJSON("version.json?t=" + Date.now(), {cache: "no-store"}, 5000); this.latest = j.v || null; } catch { return null; }
    swReg?.update().catch(() => {});
    if (this.latest && this.latest !== APP_VERSION) this.offer();
    return this.latest;
  },
  /** Reload right away unless something typed would be lost; then offer a button (and reload on the next return to the app). */
  offer() {
    // a few automatic attempts per version – each with a fresh URL so no server or browser cache can hand out the old page
    const t = store.get("upd-tried", null), n = t?.v === this.latest ? t.n : 0;
    if (!this.dirty && n < 3) { store.set("upd-tried", {v: this.latest, n: n + 1}); this.reload(); return; }
    if (this.shown) return; this.shown = true;
    const b = document.createElement("div");
    b.className = "update-bar"; b.setAttribute("role", "status");
    b.innerHTML = `<span>Neue Tracky-Version verfügbar.</span><button class="btn sm primary" type="button">${I.refresh} Jetzt aktualisieren</button>`;
    b.querySelector("button").onclick = () => this.reload();
    document.body.append(b);
  },
  async reload(clear = false) {
    if (saveTimer) save(true);   // never lose the last change
    try {
      if (clear && "caches" in window) { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); }
      else if (swReg && this.latest && "caches" in window) {
        // the new service worker fetches the new version in the background – wait (max. 8 s) until it is ready
        await swReg.update().catch(() => {});
        for (let t = 0; t < 27 && !(await caches.has(this.latest) && !swReg.installing && !swReg.waiting); t++) await new Promise(r => setTimeout(r, 300));
      }
    } catch {}
    location.replace(location.pathname + "?v=" + encodeURIComponent(this.latest || Date.now()) + location.hash);
  },
};
if (/[?&]v=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash);
// typed but not saved yet → never reload under the user's fingers
var dirtyView = false, dirtyDlg = false;
Object.defineProperty(Updater, "dirty", {get: () => dirtyView || dirtyDlg, configurable: true});
document.addEventListener("input", e => { if (e.target.closest?.("#dlg")) dirtyDlg = true; else if (e.target.closest?.("#view")) dirtyView = true; }, true);
dlg.addEventListener("close", () => { dirtyDlg = false; });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") Updater.check(true); });
window.addEventListener("pageshow", e => { if (e.persisted) Updater.check(true); });
if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) { const k = $("#kbd-hint"); if (k) k.textContent = "⌘ K"; }
$("#fab").onclick = () => plusMenu();
(async function boot() {
  PRIV = !!store.get("privacy", false) || privOnOpen();
  Lock.init();
  await loadData();
  go(); setLiveStatus();
  Updater.check(true);
  setTimeout(() => { RP.daily(); recordDaily(); }, 1500);
  setTimeout(async () => { if (store.get("backfill-at", "") === todayISO()) return; const n = await backfillDaily().catch(() => 0); store.set("backfill-at", todayISO()); if (n && route === "uebersicht") go(true); }, 6000);
  (window.requestIdleCallback || (f => setTimeout(f, 2500)))(() => loadLottie());   // animations ready before they are needed
  if (Sync.on()) { Sync.status("", "Sync wird geprüft …"); Sync.pull(); }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Sync.on()) Sync.pull(); });
  setInterval(() => { if (document.visibilityState === "visible" && Sync.on()) Sync.pull(); }, 2 * 60 * 1000);
  refreshQuotes(true);
  setInterval(() => { if (document.visibilityState === "visible") refreshQuotes(true); }, 5 * 60 * 1000);
})();
