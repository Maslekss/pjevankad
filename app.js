// Prikaz i događaji
import * as G from './js/game.js';
import { fetchPlaylist, initPlayer, audio } from './js/youtube.js';
import { findYear } from './js/lookup.js';
import { DEMO } from './js/demo.js';
import * as D from './js/daily.js';

const PRESETS = [
  ['DOMAĆE', 'Domaća glazba', 'PL0rtWQdRAcv9IGCIxJ2Y3gahoZ-lTQDDK'],
  ['FOLKIĆ+TREPEK', 'Folk + trep', 'PLIrq3sOTWkNA']
];
const PER_GAME = 40, KEY = 'pjevankad_yt_api_key';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const btn = (act, label, cls = '', off = false, i = '') => `<button class="${cls}" data-act="${act}" data-i="${i}" ${off ? 'disabled' : ''}>${label}</button>`;
const MODE = 'pjevankad_mode';
let mode = localStorage.getItem(MODE), busy = '', apiKey = localStorage.getItem(KEY) || '', volume = 80, timer;
const toast = m => { $('toast').textContent = m; clearTimeout(timer); timer = setTimeout(() => $('toast').textContent = '', 4000); };
const validYear = y => y >= 1900 && y <= new Date().getFullYear();
const cache = () => JSON.parse(localStorage.getItem('pjevankad_years') || '{}');
const ck = t => `${t.artist}|${t.title}`.toLowerCase();
const remember = t => localStorage.setItem('pjevankad_years', JSON.stringify({ ...cache(), [ck(t)]: t.year }));
const scores = S => S.players.map((p, i) => `<div class="score ${S.phase === 'play' && i === S.turn ? 'turn' : ''}"><span>${esc(p.name)}</span><span>Bodovi: ${p.points}/${S.target}${S.tokensOn ? `, žetoni: ${p.tokens}` : ''}</span></div>`).join('');

const views = {
  home: () => `<h2 class="lead">Odaberi način igre</h2><div class="modes">
    <button class="mode" data-act="mode-daily"><span class="ico">🎯</span><strong>Single-Player</strong><span>Dnevni kronološki izazov</span><small>Složi 6–7 pjesama po godinama u 3 pokušaja.</small></button>
    <button class="mode" data-act="mode-party"><span class="ico">🎉</span><strong>Party mod</strong><span>Ekipa + papir</span><small>Slušajte, smjestite pjesmu na papirnatu crtu vremena i otkrijte godinu.</small></button></div>`,
  setup: S => `<p class="lead">Slušaj, smjesti pjesmu na svoju papirnatu crtu vremena i otkrij godinu.</p>
  <div class="cols"><section><h2>Igrači</h2><p>Upiši igrače redom u smjeru kazaljke na satu. Igrač lijevo od onoga tko je na redu je DJ i u toj rundi ne smije krasti.</p>${S.players.map((p, i) => `<div class="row"><input class="grow" data-name="${i}" value="${esc(p.name ?? p)}" placeholder="Igrač ${i + 1}" aria-label="Ime igrača ${i + 1}">${btn('remove', 'Makni', '', S.players.length <= 2, i)}</div>`).join('')}${btn('add', 'Dodaj igrača')}
  <div class="row"><label>Bodova za pobjedu <input type="number" min="1" data-set="target" value="${S.target}"></label><label><input type="checkbox" data-set="tokensOn" ${S.tokensOn ? 'checked' : ''}> Bonus žetoni</label></div></section>
  <section><h2>Odaberi gotovu playlistu</h2><div class="presets">${PRESETS.map((p, i) => btn('preset', `${p[0]}<small>${p[1]}</small>`, 'main grow', !!busy, i)).join('')}</div>
  <h3>Vlastita YouTube playlista</h3><input class="wide" data-set="playlist" value="${esc(S.playlist)}" placeholder="URL ili ID playliste" aria-label="URL ili ID playliste">
  <div class="row">${btn('custom', 'Učitaj moju playlistu', '', !!busy)}</div><p role="status" id="busy">${esc(busy)}</p></section>
  <section><h2>YouTube API ključ</h2><input class="wide" type="password" id="key" value="${esc(apiKey)}" placeholder="Zalijepi svoj ključ" aria-label="API ključ"><div class="row">${btn('clear', 'Obriši ključ')}</div>
  <details><summary>Kako do besplatnog ključa</summary><ol><li>Otvori console.cloud.google.com i napravi projekt.</li><li>U “APIs &amp; Services” uključi “YouTube Data API v3”.</li><li>Pod “Credentials” odaberi “Create credentials”, zatim “API key”.</li><li>Kopiraj ključ i zalijepi ga ovdje. Sprema se samo u ovom pregledniku.</li></ol></details></section>
  <section><h2>Bez ključa</h2>${btn('demo', 'Igraj demo', '', !!busy)}
  <details><summary>Uvezi vlastiti popis</summary><p>Jedan red po pjesmi: YouTube link | izvođač | naslov | godina. Može i JSON niz s poljima id, artist, title, year.</p><textarea id="list" class="wide" rows="5" aria-label="Popis pjesama"></textarea>${btn('import', 'Uvezi i igraj', '', !!busy)}</details></section></div>`,

  play: S => {
    const t = G.current(), p = S.players[S.turn], won = Object.values(S.steals).includes('won');
    const steals = S.players.map((o, i) => i === S.turn ? '' : i === G.dj() ? `<div class="row"><span class="grow">${esc(o.name)} je DJ i ne može krasti</span>${btn('won', 'Uspješno', '', true)}${btn('lost', 'Promašaj', '', true)}</div>` : `<div class="row"><span class="grow">${esc(o.name)} izaziva (1 žeton)</span>${btn('won', 'Uspješno', S.steals[i] === 'won' ? 'on' : '', o.tokens < 1 || !!S.steals[i] || S.gotYear || won, i)}${btn('lost', 'Promašaj', S.steals[i] === 'lost' ? 'on' : '', o.tokens < 1 || !!S.steals[i], i)}</div>`).join('');
    if (!t) return `<h2>Na redu: ${esc(p.name)}</h2><p><strong>DJ: ${esc(S.players[G.dj()].name)}</strong>. Pušta pjesmu i skriva ekran od ostalih.</p><p role="status">Učitavam nove pjesme…</p>`;
    return `<h2>Na redu: ${esc(p.name)}</h2><p><strong>DJ: ${esc(S.players[G.dj()].name)}</strong>. Pušta pjesmu i skriva ekran od ostalih.</p><div class="wave">${'<i></i>'.repeat(15)}</div>
    ${S.revealed ? `<section class="center"><img class="cover" src="https://i.ytimg.com/vi/${t.id}/hqdefault.jpg" alt="Naslovnica: ${esc(t.title)}"><div class="year">${t.year}</div><h3>${esc(t.title)}</h3><p>${esc(t.artist)}</p>${btn('fix', 'Ispravi godinu')}</section>
      <div class="row">${btn('year', 'Točna godina (+1 bod)', 'grow ' + (S.gotYear ? 'on' : ''), won)}${S.tokensOn ? btn('name', 'Točan naslov i izvođač (+1 žeton)', 'grow ' + (S.gotName ? 'on' : '')) : ''}</div>${S.tokensOn ? steals : ''}
      <div class="row">${btn('undo', 'Poništi zadnje', '', !S.undo.length)}${btn('next', 'Sljedeći potez', 'main grow')}</div>`
    : `<div class="row">${btn('reveal', 'Otkrij', 'main grow')}${S.tokensOn ? btn('swap', 'Zamijeni (2 žetona)', '', p.tokens < 2) : ''}</div>`}
    <div class="row">${btn('toggle', 'Sviraj / pauza', 'grow')}${btn('skip', 'Preskoči uvod (+15s)', 'grow')}${btn('mute', 'Zvuk da/ne')}<label>Glasnoća <input type="range" id="vol" value="${volume}"></label></div>`;
  },

  end: S => {
    const best = Math.max(...S.players.map(p => p.points)), w = S.players.filter(p => p.points === best);
    return `<h2>🎉 ${w.length > 1 ? 'Neriješeno' : 'Pobjeda'}: ${w.map(p => esc(p.name)).join(' i ')}</h2><section>${scores(S)}<p>Odigrane runde: ${S.rounds}</p></section>
    <div class="row">${btn('again', 'Igraj ponovno (ista playlista)', 'main', !!busy)}${btn('new', 'Nova igra')}</div><p id="busy">${esc(busy)}</p>`;
  }
};

function render() {
  const S = G.S;
  $('nav').innerHTML = (mode ? btn('home', '← Izbornik') : '') + '<button class="round" data-act="help" aria-label="Kako igrati">?</button>';
  if (mode !== 'daily') D.stop();
  if (mode !== 'party') {
    const first = new Map([...document.querySelectorAll('.song')].map(e => [e.dataset.id, e.getBoundingClientRect().top]));
    const v = mode === 'daily' ? D.view() : { main: views.home(), side: '' };
    $('app').innerHTML = v.main; $('below').innerHTML = v.side;
    document.body.dataset.phase = mode || 'home'; audio.stop();
    document.querySelectorAll('.song').forEach(e => { // smooth reorder (FLIP)
      const d = first.get(e.dataset.id) - e.getBoundingClientRect().top;
      if (d) { e.style.transition = 'none'; e.style.transform = `translateY(${d}px)`; requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = 'transform .3s'; e.style.transform = ''; })); }
    });
    return;
  }
  $('app').innerHTML = views[S.phase](S);
  $('below').innerHTML = S.phase === 'play' ? `<section>${scores(S)}</section>${btn('new', 'Prekini igru')}` : '';
  document.body.dataset.phase = S.phase;
  if (S.phase === 'play' && S.currentId) audio.cue(S.currentId); else audio.stop();
  G.save();
  refill();
}
const status = m => { busy = m; if ($('busy')) $('busy').textContent = m; };

// Vraća godinu ili null
async function yearFor(t) {
  const year = t.year || cache()[ck(t)] || await findYear(t);
  if (year) remember({ ...t, year });
  return year;
}

// Prvih do 40 pjesama; one bez godine tiho se preskaču
async function prepare() {
  const S = G.S;
  let left = S.pool.filter(t => !S.played.includes(t.id) && !S.skipped.includes(t.id));
  if (left.length < 5) { S.played = []; left = S.pool.filter(t => !S.skipped.includes(t.id)); }
  const batch = G.shuffle(left).slice(0, PER_GAME), tracks = [];
  for (const [i, t] of batch.entries()) {
    status(`Tražim godine: ${i + 1}/${batch.length}`);
    const year = await yearFor(t);
    if (year) tracks.push({ ...t, year, used: false }); else S.skipped.push(t.id);
  }
  status('');
  if (!tracks.length) throw new Error('Nisam našao godinu ni za jednu pjesmu.');
  S.tracks = tracks; G.start();
}

// U pozadini dohvaća sljedećih 40 kad ostane 8 ili manje
let refilling = false;
async function refill() {
  const S = G.S, list = S.tracks;
  if (refilling || mode !== 'party' || !navigator.onLine || S.phase !== 'play' || list.filter(t => !t.used).length > 8) return;
  const batch = G.shuffle(G.untried()).slice(0, PER_GAME);
  if (!batch.length) return;
  refilling = true;
  try {
    for (const t of batch) {
      const year = await yearFor(t);
      // stani ako je igra u međuvremenu završila ili je pokrenuta nova
      if (G.S !== S || S.tracks !== list || S.phase !== 'play' || !navigator.onLine) break;
      if (year) list.push({ ...t, year, used: false }); else S.skipped.push(t.id);
      if (year && !S.currentId) { G.draw(); render(); } else G.save();
    }
  } finally { refilling = false; }
  if (G.S.phase !== 'play') return;
  if (G.current()) refill(); else { G.draw(); render(); }
}

function parseList(text) {
  const rows = text.trim().startsWith('[') ? JSON.parse(text) : text.split('\n').map(l => {
    const [id, artist, title, year] = l.split('|').map(x => x.trim());
    return { id, artist, title, year: +year };
  });
  return rows.map(r => ({ ...r, id: String(r.id).match(/(?:v=|youtu\.be\/|shorts\/|^)([\w-]{11})(?:$|[&?])/)?.[1], year: validYear(r.year) ? +r.year : null }))
    .filter(r => r.id && r.artist && r.title);
}

async function load(act, i) {
  const S = G.S, list = $('list')?.value || '';
  S.players = S.players.map((p, n) => (p.name ?? p).trim() || `Igrač ${n + 1}`);
  try {
    let pool;
    if (act === 'demo') pool = DEMO;
    else if (act === 'import') pool = parseList(list);
    else {
      const source = act === 'preset' ? PRESETS[i][2] : S.playlist;
      if (!apiKey || !source) throw new Error('Upiši API ključ i playlistu ili igraj demo.');
      status('Učitavam playlistu…'); render();
      pool = await fetchPlaylist(source, apiKey);
    }
    if (!pool.length) throw new Error('Nema upotrebljivih pjesama.');
    S.pool = pool; S.played = []; S.skipped = []; S.tracks = [];
    status('Pripremam…'); render();
    await prepare();
  } catch (e) { busy = 'Greška: ' + e.message; }
  render();
}

const snap = () => { const { players, gotYear, gotName, steals } = G.S; G.S.undo.push(JSON.stringify({ players, gotYear, gotName, steals })); };
const actions = {
  add: () => G.S.players.push(''), remove: i => G.S.players.splice(i, 1),
  clear: () => { apiKey = ''; localStorage.removeItem(KEY); },
  reveal: () => G.S.revealed = true, swap: G.swap, next: G.next,
  year: () => { snap(); G.markYear(); }, name: () => { snap(); G.markName(); },
  won: i => { snap(); G.steal(i, true); }, lost: i => { snap(); G.steal(i, false); },
  undo: () => Object.assign(G.S, JSON.parse(G.S.undo.pop())),
  fix: () => { const t = G.current(), y = +prompt('Godina izdanja', t.year); if (validYear(y)) { t.year = y; remember(t); } },
  new: () => { busy = ''; G.newSetup(); }
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, i } = b.dataset;
  if (act === 'help') return $('help').showModal();
  if (act === 'home' || act.startsWith('mode-')) {
    mode = act === 'home' ? null : act.slice(5);
    mode ? localStorage.setItem(MODE, mode) : localStorage.removeItem(MODE); return render();
  }
  if (act.startsWith('d-')) { D.act(act, +i); return render(); }
  if (['toggle', 'skip', 'mute'].includes(act)) return audio[act]();
  if (['preset', 'custom', 'demo', 'import'].includes(act)) return load(act, +i);
  if (act === 'again') {
    G.S.played.push(...G.S.tracks.filter(t => t.used).map(t => t.id));
    b.disabled = true;
    try { await prepare(); } catch (e) { busy = 'Greška: ' + e.message; }
    return render();
  }
  if (act === 'new' && G.S.phase === 'play' && !confirm('Prekinuti igru?')) return;
  actions[act](+i); render();
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'vol') return audio.volume(volume = +el.value);
  if (el.id === 'key') { apiKey = el.value.trim(); localStorage.setItem(KEY, apiKey); }
  if (d.name) G.S.players[d.name] = el.value;
  if (d.set) G.S[d.set] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(1, Math.floor(+el.value) || 1) : el.value;
  G.save();
});

// Daily puzzle drag (mouse and touch) from the grip handle only, so the page still scrolls elsewhere
let drag = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest?.('.grip'); if (!g) return;
  const c = g.closest('.song'); drag = { from: +c.dataset.p, to: null, id: e.pointerId };
  c.classList.add('drag'); g.setPointerCapture(e.pointerId); e.preventDefault();
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  document.querySelectorAll('.song.over').forEach(x => x.classList.remove('over'));
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.song');
  drag.to = t && t.querySelector('.grip') ? +t.dataset.p : null;
  if (drag.to !== null && drag.to !== drag.from) t.classList.add('over');
  if (e.clientY < 70) scrollBy(0, -14); else if (e.clientY > innerHeight - 70) scrollBy(0, 14);
});
const endDrag = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const { from, to } = drag; drag = null;
  if (e.type === 'pointerup' && to !== null) D.drop(from, to);
  render();
};
document.addEventListener('pointerup', endDrag);
document.addEventListener('pointercancel', endDrag);
D.init(render);
window.addEventListener('online', () => render());
initPlayer({
  onPlaying: on => document.body.classList.toggle('playing', on),
  onBroken: id => {
    if (mode !== 'party' || G.S.phase !== 'play' || id !== G.S.currentId || G.S.revealed) return;
    G.draw(); render(); toast('Pjesma se ne može pustiti. Odabrana je druga.');
  }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
