// Datensicherung
// 1) Wiederherstellungspunkte auf dem Gerät (IndexedDB, die letzten 15)
// 2) JSON-Datei über das Teilen-Menü, z. B. in iCloud Drive
// 3) Optional: privates GitHub-Repo. Der Zugang liegt in einem eigenen Schlüssel und nie in einem Backup.
const Backup = (() => {
  const CFG = 'ernaehrungsapp.cloud', FILE = 'ernaehrung-backup.json', KEEP = 15;
  const cfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || null; } catch { return null; } };
  const setCfg = (c) => (c ? localStorage.setItem(CFG, JSON.stringify(c)) : localStorage.removeItem(CFG));
  const patch = (p) => { const c = cfg(); if (c) setCfg({ ...c, ...p }); };

  function hash() { // ohne Sicherungszeit und Kraftwerte, sonst wäre jeder Abgleich eine Änderung
    const { kraft, ...docs } = DB.get().docs, s = JSON.stringify(docs); let h = 0;
    for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
    return s.length + ':' + h;
  }
  const count = () => Object.keys(DB.get().docs).filter((k) => /^[dm]-/.test(k)).length;

  // ---------- Wiederherstellungspunkte ----------
  let dbp = null;
  const idb = () => (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('ernaehrungsapp-backup', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('snaps', { keyPath: 'at' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const store = async (mode) => (await idb()).transaction('snaps', mode).objectStore('snaps');
  async function list() {
    try { return (await req((await store('readonly')).getAll())).sort((a, b) => (a.at < b.at ? 1 : -1)); } catch { return []; }
  }
  // true = gesichert oder nichts Neues zu sichern, false = nicht möglich
  async function snapshot(reason) {
    try {
      const h = hash(), all = await list();
      if (!count() && !Object.keys(DB.get().docs).length) return true;
      if (all[0]?.hash === h) return true;
      const snap = { at: new Date().toISOString(), reason, days: count(), hash: h, json: DB.exportJSON() }, w = await store('readwrite');
      await req(w.put(snap));
      for (const x of all.slice(KEEP - 1)) w.delete(x.at);
      return true;
    } catch { return false; }
  }
  async function daily() { const l = await list(); if (!l.length || Date.now() - new Date(l[0].at) > 20 * 36e5) snapshot('Täglich'); }
  // Vor jedem Überschreiben den jetzigen Stand sichern
  async function replace(text, reason) {
    DB.check(text);
    if (!(await snapshot(reason))) throw new Error('Der jetzige Stand ließ sich nicht sichern. Es wurde nichts geändert.');
    DB.importJSON(text);
  }
  async function restore(at) {
    const s = (await list()).find((x) => x.at === at);
    if (!s) throw new Error('Wiederherstellungspunkt nicht gefunden.');
    await replace(s.json, 'Vor Wiederherstellung');
  }

  // ---------- Datei ----------
  // Muss direkt aus einem Tipp heraus aufgerufen werden. Ergebnis: 'ok' oder 'abbruch'
  async function share(text, name, type) {
    const file = new File([text], name, { type });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return 'ok'; } catch (e) { if (e.name === 'AbortError') return 'abbruch'; }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return 'ok';
  }
  async function toFile() {
    const r = await share(DB.exportJSON(), 'ernaehrung-backup-' + iso(new Date()) + '.json', 'application/json');
    if (r === 'ok') { DB.get().settings.lastBackup = new Date().toISOString(); DB.save(); }
    return r;
  }

  // ---------- GitHub ----------
  const api = (c, path, o = {}) => fetch('https://api.github.com/repos/' + c.repo + path, { ...o, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(o.headers || {}) } });
  const why = (s) => (s === 401 ? 'Der Zugang ist abgelaufen oder ungültig. Trag einen neuen Token ein.' : s === 403 ? 'Der Token darf hier nicht schreiben. Er braucht „Contents: Read and write“.'
    : s === 404 ? 'Das Repo wurde nicht gefunden oder der Token hat keinen Zugriff.' : 'GitHub meldet Fehler ' + s + '.');
  const text = (e) => (e.name === 'TypeError' ? 'Keine Verbindung zu GitHub.' : e.message);
  async function read(file, c = cfg()) {
    if (!c) throw new Error('GitHub ist nicht verbunden.');
    const r = await api(c, '/contents/' + file, { headers: { Accept: 'application/vnd.github.raw+json' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(why(r.status));
    return r.text();
  }
  let busy = null;
  function upload(force) {
    return (busy ||= (async () => {
      const c = cfg(), h = hash();
      if (!c) return 'aus';
      if (!force && (h === c.hash || !navigator.onLine)) return 'nichts';
      if (!force && !count() && c.count > 0) return 'leer'; // leeres Gerät überschreibt nie ein volles Backup
      try {
        const m = await api(c, '/contents/' + FILE);
        if (!m.ok && m.status !== 404) throw new Error(why(m.status));
        const sha = m.ok ? (await m.json()).sha : undefined, at = new Date().toISOString(), n = count();
        const b = new TextEncoder().encode(DB.exportJSON()); let bin = '';
        for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        const r = await api(c, '/contents/' + FILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Ernährung Backup ' + at.slice(0, 16).replace('T', ' '), content: btoa(bin), sha }) });
        if (!r.ok) throw new Error(why(r.status));
        patch({ at, hash: h, count: n, error: null }); DB.get().settings.lastBackup = at; DB.save();
        return 'ok';
      } catch (e) { patch({ error: text(e) }); return 'fehler'; }
    })().finally(() => { busy = null; }));
  }
  async function connect(repo, token) {
    repo = repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token.trim()) throw new Error('Trag das Repo als „besitzer/name“ und den Token ein.');
    const c = { repo, token: token.trim() }; let r;
    try { r = await api(c, ''); } catch { throw new Error('Keine Verbindung zu GitHub.'); }
    if (!r.ok) throw new Error(why(r.status));
    if (!(await r.json()).private) throw new Error('Dieses Repo ist öffentlich. Nimm für deine Daten ein privates.');
    const remote = await read(FILE, c);
    // count 1: ein leeres Gerät darf ein vorhandenes Backup nicht überschreiben
    setCfg({ ...c, at: null, hash: null, count: remote ? 1 : 0, error: null });
    return !!remote;
  }
  async function fromCloud() {
    const t = await read(FILE);
    if (!t) throw new Error('Auf GitHub liegt noch kein Backup.');
    await replace(t, 'Vor Wiederherstellung');
    patch({ hash: hash(), count: count(), error: null });
  }
  return { cfg, setCfg, connect, upload, read, fromCloud, list, snapshot, daily, restore, replace, share, toFile, text, count };
})();
