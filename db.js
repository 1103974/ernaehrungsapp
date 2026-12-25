// Lokaler Speicher: alle Daten bleiben auf dem Gerät (localStorage), nichts davon liegt im Code.
// Aufbau: docs = Einträge nach Schlüssel
//   d-DATUM   Mahlzeiten des Tages { e: [{ k, p, c }], d: [abgehakt] }
//   w-MONTAG  Einkauf und Vorkochen { b: {Zutat: Packungen}, v: {Aufgabe: erledigt} }
//   m-MONAT   Messwerte { g: {Datum: kg}, u: {Datum: cm Bauch} }
//   set       Einstellungen { V: Packungswerte, adj: Zielanpassungen, r: Erinnerungen, pre: Wochenmittel vor dem Plan }
//   kraft     Kraftwerte aus der Fitnessapp { at, weeks: [{ w, x }] }
// Alle Apps unter 1103974.github.io teilen sich den Speicher: nur eigene Schlüssel anfassen, nie localStorage.clear().
const DB = (() => {
  const KEY = 'ernaehrungsapp.v1'; // nie ändern, sonst sind die Daten weg
  const SCHEMA = 1;
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const empty = () => ({ schema: SCHEMA, docs: {}, settings: {} });

  // Ältere Formate hier Schritt für Schritt auf SCHEMA bringen
  function migrate(d) {
    return { ...empty(), ...d, docs: isObj(d.docs) ? d.docs : {}, settings: isObj(d.settings) ? d.settings : {}, schema: SCHEMA };
  }

  let state = empty(), broken = false;
  function load() {
    const raw = localStorage.getItem(KEY);
    if (!raw) { state = empty(); return; }
    try { state = migrate(JSON.parse(raw)); } catch {
      // Unlesbare Daten nicht überschreiben, sondern beiseitelegen
      localStorage.setItem(KEY + '.defekt', raw);
      state = empty(); broken = true;
    }
  }
  try { load(); } catch { broken = true; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
  }

  // iOS darf Daten von Webseiten löschen; als Startbildschirm-App und mit persist() ist das Risiko klein.
  navigator.storage?.persist?.().catch(() => {});

  // Prüft eine Backup-Datei, bevor irgendetwas überschrieben wird
  function check(text) {
    let d;
    try { d = JSON.parse(text); } catch { throw new Error('Die Datei ist kein lesbares Backup.'); }
    if (!isObj(d) || d.app !== 'ernaehrungsapp' || !isObj(d.docs)) throw new Error('Das ist kein Backup der Ernährungsapp.');
    if (d.schema > SCHEMA) throw new Error('Das Backup stammt aus einer neueren Version. Aktualisiere zuerst die App.');
    const day = /^\d{4}-\d{2}-\d{2}$/;
    for (const [k, x] of Object.entries(d.docs)) {
      const nums = (o) => isObj(o) && Object.entries(o).every(([s, n]) => day.test(s) && Number.isFinite(n));
      const ok = isObj(x) && (
        /^d-\d{4}-\d{2}-\d{2}$/.test(k) ? Array.isArray(x.e) && x.e.length === 4 && Array.isArray(x.d) && x.d.length === 4
          && x.e.every((e) => isObj(e) && Object.hasOwn(R, e.k) && e.p > 0 && (!e.c || (typeof e.c.n === 'string' && Array.isArray(e.c.v) && e.c.v.length === 4 && e.c.v.every(Number.isFinite))))
        : /^w-\d{4}-\d{2}-\d{2}$/.test(k) ? isObj(x.b) && isObj(x.v)
        : /^m-\d{4}-\d{2}$/.test(k) ? nums(x.g || {}) && nums(x.u || {})
        : k === 'set' ? (!x.V || (isObj(x.V) && Object.entries(x.V).every(([n, v]) => Object.hasOwn(V0, n) && Array.isArray(v) && v.length === 4 && v.every(Number.isFinite))))
          && (!x.adj || (Array.isArray(x.adj) && x.adj.every((a) => day.test(a.from) && Number.isFinite(a.x))))
          && (!x.pre || (Array.isArray(x.pre) && x.pre.every((a) => Array.isArray(a) && Number.isFinite(a[1]))))
          && (!x.r || (isObj(x.r) && Array.isArray(x.r.days) && Array.isArray(x.r.on) && ['time', 'so', 'mi', 'oat', 'wi'].every((q) => /^\d\d:\d\d$/.test(x.r[q])) && Number.isFinite(x.r.lead)))
        : k === 'kraft' ? Array.isArray(x.weeks) && x.weeks.every((w) => day.test(w.w) && Number.isFinite(w.x)) : false);
      if (!ok) throw new Error('Das Backup ist beschädigt (Eintrag „' + k.slice(0, 20) + '“). Es wurde nichts geändert.');
    }
    return d;
  }

  return {
    KEY, load, save, check,
    get: () => state,
    broken: () => broken,
    exportJSON: () => JSON.stringify({ app: 'ernaehrungsapp', ...state, exportedAt: new Date().toISOString() }, null, 2),
    importJSON(text) {
      const { app, exportedAt, ...d } = check(text), old = state;
      state = migrate(d);
      if (!save()) { state = old; throw new Error('Der Speicher ist voll. Es wurde nichts geändert.'); }
    },
  };
})();
