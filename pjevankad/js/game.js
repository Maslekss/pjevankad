// State, persistence and rules. No DOM code here.
const KEY = 'pjevankad';
const fresh = () => ({ phase: 'setup', players: ['', ''], target: 10, tokensOn: true, playlist: '', pool: [], played: [], skipped: [], tracks: [] });
export let S = fresh();
try { S = JSON.parse(localStorage.getItem(KEY)) || S; } catch {}
S.skipped ||= [];
if (S.phase === 'review') S.phase = 'setup';
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export const newSetup = () => { S = { ...fresh(), players: S.players.map(p => p.name ?? p), playlist: S.playlist }; };
export const current = () => S.tracks.find(t => t.id === S.currentId);
export const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
const unused = () => S.tracks.filter(t => !t.used && t.year);

export function start() {
  if (unused().length < 5) S.tracks.forEach(t => t.used = false);
  S.players = S.players.map(p => ({ name: p.name ?? p, points: 0, tokens: 0 }));
  Object.assign(S, { phase: 'play', turn: 0, rounds: 0 });
  draw();
}
// Playlist songs not yet loaded, played or skipped
export function untried() {
  const seen = new Set([...S.tracks.map(t => t.id), ...S.played, ...S.skipped]);
  return S.pool.filter(t => !seen.has(t.id));
}
// Pick a random unplayed track; wait for more, or end if the playlist is used up
export function draw() {
  const t = shuffle(unused())[0];
  Object.assign(S, { undo: [], revealed: false, gotYear: false, gotName: false, steals: {} });
  if (!t) { S.currentId = null; if (!untried().length) S.phase = 'end'; return; }
  t.used = true; S.currentId = t.id;
}
// The DJ is the next player on the list (seated to the left)
export const dj = () => (S.turn + 1) % S.players.length;
export function markYear() {
  S.gotYear = !S.gotYear; S.players[S.turn].points += S.gotYear ? 1 : -1;
}
export function markName() {
  S.gotName = !S.gotName; S.players[S.turn].tokens += S.gotName ? 1 : -1;
}
export function swap() { // costs 2 tokens
  const p = S.players[S.turn];
  if (p.tokens >= 2) { p.tokens -= 2; draw(); }
}
export function steal(i, won) { // costs 1 token, win or lose
  const p = S.players[i];
  if (i === dj() || p.tokens < 1 || S.steals[i] || (won && (S.gotYear || Object.values(S.steals).includes('won')))) return;
  p.tokens--; if (won) p.points++;
  S.steals[i] = won ? 'won' : 'lost';
}
export function next() {
  S.rounds++;
  if (S.players.some(p => p.points >= S.target)) { S.phase = 'end'; return; }
  S.turn = (S.turn + 1) % S.players.length;
  draw();
}
