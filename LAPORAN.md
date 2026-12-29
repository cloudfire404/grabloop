# Laporan Grabloop — All-in-One Downloader & Media Converter
Tanggal: 29 Desember 2026 · Proyek independen, tidak dicampur Convertly · Biaya: Rp0

## Research & planning (ringkas)
- Kompetitor downloader umumnya penuh iklan, tombol palsu, pop-up. Diferensiasi Grabloop:
  tombol asli, batas jujur, tanpa minta password, mobile-first, dark/light.
- Batasan platform: TikTok/Instagram/Facebook/YouTube tidak menyediakan API resmi untuk
  download video sembarang; scraping unofficial melanggar ToS mereka dan master prompt
  melarang bypass DRM/auth/private. Keputusan: downloader bekerja untuk direct media link
  publik + deteksi platform dengan penjelasan jujur; adapter platform modular siap
  diaktifkan bila ada metode resmi/berlisensi. No-watermark hanya bila file original bersih
  tersedia lewat direct link yang sah — tidak ada fitur menghapus watermark.
- Stack dipilih: Node.js zero-dependency + FFmpeg sistem (converter asli, bukan simulasi),
  frontend statis hasil generator. Alasan: gratis, ringan, mudah deploy, tanpa kunci API.
  Next.js/React dinilai berlebihan untuk MVP ini dan menambah biaya build/hosting.

## Branding
- Nama: **Grabloop** — "Download. Convert. Done."
- Logo orisinal: kotak membulat gradien violet→teal, panah download + lengkung loop.
  Varian: `public/assets/logo.svg`, `logo-mono.svg`, `favicon.svg` (+ manifest).
- Warna: ink navy `#0a0f1e`, violet `#7c5cff`, teal `#00c2a8`; dark default + light mode.
- Tipografi: Inter/Manrope/Plus Jakarta Sans (system fallback, tanpa font eksternal berat).

## Fitur selesai & teruji (34/34 PASS, `tests/run-tests.js`)
1. Homepage hero + input URL + akses cepat converter, fitur, cara kerja, format, FAQ.
2. Video Downloader: validasi URL, deteksi platform, probe tipe/ukuran, download file asli.
3. No Watermark: halaman khusus + penjelasan jujur ketersediaan versi bersih.
4. Audio Downloader: direct link MP3/WAV/AAC/M4A/OGG/FLAC.
5. Video to MP3: upload, bitrate 96–320 kbps, output MP3 terverifikasi playable (~2 dtk).
6. Media Converter: MP4/MOV/WEBM/MKV + skala 360–1080p; audio MP3/WAV/AAC/M4A/OGG/FLAC.
   Teruji nyata: video→MP3, MP4→WEBM, MP4→MKV, WAV→OGG, WAV→FLAC, WAV→M4A.
7. Upload drag-drop + tap, progress, status sukses ringkas berikon centang,
   input otomatis bersih setelah sukses (aturan Bos), error jelas.
8. Halaman: How It Works, FAQ, About, Contact, Privacy, Terms, 404.
9. SEO: title/description unik, canonical, Open Graph, JSON-LD, sitemap, robots, manifest.
10. Keamanan: SSRF guard (DNS private-IP, cek ulang tiap redirect — terverifikasi memblokir
    127.0.0.1), rate limit, batas ukuran 50/100 MB, sanitasi nama file, FFmpeg argv tanpa
    shell, file sementara dihapus, security headers, tanpa password pengguna.
11. Responsive mobile-first: menu hamburger, tombol ≥50px, tanpa horizontal overflow (kode).

## Belum selesai / batas jujur
- Download langsung dari halaman TikTok/Instagram/Facebook/YouTube: TIDAK didukung
  (tidak ada metode resmi; tidak melakukan bypass). Ini batas terbesar vs ekspektasi umum.
- Belum deploy live: butuh host backend (Dockerfile siap). Static-only di Cloudflare Pages
  tidak cukup karena converter butuh FFmpeg server. Domain custom berbayar = persetujuan Bos.
- Belum uji HP fisik & browser visual; belum ada analitik/iklan/akun/batch/queue.
- `BASE` di build.py masih placeholder `grabloop.example` — ganti saat URL produksi ada.

## Paket deploy
- `grabloop-deploy.zip` — server.js, public/, build.py, Dockerfile, README, tests.
- Jalankan: `node server.js` (butuh ffmpeg) → http://localhost:8787
- Produksi gratis: deploy Dockerfile ke free container host; ganti BASE lalu `python3 build.py`.

## Langkah berikut yang disarankan
1. Bos uji lokal/preview, putuskan nama Grabloop dipertahankan atau ganti.
2. Deploy backend gratis, pasang URL asli, uji HP fisik.
3. Setelah trafik ada: slot iklan berlabel jelas jauh dari tombol download, analitik privasi-ramah.
4. Fitur masa depan (setelah MVP stabil): compressor, trimmer/cutter, video-to-GIF.
