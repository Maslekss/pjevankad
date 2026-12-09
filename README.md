# PjevanKad?
Local test: `python3 -m http.server 8000`, then open http://localhost:8000.

Before deploying, replace `https://example.com/` in index.html, robots.txt and sitemap.xml with your address (keep the trailing slash).

- GitHub Pages: push these files to a repository, then Settings, Pages, deploy from branch `main`, folder `/`. robots.txt only counts at a domain root.
- Vercel: import the repository, framework "Other", no build command.

Presets are in `PRESETS` at the top of app.js. Restrict your API key to your site address in Google Cloud Console.
Keep the YouTube player visible and uncovered.

## Daily puzzle: daily-songs.json
Each date (`YYYY-MM-DD`, Europe/Zagreb time) holds 6 or 7 songs. Dates without an entry use `"default"`. Use different years within one day. `youtubeId` or `youtubeUrl` is optional and only creates an "Otvori na YouTubeu" link.
```json
"2026-12-11": [
  {"title": "Bohemian Rhapsody", "artist": "Queen", "year": 1975, "youtubeId": "fJ9rUzIMcZQ"},
  {"title": "Africa", "artist": "Toto", "year": 1982}
]
```
Add a comma between dates and keep the file valid JSON. The file is read with `fetch`, so test through a local server.

`"_start"` in daily-songs.json is the date of "Izazov #1". Later dates are numbered by days since then. Days using the default list show no number.
