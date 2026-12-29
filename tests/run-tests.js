// Grabloop tests: real FFmpeg conversions + downloader probe/fetch + SSRF guard.
'use strict';
process.env.ALLOW_PRIVATE = '1'; // allow localhost sample server in tests only
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'),
  { execFileSync } = require('child_process');
const { server, detectPlatform, isPrivateIP } = require('../server.js');

let pass = 0, fail = 0;
function check(name, cond, extra='') {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
}
async function main() {
  // unit
  check('detect tiktok', detectPlatform('www.tiktok.com')?.name === 'TikTok');
  check('detect instagram', detectPlatform('instagram.com')?.name === 'Instagram');
  check('private ip 10.x', isPrivateIP('10.0.0.5'));
  check('private ip 192.168', isPrivateIP('192.168.1.1'));
  check('public ip', !isPrivateIP('8.8.8.8'));

  // sample media via ffmpeg
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grabloop-test-'));
  const mp4 = path.join(dir, 'sample.mp4'), wav = path.join(dir, 'tone.wav');
  execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y',
    '-f','lavfi','-i','testsrc=duration=2:size=320x240:rate=15',
    '-f','lavfi','-i','sine=frequency=440:duration=2',
    '-c:v','libx264','-c:a','aac','-shortest', mp4]);
  execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-y',
    '-f','lavfi','-i','sine=frequency=660:duration=2', wav]);
  check('sample mp4 created', fs.statSync(mp4).size > 1000);
  check('sample wav created', fs.statSync(wav).size > 1000);

  // sample media server (direct file host)
  const mediaServer = http.createServer((req, res) => {
    if (req.url === '/sample.mp4') {
      const data = fs.readFileSync(mp4);
      if (req.headers.range) {
        res.writeHead(206, { 'Content-Type':'video/mp4',
          'Content-Range':`bytes 0-0/${data.length}`, 'Content-Length':1 });
        return res.end(data.subarray(0,1));
      }
      res.writeHead(200, { 'Content-Type':'video/mp4', 'Content-Length':data.length });
      return res.end(data);
    }
    res.writeHead(404); res.end();
  });
  await new Promise(r => mediaServer.listen(0, r));
  const mediaPort = mediaServer.address().port;
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;

  // health + homepage + pages
  let r = await fetch(base + '/api/health');
  check('health', (await r.json()).ok === true);
  for (const p of ['/','/video-downloader','/no-watermark','/audio-downloader','/video-to-mp3',
                   '/media-converter','/how-it-works','/faq','/about','/contact','/privacy','/terms']) {
    r = await fetch(base + p);
    const t = await r.text();
    check('page ' + p, r.status === 200 && t.includes('Grabloop') && t.includes('<h1'));
  }
  r = await fetch(base + '/nope-page');
  check('404 page', r.status === 404);

  // probe direct media
  const direct = `http://127.0.0.1:${mediaPort}/sample.mp4`;
  r = await fetch(base + '/api/probe?url=' + encodeURIComponent(direct));
  let d = await r.json();
  check('probe direct mp4 ok', d.ok === true && d.kind === 'video' && d.size > 1000, JSON.stringify(d));

  // probe platform page -> honest refusal, no fake download
  r = await fetch(base + '/api/probe?url=' + encodeURIComponent('https://www.tiktok.com/@user/video/123'));
  d = await r.json();
  check('probe tiktok page honest', d.ok === false && /TikTok/.test(d.message) && /does not bypass/.test(d.message));

  // probe invalid
  r = await fetch(base + '/api/probe?url=not-a-url');
  check('probe invalid url 400', r.status === 400);

  // fetch direct media downloads real bytes
  r = await fetch(base + '/api/fetch?url=' + encodeURIComponent(direct));
  const buf = Buffer.from(await r.arrayBuffer());
  check('fetch downloads mp4 bytes', r.status === 200 && buf.length === fs.statSync(mp4).size &&
    (r.headers.get('content-disposition')||'').includes('sample.mp4'));

  // convert video -> mp3
  async function convert(file, name, format, extra={}) {
    const res = await fetch(base + '/api/convert', { method:'POST',
      headers:{ 'X-Filename':name, 'X-Format':format, ...extra },
      body: fs.readFileSync(file) });
    return { res, buf: Buffer.from(await res.arrayBuffer()) };
  }
  let c = await convert(mp4, 'sample.mp4', 'mp3', { 'X-Bitrate':'128' });
  check('video->mp3', c.res.status === 200 && c.buf.length > 1000 &&
    (c.buf.subarray(0,3).toString() === 'ID3' || c.buf[0] === 0xff), 'status '+c.res.status);
  c = await convert(mp4, 'sample.mp4', 'webm');
  check('mp4->webm', c.res.status === 200 && c.buf.length > 1000, 'status '+c.res.status);
  c = await convert(mp4, 'sample.mp4', 'mkv');
  check('mp4->mkv', c.res.status === 200 && c.buf.length > 1000, 'status '+c.res.status);
  c = await convert(wav, 'tone.wav', 'ogg');
  check('wav->ogg', c.res.status === 200 && c.buf.subarray(0,4).toString() === 'OggS', 'status '+c.res.status);
  c = await convert(wav, 'tone.wav', 'flac');
  check('wav->flac', c.res.status === 200 && c.buf.subarray(0,4).toString() === 'fLaC', 'status '+c.res.status);
  c = await convert(wav, 'tone.wav', 'm4a');
  check('wav->m4a', c.res.status === 200 && c.buf.length > 500, 'status '+c.res.status);

  // bad format + garbage file
  c = await convert(mp4, 'sample.mp4', 'exe');
  check('bad format rejected', c.res.status === 400);
  const garbage = path.join(dir, 'junk.mp4');
  fs.writeFileSync(garbage, Buffer.from('not a real video at all'.repeat(50)));
  c = await convert(garbage, 'junk.mp4', 'mp3');
  check('garbage file clear error', c.res.status === 422 && /Could not convert/.test(c.buf.toString()));

  // output really playable (ffprobe duration)
  c = await convert(mp4, 'sample.mp4', 'mp3');
  const outMp3 = path.join(dir, 'out.mp3'); fs.writeFileSync(outMp3, c.buf);
  const dur = execFileSync('ffprobe', ['-v','error','-show_entries','format=duration',
    '-of','csv=p=0', outMp3]).toString().trim();
  check('mp3 output playable ~2s', Math.abs(Number(dur) - 2) < 0.6, dur);

  server.close(); mediaServer.close();
  fs.rmSync(dir, { recursive:true, force:true });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
