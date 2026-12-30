// Verbindung zum Server, Zugangscode und Push-Nachrichten.
(() => {
  const API = "https://mioxxrqorvunzeijytet.supabase.co/functions/v1/date-kalender";
  const $ = (i) => document.getElementById(i);
  const read = (x) => (String(x).match(/#k=([a-z0-9]+)/i)?.[1] || String(x).trim()).toLowerCase();
  let code = "";
  try { code = localStorage.getItem("code") || ""; } catch {}
  const useCode = (c) => { code = c; try { localStorage.setItem("code", c); } catch {} };
  if (location.hash.startsWith("#k=")) useCode(read(location.hash));

  let state = null, last = "";
  const evL = [], naL = [], erL = [];
  async function api(body) {
    const r = await fetch(API, { method: body ? "POST" : "GET", cache: "no-store", headers: { "x-code": code, "content-type": "application/json" }, body: body && JSON.stringify(body) });
    if (r.status === 401) { ask(); throw new Error("code"); }
    if (!r.ok) throw new Error("server " + r.status);
    return r.json();
  }
  function ask() { if (!$("dCode").open) { $("msg").hidden = true; $("dCode").showModal(); } }
  $("dCode").addEventListener("cancel", (e) => e.preventDefault());
  $("fc").onsubmit = async (e) => {
    e.preventDefault(); $("coE").textContent = "";
    const c = read($("co").value);
    const r = await fetch(API, { headers: { "x-code": c }, cache: "no-store" }).catch(() => null);
    if (r?.ok) { useCode(c); $("dCode").close(); load(); }
    else $("coE").textContent = r?.status === 401 ? "Der Code stimmt nicht. Kopier den ganzen Link." : "Keine Verbindung. Versuch es noch mal.";
  };

  const evSnap = () => ({ docs: state.events.map(({ id, ...d }) => ({ id, data: () => d })) });
  const naSnap = () => ({ exists: true, data: () => state.names });
  let busy = null;
  function load() {
    return busy ??= (async () => {
      try {
        const s = await api(), t = JSON.stringify([s.names, [...s.events].sort((a, b) => (a.id < b.id ? -1 : 1))]);
        const first = !state; state = s;
        if (t !== last) { last = t; naL.forEach((f) => f(naSnap())); evL.forEach((f) => f(evSnap())); }
        if (first) bell();
      } catch (e) { if (!state && e.message !== "code") erL.forEach((f) => f(e)); }
      finally { busy = null; }
    })();
  }
  const save = async (b) => { await api(b); if (busy) await busy; await load(); };
  const db = {
    collection: () => ({ onSnapshot(f, bad) { evL.push(f); erL.push(bad); if (state) f(evSnap()); else load(); } }),
    doc: (p) => p === "settings/names"
      ? { set: (o) => save({ op: "names", ...o }), onSnapshot(f) { naL.push(f); if (state) f(naSnap()); } }
      : { set: (data) => save({ op: "put", id: p.split("/")[1], data }), delete: () => save({ op: "del", id: p.split("/")[1] }) },
  };
  window.claude = { use: async (n) => (n === "db" ? db : null) };
  setInterval(() => { if (!document.hidden && state) load(); }, 20000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && code) load(); });

  // --- Push ---
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const home = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
    navigator.serviceWorker.addEventListener("message", () => { if (code) load(); });
  }
  const show = (t, btn) => { $("bellT").textContent = t; $("bellB").hidden = !btn; $("bell").hidden = !t; };
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const same = (k) => { const a = k && new Uint8Array(k), b = bytes(state.key); return a && a.length === b.length && a.every((x, i) => x === b[i]); };
  async function subscribe(hello) {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && !same(sub.options.applicationServerKey)) { await sub.unsubscribe(); sub = null; }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(state.key) });
    return api({ op: "sub", sub: sub.toJSON(), hello });
  }
  function bell() {
    const o = state.names[state.me === "a" ? "b" : "a"];
    if (ios && !home) return show("Für Benachrichtigungen: unten auf Teilen tippen, dann „Zum Home-Bildschirm“. Danach den Kalender von dort öffnen.", false);
    if (!can) return show("Dieser Browser kann keine Benachrichtigungen. Öffne den Link in Chrome oder Safari.", false);
    if (Notification.permission === "denied") return show("Benachrichtigungen sind blockiert. Erlaube sie in den Einstellungen deines Handys für den Date-Kalender.", false);
    if (Notification.permission === "granted") { show(""); subscribe(false).catch((e) => { console.error(e); show("Benachrichtigungen sind gerade nicht verbunden.", true); }); return; }
    show(`Hol dir eine Nachricht, sobald ${o} etwas einträgt.`, true);
  }
  $("bellB").onclick = async () => {
    $("bellB").disabled = true;
    try {
      if ((await Notification.requestPermission()) !== "granted") return bell();
      const r = await subscribe(true);
      show(r.sent ? "" : "Eingeschaltet, aber die Testnachricht kam nicht durch. Tipp noch mal.", !r.sent);
    } catch (e) { console.error(e); show("Das hat nicht geklappt. Tipp noch mal.", true); }
    finally { $("bellB").disabled = false; }
  };
  if (!code) ask();
})();
