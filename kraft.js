// Kraftwerte und Körpergewicht aus der Fitnessapp übernehmen (nur lesen, dort wird nie etwas geändert).
// Eine Startbildschirm-App hat auf iOS meist einen eigenen Speicher. Deshalb drei Wege:
// gemeinsamer Speicher, privates GitHub-Repo der Fitnessapp oder ihre Backup-Datei.
const Kraft = (() => {
  const KEY = 'fitnessapp.v1', FILE = 'backup.json';
  const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + r / 30) : 0); // wie in der Fitnessapp (Epley)

  // Je Woche: mittlere Veränderung des besten e1RM gegenüber der Vorwoche, nur Übungen aus beiden Wochen
  function trend(workouts) {
    const W = {};
    for (const w of workouts) {
      if (!w?.startedAt || !Array.isArray(w.entries)) continue;
      const m = mon(iso(new Date(w.startedAt))), o = (W[m] ||= {});
      for (const en of w.entries) {
        if (en.cardio || en.deload || !Array.isArray(en.sets)) continue;
        const b = Math.max(0, ...en.sets.map((s) => e1rm(Number(s.weight), Number(s.reps))));
        if (b) o[en.exerciseId] = Math.max(o[en.exerciseId] || 0, b);
      }
    }
    return Object.keys(W).sort().slice(-12).flatMap((m) => {
      const p = W[add(m, -7)], ids = p ? Object.keys(W[m]).filter((i) => p[i]) : [];
      return ids.length < 3 ? [] : [{ w: m, x: +(100 * (ids.reduce((t, i) => t + W[m][i] / p[i], 0) / ids.length - 1)).toFixed(2) }];
    });
  }
  function take(text) {
    let d; try { d = JSON.parse(text); } catch { throw new Error('Die Datei ist nicht lesbar.'); }
    if (!d || !Array.isArray(d.workouts) || !Array.isArray(d.exercises)) throw new Error('Das ist kein Backup der Fitnessapp.');
    const docs = DB.get().docs; let n = 0;
    for (const b of Array.isArray(d.body) ? d.body : []) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b?.date) || !(b.weight >= 40 && b.weight <= 200)) continue;
      const o = (docs['m-' + b.date.slice(0, 7)] ||= { g: {}, u: {} }); o.g ||= {};
      if (o.g[b.date] == null) { o.g[b.date] = b.weight; n++; } // eigene Einträge haben Vorrang
    }
    docs.kraft = { at: new Date().toISOString(), weeks: trend(d.workouts) };
    DB.save();
    return n;
  }
  // Leise beim Start: true, wenn etwas gefunden wurde
  let last = 0; // höchstens einmal pro Stunde laden
  async function auto(force) {
    try {
      const t = localStorage.getItem(KEY);
      if (t && JSON.parse(t).workouts?.length) { take(t); return true; }
      if (Backup.cfg() && navigator.onLine && (force || Date.now() - last > 36e5)) { last = Date.now(); const c = await Backup.read(FILE); if (c) { take(c); return true; } }
    } catch {}
    return false;
  }
  // Abgeschlossene Wochen; sinkt = zwei Wochen in Folge mehr als 1 % weniger
  function status() {
    const k = DB.get().docs.kraft; if (!k) return null;
    const l = k.weeks.filter((x) => x.w < mon(today)), a = l[l.length - 1], b = l[l.length - 2];
    const fresh = a && gap(a.w, mon(today)) <= 14;
    return { at: k.at, last: a, sinkt: !!(fresh && b && gap(b.w, a.w) === 7 && a.x < -1 && b.x < -1), fresh: !!fresh };
  }
  return { take, auto, status, trend };
})();
