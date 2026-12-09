// Playlist fetching (Data API v3) and the hidden IFrame player
import { parseTitle } from './lookup.js';

export async function fetchPlaylist(input, key) {
  const id = input.match(/[?&]list=([\w-]+)/)?.[1] || input.trim();
  const out = []; let page = '';
  do {
    const q = new URLSearchParams({ part: 'snippet', maxResults: 50, playlistId: id, key, pageToken: page });
    const data = await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${q}`)).json();
    if (data.error) throw new Error(data.error.message);
    for (const { snippet: s } of data.items) {
      if (/^(private|deleted) video$/i.test(s.title)) continue;
      const doc = new DOMParser().parseFromString(s.title, 'text/html'); // decode entities
      out.push({ id: s.resourceId.videoId, ...parseTitle(doc.body.textContent, s.videoOwnerChannelTitle) });
    }
    page = data.nextPageToken || '';
  } while (page);
  return [...new Map(out.map(t => [t.id, t])).values()];
}

let player, ready = false, wanted = null, volume = 80;
export function initPlayer({ onPlaying, onBroken }) {
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('yt', {
      width: '100%', height: 220, playerVars: { controls: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: () => { ready = true; player.setVolume(volume); if (wanted) player.cueVideoById(wanted); },
        onStateChange: e => onPlaying(e.data === YT.PlayerState.PLAYING),
        onError: () => onBroken(wanted)
      }
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
}
export const audio = {
  cue(id) { if (id === wanted) return; wanted = id; if (ready) player.cueVideoById(id); },
  toggle() { if (ready) player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); },
  skip() { if (ready) player.seekTo(player.getCurrentTime() + 15, true); },
  volume(v) { volume = v; if (ready) player.setVolume(v); },
  mute() { if (ready) player.isMuted() ? player.unMute() : player.mute(); },
  stop() { wanted = null; if (ready) player.stopVideo(); }
};
