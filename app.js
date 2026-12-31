const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const PAGES = ['Dashboard', 'Problems', 'Gold Problems', 'Solutions', 'Practice Sets', 'Algorithms', 'Peers', 'Compare', 'Contests', 'Analytics', 'Goals', 'Settings'];
const slug = p => p.toLowerCase().replace(' ', '-');
const DAY = 864e5, GAPS = [3, 10, 30];

/* ---------- storage (IndexedDB) ---------- */
const dbp = new Promise((ok, no) => {
  const r = indexedDB.open('cp-tracker', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function db(key, val) {
  const d = await dbp;
  return new Promise((ok, no) => {
    const t = d.transaction('kv', val === undefined ? 'readonly' : 'readwrite');
    const s = t.objectStore('kv');
    const r = val === undefined ? s.get(key) : s.put(val, key);
    t.oncomplete = () => ok(r.result);
    t.onerror = () => no(t.error);
  });
}
let my = { handle: '', gold: {}, cnotes: {}, goals: { rating: 1400, weekly: 10 }, algos: [], atcoder: '', sets: [], trash: {}, starSeen: {} };
let photos = {}, ready = false, told = false;
let creds = null, code = {}; // kept apart from `my`, so backups never contain your API secret
const save = () => db('my', my).catch(() => say('Could not save in this browser.'));
let hush;
const say = m => { clearTimeout(hush); $('#status').textContent = m; if (m && !m.endsWith('…')) hush = setTimeout(() => $('#status').textContent = '', 6000); };

/* ---------- Codeforces API, one request per 2 seconds ---------- */
let queue = Promise.resolve();
function api(method, params = '') {
  const job = queue.then(async () => {
    const j = await (await fetch(`https://codeforces.com/api/${method}?${typeof params === 'function' ? await params() : params}`)).json();
    if (j.status !== 'OK') throw new Error(j.comment);
    return j.result;
  });
  queue = job.catch(() => {}).then(() => new Promise(r => setTimeout(r, 2100)));
  return job;
}
async function cached(method, params, hours) {
  const key = method + params, old = await db(key);
  if (old && Date.now() - old.at < hours * 36e5) return old.data;
  try {
    const data = await api(method, params);
    await db(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

/* ---------- data ---------- */
function sample() {
  const now = Date.now() / 1000, tags = ['dp', 'greedy', 'math', 'graphs', 'implementation', 'binary search'];
  const rating = [812, 930, 905, 1042, 1118, 1090, 1204, 1287].map((r, i) => ({ contestId: 1900 + i, contestName: `Sample Round ${i + 1}`, newRating: r, oldRating: i ? 800 : 0, rank: 6000 - i * 420, ratingUpdateTimeSeconds: now - (8 - i) * 14 * 86400 }));
  const subs = Array.from({ length: 90 }, (_, i) => ({ id: i, creationTimeSeconds: now - i * 1.4 * 86400, verdict: i % 4 == 1 ? 'WRONG_ANSWER' : 'OK', problem: { contestId: 1900 + i % 8, index: 'ABCDE'[i % 5] + (i > 39 ? '1' : ''), name: `Sample problem ${i + 1}`, rating: 800 + (i % 7) * 100, tags: [tags[i % 6]] } }));
  return { sample: true, user: { handle: 'sample', rating: 1287, maxRating: 1287, rank: 'pupil' }, rating, subs };
}
let D = { ...sample(), contests: [], problems: [] };
const pid = p => `${p.contestId}${p.index}`;
const href = p => String(p.url).startsWith('https://codeforces.com/') || (p.ext && /^https?:\/\//.test(p.url)) ? p.url : `https://codeforces.com/${p.contestId >= 100000 ? `gym/${+p.contestId}/problem` : `problemset/problem/${+p.contestId}`}/${p.index}`;
const link = p => `<a target="_blank" rel="noopener" href="${esc(href(p))}">${esc(p.name)}</a>`;
let ME = { subs: [], rating: [] }; // always your own handle
const rt = r => r ? `<span class="rt r${r < 1200 ? 1 : r < 1400 ? 2 : r < 1600 ? 3 : r < 1900 ? 4 : 5}">${+r}</span>` : '–';
const solved = (subs = D.subs) => new Map(subs.filter(s => s.verdict === 'OK').map(s => [pid(s.problem), s.problem]));
const dayKey = t => new Date(t).toDateString();

async function loadUser(h) {
  say(`Loading ${h}…`);
  try {
    const q = 'handle=' + encodeURIComponent(h);
    const [user] = await cached('user.info', 'handles=' + encodeURIComponent(h), 1);
    const rating = await cached('user.rating', q, 1);
    const subs = await cached('user.status', q, .25);
    Object.assign(D, { sample: false, user, rating, subs });
    if (!my.handle) { my.handle = user.handle; save(); }
    if (user.handle === my.handle) { ME = { subs, rating }; tellSensei(); }
    render(); say('');
  } catch (e) { say(`Could not load “${h}”: ${e.message}`); }
}
async function loadShared() {
  try {
    D.contests = await cached('contest.list', 'gym=false', 1);
    D.problems = (await cached('problemset.problems', '', 24)).problems;
    render();
  } catch (e) { say('Contest and problem lists are unavailable right now. Check your connection and reload.'); }
}

/* ---------- pieces ---------- */
const table = (head, rows, empty) => rows.length ? `<div class="scroll"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>` : `<p class="empty">${empty}</p>`;
const goldBtn = p => `<button data-gold="${esc(pid(p))}">${my.gold[pid(p)] ? 'Remove Gold' : 'Mark Gold'}</button>`;
const bars = obj => { const max = Math.max(1, ...Object.values(obj)); return Object.entries(obj).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><span><i style="width:${v / max * 100}%"></i></span><span>${v}</span></div>`).join('') || '<p class="muted">Nothing solved yet.</p>'; };
function count(list, keys) {
  const o = {};
  list.forEach(x => [keys(x)].flat().forEach(k => o[k] = (o[k] || 0) + 1));
  return o;
}
const byValue = o => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
function chart() {
  const r = D.rating.map(x => x.newRating);
  if (!r.length) return '<p class="muted">No rated contests yet.</p>';
  const lo = Math.min(...r) - 100, hi = Math.max(...r) + 100;
  const x = i => 44 + i * 746 / Math.max(1, r.length - 1), y = v => 210 - (v - lo) / (hi - lo) * 195;
  return `<svg viewBox="0 0 800 220" role="img" aria-label="Rating history">${[lo, (lo + hi) / 2, hi].map(v => `<line x1="44" x2="790" y1="${y(v)}" y2="${y(v)}" stroke="#29282d"/><text x="0" y="${y(v) + 4}">${Math.round(v)}</text>`).join('')}<polyline fill="none" stroke="#c0303f" stroke-width="2" points="${r.map((v, i) => `${x(i)},${y(v)}`)}"/>${r.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#e8e4dc"><title>${esc(D.rating[i].contestName)}: ${v}</title></circle>`).join('')}</svg>`;
}
function heat() {
  const c = count([...D.subs.map(s => s.creationTimeSeconds * 1000), ...activity()], t => dayKey(t));
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 364 - d.getDay());
  const today = new Date(); today.setHours(23, 59);
  let cells = '', months = '', week = 0, last = -1;
  for (; d <= today; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0) {
      week++;
      if (d.getMonth() !== last) { last = d.getMonth(); months += `<span style="grid-column:${week}">${d.toLocaleString([], { month: 'short' })}</span>`; }
    }
    const n = c[d.toDateString()] || 0;
    cells += `<i data-tip="${d.toDateString()}: ${n} submission${n === 1 ? '' : 's'}" ${n ? `style="background:rgba(192,48,63,${Math.min(1, .3 + n * .2)})"` : ''}></i>`;
  }
  return `<div class="scroll"><div class="months">${months}</div><div class="heatwrap"><div class="days"><span>Mon</span><span>Wed</span><span>Fri</span></div><div class="heat">${cells}</div></div></div>`;
}
const due = () => Object.values(my.gold).filter(g => g.due && g.due <= Date.now());
const upcoming = () => D.contests.filter(c => c.phase === 'BEFORE').sort((a, b) => a.startTimeSeconds - b.startTimeSeconds);
const when = t => new Date(t * 1000).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const calendar = list => table(['Contest', 'Starts', 'Length'], list.map(c => [`<a target="_blank" rel="noopener" href="https://codeforces.com/contests/${+c.id}">${esc(c.name)}</a>`, when(c.startTimeSeconds), `${+(c.durationSeconds / 3600).toFixed(1)} h`]), 'No upcoming contests loaded.');

/* ---------- your source code (signed request) ---------- */
async function signed(method, args) {
  const q = Object.entries({ ...args, apiKey: creds.key, time: Math.floor(Date.now() / 1000) }).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => `${k}=${v}`).join('&');
  const rand = String(Math.floor(100000 + Math.random() * 900000));
  const hash = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(`${rand}/${method}?${q}#${creds.secret}`));
  return `${q}&apiSig=${rand}${[...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')}`;
}
async function loadCode() {
  if (D.sample) return say('Load your own handle first.');
  if (!creds) return say('Add your API key in Settings first.');
  say('Fetching your code…');
  try {
    const list = await api('user.status', () => signed('user.status', { handle: D.user.handle, includeSources: true }));
    const found = {};
    list.forEach(x => {
      const b = x.sourceBase64;
      const src = b ? new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))) : x.source;
      if (src) found[x.id] = src;
    });
    code = found; await db('code', code); render();
    say(Object.keys(code).length ? `Loaded code for ${Object.keys(code).length} submissions.` : 'Codeforces returned no code. Check that the key belongs to this handle.');
  } catch (e) { say(`Could not load code: ${e.message}`); }
}
function solutionRows() {
  const from = f.from ? +new Date(f.from + 'T00:00') : 0, to = f.to ? +new Date(f.to + 'T23:59:59') : Infinity;
  const list = D.subs.filter(x => { const t = x.creationTimeSeconds * 1000; return t >= from && t <= to && (f.all || x.verdict === 'OK'); });
  return `<p class="muted">${list.length} submissions, showing ${Math.min(f.limit, list.length)}</p>` + table(['Date', 'Problem', 'Verdict', 'Language', 'Solution'], list.slice(0, f.limit).map(x => [
    new Date(x.creationTimeSeconds * 1000).toLocaleDateString(), link(x.problem), esc((x.verdict || 'TESTING').replaceAll('_', ' ').toLowerCase()), esc(x.programmingLanguage),
    code[x.id] ? `<details><summary>View code</summary><pre>${esc(code[x.id])}</pre></details>` : D.sample ? 'Sample' : `<a target="_blank" rel="noopener" href="https://codeforces.com/${x.problem.contestId >= 100000 ? 'gym' : 'contest'}/${+x.problem.contestId}/submission/${+x.id}">Open on Codeforces</a>`
  ]), 'No submissions in this date range.') + more(list.length);
}

/* ---------- practice sets ---------- */
let peer = { handle: '', problems: [] };
const curSet = () => my.sets[+f.set || 0];
async function loadPeer(h) {
  if (!h) return;
  say(`Loading ${h}…`);
  try {
    const subs = await cached('user.status', 'handle=' + encodeURIComponent(h), .25);
    const first = new Map(); // oldest first, keeping the first accepted date
    [...subs].reverse().forEach(x => { if (x.verdict === 'OK' && x.problem.contestId && !first.has(pid(x.problem))) first.set(pid(x.problem), { ...x.problem, at: x.creationTimeSeconds * 1000 }); });
    peer = { handle: h, start: subs.length ? subs[subs.length - 1].creationTimeSeconds * 1000 : 0, problems: [...first.values()] };
    f.limit = 100;
    render(); say('');
  } catch (e) { say(`Could not load “${h}”: ${e.message}`); }
}
const addMonths = (t, n) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return +d; };
function browseList() {
  const from = f.from2 ? +new Date(f.from2 + 'T00:00') : 0;
  let to = f.to2 ? +new Date(f.to2 + 'T23:59:59') : Infinity;
  if (+f.months > 0) to = Math.min(to, addMonths(peer.start, +f.months));
  const v = +f.min2, lo = v && f.rmode !== 'max' ? v : 0;
  const hi = !v || f.rmode === 'min' ? 0 : f.rmode === 'between' ? +f.max2 : v;
  return peer.problems.filter(p => p.at >= from && p.at <= to && (!f.tag2 || p.tags.join(' ').includes(f.tag2.toLowerCase())) && (!lo || p.rating >= lo) && (!hi || p.rating <= hi));
}
const unsolved = list => { const done = solved(ME.subs); return list.filter(p => !done.has(pid(p))); };
function browseRows() {
  if (!peer.handle) return '<p class="muted">Enter any handle to browse the problems they solved.</p>';
  const have = new Set((curSet()?.items || []).map(pid)), done = solved(ME.subs), list = browseList();
  return `<p class="muted">${list.length} of ${peer.problems.length} problems solved by ${esc(peer.handle)}, oldest first. Their first submission: ${peer.start ? new Date(peer.start).toLocaleDateString() : 'none'}.</p><p><button data-act="addall">Add ${unsolved(list).length} unsolved to set</button></p>` + table(['Solved on', 'Problem', 'Rating', 'Topics', 'You', ''], list.slice(0, f.limit).map(p => [new Date(p.at).toLocaleDateString(), link(p), rt(p.rating), esc(p.tags.join(', ')), done.has(pid(p)) ? 'Solved' : 'Open', have.has(pid(p)) ? 'Added' : `<button data-add="${esc(pid(p))}">Add</button>`]), 'No problems match.') + more(list.length);
}
function setRows() {
  const set = curSet();
  if (!set) return '<p class="muted">Create a set to start adding problems.</p>';
  const done = solved(ME.subs);
  const items = set.items.filter(p => !p.auto || inCaps(set, p));
  const elsewhere = new Set(otherSolves().map(x => x.url));
  const isDone = p => p.ext ? p.done || elsewhere.has(clean(p.url)) : done.has(pid(p));
  const list = items.filter(p => (f.show || !isDone(p)) && (!f.srate || p.rating === +f.srate)).sort((a, b) => ((a.rating || 0) - (b.rating || 0)) * (f.sorder === 'asc' ? 1 : -1));
  return `<h2>${esc(set.name)}: ${items.filter(isDone).length} of ${items.length} solved</h2>` + table(['Problem', 'Rating', 'Friends', 'You', ''], list.map(p => [link(p), rt(p.rating), p.by ? `<span data-tip="${esc(p.by.join(', '))}">${p.by.length} friend${p.by.length > 1 ? 's' : ''}</span>` : '–', p.ext ? `<button data-tick="${esc(pid(p))}">${isDone(p) ? 'Solved ✓' : 'Mark solved'}</button>` : done.has(pid(p)) ? 'Solved' : 'Open', `<button data-drop="${esc(pid(p))}">Remove</button>`]), 'Nothing to show here.');
}
async function syncMine() {
  if (!my.handle) return say('Save your handle in Settings to sync.');
  try {
    const q = 'handle=' + encodeURIComponent(my.handle);
    const subs = await api('user.status', q);
    await db('user.status' + q, { at: Date.now(), data: subs });
    ME.subs = subs; tellSensei();
    if ($('#set')) $('#set').innerHTML = setRows();
    say(`Synced ${my.handle} at ${new Date().toLocaleTimeString()}.`);
  } catch (e) { say(`Sync failed: ${e.message}`); }
}
setInterval(() => my.handle && syncMine(), 5 * 60000);

/* ---------- compare ---------- */
let rival = null;
async function loadRival(h) {
  if (!h) return;
  if (!my.handle) return say('Save your handle in Settings first.');
  say(`Loading ${h}…`);
  try {
    const q = 'handle=' + encodeURIComponent(h);
    rival = { handle: h, subs: await cached('user.status', q, .25), rating: await cached('user.rating', q, 1) };
    render(); say('');
    window.sensei?.duel(duelData());
  } catch (e) { say(`Could not load “${h}”: ${e.message}`); }
}
const midnight = t => new Date(t).setHours(0, 0, 0, 0);
function stats(who, months, month) {
  const first = who.subs.length ? Math.min(...who.subs.map(x => x.creationTimeSeconds)) * 1000 : Date.now();
  const start = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? +new Date(month + '-01T00:00') : first; // blank = first submission
  const end = Math.max(start, Math.min(addMonths(start, months), Date.now()));
  const day = t => Math.round((midnight(t) - midnight(start)) / DAY);
  const inside = t => t * 1000 >= start && t * 1000 < end;
  const before = solved(who.subs.filter(x => x.creationTimeSeconds * 1000 < start));
  const subs = who.subs.filter(x => inside(x.creationTimeSeconds)).sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds);
  const done = solved(subs);
  before.forEach((_, k) => done.delete(k));
  const list = [...done.values()], daily = Array(day(end) + 1).fill(0);
  subs.forEach(x => daily[day(x.creationTimeSeconds * 1000)]++);
  let run = 0, streak = 0;
  daily.forEach(n => { run = n ? run + 1 : 0; streak = Math.max(streak, run); });
  const rating = who.rating.filter(c => inside(c.ratingUpdateTimeSeconds)).map(c => ({ d: day(c.ratingUpdateTimeSeconds * 1000), v: c.newRating, change: c.newRating - c.oldRating }));
  const moves = rating.slice(who.rating[0] && inside(who.rating[0].ratingUpdateTimeSeconds) ? 1 : 0).map(c => c.change);
  return { start, subs, done, list, daily, rating, streak, moves };
}
function duel(a, b) { // rows of [label, theirs, mine]
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.map(k => [k, a[k] || 0, b[k] || 0]);
}
function columns(series) { // series: [{ name, color, data: { rating: count } }]
  const keys = [...new Set(series.flatMap(x => Object.keys(x.data)))].sort((a, b) => (+a || 1e9) - (+b || 1e9));
  if (!keys.length) return '<p class="muted">Nothing solved yet.</p>';
  const max = Math.max(1, ...series.flatMap(x => Object.values(x.data))), group = 60 * series.length, w = Math.max(640, keys.length * group + 20);
  let out = `<line x1="0" x2="${w}" y1="230" y2="230" stroke="#8e8a85"/>`;
  keys.forEach((k, i) => {
    const left = 10 + i * group;
    series.forEach((x, j) => {
      const n = x.data[k] || 0, h = n / max * 195, bx = left + 6 + j * 52;
      out += `<g data-tip="${esc(x.name)}, rating ${esc(k)}: ${n} solved"><rect x="${bx}" y="${230 - h}" width="46" height="${h}" fill="${x.color}"/><text class="val" x="${bx + 23}" y="${222 - h}" text-anchor="middle">${n}</text></g>`;
    });
    out += `<text x="${left + group / 2}" y="250" text-anchor="middle">${esc(k)}</text>`;
  });
  return `<div class="scroll"><svg viewBox="0 0 ${w} 260" style="min-width:${Math.min(w, 1100)}px;max-width:${w}px">${out}</svg></div>`;
}
function duelBars(rows) {
  const max = Math.max(1, ...rows.flatMap(r => [r[1], r[2]]));
  return rows.map(([k, t, m]) => `<div class="bar"><span>${esc(k)}</span><span><i class="them" style="width:${t / max * 100}%"></i><i class="me" style="width:${m / max * 100}%"></i></span><span>${t} · ${m}</span></div>`).join('') || '<p class="muted">Nothing solved in this range.</p>';
}
function duelRating(a, b) {
  const all = [...a.rating, ...b.rating];
  if (!all.length) return '<p class="muted">No rated contests in this range.</p>';
  const lo = Math.min(...all.map(c => c.v)) - 100, hi = Math.max(...all.map(c => c.v)) + 100, days = Math.max(1, a.daily.length, b.daily.length);
  const x = d => 40 + d / days * 750, y = v => 200 - (v - lo) / (hi - lo) * 185;
  return `<svg viewBox="0 0 800 210">${[lo, hi].map(v => `<text x="0" y="${y(v) + 4}">${v}</text>`).join('')}${[[a, '#e8e4dc'], [b, '#c0303f']].map(([s, col]) => `<polyline fill="none" stroke="${col}" stroke-width="2" points="${s.rating.map(c => `${x(c.d)},${y(c.v)}`)}"/>${s.rating.map(c => `<circle cx="${x(c.d)}" cy="${y(c.v)}" r="4" fill="${col}" data-tip="Day ${c.d + 1}: rating ${c.v}"/>`).join('')}`).join('')}</svg>`;
}
function duelDaily(a, b) {
  const days = Math.max(a.daily.length, b.daily.length), max = Math.max(1, ...a.daily, ...b.daily), w = 800 / days;
  let out = '';
  for (let d = 0; d < days; d++) {
    const t = a.daily[d] || 0, m = b.daily[d] || 0;
    out += `<g data-tip="Day ${d + 1}: ${esc(rival.handle)} ${t}, you ${m}"><rect x="${d * w}" y="0" width="${w}" height="200" fill="transparent"/><rect x="${d * w}" y="${100 - t / max * 95}" width="${w * .8}" height="${t / max * 95}" fill="#e8e4dc"/><rect x="${d * w}" y="101" width="${w * .8}" height="${m / max * 95}" fill="#c0303f"/></g>`;
  }
  return `<svg viewBox="0 0 800 200">${out}<line x1="0" x2="800" y1="100.5" y2="100.5" stroke="#8e8a85"/></svg>`;
}
function duelData() {
  if (!my.handle || !rival || !ME.subs.length) return null;
  const a = stats(rival, Math.max(1, +f.tm || 1), f.ts), b = stats(ME, Math.max(1, +f.mm || 1), f.ms);
  const top = s => Math.max(0, ...s.list.map(p => p.rating || 0));
  return { name: rival.handle, rounds: [['Solved', a.list.length, b.list.length], ['Rating', a.rating.at(-1)?.v || 0, b.rating.at(-1)?.v || 0], ['Hardest', top(a), top(b)], ['Active days', a.daily.filter(Boolean).length, b.daily.filter(Boolean).length], ['Streak', a.streak, b.streak]] };
}
const tellSensei = () => my.handle && window.sensei?.mine({ handle: my.handle, solved: solved(ME.subs).size, rating: ME.rating.at(-1)?.newRating || 0 });
let gap = [];
function compareRows() {
  if (!my.handle) return '<p class="muted">Save your handle in Settings first.</p>';
  if (!rival) return '<p class="muted">Enter a handle to compare with.</p>';
  const a = stats(rival, Math.max(1, +f.tm || 1), f.ts), b = stats(ME, Math.max(1, +f.mm || 1), f.ms);
  const summary = s => [new Date(s.start).toLocaleDateString(), s.daily.length, s.subs.length, s.list.length, s.daily.filter(Boolean).length, s.streak, (s.list.length / s.daily.length * 7).toFixed(1), s.list.length ? (s.subs.filter(x => s.done.has(pid(x.problem))).length / s.list.length).toFixed(2) : '–', s.rating.length, s.rating.at(-1)?.v ?? '–', s.moves.length ? Math.max(...s.moves) : '–', s.moves.length ? Math.min(...s.moves) : '–'];
  const A = summary(a), B = summary(b);
  const labels = ['Range starts', 'Days covered', 'Submissions', 'Problems solved', 'Active days', 'Longest streak', 'Solved per week', 'Attempts per solve', 'Contests', 'Rating at end', 'Best change', 'Worst change'];
  const hardest = s => s.list.reduce((o, p) => { p.tags.forEach(t => o[t] = Math.max(o[t] || 0, p.rating || 0)); return o; }, {});
  const ha = hardest(a), hb = hardest(b);
  const topics = duel(count(a.list, p => p.tags), count(b.list, p => p.tags)).sort((p, q) => (q[1] - q[2]) - (p[1] - p[2]));
  const verdicts = s => count(s.subs, x => (x.verdict || 'TESTING').replaceAll('_', ' ').toLowerCase());
  gap = unsolved(a.list).sort((p, q) => (p.rating || 0) - (q.rating || 0));
  const key = `<p class="muted"><b class="them">■</b> ${esc(rival.handle)} &nbsp; <b class="me">■</b> you</p>`;
  return `${key}<section>${table(['', `${esc(rival.handle)}, ${+f.tm} months`, `You, ${+f.mm} months`], labels.map((l, i) => [l, A[i], B[i]]), '')}</section>
  <section><h2>Rating by day</h2>${duelRating(a, b)}</section><section><h2>Submissions per day</h2><p class="muted">Theirs above the line, yours below. Hover for numbers.</p>${duelDaily(a, b)}</section>
  <section><h2>Solved by problem rating</h2>${columns([{ name: rival.handle, color: '#e8e4dc', data: count(a.list, p => p.rating || 'unrated') }, { name: 'You', color: '#c0303f', data: count(b.list, p => p.rating || 'unrated') }])}</section>
  <section><h2>Topics, your biggest gaps first</h2>${table(['Topic', 'Theirs', 'Yours', 'Their hardest', 'Your hardest'], topics.map(([t, x, y]) => [esc(t), x, y, ha[t] || '–', hb[t] || '–']), 'No topics yet.')}</section>
  <section><h2>Verdicts</h2>${duelBars(duel(verdicts(a), verdicts(b)))}</section>
  <section><h2>They solved, you have not</h2><div class="filters"><label>Rating ${select('grm', [['eq', 'exactly'], ['min', 'and above'], ['max', 'and below'], ['between', 'between']])}</label><input data-f="gv" type="number" step="100" placeholder="e.g. 1500" aria-label="Rating" value="${esc(f.gv)}"><input data-f="gv2" type="number" step="100" placeholder="Upper (between only)" aria-label="Upper rating" value="${esc(f.gv2)}">${my.sets.length ? select('set', my.sets.map((x, i) => [String(i), x.name])) : ''}</div><div id="gap">${gapRows()}</div></section>`;
}
function gapList() {
  const v = +f.gv, lo = v && f.grm !== 'max' ? v : 0, hi = !v || f.grm === 'min' ? 0 : f.grm === 'between' ? +f.gv2 : v;
  return gap.filter(p => (!lo || p.rating >= lo) && (!hi || p.rating <= hi));
}
function gapRows() {
  const list = gapList(), have = new Set((curSet()?.items || []).map(pid));
  return `<p><button data-act="gap">Add ${list.filter(p => !have.has(pid(p))).length} to ${esc(curSet()?.name || 'a new set')}</button></p>` + table(['Problem', 'Rating', ''], list.slice(0, f.limit).map(p => [link(p), rt(p.rating), have.has(pid(p)) ? 'Added' : '']), 'No problems match.') + more(list.length);
}
/* ---------- peers: sheets that fill themselves ---------- */
const inCaps = (set, p) => (!set.lo || p.rating >= set.lo) && (!set.hi || p.rating <= set.hi);
function feed(set, friend, subs) { // only first solves from the day the friend was added
  const first = new Map();
  [...subs].reverse().forEach(x => { if (x.verdict === 'OK' && x.problem.contestId && !first.has(pid(x.problem))) first.set(pid(x.problem), x); });
  let added = 0;
  first.forEach((x, k) => {
    if (x.creationTimeSeconds * 1000 < friend.since || !inCaps(set, x.problem) || (set.removed || []).includes(k)) return;
    let item = set.items.find(p => pid(p) === k);
    if (!item) { item = { ...x.problem, auto: true }; set.items.push(item); added++; }
    item.rating = x.problem.rating;
    item.by = [...new Set([...(item.by || []), friend.handle])];
  });
  return added;
}
let syncing = false;
async function syncPeers() {
  const handles = [...new Set(my.sets.flatMap(x => (x.peers || []).map(f => f.handle)))];
  if (syncing || !handles.length) return;
  syncing = true;
  let added = 0; const failed = [];
  for (const [i, h] of handles.entries()) {
    say(`Checking friends: ${i + 1} of ${handles.length}…`);
    try {
      const subs = await api('user.status', `handle=${encodeURIComponent(h)}&from=1&count=1000`);
      my.sets.forEach(set => (set.peers || []).filter(f => f.handle === h).forEach(friend => added += feed(set, friend, subs)));
      save();
    } catch { failed.push(h); }
  }
  syncing = false;
  if ($('#set')) $('#set').innerHTML = setRows();
  say(`${added} new problems from friends.${failed.length ? ' Could not check: ' + failed.join(', ') : ''}`);
}
setInterval(syncPeers, 10 * 60000);
async function addFriend() {
  const h = $('#friend').value.trim(), set = my.sets[+$('#into').value];
  if (!h || !set) return say('Enter a handle and create a sheet first.');
  if ((set.peers || []).some(f => f.handle.toLowerCase() === h.toLowerCase())) return say('That friend is already in this sheet.');
  say(`Checking ${h}…`);
  try {
    const [user] = await api('user.info', 'handles=' + encodeURIComponent(h));
    (set.peers ||= []).push({ handle: user.handle, since: midnight(Date.now()) });
    save(); render(); syncPeers();
  } catch (e) { say(`Could not add “${h}”: ${e.message}`); }
}

/* ---------- gold ---------- */
function setGold(key, on, p, tell = true) {
  if (on && !my.gold[key]) {
    my.gold[key] = my.trash[key] || { p, note: '', code: '', stage: 0, due: Date.now() + GAPS[0] * DAY };
    delete my.trash[key];
  } else if (!on && my.gold[key]) {
    my.trash[key] = my.gold[key]; // notes and photos come back if starred again
    delete my.gold[key];
  }
  if (tell && on) window.sensei?.say('gold');
  if (tell) window.postMessage({ cpt: 'set', key, on, p: p || (my.gold[key] || my.trash[key])?.p }, location.origin);
}
addEventListener('message', e => {
  if (!ready || e.source !== window || e.data?.cpt !== 'stars') return;
  let changed = false;
  Object.entries(e.data.stars).forEach(([key, x]) => {
    if (!x.at || x.at <= (my.starSeen[key] || 0)) return;
    my.starSeen[key] = x.at;
    if (x.p && Array.isArray(x.p.tags)) { setGold(key, x.on, x.p, false); changed = true; }
  });
  if (!told) { told = true; window.postMessage({ cpt: 'have', list: Object.entries(my.gold).map(([key, g]) => ({ key, p: g.p })) }, location.origin); }
  if (changed) { save(); if (!document.activeElement?.matches('textarea, input')) render(); }
});
function fromLink(text, name) {
  const m = text.match(/codeforces\.com\/(?:(?:contest|gym)\/(\d+)\/problem|problemset\/(?:problem|gymProblem)\/(\d+)|group\/\w+\/contest\/(\d+)\/problem)\/(\w+)/);
  if (!m) return say('Paste the link of a Codeforces problem page.');
  const contestId = +(m[1] || m[2] || m[3]), index = m[4].toUpperCase(), key = contestId + index;
  const known = D.problems.find(p => pid(p) === key) || D.subs.map(x => x.problem).find(p => pid(p) === key);
  return { ...(known || { contestId, index, tags: [], name: `Problem ${key}` }), ...(name && { name }), url: 'https://' + m[0] };
}
function addByLink() {
  const p = fromLink($('#glink').value, $('#gname').value.trim());
  if (!p) return;
  setGold(pid(p), true, p); save(); render(); say(`${pid(p)} is Gold.`);
}
function addToSet() {
  const set = curSet(), text = $('#slink').value.trim(), name = $('#sname').value.trim(), rating = +$('#srating').value || undefined;
  let p;
  if (/codeforces\.com\/.*problem/.test(text)) p = fromLink(text, name);
  else {
    let u;
    try { u = new URL(text); } catch { return say('Paste a full problem link, starting with https://'); }
    if (!/^https?:$/.test(u.protocol)) return say('Only web links can be added.');
    const site = u.hostname.replace('www.', '');
    p = { ext: true, contestId: 'ext:', index: u.href, url: u.href, name: name || `${u.pathname.split('/').filter(Boolean).pop() || site} (${site})`, tags: [] };
  }
  if (!p) return;
  if (rating) p.rating = rating;
  if (set.items.some(x => pid(x) === pid(p))) return say('Already in this set.');
  set.items.push(p); set.removed = (set.removed || []).filter(k => k !== pid(p)); save(); render();
  say(solved(ME.subs).has(pid(p)) ? 'Added. You already solved it, so choose “Show solved” to see it.' : `Added ${pid(p)}.`);
}

/* ---------- gold list ---------- */
let opened = {}; // { key, tab, note }
function goldRows() {
  const all = Object.entries(my.gold), sign = f.gsort === 'desc' ? -1 : 1;
  const list = all.filter(([, g]) => (!f.gtag || g.p.tags.includes(f.gtag)) && (!f.grate || g.p.rating === +f.grate));
  if (f.gsort) list.sort((a, b) => ((a[1].p.rating || 0) - (b[1].p.rating || 0)) * sign);
  if (!list.length) return `<p class="muted">${all.length ? 'No Gold Problems match.' : 'No Gold Problems yet. Use the star, Mark Gold or a link.'}</p>`;
  return `<div class="scroll"><table><tr><th></th><th>Problem</th><th>Rating</th><th>Topics</th><th>Revision</th><th></th></tr>${list.map(([id, g]) => {
    const state = !g.due ? 'complete' : g.due <= Date.now() ? 'due now' : 'due ' + new Date(g.due).toLocaleDateString();
    const btn = (tab, label) => `<button data-panel="${esc(id)}" data-tab="${tab}" aria-expanded="${opened.key === id && opened.tab === tab}">${label}</button>`;
    return `<tr><td><button class="star" data-gold="${esc(id)}" title="Remove from Gold">★</button></td><td>${link(g.p)}</td><td>${g.rt(p.rating)}</td><td>${esc(g.p.tags.join(', '))}</td>
      <td>${state}<br><input class="days" type="number" min="1" data-days="${esc(id)}" value="${g.days || ''}" placeholder="3" aria-label="Remind me in days"> days <button data-review="${esc(id)}">Revised</button></td>
      <td class="acts">${btn('solution', 'Solution')} ${btn('approach', 'Approach')}</td></tr>${opened.key === id ? `<tr><td colspan="6" data-card="${esc(id)}">${panel(id, g)}</td></tr>` : ''}`;
  }).join('')}</table></div>`;
}
function panel(id, g) {
  if (opened.tab === 'solution') {
    const sub = ME.subs.find(x => x.verdict === 'OK' && pid(x.problem) === id);
    const mine = !sub ? '<p class="muted">No accepted submission of yours found.</p>' : code[sub.id] ? `<pre>${esc(code[sub.id])}</pre>` : `<p><a target="_blank" rel="noopener" href="https://codeforces.com/${sub.problem.contestId >= 100000 ? 'gym' : 'contest'}/${+sub.problem.contestId}/submission/${+sub.id}">Open your accepted submission</a></p>`;
    return mine + (g.code || opened.add ? `<textarea class="code" data-code="${esc(id)}" aria-label="Your code" placeholder="Paste code" spellcheck="false">${esc(g.code)}</textarea>` : '<button data-more="1">+ Code</button>');
  }
  const pics = (photos[id] || []).map((src, i) => src.startsWith('data:image/') ? `<figure><img src="${esc(src)}" alt="Approach ${i + 1}"><button data-unphoto="${esc(id)}" data-i="${i}">Delete photo</button></figure>` : '').join('');
  return (g.note || opened.add ? `<textarea data-note="${esc(id)}" aria-label="Notes" placeholder="Key idea, mistake, what to remember">${esc(g.note)}</textarea>` : '<button data-more="1">+ Note</button>') + `<div class="photos">${pics}</div><label class="muted">+ Photo <input type="file" accept="image/*" multiple data-photo="${esc(id)}"></label>`;
}

const savePhotos = () => db('photos', photos).catch(() => say('Could not save the photo. Storage may be full.'));
async function addPhotos(key, files) {
  for (const file of files) {
    try {
      const img = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      (photos[key] ||= []).push(c.toDataURL('image/jpeg', .85));
    } catch { say('That file is not a picture.'); }
  }
  await savePhotos(); render();
}
addEventListener('paste', e => {
  const card = e.target.closest?.('[data-card]'), files = [...e.clipboardData.files];
  if (card && files.length) { e.preventDefault(); addPhotos(card.dataset.card, files); }
});

const rowsFor = { '#algorithms': () => algoList(), '#compare': () => compareRows(), '#problems': () => problemRows(), '#solutions': () => solutionRows() + `<section>${otherRows()}</section>`, '#practice-sets': browseRows };

/* ---------- other sites (no ratings; yours only) ---------- */
let atc = { user: '', subs: [] }, atcBusy = false;
const clean = url => url.split(/[?#]/)[0].replace(/\/$/, '');
const viewingMe = () => !my.handle || D.sample || D.user.handle === my.handle;
const atcUrl = x => `https://atcoder.jp/contests/${x.contest_id}/tasks/${x.problem_id}`;
function otherSolves() { // one entry per solved problem, first time only
  if (!viewingMe()) return [];
  const all = atc.subs.filter(x => x.result === 'AC').map(x => ({ url: atcUrl(x), name: x.problem_id, site: 'AtCoder', at: x.epoch_second * 1000 })).sort((a, b) => a.at - b.at);
  const first = new Map();
  all.forEach(x => { if (!first.has(x.url)) first.set(x.url, x); });
  return [...first.values()];
}
const activity = () => viewingMe() ? atc.subs.map(x => x.epoch_second * 1000) : []; // every attempt, for the heatmap
async function syncAtcoder() {
  const user = my.atcoder;
  if (!user || atcBusy) return;
  atcBusy = true;
  try {
    if (atc.user !== user) atc = { user, subs: [] };
    const seen = new Set(atc.subs.map(x => x.id));
    let from = atc.subs.reduce((m, x) => Math.max(m, x.epoch_second), 0);
    for (let page = 0; page < 40; page++) {
      const res = await fetch(`https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?user=${encodeURIComponent(user)}&from_second=${from}`);
      if (!res.ok) throw new Error(`error ${res.status}`);
      const list = await res.json();
      list.filter(x => !seen.has(x.id)).forEach(x => { seen.add(x.id); atc.subs.push(x); });
      if (list.length < 500) break;
      from = Math.max(...list.map(x => x.epoch_second)) + 1;
      await new Promise(r => setTimeout(r, 1200));
    }
    await db('atc', atc);
    render(); say(atc.subs.length ? '' : 'AtCoder returned no submissions. Check the handle.');
  } catch (e) { say(`AtCoder sync failed: ${e.message}`); }
  atcBusy = false;
}
setInterval(syncAtcoder, 10 * 60000);
function otherRows() {
  const from = f.from ? +new Date(f.from + 'T00:00') : 0, to = f.to ? +new Date(f.to + 'T23:59:59') : Infinity;
  const list = otherSolves().filter(x => x.at >= from && x.at <= to).reverse();
  return `<h2>AtCoder</h2>` + table(['Date', 'Problem'], list.slice(0, f.limit).map(x => [new Date(x.at).toLocaleDateString(), `<a target="_blank" rel="noopener" href="${esc(x.url)}">${esc(x.name)}</a>`]), 'Nothing solved on AtCoder in this range.') + more(list.length);
}

/* ---------- dashboard stats ---------- */
function statsSection() {
  const first = new Map();
  [...D.subs].sort((a, b) => a.creationTimeSeconds - b.creationTimeSeconds).forEach(x => { if (x.verdict === 'OK' && !first.has(pid(x.problem))) first.set(pid(x.problem), x); });
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const week = new Date(day); week.setDate(week.getDate() - (week.getDay() + 6) % 7);
  const others = otherSolves();
  const since = t => [...first.values()].filter(x => x.creationTimeSeconds * 1000 >= t).length + others.filter(x => x.at >= t).length;
  const sites = others.reduce((o, x) => (o[x.site] = (o[x.site] || 0) + 1, o), { Codeforces: first.size });
  const rated = [...first.values()].map(x => x.problem.rating).filter(Boolean);
  window.cpStats = { today: since(+day), week: since(+week) };
  const tile = (label, v) => `<div class="tile"><b>${v}</b><span>${label}</span></div>`;
  return `<section><h2>Stats</h2><div class="tiles">${tile('Solved today', window.cpStats.today)}${tile('Solved this week', window.cpStats.week)}${tile('Highest rated solve', rated.length ? Math.max(...rated) : '–')}${tile('Lowest rated solve', rated.length ? Math.min(...rated) : '–')}${tile('Total solved, all sites', first.size + others.length)}${Object.entries(sites).map(([k, v]) => tile(esc(k), v)).join('')}</div></section>`;
}

/* ---------- algorithms ---------- */
const LANGS = { cpp: 'C++', py: 'Python', java: 'Java' };
let editing = -1;
function algoList() {
  const q = (f.aq || '').toLowerCase();
  const rows = my.algos.map((a, i) => ({ ...a, i })).filter(a => `${a.title} ${a.topic} ${LANGS[a.lang]}`.toLowerCase().includes(q));
  return rows.map(a => `<div class="note"><details><summary><b>${esc(a.title)}</b> <span class="muted">${esc(a.topic)} · ${LANGS[a.lang] || ''}</span></summary><pre class="wide">${esc(a.code)}</pre></details>
    <div class="filters"><button data-algo="copy" data-i="${a.i}">Copy</button><button data-algo="down" data-i="${a.i}">Download</button>${a.path ? `<a class="btn" href="vscode://file/${esc(encodeURI(a.path.replaceAll('\\', '/').replace(/^\//, '')))}">Open in VS Code</a>` : ''}<button data-algo="edit" data-i="${a.i}">Edit</button><button data-algo="del" data-i="${a.i}">Delete</button></div></div>`).join('') || '<p class="empty">No algorithms yet. Save your sieve first.</p>';
}
function algoAction(kind, i) {
  const a = my.algos[i];
  if (kind === 'save') {
    const title = $('#atitle').value.trim(), source = $('#acode').value;
    if (!title || !source.trim()) return say('A title and code are both needed.');
    const item = { title, topic: $('#atopic').value.trim(), lang: $('#alang').value, path: $('#apath').value.trim().replace(/^"|"$/g, ''), code: source };
    if (editing >= 0) my.algos[editing] = item; else my.algos.push(item);
    editing = -1; save(); return render();
  }
  if (kind === 'edit') { editing = i; render(); return scrollTo(0, 0); }
  if (kind === 'del') { if (confirm(`Delete “${a.title}”?`)) { my.algos.splice(i, 1); editing = -1; save(); render(); } return; }
  if (kind === 'copy') return navigator.clipboard.writeText(a.code).then(() => say('Copied.'), () => say('Could not copy.'));
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([a.code], { type: 'text/plain' })), download: a.lang === 'java' ? (a.code.match(/public\s+class\s+(\w+)/)?.[1] || 'Main') + '.java' : a.title.replace(/\W+/g, '_') + '.' + a.lang });
  link.click();
}

/* ---------- pages ---------- */
let f = { q: '', tag: '', min: '', max: '', state: '', group: 'topic', from: '', to: '', all: '', set: '0', tag2: '', min2: '', max2: '', from2: '', to2: '', phase: '', limit: 100, months: '', aq: '', gtag: '', grate: '', gsort: '', srate: '', sorder: 'asc', show: '', tm: '5', mm: '4', rmode: 'eq', ts: '', ms: '', grm: 'min', gv: '', gv2: '' };
const more = n => n > f.limit ? `<p><button data-act="more">Show more (${n - f.limit} left)</button></p>` : '';
function problemRows() {
  const done = solved(ME.subs);
  const listed = new Set(D.problems.map(pid));
  const pool = [...new Map(D.subs.map(s => [pid(s.problem), s.problem])).values()].filter(p => !listed.has(pid(p))).concat(D.problems);
  const list = pool.filter(p =>
    (!f.q || `${pid(p)} ${p.name}`.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.tag || (p.tags || []).includes(f.tag)) &&
    (!f.min || p.rating >= +f.min) && (!f.max || p.rating <= +f.max) &&
    (!f.state || (f.state === 'gold' ? my.gold[pid(p)] : done.has(pid(p)) === (f.state === 'solved'))));
  if (f.psort) list.sort((a, b) => ((a.rating || 0) - (b.rating || 0)) * (f.psort === 'asc' ? 1 : -1));
  return `<p class="muted">${list.length} problems, showing ${Math.min(f.limit, list.length)}</p>` + table(['ID', 'Problem', 'Rating', 'Topics', 'Status', ''], list.slice(0, f.limit).map(p => [esc(pid(p)), link(p), rt(p.rating), esc(p.tags.join(', ')), done.has(pid(p)) ? 'Solved' : 'Open', goldBtn(p)]), 'No problems match these filters.') + more(list.length);
}
const select = (name, opts) => `<select data-f="${name}" aria-label="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${f[name] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;

const views = {
  dashboard() {
    const u = D.user;
    return `<section class="lead"><div><p class="muted">${esc(u.handle)} · ${esc(u.rank || 'unrated')}</p><div class="big">${u.rating ?? '–'}</div><p class="muted">Max ${u.maxRating ?? '–'} · ${solved().size + otherSolves().length} solved</p></div><div>${chart()}</div></section>
    <div class="cols today"><section><h2>Due for revision</h2>${due().slice(0, 5).map(g => `<div class="row">${link(g.p)}<a href="#gold-problems">Review</a></div>`).join('') || '<p class="muted">Nothing due. Mark problems Gold to schedule them.</p>'}</section>
    <section><h2>Next contests</h2>${upcoming().slice(0, 3).map(c => `<div class="row"><span>${esc(c.name)}</span><span class="muted">${when(c.startTimeSeconds)}</span></div>`).join('') || '<p class="muted">None loaded.</p>'}</section></div>
    <section><h2>Recent submissions</h2>${table(['Problem', 'Verdict', 'When'], [
      ...D.subs.slice(0, 8).map(s => ({ at: s.creationTimeSeconds * 1000, cells: [link(s.problem), esc((s.verdict || 'TESTING').replaceAll('_', ' ').toLowerCase())] })),
      ...(viewingMe() ? atc.subs.map(x => ({ at: x.epoch_second * 1000, cells: [`<a target="_blank" rel="noopener" href="${esc(atcUrl(x))}">${esc(x.problem_id)}</a> <span class="muted">AtCoder</span>`, esc(x.result)] })) : []),
    ].sort((a, b) => b.at - a.at).slice(0, 8).map(r => [...r.cells, new Date(r.at).toLocaleDateString()]), 'No submissions yet.')}</section>
    ${statsSection()}
    <section><h2>Practice, last 12 months</h2>${heat()}</section>`;
  },
  problems() {
    const tags = [...new Set(D.problems.flatMap(p => p.tags).concat(D.subs.flatMap(s => s.problem.tags)))].sort();
    return `<div class="filters"><input data-f="q" placeholder="Search name or ID" value="${esc(f.q)}">${select('tag', [['', 'All topics'], ...tags.map(t => [t, t])])}<input data-f="min" type="number" step="100" placeholder="Min rating" value="${esc(f.min)}"><input data-f="max" type="number" step="100" placeholder="Max rating" value="${esc(f.max)}">${select('state', [['', 'Any status'], ['solved', 'Solved'], ['open', 'Unsolved'], ['gold', 'Gold']])}${select('psort', [['', 'Newest first'], ['asc', 'Rating low to high'], ['desc', 'Rating high to low']])}</div><div id="rows">${problemRows()}</div>`;
  },
  'gold-problems'() {
    const tags = [...new Set(Object.values(my.gold).flatMap(g => g.p.tags))].sort();
    return `<div class="filters"><input id="glink" placeholder="Paste a problem link (gym works too)" aria-label="Problem link" size="34"><input id="gname" placeholder="Name (optional)" aria-label="Problem name"><button data-act="link">Add as Gold</button></div><div class="filters">${select('gtag', [['', 'All topics'], ...tags.map(t => [t, t])])}<input data-f="grate" type="number" step="100" placeholder="Only rating" value="${esc(f.grate)}">${select('gsort', [['', 'Order added'], ['asc', 'Rating low to high'], ['desc', 'Rating high to low']])}</div><div id="glist">${goldRows()}</div>`;
  },
  solutions() {
    return `<div class="filters"><label>From <input type="date" data-f="from" value="${esc(f.from)}"></label><label>To <input type="date" data-f="to" value="${esc(f.to)}"></label>${select('all', [['', 'Accepted only'], ['1', 'All verdicts']])}<button data-act="code">Load my code</button></div><div id="rows">${solutionRows()}<section>${otherRows()}</section></div>`;
  },
  'practice-sets'() {
    const set = curSet();
    return `<div class="filters"><input id="setName" placeholder="New set name" aria-label="New set name"><button data-act="newset">Create set</button>${my.sets.length ? select('set', my.sets.map((x, i) => [String(i), x.name])) + `<button data-rename="${+f.set || 0}">Rename</button>` : ''}</div>
    <section><div class="filters"><input data-f="srate" type="number" step="100" placeholder="Only rating" value="${esc(f.srate)}">${select('sorder', [['asc', 'Rating low to high'], ['desc', 'Rating high to low']])}${select('show', [['', 'Hide solved'], ['1', 'Show solved']])}<button data-act="sync">Sync</button></div>${set ? '<div class="filters"><input id="slink" placeholder="Problem link from any site" aria-label="Problem link" size="34"><input id="sname" placeholder="Name (optional)" aria-label="Problem name"><input id="srating" type="number" placeholder="Rating (optional)" aria-label="Problem rating"><button data-act="setlink">Add by link</button></div>' : ''}<div id="set">${setRows()}</div></section>
    <section><h2>Add from a profile</h2><div class="filters"><input id="peer" placeholder="Any Codeforces handle" aria-label="Profile handle" value="${esc(peer.handle)}"><button data-act="peer">Browse</button><input data-f="tag2" placeholder="Topic" value="${esc(f.tag2)}"><label>Rating ${select('rmode', [['eq', 'exactly'], ['min', 'and above'], ['max', 'and below'], ['between', 'between']])}</label><input data-f="min2" type="number" step="100" placeholder="e.g. 1500" value="${esc(f.min2)}"><input data-f="max2" type="number" step="100" placeholder="Upper (between only)" value="${esc(f.max2)}"></div><div class="filters"><label>Their first <input data-f="months" type="number" min="1" value="${esc(f.months)}" aria-label="Their first months"> months</label><label>From <input type="date" data-f="from2" value="${esc(f.from2)}"></label><label>To <input type="date" data-f="to2" value="${esc(f.to2)}"></label></div><div id="rows">${browseRows()}</div></section>`;
  },
  peers() {
    const num = (i, k, set) => `<input type="number" step="100" data-cap="${i}:${k}" value="${set[k] || ''}" placeholder="${k === 'lo' ? 'Lower' : 'Upper'}" aria-label="${k === 'lo' ? 'Lower' : 'Upper'} rating">`;
    return `<section><h2>New sheet</h2><div class="filters"><input id="sheetName" placeholder="Name, e.g. Batchmates" aria-label="Sheet name"><input id="lo" type="number" step="100" placeholder="Lower (optional)" aria-label="Lower rating"><input id="hi" type="number" step="100" placeholder="Upper (optional)" aria-label="Upper rating"><button data-act="sheet">Create sheet</button></div></section>
    <section><h2>Add a friend</h2><div class="filters"><input id="friend" placeholder="Codeforces handle" aria-label="Friend handle"><select id="into" aria-label="Sheet">${my.sets.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('')}</select><button data-act="friend">Add friend</button><button data-act="peersync">Check now</button></div><p class="muted">Only problems they solve from the day you add them are included.</p></section>
    ${my.sets.map((set, i) => `<div class="note"><h2>${esc(set.name)}</h2><div class="filters">Ratings ${num(i, 'lo', set)} to ${num(i, 'hi', set)}<button data-open="${i}">Open sheet</button><button data-rename="${i}">Rename</button></div>${(set.peers || []).map((friend, j) => `<div class="row"><span>${esc(friend.handle)} <span class="muted">since ${new Date(friend.since).toLocaleDateString()}</span></span><button data-unfriend="${i}:${j}">Remove</button></div>`).join('') || '<p class="muted">No friends in this sheet.</p>'}</div>`).join('')}`;
  },
  compare() {
    return `<div class="filters"><input id="rival" placeholder="Their handle" aria-label="Their handle" value="${esc(rival?.handle)}"><button data-act="rival">Compare</button></div><div class="filters"><label>Theirs: <input data-f="tm" type="number" min="1" value="${esc(f.tm)}"> months from <input data-f="ts" type="month" placeholder="YYYY-MM" value="${esc(f.ts)}"></label></div><div class="filters"><label>Yours: <input data-f="mm" type="number" min="1" value="${esc(f.mm)}"> months from <input data-f="ms" type="month" placeholder="YYYY-MM" value="${esc(f.ms)}"></label></div><p class="muted">Leave a starting month blank to begin at that person's first submission.</p><div></div><div id="rows">${compareRows()}</div>`;
  },
  algorithms() {
    const a = my.algos[editing] || { title: '', topic: '', lang: 'cpp', path: '', code: '' };
    return `<section><h2>${editing >= 0 ? 'Edit algorithm' : 'Save an algorithm'}</h2><div class="filters"><input id="atitle" placeholder="Title, e.g. Sieve" aria-label="Title" value="${esc(a.title)}"><input id="atopic" placeholder="Topic" aria-label="Topic" value="${esc(a.topic)}"><select id="alang" aria-label="Language">${Object.entries(LANGS).map(([v, t]) => `<option value="${v}" ${v === a.lang ? 'selected' : ''}>${t}</option>`).join('')}</select><label>Load from a file <input type="file" id="afile" accept=".cpp,.cc,.py,.java"></label></div>
      <textarea id="acode" class="code tall" placeholder="Paste code here" aria-label="Code" spellcheck="false">${esc(a.code)}</textarea>
      <div class="filters"><input id="apath" size="48" placeholder="Full file path on this computer (for Open in VS Code)" aria-label="File path" value="${esc(a.path)}"><button data-algo="save">Save</button></div></section>
      <div class="filters"><input data-f="aq" placeholder="Search title, topic or language" aria-label="Search" value="${esc(f.aq)}"></div><div id="rows">${algoList()}</div>`;
  },
  contests() {
    return `<section><h2>Upcoming</h2>${calendar(upcoming())}</section><section><h2>Your contests</h2>${[...D.rating].reverse().slice(0, 30).map(c => `<div class="note">${esc(c.contestName)} <span class="muted">rank ${c.rank}, rating ${c.newRating}</span><textarea data-cnote="${+c.contestId}" aria-label="Contest notes" placeholder="What went wrong?">${esc(my.cnotes[c.contestId])}</textarea></div>`).join('') || '<p class="muted">No rated contests yet.</p>'}</section>`;
  },
  analytics() {
    const list = [...solved().values()], done = solved();
    const mine = new Set(D.rating.map(c => c.contestId));
    const tried = D.subs.map(s => s.problem).concat(D.problems.filter(p => mine.has(p.contestId)));
    const up = [...new Map(tried.filter(p => mine.has(p.contestId) && !done.has(pid(p))).map(p => [pid(p), p])).values()];
    return `<section><h2>Solved by problem rating</h2>${columns([{ name: D.user.handle, color: '#c0303f', data: count(list, p => p.rating || 'unrated') }])}</section><div class="cols"><section><h2>Solved by topic</h2>${bars(byValue(count(list, p => p.tags)))}</section><div><section><h2>Verdicts</h2>${bars(byValue(count(D.subs, s => (s.verdict || 'TESTING').replaceAll('_', ' ').toLowerCase())))}</section></div></div>
    <section><h2>Upsolve queue</h2>${table(['Problem', 'Rating', ''], up.slice(0, 30).map(p => [link(p), rt(p.rating), goldBtn(p)]), 'Nothing left to upsolve.')}</section>`;
  },
  goals() {
    const week = new Date(); week.setHours(0, 0, 0, 0); week.setDate(week.getDate() - (week.getDay() + 6) % 7);
    const first = {};
    ME.subs.filter(s => s.verdict === 'OK').forEach(s => { const k = pid(s.problem); first[k] = Math.min(first[k] || Infinity, s.creationTimeSeconds * 1000); });
    const n = Object.values(first).filter(t => t >= week).length + otherSolves().filter(x => x.at >= week).length;
    const goal = (label, key, now) => `<section><h2>${label}</h2><p>${now} of <input type="number" min="1" data-goal="${key}" value="${+my.goals[key]}" aria-label="${label} target"></p><div class="bar"><span></span><span><i style="width:${Math.min(100, now / my.goals[key] * 100)}%"></i></span><span></span></div></section>`;
    return goal('Target rating', 'rating', ME.rating.at(-1)?.newRating || 0) + goal('New problems this week', 'weekly', n);
  },
  settings() {
    return `<section><h2>Opening scene</h2><button data-act="replay">Play it again</button></section><section><h2>Backup</h2><p class="muted">Gold Problems, notes and goals stay in this browser. Export them regularly.</p><div class="filters"><button data-act="export">Export JSON</button><input type="file" id="import" accept=".json" aria-label="Import backup"></div></section><section><h2>Codeforces API key</h2><p class="muted">${creds ? 'A key is saved in this browser.' : 'Needed to show your own code. Create one at codeforces.com/settings/api.'} It is never included in backups.</p><div class="filters"><input id="key" type="password" placeholder="Key" aria-label="API key"><input id="secret" type="password" placeholder="Secret" aria-label="API secret"><button data-act="creds">Save key</button><button data-act="nocreds">Delete key and code</button></div></section><section><h2>My handle</h2><p class="muted">Compare and sync always use this: ${esc(my.handle || 'not set')}</p><div class="filters"><input id="myh" placeholder="Your handle" aria-label="Your handle"><button data-act="myh">Save my handle</button></div></section><section><h2>AtCoder handle</h2><p class="muted">${esc(my.atcoder || 'Not set')}. Counted in your stats; no AtCoder rating is shown.</p><div class="filters"><input id="atch" placeholder="AtCoder handle" aria-label="AtCoder handle"><button data-act="atc">Save and sync</button></div></section><section><h2>Sample data</h2><button data-act="forget">Forget handle and show sample data</button></section>`;
  }
};
const ICONS0 = ['M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', 'M9 7l-5 5 5 5M15 7l5 5-5 5', 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2L6.4 20l1.3-6.2L3 9.5l6.3-.7z', 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', 'M4 20V10M10 20V4M16 20v-7M21 20H3', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'];
const ICONS = [...ICONS0.slice(0, 5), 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4', ...ICONS0.slice(5)];
ICONS.splice(5, 0, 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 7M18 15c3 .5 4 3 4 6');
ICONS.splice(5, 0, 'M8 4c-3 0-1 7-4 8 3 1 1 8 4 8M16 4c3 0 1 7 4 8-3 1-1 8-4 8');
const icon = i => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[i]}"/></svg>`;
function render() {
  const page = PAGES.find(p => '#' + slug(p) === location.hash) || PAGES[0];
  $('#title').textContent = page;
  queueMicrotask(() => window.sensei?.page(page));
  if (page === 'Practice Sets' && my.lastSet !== f.set) { my.lastSet = f.set; save(); }
  $('#nav').innerHTML = PAGES.map((p, i) => ({ 1: '<h3>Practice</h3>', 6: '<h3>People</h3>', 8: '<h3>Progress</h3>', 11: '<hr>' }[i] || '') + `<a href="#${slug(p)}" ${p === page ? 'aria-current="page"' : ''}>${icon(i)}${p}</a>`).join('');
  $('#view').innerHTML = (D.sample ? '<p class="muted">Sample data. Enter your handle above to load your own.</p><br>' : '') + views[slug(page)]();
}

/* ---------- handle suggestions ---------- */
let names = null;
async function loadNames() {
  if (names) return;
  names = [];
  try {
    let c = await db('names');
    if (!c || Date.now() - c.at > 7 * DAY) {
      const users = await api('user.ratedList', 'activeOnly=false&includeRetired=false');
      c = { at: Date.now(), list: users.map(u => u.handle) };
      await db('names', c);
    }
    names = c.list;
  } catch { names = null; }
}
const datalist = document.body.appendChild(Object.assign(document.createElement('datalist'), { id: 'handles' }));
const isHandle = el => el.name === 'handle' || ['peer', 'rival', 'myh', 'friend'].includes(el.id);
document.addEventListener('focusin', e => { if (isHandle(e.target)) { e.target.setAttribute('list', 'handles'); loadNames(); } });
document.addEventListener('input', e => {
  if (!isHandle(e.target)) return;
  const q = e.target.value.toLowerCase();
  datalist.innerHTML = q.length < 2 || !names ? '' : names.filter(n => n.toLowerCase().startsWith(q)).slice(0, 8).map(n => `<option value="${esc(n)}">`).join('');
});

const tip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tip', hidden: true }));
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('[data-tip]');
  tip.hidden = !t;
  if (!t) return;
  tip.textContent = t.dataset.tip;
  tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px';
  tip.style.top = e.clientY - 34 + 'px';
});

/* ---------- events ---------- */
$('#handleForm').onsubmit = e => { e.preventDefault(); const h = e.target.handle.value.trim(); if (h) loadUser(h); };
onhashchange = () => { f.limit = 100; const m = $('main'); m.style.animation = 'none'; m.offsetWidth; m.style.animation = ''; render(); };
document.addEventListener('click', e => {
  const { algo, i: at, tick, gold, review, act, add, drop, open, unfriend, rename, unphoto, panel: card, tab, more: extra } = e.target.dataset;
  if (card) { opened = opened.key === card && opened.tab === tab ? {} : { key: card, tab }; $('#glist').innerHTML = goldRows(); return; }
  if (extra) { opened.add = true; $('#glist').innerHTML = goldRows(); return; }
  if (act === 'setlink') return addToSet();
  if (e.target.tagName === 'IMG') return e.target.classList.toggle('big');
  if (act === 'link') return addByLink();
  if (unphoto) {
    if (confirm('Delete this photo?')) { photos[unphoto].splice(+e.target.dataset.i, 1); savePhotos(); render(); }
    return;
  }
  if (rename) {
    const name = prompt('New name', my.sets[rename].name)?.trim();
    if (name) { my.sets[rename].name = name; save(); render(); }
    return;
  }
  if (act === 'friend') return addFriend();
  if (act === 'peersync') return syncPeers();
  if (open) { f.set = open; location.hash = 'practice-sets'; return; }
  if (unfriend) { const [i, j] = unfriend.split(':'); my.sets[i].peers.splice(j, 1); save(); return render(); }
  if (act === 'sheet') {
    const name = $('#sheetName').value.trim();
    if (!name) return say('Give the sheet a name.');
    const lo = +$('#lo').value || 0, hi = +$('#hi').value || 0;
    if (lo && hi && lo > hi) return say('The lower limit is above the upper limit.');
    my.sets.push({ name, items: [], lo, hi, peers: [] }); save(); return render();
  }
  if (act === 'atc') { my.atcoder = $('#atch').value.trim(); atc = { user: '', subs: [] }; db('atc', atc); save(); render(); return syncAtcoder(); }
  if (algo) return algoAction(algo, at === undefined ? -1 : +at);
  if (tick) { const p = curSet().items.find(p => pid(p) === tick); p.done = !p.done; save(); $('#set').innerHTML = setRows(); return; }
  if (act === 'code') return loadCode();
  if (act === 'replay') return window.playIntro(true);
  if (act === 'sync') return syncMine();
  if (act === 'rival') return loadRival($('#rival').value.trim());
  if (act === 'myh') {
    const h = $('#myh').value.trim();
    if (h) { my.handle = h; ME = { subs: [], rating: [] }; save(); loadUser(h); }
    return;
  }
  if (act === 'gap') {
    if (!curSet()) { my.sets.push({ name: `From ${rival.handle}`, items: [] }); f.set = String(my.sets.length - 1); }
    const have = new Set(curSet().items.map(pid));
    curSet().items.push(...gapList().filter(p => !have.has(pid(p))));
    save(); render(); return say(`Added to ${curSet().name}.`);
  }
  if (act === 'more') { f.limit += 100; $('#rows').innerHTML = rowsFor[location.hash](); return; }
  if (act === 'peer') return loadPeer($('#peer').value.trim());
  if (act === 'creds') {
    const key = $('#key').value.trim(), secret = $('#secret').value.trim();
    if (!key || !secret) return say('Enter both the key and the secret.');
    creds = { key, secret }; db('creds', creds); render(); return say('Key saved.');
  }
  if (act === 'nocreds') { creds = null; code = {}; db('creds', null); db('code', {}); render(); return say('Key and code deleted.'); }
  if (act === 'newset') {
    const name = $('#setName').value.trim();
    if (!name) return say('Give the set a name.');
    my.sets.push({ name, items: [] }); f.set = String(my.sets.length - 1);
  } else if (add) {
    if (!curSet()) return say('Create a set first.');
    curSet().items.push(peer.problems.find(p => pid(p) === add));
  } else if (act === 'addall') {
    if (!curSet()) return say('Create a set first.');
    const have = new Set(curSet().items.map(pid));
    curSet().items.push(...unsolved(browseList()).filter(p => !have.has(pid(p))));
  } else if (drop) {
    (curSet().removed ||= []).push(drop);
    curSet().items = curSet().items.filter(p => pid(p) !== drop);
  } else if (gold) {
    setGold(gold, !my.gold[gold], D.problems.find(p => pid(p) === gold) || D.subs.map(x => x.problem).find(p => pid(p) === gold));
  } else if (review) {
    const g = my.gold[review];
    window.sensei?.say('revised'); g.stage++; g.days = ''; g.due = GAPS[g.stage] ? Date.now() + GAPS[g.stage] * DAY : 0;
  } else if (act === 'export') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...my, photos }, null, 2)], { type: 'application/json' }));
    a.download = 'cp-tracker-backup.json'; a.click(); return;
  } else if (act === 'forget') {
    my.handle = ''; ME = { subs: [], rating: [] }; Object.assign(D, sample());
  } else return;
  save(); render();
});
document.addEventListener('input', e => {
  const { f: key, note, cnote, code: snippet } = e.target.dataset;
  if (snippet) my.gold[snippet].code = e.target.value;
  else if (note) my.gold[note].note = e.target.value;
  else if (cnote) my.cnotes[cnote] = e.target.value;
  else if (key) { f[key] = e.target.value; f.limit = 100; if (key === 'group' || key === 'set') render(); else if (['grate'].includes(key)) $('#glist').innerHTML = goldRows(); else if (['gtag', 'gsort'].includes(key)) render(); else if (['grm', 'gv', 'gv2'].includes(key)) $('#gap').innerHTML = gapRows(); else if (['srate', 'sorder', 'show'].includes(key)) $('#set').innerHTML = setRows(); else $('#rows').innerHTML = rowsFor[location.hash](); return; }
  else return;
  save();
});
document.addEventListener('change', async e => {
  if (e.target.id === 'afile' && e.target.files[0]) {
    const file = e.target.files[0], ext = file.name.split('.').pop();
    $('#acode').value = await file.text();
    $('#alang').value = ext === 'py' ? 'py' : ext === 'java' ? 'java' : 'cpp';
    if (!$('#atitle').value) $('#atitle').value = file.name.replace(/\.\w+$/, '');
    return;
  }
  if (['tm', 'mm', 'ts', 'ms'].includes(e.target.dataset.f)) window.sensei?.duel(duelData());
  const key = e.target.dataset.goal;
  const id = e.target.dataset.days;
  if (id) { // blank means 3 days
    const n = Math.floor(+e.target.value);
    my.gold[id].days = n > 0 ? n : ''; my.gold[id].due = Date.now() + (n > 0 ? n : GAPS[0]) * DAY; save(); render();
  }
  if (e.target.dataset.cap) {
    const [i, k] = e.target.dataset.cap.split(':');
    my.sets[i][k] = +e.target.value || 0; save(); syncPeers();
  }
  if (key) { my.goals[key] = Math.max(1, +e.target.value || 1); save(); render(); }
  if (e.target.dataset.photo) return addPhotos(e.target.dataset.photo, e.target.files);
  if (e.target.id === 'import') {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (!d.gold || !d.goals || !Object.values(d.gold).every(g => Array.isArray(g.p?.tags)) || !(d.sets || []).every(x => Array.isArray(x.items) && x.items.every(p => Array.isArray(p?.tags)))) throw 0;
      const { photos: pics, ...rest } = d;
      my = { ...my, ...rest }; photos = pics || {}; save(); savePhotos(); render(); say('Backup imported.');
    } catch { say('That file is not a CP Tracker backup.'); }
  }
});

/* ---------- start ---------- */
(async () => {
  try { my = { ...my, ...(await db('my')) }; } catch { say('Browser storage is blocked, so changes will not be saved.'); }
  try { creds = await db('creds'); code = (await db('code')) || {}; } catch {}
  try { photos = (await db('photos')) || {}; } catch {}
  ready = true; window.postMessage({ cpt: 'ready' }, location.origin);
  f.set = my.sets[my.lastSet] ? my.lastSet : '0';
  render();
  window.sensei?.greet(due().length);
  if (my.handle) await loadUser(my.handle);
  loadShared();
  try { atc = (await db('atc')) || atc; render(); } catch {}
  syncAtcoder();
  syncPeers();
})();