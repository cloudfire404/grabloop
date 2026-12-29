#!/usr/bin/env python3
"""Generate Grabloop static pages. Brand: Grabloop — Download. Convert. Done."""
import os, json
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public')
BASE = 'https://grabloop.example'  # replace with real domain at deploy

LOGO = '''<svg viewBox="0 0 64 64" role="img" aria-label="Grabloop logo"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C5CFF"/><stop offset="1" stop-color="#00C2A8"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#g)"/><path d="M32 14v22m0 0l-9-9m9 9l9-9" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M18 44c3 4 8 6 14 6s11-2 14-6" stroke="#fff" stroke-width="5.5" stroke-linecap="round" fill="none"/></svg>'''
LOGO_MONO = LOGO.replace('url(#g)','#111827')
FAVICON = LOGO

NAV = [('Home','index.html'),('Video Downloader','video-downloader.html'),
 ('No Watermark','no-watermark.html'),('Audio Downloader','audio-downloader.html'),
 ('Video to MP3','video-to-mp3.html'),('Converter','media-converter.html'),
 ('FAQ','faq.html')]

def page(slug, title, desc, body, extra=''):
    nav = ''.join(f'<a href="{h}"{" class=active" if h==slug else ""}>{t}</a>' for t,h in NAV)
    ld = ''
    if slug == 'index.html':
        ld = '<script type="application/ld+json">' + json.dumps({
          "@context":"https://schema.org","@type":"WebApplication","name":"Grabloop",
          "applicationCategory":"MultimediaApplication","operatingSystem":"Any",
          "offers":{"@type":"Offer","price":"0","priceCurrency":"USD"},
          "description":desc}) + '</script>'
    html = f'''<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} — Grabloop</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{BASE}/{'' if slug=='index.html' else slug}">
<meta property="og:title" content="{title} — Grabloop">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.webmanifest">
<link rel="stylesheet" href="assets/style.css">
{ld}{extra}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <a class="brand" href="index.html"><span class="logo">{LOGO}</span><span>Grab<strong>loop</strong></span></a>
  <button class="menu-btn" aria-label="Open menu" aria-expanded="false" id="menuBtn">☰</button>
  <nav class="nav" id="nav" aria-label="Main">{nav}</nav>
  <button class="theme-btn" id="themeBtn" aria-label="Toggle light and dark mode">◐</button>
</header>
<main id="main">
{body}
</main>
<footer class="site-footer">
  <div class="foot-grid">
    <div><a class="brand" href="index.html"><span class="logo">{LOGO}</span><span>Grab<strong>loop</strong></span></a>
    <p>Download. Convert. Done.<br>Only download media you own or have permission to use.</p></div>
    <div><h3>Downloader</h3><a href="video-downloader.html">Video Downloader</a><a href="no-watermark.html">No Watermark</a><a href="audio-downloader.html">Audio Downloader</a></div>
    <div><h3>Converter</h3><a href="video-to-mp3.html">Video to MP3</a><a href="media-converter.html">Media Converter</a><a href="how-it-works.html">How It Works</a></div>
    <div><h3>Company</h3><a href="about.html">About</a><a href="contact.html">Contact</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a></div>
  </div>
  <p class="copy">© 2026 Grabloop · Operated by Infinite Cloud</p>
</footer>
<script src="assets/app.js" defer></script>
</body></html>'''
    with open(os.path.join(ROOT, slug), 'w') as f: f.write(html)

def downloader(kind, heading, sub, placeholder):
    return f'''<section class="hero tool-hero">
<h1>{heading}</h1><p class="lede">{sub}</p>
<form class="url-form" data-downloader="{kind}">
  <label class="sr" for="url-{kind}">Media URL</label>
  <input id="url-{kind}" type="url" inputmode="url" autocomplete="off" spellcheck="false"
    placeholder="{placeholder}" required>
  <button type="submit" class="btn primary">Fetch media</button>
</form>
<div class="status" role="status" aria-live="polite"></div>
<p class="fine">Paste a direct public media link (for example ending in .mp4, .webm, .mp3 or .m4a).
Grabloop never asks for your social-media password and does not bypass DRM, logins, or private content.</p>
</section>'''

def converter(kind, heading, sub, accept, formats, note):
    opts = ''.join(f'<option value="{f}">{f.upper()}</option>' for f in formats)
    extra = ''
    if kind in ('audio','v2mp3'):
        extra = '''<label>Bitrate <select name="bitrate">
          <option>96</option><option>128</option><option selected>192</option>
          <option>256</option><option>320</option></select> kbps</label>'''
    if kind == 'video':
        extra = '''<label>Resolution <select name="height">
          <option value="0" selected>Original</option><option value="1080">1080p</option>
          <option value="720">720p</option><option value="480">480p</option>
          <option value="360">360p</option></select></label>'''
    return f'''<section class="hero tool-hero">
<h1>{heading}</h1><p class="lede">{sub}</p>
<form class="convert-form" data-converter="{kind}">
  <label class="dropzone">
    <input type="file" accept="{accept}" required>
    <span class="dz-title">Drop your file here or tap to choose</span>
    <span class="dz-sub">{note} · Max 50 MB</span>
    <span class="dz-file" aria-live="polite"></span>
  </label>
  <div class="convert-row">
    <label>Output <select name="format">{opts}</select></label>
    {extra}
    <button type="submit" class="btn primary" disabled>Convert</button>
  </div>
  <progress class="progress" max="100" value="0" hidden></progress>
  <div class="status" role="status" aria-live="polite"></div>
</form>
<p class="fine">Files are processed for conversion and deleted from the server right after.
Only convert media you own or have permission to use.</p>
</section>'''

def faq_block(items):
    return '<section class="section"><h2>Frequently asked questions</h2>' + ''.join(
      f'<details><summary>{q}</summary><p>{a}</p></details>' for q,a in items) + '</section>'

# ---------- Homepage ----------
home = f'''<section class="hero">
<p class="eyebrow">All-in-one downloader &amp; media converter</p>
<h1>Download. Convert. <span class="grad">Done.</span></h1>
<p class="lede">Fetch public media from a direct link, extract MP3 audio from video,
and convert video and audio formats — fast, mobile-first, and without fake buttons or pop-ups.</p>
{downloader('video','', '', 'Paste a direct video or audio link…').split('<form',1)[1].join(['<form','']) if False else ''}
<form class="url-form" data-downloader="any">
  <label class="sr" for="url-home">Media URL</label>
  <input id="url-home" type="url" inputmode="url" autocomplete="off" spellcheck="false"
    placeholder="Paste a direct media link (e.g. …/video.mp4)" required>
  <button type="submit" class="btn primary">Fetch media</button>
</form>
<div class="status" role="status" aria-live="polite"></div>
<div class="quick">
  <a class="chip" href="video-to-mp3.html">Video to MP3</a>
  <a class="chip" href="media-converter.html">Media Converter</a>
  <a class="chip" href="audio-downloader.html">Audio Downloader</a>
  <a class="chip" href="no-watermark.html">No Watermark</a>
</div>
</section>
<section class="section"><h2>Two tools, one loop</h2>
<div class="cards">
  <article class="card"><h3>⬇ Downloader</h3><p>Validate a public media link, see its type and size,
  then download the original file. No password requests, no DRM bypass, no fake download buttons.</p>
  <a href="video-downloader.html">Open Video Downloader →</a></article>
  <article class="card"><h3>⇄ Media Converter</h3><p>Convert MP4, MOV, WEBM and MKV video, extract MP3 audio,
  and switch between MP3, WAV, AAC, M4A, OGG and FLAC with FFmpeg-grade quality.</p>
  <a href="media-converter.html">Open Media Converter →</a></article>
  <article class="card"><h3>♪ Video to MP3</h3><p>Turn a video you own into an MP3 with your choice of
  bitrate, from 96 to 320 kbps, in one upload.</p>
  <a href="video-to-mp3.html">Extract audio →</a></article>
</div></section>
<section class="section"><h2>How it works</h2>
<ol class="steps">
<li><strong>Paste or upload.</strong> Drop in a direct media link, or upload a video/audio file.</li>
<li><strong>Pick your output.</strong> See the file details and choose format, quality, or resolution.</li>
<li><strong>Download.</strong> Get the finished file. Uploads are deleted right after conversion.</li>
</ol></section>
<section class="section"><h2>Supported formats</h2>
<p class="formats">Video: MP4 · MOV · WEBM · MKV &nbsp;|&nbsp; Audio: MP3 · WAV · AAC · M4A · OGG · FLAC</p>
<p>Platform page links (TikTok, Instagram, Facebook, YouTube, X) are detected and explained honestly:
Grabloop downloads through direct or official links only and never bypasses platform protections.
<a href="no-watermark.html">Read how No Watermark works</a>.</p></section>
''' + faq_block([
 ('Is Grabloop free?','Yes. The core downloader and converter are free, with a 50 MB upload limit and a 100 MB download limit.'),
 ('Can I download any TikTok or Instagram video?','No tool can honestly promise that. Grabloop downloads direct public media links and explains when a link is a platform page instead of a file. It never bypasses DRM, logins, or private content.'),
 ('Are my files stored?','Uploaded files are processed for conversion and deleted immediately afterwards. Downloaded files stream straight to your device.'),
 ('Do I need an account?','No account is required for the core tools.'),
])
page('index.html','All-in-One Downloader & Media Converter',
 'Download public media from direct links, convert video and audio formats, and extract MP3 from video. Free, fast, mobile-first, no fake buttons.', home)

page('video-downloader.html','Video Downloader',
 'Download public video files from direct links. See file type and size before you download. No fake buttons, no password requests.',
 downloader('video','Video Downloader','Paste a direct public video link and download the original file.',
  'https://example.com/video.mp4') + faq_block([
  ('Which links work?','Direct links to public video files, typically ending in .mp4, .mov, .webm or .mkv.'),
  ('Why does my TikTok link not download?','That is a platform page, not a file. Grabloop does not bypass platform protections; use a direct file link for content you own.')]))

page('no-watermark.html','No Watermark Downloader',
 'Honest no-watermark downloads: when a clean original file link is available and permitted, Grabloop fetches it. No fake promises.',
 downloader('video','No Watermark Downloader',
  'If a clean, original version of your media is available through a direct link and you have the right to use it, paste that link here.',
  'Paste the direct original file link…') + '''<section class="section"><h2>How No Watermark works here</h2>
<p>Some platforms burn a watermark into shared copies while the creator's original file stays clean.
Grabloop can fetch that clean original <strong>only</strong> when it is reachable through a direct,
permitted link. We do not strip watermarks from files, bypass DRM, log into accounts, or access
private content — and we will tell you plainly when a clean version is not available instead of
showing a fake download button.</p></section>''' + faq_block([
  ('Can Grabloop remove a watermark from a video file?','No. Removing watermarks from someone else\'s content is not a feature we offer.'),
  ('When does No Watermark work?','When you paste a direct link to the clean original file that you own or are permitted to download.')]))

page('audio-downloader.html','Audio Downloader',
 'Download public audio files from direct links in MP3, M4A, WAV, OGG and more.',
 downloader('audio','Audio Downloader','Paste a direct public audio link and save the original file.',
  'https://example.com/song.mp3') + faq_block([
  ('Which formats work?','Direct MP3, WAV, AAC, M4A, OGG and FLAC links.'),
  ('Can I get audio from a video page?','Upload the video file to Video to MP3 instead — that extracts the audio track for you.')]))

page('video-to-mp3.html','Video to MP3 Converter',
 'Extract MP3 audio from a video you own. Choose bitrate up to 320 kbps. Free and mobile-friendly.',
 converter('v2mp3','Video to MP3','Upload a video and extract its audio as MP3.',
  'video/*,.mp4,.mov,.webm,.mkv,.avi',['mp3'],'MP4, MOV, WEBM, MKV or AVI video') + faq_block([
  ('What bitrate should I pick?','192 kbps suits most listening; 320 kbps keeps maximum quality with a larger file.'),
  ('Is my video stored?','No — it is deleted right after conversion.')]))

page('media-converter.html','Media Converter',
 'Convert video (MP4, MOV, WEBM, MKV) and audio (MP3, WAV, AAC, M4A, OGG, FLAC) online with FFmpeg.',
 converter('media','Media Converter','Upload a video or audio file and convert it to the format you need.',
  'video/*,audio/*,.mp4,.mov,.webm,.mkv,.avi,.mp3,.wav,.aac,.m4a,.ogg,.flac',
  ['mp4','mov','webm','mkv','mp3','wav','aac','m4a','ogg','flac'],
  'Video or audio file') + faq_block([
  ('Which conversions are supported?','Video to MP4/MOV/WEBM/MKV, video to audio, and audio between MP3, WAV, AAC, M4A, OGG and FLAC.'),
  ('What is the size limit?','50 MB per upload in the free tier.')]))

page('how-it-works.html','How It Works','How Grabloop downloading and converting works, step by step.',
 '''<section class="section narrow"><h1>How It Works</h1>
<h2>Downloader</h2><ol class="steps">
<li>Paste a direct public media link.</li>
<li>Grabloop validates the link, detects the platform and file type, and shows the size.</li>
<li>Tap Download to save the original file.</li></ol>
<p>Platform page links are detected and explained. Grabloop does not bypass DRM, authentication,
or private content, and never asks for your password.</p>
<h2>Converter</h2><ol class="steps">
<li>Upload a video or audio file (max 50 MB).</li>
<li>Choose the output format, bitrate, or resolution.</li>
<li>Convert and download. The upload is deleted immediately after.</li></ol></section>''')

page('faq.html','FAQ','Frequently asked questions about Grabloop downloads, conversion, privacy, and limits.',
 '<section class="section narrow"><h1>Frequently Asked Questions</h1></section>' + faq_block([
  ('Is Grabloop free?','Yes, with a 50 MB upload limit and 100 MB download limit.'),
  ('Why can\'t I download a platform page link?','Platform pages are not files. Grabloop only fetches direct or official media links and never bypasses DRM, logins, or private content.'),
  ('Are uploads stored?','No. Files are deleted right after conversion.'),
  ('Do you ask for passwords?','Never. Any site asking for your social-media password is a scam risk.'),
  ('Which formats are supported?','Video: MP4, MOV, WEBM, MKV. Audio: MP3, WAV, AAC, M4A, OGG, FLAC.'),
  ('Can I use Grabloop on my phone?','Yes — the interface is mobile-first and works on Android and iPhone browsers.')]))

page('about.html','About','About Grabloop, the honest all-in-one downloader and media converter.',
 '''<section class="section narrow"><h1>About Grabloop</h1>
<p>Grabloop is an all-in-one downloader and media converter built by Infinite Cloud.
It exists because most downloader sites are slow, confusing, and full of fake buttons.</p>
<p>Our rules are simple: real buttons only, honest limits, no password requests,
no DRM or login bypass, and files deleted after conversion.</p></section>''')

page('contact.html','Contact','Contact the Grabloop team.',
 '''<section class="section narrow"><h1>Contact</h1>
<p>Email: <a href="mailto:cloudfire404@gmail.com">cloudfire404@gmail.com</a></p>
<p>Please do not email media files or passwords. For copyright concerns, include the URL in question
and proof of ownership, and we will review it promptly.</p></section>''')

page('privacy.html','Privacy Policy','Grabloop privacy policy: what we process, what we never store.',
 '''<section class="section narrow"><h1>Privacy Policy</h1>
<p><strong>Files.</strong> Uploaded files are processed only to convert them and are deleted
immediately afterwards. Downloaded media streams directly to your device.</p>
<p><strong>Data.</strong> No account is required. We do not sell personal data.
Basic technical logs (IP address, timestamps) may be kept briefly for abuse prevention and rate limiting.</p>
<p><strong>Passwords.</strong> We never ask for social-media passwords.</p>
<p>Contact: <a href="mailto:cloudfire404@gmail.com">cloudfire404@gmail.com</a></p></section>''')

page('terms.html','Terms of Service','Grabloop terms: only download and convert media you own or may use.',
 '''<section class="section narrow"><h1>Terms of Service</h1>
<p>Use Grabloop only for media you own or have permission to download and convert.
You are responsible for respecting copyright and platform terms.</p>
<p>Grabloop does not bypass DRM, authentication, or private content, and may block abusive
or automated misuse. The service is provided as-is, without warranty.</p></section>''')

page('404.html','Page Not Found','That page does not exist on Grabloop.',
 '''<section class="hero"><h1>Page not found</h1>
<p class="lede">That link looped into nowhere.</p>
<p><a class="btn primary" href="index.html">Back to Grabloop</a></p></section>''')

# assets
os.makedirs(os.path.join(ROOT,'assets'), exist_ok=True)
open(os.path.join(ROOT,'assets','favicon.svg'),'w').write(FAVICON)
open(os.path.join(ROOT,'assets','logo.svg'),'w').write(LOGO)
open(os.path.join(ROOT,'assets','logo-mono.svg'),'w').write(LOGO_MONO)
pages = ['','video-downloader.html','no-watermark.html','audio-downloader.html','video-to-mp3.html',
 'media-converter.html','how-it-works.html','faq.html','about.html','contact.html','privacy.html','terms.html']
open(os.path.join(ROOT,'sitemap.xml'),'w').write(
 '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
 ''.join(f'<url><loc>{BASE}/{p}</loc></url>\n' for p in pages) + '</urlset>\n')
open(os.path.join(ROOT,'robots.txt'),'w').write(f'User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n')
open(os.path.join(ROOT,'manifest.webmanifest'),'w').write(json.dumps({
 "name":"Grabloop","short_name":"Grabloop","start_url":"/","display":"standalone",
 "background_color":"#0a0f1e","theme_color":"#7c5cff",
 "icons":[{"src":"assets/favicon.svg","sizes":"any","type":"image/svg+xml"}]}))
print('pages generated:', len(pages)+1)
