// Title cleaning and release-year lookup (iTunes first, MusicBrainz second)
const NOISE = /official|video|audio|lyric|visuali[sz]er|remaster|\bhd\b|\bhq\b|\b4k\b|\bmv\b|\blive\b|remix|spot|službeni|tekst|uživo/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ|dj/g, 'd').replace(/[^\p{L}\p{N}]/gu, '');

export function parseTitle(raw, channel = '') {
  const text = raw
    .replace(/[([{][^)\]}]*[)\]}]/g, m => NOISE.test(m) ? '' : m)
    .replace(/\b(official\s+(music\s+)?(video|audio)|official|lyrics?\s+video|HD|HQ|4K)\b/gi, '')
    .replace(/\s(ft|feat)\.?\s[^-–—|(]+/gi, ' ').replace(/[｜│]/g, '|')
    .replace(/\s+/g, ' ').replace(/[\s|–—-]+$/, '').trim();
  const parts = text.split(/\s+[-–—|]\s+/);
  const artist = parts.length > 1 ? parts.shift() : channel.replace(/\s*-\s*Topic$|VEVO$|\s*Official$/i, '');
  return { artist: artist.trim(), title: parts.join(' - ').replace(/^["“]|["”]$/g, '').trim() };
}

// iTunes via JSONP, which avoids intermittent CORS failures
function jsonp(url) {
  return new Promise(resolve => {
    const cb = 'it' + Math.random().toString(36).slice(2), s = document.createElement('script');
    const done = data => { clearTimeout(timer); s.remove(); window[cb] = () => {}; resolve(data); };
    const timer = setTimeout(done, 8000, null);
    window[cb] = done; s.onerror = () => done(null);
    s.src = `${url}&callback=${cb}`; document.head.append(s);
  });
}

const overlaps = (a, b) => a && b && (a.includes(b) || b.includes(a));
let lastItunes = 0;

export async function findYear({ artist, title }) {
  const t = title.replace(/[([].*?[)\]]|\s(feat|ft)\.?\s.*$/gi, '').trim();
  const a = artist.split(/,|&|\s(?:feat|ft|x)\.?\s/i)[0].trim();
  if (!norm(t) || !norm(a)) return null;

  await sleep(Math.max(0, lastItunes + 3100 - Date.now())); // about 20 requests per minute
  lastItunes = Date.now();
  const it = await jsonp(`https://itunes.apple.com/search?media=music&entity=song&limit=25&term=${encodeURIComponent(a + ' ' + t)}`);
  let years = (it?.results || [])
    .filter(r => r.releaseDate && overlaps(norm(r.trackName), norm(t)) && overlaps(norm(r.artistName), norm(a)))
    .map(r => +r.releaseDate.slice(0, 4));

  if (!years.length) {
    await sleep(1100); // MusicBrainz allows 1 request per second
    try {
      const q = `recording:"${t.replace(/"/g, '')}" AND artist:"${a.replace(/"/g, '')}"`;
      const res = await fetch(`https://musicbrainz.org/ws/2/recording?fmt=json&limit=25&query=${encodeURIComponent(q)}`);
      const data = await res.json();
      years = (data.recordings || []).filter(r => r.score >= 90 && r['first-release-date'])
        .map(r => +r['first-release-date'].slice(0, 4));
    } catch { /* host fills it in during review */ }
  }
  return years.length ? Math.min(...years) : null; // earliest beats reissues
}
