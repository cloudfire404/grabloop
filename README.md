# Grabloop — All-in-One Downloader & Media Converter

**Download. Convert. Done.** Independent product by Infinite Cloud.
Not affiliated with Convertly (separate code, brand, and design).

## What works (verified by tests)
- **Video / Audio Downloader** — paste a direct public media link (.mp4, .webm, .mp3, .m4a…),
  see type + size, download the original file. SSRF-guarded, 100 MB cap.
- **No Watermark** — honest version: fetches a clean original only when reachable via a direct,
  permitted link. No watermark stripping, no DRM/login/private bypass, no fake buttons.
  Platform page links (TikTok/Instagram/Facebook/YouTube/X) are detected and explained.
- **Video to MP3** — upload video, choose bitrate 96–320 kbps, download MP3.
- **Media Converter** — video → MP4/MOV/WEBM/MKV (optional 360–1080p scale),
  audio/video → MP3/WAV/AAC/M4A/OGG/FLAC. FFmpeg backend, 50 MB upload cap,
  files deleted immediately after conversion.
- Mobile-first responsive UI, dark/light mode, SEO meta/canonical/OG/JSON-LD,
  sitemap, robots, manifest, FAQ/About/Contact/Privacy/Terms/How-It-Works pages.

## Run locally
```bash
node server.js          # http://localhost:8787  (requires ffmpeg in PATH)
node tests/run-tests.js # 34 tests: real conversions + downloader + SSRF
python3 build.py        # regenerate static pages in public/
```

## Architecture
- `server.js` — zero-dependency Node.js backend + static host.
  - `GET /api/health`, `GET /api/probe?url=`, `GET /api/fetch?url=`, `POST /api/convert`
    (raw file body; headers `X-Filename`, `X-Format`, `X-Bitrate`, `X-Height`).
  - Security: SSRF guard with DNS private-IP blocking re-checked on every redirect,
    rate limit 30 req/min/IP, size caps, filename sanitizing, FFmpeg via argv (no shell),
    temp-dir cleanup, security headers.
  - Platform adapters are modular (`PLATFORMS` registry); a platform is only claimed
    supported when an official/licensed fetch method exists.
- `public/` — generated static frontend (deployable to Cloudflare Pages as-is;
  converter/downloader API needs the Node backend running somewhere).
- `build.py` — page generator (shared header/footer/SEO). Set `BASE` to the real domain before deploy.
- `Dockerfile` — node:22 + ffmpeg image for any container host.

## Deploy (free options, no domain purchase)
1. **Full app (recommended):** deploy the Dockerfile to a free container host
   (e.g. Render/Railway/Fly.io free tiers — check current limits; FFmpeg needs CPU/RAM,
   so free tiers will be slow for large files). Set `PORT` if the host requires it.
2. **Static only:** upload `public/` to Cloudflare Pages for the marketing/SEO site;
   point the frontend API to the backend host. Without a backend, converter/download
   buttons will return network errors — do not ship static-only as a working product.
3. Replace `https://grabloop.example` in `build.py` with the real URL, re-run `python3 build.py`,
   then deploy. Custom domain is optional and needs owner approval (paid).

## Costs
- Code/hosting: Rp0 on free tiers. Real costs appear only with traffic:
  bandwidth + FFmpeg CPU. Ads architecture: add clearly-labeled ad slots away from
  download buttons only after traffic exists; never fake download buttons.

## Honest limitations
- TikTok/Instagram/Facebook/YouTube page links are **not** downloadable — those platforms
  offer no official public download API for arbitrary videos, and unofficial scraping
  violates their terms. Grabloop explains this instead of faking it.
- AVI is accepted as converter input; AVI output is not offered (poor web compatibility).
- No batch conversion, queue, accounts, or history in MVP.
- Not yet tested on a physical phone; responsive layout verified by code/breakpoints.
