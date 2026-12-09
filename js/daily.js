// Daily chronological puzzle (single player): state, rules, stats, view
const STATE = 'pjevankad_daily_state', STATS = 'pjevankad_daily_stats', MAX = 3;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const btn = (act, label, cls = '', off = false, i = '') => `<button class="${cls}" data-act="${act}" data-i="${i}" ${off ? 'disabled' : ''}>${label}</button>`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const todayKey = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zagreb' });
const dayBefore = k => new Date(new Date(k + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

let songs = [], st = null, key = todayKey(), isDefault = false, error = '', loading = false, num = null, now = null, shown = '', fx = '', copied = false, manual = '', onChange = () => {};
let stats = read(STATS, { played: 0, wins: 0, streak: 0, best: 0, attempts: 0, lastWin: '' });
export const init = fn => { onChange = fn; };

const MONTHS = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca'];
const dateHr = k => { const [y, m, d] = k.split('-').map(Number); return `${d}. ${MONTHS[m - 1]} ${y}.`; };
const sortedYears = () => songs.map(s => s.year).sort((a, b) => a - b);
const streakNow = () => [key, dayBefore(key)].includes(stats.lastWin) ? stats.streak : 0;
const save = () => write(STATE, st);

// Same shuffle for everyone on the same date, stable across reloads
function fresh() {
  let h = 7; for (const c of key) h = Math.imul(31, h) + c.charCodeAt(0) | 0;
  const rnd = () => (h = Math.imul(h, 1664525) + 1013904223 >>> 0) / 4294967296;
  const order = songs.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const ys = sortedYears();
  for (let k = 0; k < order.length && order.every((id, p) => songs[id].year === ys[p]); k++) order.push(order.shift());
  return { date: key, n: songs.length, order, locked: [], hints: {}, rows: [], done: false, won: false, recorded: false };
}

async function load() {
  loading = true; error = '';
  try {
    const res = await fetch('./daily-songs.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json(); key = todayKey();
    songs = data[key]; isDefault = !Array.isArray(songs) || !songs.length;
    if (isDefault) songs = data.default;
    // Challenge number counts days since "_start" (or the first date in the file)
    const iso = /^\d{4}-\d\d-\d\d$/, dates = Object.keys(data).filter(k => iso.test(k)).sort();
    const start = iso.test(data._start) ? data._start : dates[0];
    num = !isDefault && start ? Math.round((Date.parse(key) - Date.parse(start)) / 864e5) + 1 : null;
    if (!(num >= 1)) num = null;
    if (!Array.isArray(songs) || songs.length < 2 || songs.some(s => !s.title || !Number.isInteger(s.year))) throw new Error('neispravan popis pjesama');
    const saved = read(STATE, null);
    st = saved && saved.date === key && saved.n === songs.length ? saved : fresh(); save();
  } catch (e) {
    error = location.protocol === 'file:' ? 'Otvori stranicu preko lokalnog poslužitelja (vidi README), a ne izravno kao datoteku.' : 'Ne mogu učitati daily-songs.json: ' + e.message;
  }
  loading = false; onChange();
}

// Moves only among unlocked positions; green cards stay put
function moveTo(from, to) {
  const free = st.order.map((_, p) => p).filter(p => !st.locked.includes(st.order[p]));
  const a = free.indexOf(from), b = free.indexOf(to);
  if (a < 0 || b < 0 || a === b) return;
  const cards = free.map(p => st.order[p]); cards.splice(b, 0, cards.splice(a, 1)[0]);
  free.forEach((p, k) => st.order[p] = cards[k]); save();
}
export function drop(from, to) { if (st && !st.done) moveTo(from, to); }

function check() {
  const ys = sortedYears(), years = songs.map(s => s.year);
  st.order.forEach((id, p) => { if (years[id] === ys[p] && !st.locked.includes(id)) st.locked.push(id); });
  st.hints = {};
  st.order.forEach((id, p) => { if (!st.locked.includes(id)) st.hints[id] = years[id] < ys[p] ? 'up' : 'down'; });
  st.rows.push(st.order.map(id => st.locked.includes(id) ? '🟩' : '🟨').join(''));
  st.won = st.locked.length === songs.length;
  st.done = st.won || st.rows.length >= MAX;
  fx = st.won ? 'win' : 'shake';
  if (st.done && !st.recorded) {
    st.recorded = true; stats.played++; stats.attempts += st.rows.length;
    if (st.won) { stats.wins++; stats.streak = stats.lastWin === dayBefore(key) ? stats.streak + 1 : 1; stats.best = Math.max(stats.best, stats.streak); stats.lastWin = key; }
    else stats.streak = 0;
    write(STATS, stats);
  }
  save();
}

// Clipboard API first, then a hidden textarea, then manual copy
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const ta = Object.assign(document.createElement('textarea'), { value: t });
  ta.style.cssText = 'position:fixed;opacity:0'; document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  ta.remove(); return ok;
}
async function share() {
  const text = [`PjevanKad? Daily — ${key}`, `${st.won ? st.rows.length : 'X'}/${MAX}`, ...st.rows, `🔥 Niz: ${streakNow()}`].join('\n');
  copied = await copyText(text); manual = copied ? '' : text; onChange();
  if (copied) setTimeout(() => { copied = false; onChange(); }, 2000);
}

export function act(a, i) {
  if (a === 'd-retry') { load(); return; }
  if (!st) return;
  if (a === 'd-share') { share(); return; }
  if (a === 'd-play') { now = i; return; }
  if (a === 'd-stop') { now = null; return; }
  if (st.done) return;
  if (a === 'd-check') return check();
  const free = st.order.map((_, p) => p).filter(p => !st.locked.includes(st.order[p]));
  const k = free.indexOf(i), to = free[k + (a === 'd-up' ? -1 : 1)];
  if (to !== undefined) moveTo(i, to);
}

const WD = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
const vid = s => (s.youtubeId || s.youtubeUrl || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/|^)([\w-]{11})(?:$|[&?#\/])/)?.[1] || '';
export function stop() { if (now !== null) { now = null; syncNp(); } }

// The "Trenutno svira" card lives outside #app, so the video keeps playing while cards move.
// The iframe is fully visible, 16:9 and never covered.
export function syncNp() {
  const el = document.getElementById('np'); if (!el) return;
  const s = now !== null ? songs[now] : null, id = s ? vid(s) : '';
  if (el.dataset.ready && shown === id) return;
  shown = id; el.dataset.ready = '1'; el.className = id ? 'live' : 'idle';
  el.innerHTML = id
    ? `<div class="np-head"><div><small>Trenutno svira</small><strong>${esc(s.title)}</strong><span>${esc(s.artist)}</span></div><button class="ghost" data-act="d-stop" aria-label="Zatvori player">✕</button></div>
       <div class="video"><iframe src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="YouTube: ${esc(s.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`
    : `<div class="np-head"><div><small>Trenutno svira</small><strong>Još ništa ne svira</strong><span>Klikni ▶ Slušaj na bilo kojoj pjesmi dok slažeš redoslijed.</span></div></div><div class="placeholder">♪</div>`;
}

export function view() {
  if (!st && !loading && !error) load();
  if (error) return { main: `<section><h2>Dnevni izazov</h2><p>${esc(error)}</p>${btn('d-retry', 'Pokušaj ponovno')}</section>`, side: '' };
  if (!st) return { main: `<section><p role="status">Učitavam današnji izazov…</p></section>`, side: '' };
  syncNp();
  const f = fx; fx = '';
  const free = st.order.map((_, p) => p).filter(p => !st.locked.includes(st.order[p]));
  const cards = st.order.map((id, p) => {
    const s = songs[id], lock = st.locked.includes(id), h = st.hints[id], k = free.indexOf(p), v = vid(s), can = !st.done && !lock;
    const cls = lock ? 'ok' : st.done ? 'bad' : h ? 'hint' : '';
    return `<li class="song ${cls}" data-p="${p}" data-id="${id}">${can ? '<span class="grip" aria-hidden="true">⠿</span>' : ''}
      <div class="art"><span class="pos">#${p + 1}</span>${v ? `<button class="thumb" data-act="d-play" data-i="${id}" aria-label="Slušaj: ${esc(s.title)}"><img src="https://img.youtube.com/vi/${v}/mqdefault.jpg" alt="" loading="lazy"><span class="ic">▶</span></button>` : '<div class="thumb ph">♪</div>'}</div>
      <div class="info"><strong>${esc(s.title)}</strong><span>${esc(s.artist)}</span>
        ${h && !lock && !st.done ? `<small class="hintx">${h === 'up' ? '⬆ treba ranije' : '⬇ treba kasnije'}</small>` : ''}
        ${v ? `<button class="pill-btn ${now === id ? 'on' : ''}" data-act="d-play" data-i="${id}">▶ Slušaj</button>` : ''}</div>
      ${st.done ? `<b class="y">${s.year}</b>` : lock ? '<span aria-label="Zaključano">🔒</span>' : ''}
      ${st.done ? '' : `<div class="mv"><button data-act="d-up" data-i="${p}" aria-label="Pomakni gore" ${!can || k < 1 ? 'disabled' : ''}>▲</button><button data-act="d-down" data-i="${p}" aria-label="Pomakni dolje" ${!can || k < 0 || k === free.length - 1 ? 'disabled' : ''}>▼</button></div>`}</li>`;
  }).join('');
  const colors = ['#ffbd2e', '#9b5cff', '#3ddc84', '#ff5d9e'];
  const confetti = f === 'win' ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.floor(i * 2.7 + Math.random() * 3)}%;background:${colors[i % 4]};animation-delay:${(i % 9) * 0.08}s"></i>`).join('')}</div>` : '';
  const win = stats.played ? Math.round(100 * stats.wins / stats.played) : 0, avg = stats.played ? (stats.attempts / stats.played).toFixed(1) : '–';
  const answer = st.done && !st.won ? `<section><h3>Točan redoslijed</h3><ol class="plain">${[...songs].sort((a, b) => a.year - b.year).map(s => `<li>${s.year}: ${esc(s.artist)}, ${esc(s.title)}</li>`).join('')}</ol></section>` : '';
  const left = MAX - st.rows.length, tie = new Set(songs.map(s => s.year)).size < songs.length;
  return {
    main: `<div class="board ${f === 'win' ? 'win' : ''}"><div class="hero"><span class="pill">${WD[new Date(key + 'T12:00:00Z').getUTCDay()]}, ${dateHr(key)}</span>${num ? `<span class="pill alt">Izazov #${num}</span>` : ''}${isDefault ? '<span class="muted">zadani izazov</span>' : ''}</div>
      <h2>Dnevni kronološki izazov</h2><p class="muted">Složi pjesme od najstarije do najnovije.${tie ? ' Pjesme iz iste godine mogu biti u bilo kojem redoslijedu.' : ''}</p>
      <div class="axis">▲ Najstarija</div><ol class="${f === 'shake' ? 'shake' : ''}">${cards}</ol><div class="axis">▼ Najnovija</div>${answer}${confetti}</div>`,
    side: `<section><h3>Pokušaji</h3><div class="hearts" aria-label="Preostalo pokušaja: ${left}">${'❤️'.repeat(left)}${'🖤'.repeat(st.rows.length)}</div>
      <div class="grid">${st.rows.map(r => `<div>${[...r].map(c => `<span class="tile ${c === '🟩' ? 'g' : 'y'}"></span>`).join('')}</div>`).join('')}</div>
      ${st.done ? `<p><strong>${st.won ? `🎉 Točno u ${st.rows.length}. pokušaju!` : 'Danas nije uspjelo. Sutra je novi izazov.'}</strong></p>${btn('d-share', copied ? 'Kopirano! ✓' : 'Kopiraj rezultat', 'main wide' + (copied ? ' on' : ''))}` : btn('d-check', 'Provjeri redoslijed', 'main wide')}
      <p role="status" class="muted">${copied ? 'Rezultat je kopiran.' : manual ? 'Kopiranje nije uspjelo. Označi tekst i kopiraj ga ručno.' : ''}</p>
      ${manual ? `<textarea readonly class="wide" rows="6" onfocus="this.select()">${esc(manual)}</textarea>` : ''}</section>
    <section><h3>Statistika</h3><div class="stats"><div><span>🎯</span><b>${stats.played}</b>Odigrano</div><div><span>🏆</span><b>${win}%</b>Pobjede</div><div><span>🔥</span><b>${streakNow()}</b>Niz</div><div><span>⭐</span><b>${stats.best}</b>Najbolji niz</div></div><p class="muted">Prosječno pokušaja: ${avg}</p></section>`
  };
}
