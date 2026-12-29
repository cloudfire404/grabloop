// Grabloop backend — zero-dependency Node.js + system FFmpeg.
// Downloader: direct public media files only (SSRF-guarded). Platform page
// adapters (TikTok/Instagram/Facebook/...) are modular stubs that stay
// disabled until an official/licensed method exists — no DRM/auth bypass.
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'),
  path = require('path'), os = require('os'), dns = require('dns').promises,
  net = require('net'), crypto = require('crypto'), { spawn } = require('child_process');

const PORT = process.env.PORT || 8787;
const MAX_UPLOAD = 50 * 1024 * 1024;      // 50 MB
const MAX_DOWNLOAD = 100 * 1024 * 1024;   // 100 MB
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE === '1'; // tests only
const PUB = path.join(__dirname, 'public');
const MIME = { '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.json':'application/json',
  '.xml':'application/xml','.txt':'text/plain','.webmanifest':'application/manifest+json' };
const MEDIA_EXT = ['mp4','mov','webm','mkv','avi','mp3','wav','aac','m4a','ogg','flac'];
const VIDEO_OUT = ['mp4','mov','webm','mkv'];
const AUDIO_OUT = ['mp3','wav','aac','m4a','ogg','flac'];
const PLATFORMS = [
  { id:'tiktok', name:'TikTok', hosts:['tiktok.com','vm.tiktok.com','vt.tiktok.com'] },
  { id:'instagram', name:'Instagram', hosts:['instagram.com'] },
  { id:'facebook', name:'Facebook', hosts:['facebook.com','fb.watch','fb.com'] },
  { id:'youtube', name:'YouTube', hosts:['youtube.com','youtu.be'] },
  { id:'x', name:'X (Twitter)', hosts:['x.com','twitter.com'] },
];

// ---- rate limit (simple, per IP) ----
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > 30;
}

// ---- SSRF guard ----
function isPrivateIP(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    return p[0]===10 || p[0]===127 || p[0]===0 || (p[0]===172 && p[1]>=16 && p[1]<=31) ||
      (p[0]===192 && p[1]===168) || (p[0]===169 && p[1]===254) || p[0]>=224;
  }
  const s = ip.toLowerCase();
  return s==='::1' || s.startsWith('fe80') || s.startsWith('fc') || s.startsWith('fd') || s==='::';
}
async function assertPublicURL(u) {
  if (!['http:','https:'].includes(u.protocol)) throw new Error('Only http/https URLs are allowed.');
  if (u.username || u.password) throw new Error('URLs with credentials are not allowed.');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal'))
    throw new Error('That host is not allowed.');
  if (net.isIP(host)) {
    if (isPrivateIP(host) && !ALLOW_PRIVATE) throw new Error('Private network addresses are not allowed.');
    return;
  }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length) throw new Error('Could not resolve that host.');
  if (!ALLOW_PRIVATE && addrs.some(a => isPrivateIP(a.address)))
    throw new Error('That host resolves to a private address and is blocked.');
}
function detectPlatform(host) {
  host = host.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');
  return PLATFORMS.find(p => p.hosts.some(h => host === h || host.endsWith('.'+h))) || null;
}
function extOf(u) {
  const m = u.pathname.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return m ? m[1] : '';
}
// Fetch with manual redirects, re-validating every hop (SSRF).
async function safeFetch(urlStr, { method='GET', headers={}, maxRedirects=5 } = {}) {
  let current = urlStr;
  for (let i = 0; i <= maxRedirects; i++) {
    const u = new URL(current);
    await assertPublicURL(u);
    const res = await new Promise((resolve, reject) => {
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(u, { method, headers: { 'User-Agent':'Grabloop/1.0 (+media fetcher)', ...headers },
        timeout: 20000 }, resolve);
      req.on('timeout', () => req.destroy(new Error('Request timed out.')));
      req.on('error', reject);
      req.end();
    });
    if ([301,302,303,307,308].includes(res.statusCode) && res.headers.location) {
      res.resume();
      current = new URL(res.headers.location, u).href;
      continue;
    }
    return { res, finalUrl: current };
  }
  throw new Error('Too many redirects.');
}
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type':'application/json', 'Content-Length':Buffer.byteLength(body) });
  res.end(body);
}
function cleanName(name, fallback='media') {
  const base = path.basename(String(name||fallback)).replace(/[^\w.\- ]+/g,'_').slice(0,80);
  return base || fallback;
}

// ---- API: probe a URL ----
async function apiProbe(req, res, q) {
  const urlStr = q.get('url') || '';
  let u; try { u = new URL(urlStr); } catch { return json(res, 400, { error:'That does not look like a valid URL.' }); }
  const platform = detectPlatform(u.hostname);
  const ext = extOf(u);
  if (platform && !MEDIA_EXT.includes(ext)) {
    return json(res, 200, { ok:false, platform: platform.name, kind:'platform-page',
      message:`This is a ${platform.name} platform page link, not a direct media file. Grabloop only downloads media through official or direct links — it does not bypass platform protections, logins, or DRM. If you own the content, paste its direct file link (ending in .mp4, .mp3, etc.) or upload the file to the converter.` });
  }
  try {
    const { res: r, finalUrl } = await safeFetch(urlStr, { method:'GET', headers:{ Range:'bytes=0-0' } });
    r.resume();
    if (r.statusCode >= 400) return json(res, 200, { ok:false, message:`The server answered HTTP ${r.statusCode}. The link may be expired or private.` });
    const type = (r.headers['content-type']||'').split(';')[0].trim();
    const range = r.headers['content-range'] || '';
    const total = range.includes('/') ? Number(range.split('/')[1]) : Number(r.headers['content-length']||0);
    const isMedia = type.startsWith('video/') || type.startsWith('audio/') || MEDIA_EXT.includes(extOf(new URL(finalUrl)));
    if (!isMedia) return json(res, 200, { ok:false, message:'That link does not point to a video or audio file. Paste a direct media link (for example ending in .mp4 or .mp3).' });
    return json(res, 200, { ok:true, kind: type.startsWith('audio/') ? 'audio' : 'video',
      contentType:type, size: total || null, filename: cleanName(decodeURIComponent(new URL(finalUrl).pathname.split('/').pop()||'media')) });
  } catch (e) { return json(res, 200, { ok:false, message: e.message }); }
}

// ---- API: download direct media (streamed, capped) ----
async function apiFetch(req, res, q) {
  const urlStr = q.get('url') || '';
  let u; try { u = new URL(urlStr); } catch { return json(res, 400, { error:'Invalid URL.' }); }
  const platform = detectPlatform(u.hostname);
  if (platform && !MEDIA_EXT.includes(extOf(u)))
    return json(res, 400, { error:`${platform.name} page links cannot be downloaded directly. Paste a direct media file link instead.` });
  try {
    const { res: r, finalUrl } = await safeFetch(urlStr);
    if (r.statusCode >= 400) { r.resume(); return json(res, 502, { error:`Source server answered HTTP ${r.statusCode}.` }); }
    const type = (r.headers['content-type']||'application/octet-stream').split(';')[0].trim();
    if (!type.startsWith('video/') && !type.startsWith('audio/') && !MEDIA_EXT.includes(extOf(new URL(finalUrl)))) {
      r.resume(); return json(res, 400, { error:'That link is not a video or audio file.' });
    }
    const name = cleanName(decodeURIComponent(new URL(finalUrl).pathname.split('/').pop()||'media'));
    res.writeHead(200, { 'Content-Type':type,
      'Content-Disposition':`attachment; filename="${name}"`,
      ...(r.headers['content-length'] ? { 'Content-Length': r.headers['content-length'] } : {}) });
    let sent = 0;
    r.on('data', c => { sent += c.length; if (sent > MAX_DOWNLOAD) { r.destroy(); res.destroy(); } });
    r.pipe(res);
  } catch (e) { if (!res.headersSent) json(res, 400, { error: e.message }); }
}

// ---- API: convert uploaded file with FFmpeg ----
// Body = raw file bytes. Headers: X-Filename, X-Format, X-Bitrate (kbps, audio), X-Height (video scale)
function ffmpegArgs(inFile, outFile, format, bitrate, height) {
  const a = ['-hide_banner','-loglevel','error','-y','-i',inFile];
  if (AUDIO_OUT.includes(format)) {
    a.push('-vn');
    const br = [64,96,128,192,256,320].includes(bitrate) ? bitrate : 192;
    if (format==='mp3') a.push('-codec:a','libmp3lame','-b:a',br+'k');
    else if (format==='aac' || format==='m4a') a.push('-codec:a','aac','-b:a',br+'k');
    else if (format==='ogg') a.push('-codec:a','libvorbis','-b:a',br+'k');
    else if (format==='flac') a.push('-codec:a','flac');
    else if (format==='wav') a.push('-codec:a','pcm_s16le');
  } else {
    if ([360,480,720,1080].includes(height)) a.push('-vf',`scale=-2:${height}`);
    if (format==='webm') a.push('-codec:v','libvpx-vp9','-b:v','0','-crf','32','-codec:a','libopus');
    else a.push('-codec:v','libx264','-preset','veryfast','-crf','23','-codec:a','aac','-movflags','+faststart');
  }
  a.push(outFile);
  return a;
}
async function apiConvert(req, res) {
  const format = String(req.headers['x-format']||'').toLowerCase();
  const filename = cleanName(req.headers['x-filename']||'upload');
  const bitrate = Number(req.headers['x-bitrate']||192);
  const height = Number(req.headers['x-height']||0);
  if (![...VIDEO_OUT, ...AUDIO_OUT].includes(format))
    return json(res, 400, { error:'Choose a supported output format.' });
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_UPLOAD) return json(res, 413, { error:'File is larger than 50 MB. Please use a smaller file.' });
    chunks.push(c);
  }
  if (!size) return json(res, 400, { error:'No file was received.' });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grabloop-'));
  const inExt = (filename.match(/\.([a-z0-9]{2,5})$/i)||[])[1] || 'bin';
  const inFile = path.join(dir, 'in.'+inExt), outFile = path.join(dir, 'out.'+format);
  const cleanup = () => fs.rm(dir, { recursive:true, force:true }, ()=>{});
  try {
    fs.writeFileSync(inFile, Buffer.concat(chunks));
    await new Promise((resolve, reject) => {
      const p = spawn('ffmpeg', ffmpegArgs(inFile, outFile, format, bitrate, height));
      let err = '';
      p.stderr.on('data', d => { err += d; if (err.length > 4000) err = err.slice(-4000); });
      const kill = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('Conversion timed out. Try a shorter file.')); }, 180000);
      p.on('error', e => { clearTimeout(kill); reject(new Error('FFmpeg is not available on this server.')); });
      p.on('close', code => { clearTimeout(kill);
        code === 0 && fs.existsSync(outFile) ? resolve()
          : reject(new Error('Could not convert that file. It may be corrupted or in an unsupported format.')); });
    });
    const outName = filename.replace(/\.[^.]+$/, '') + '.' + format;
    const stat = fs.statSync(outFile);
    res.writeHead(200, { 'Content-Type':'application/octet-stream',
      'Content-Disposition':`attachment; filename="${cleanName(outName)}"`,
      'Content-Length': stat.size, 'X-Output-Size': String(stat.size) });
    fs.createReadStream(outFile).pipe(res).on('finish', cleanup);
    res.on('close', cleanup);
  } catch (e) { cleanup(); if (!res.headersSent) json(res, 422, { error: e.message }); }
}

// ---- static + routing ----
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  const u = new URL(req.url, 'http://localhost');
  const ip = req.socket.remoteAddress || 'unknown';
  try {
    if (u.pathname.startsWith('/api/')) {
      if (rateLimited(ip)) return json(res, 429, { error:'Too many requests. Wait a minute and try again.' });
      if (u.pathname === '/api/health') return json(res, 200, { ok:true, service:'grabloop' });
      if (u.pathname === '/api/probe') return apiProbe(req, res, u.searchParams);
      if (u.pathname === '/api/fetch') return apiFetch(req, res, u.searchParams);
      if (u.pathname === '/api/convert' && req.method === 'POST') return apiConvert(req, res);
      return json(res, 404, { error:'Not found.' });
    }
    let file = u.pathname === '/' ? '/index.html' : u.pathname;
    if (!path.extname(file)) file += '.html';
    const full = path.normalize(path.join(PUB, file));
    if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404, { 'Content-Type':'text/html; charset=utf-8' });
      return res.end(fs.existsSync(path.join(PUB,'404.html')) ? fs.readFileSync(path.join(PUB,'404.html')) : 'Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
      'Cache-Control': full.endsWith('.html') ? 'no-cache' : 'public, max-age=86400' });
    fs.createReadStream(full).pipe(res);
  } catch (e) { if (!res.headersSent) json(res, 500, { error:'Server error.' }); }
});
if (require.main === module) server.listen(PORT, () => console.log(`Grabloop listening on http://localhost:${PORT}`));
module.exports = { server, detectPlatform, isPrivateIP, ffmpegArgs };
