// Grabloop frontend — downloader probe/download + converter upload.
(function () {
  'use strict';
  // theme
  var saved = null;
  try { saved = localStorage.getItem('grabloop-theme'); } catch (e) {}
  if (saved) document.documentElement.dataset.theme = saved;
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('grabloop-theme', next); } catch (e) {}
  });
  // mobile menu
  var menuBtn = document.getElementById('menuBtn'), nav = document.getElementById('nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open);
    });
    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target) && e.target !== menuBtn) nav.classList.remove('open');
    });
  }
  function fmtSize(n) {
    if (!n) return 'size unknown';
    var u = ['B','KB','MB','GB'], i = 0;
    while (n >= 1024 && i < 3) { n /= 1024; i++; }
    return n.toFixed(i ? 1 : 0) + ' ' + u[i];
  }
  function esc(s) { var d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  function showError(box, msg) {
    box.innerHTML = '<div class="error-box"><strong>Could not fetch that.</strong><br>' + esc(msg) + '</div>';
  }
  function showDone(box, title, meta, href, label) {
    box.innerHTML = '<div class="result"><span class="check" aria-hidden="true">✓</span>' +
      '<div class="meta"><strong>' + esc(title) + '</strong><span>' + esc(meta) + '</span></div>' +
      (href ? '<a class="btn primary" href="' + href + '" download>' + esc(label || 'Download') + '</a>' : '') +
      '</div>';
  }

  // ---- downloader forms ----
  document.querySelectorAll('[data-downloader]').forEach(function (form) {
    var box = form.parentElement.querySelector('.status');
    var input = form.querySelector('input[type="url"]');
    var btn = form.querySelector('button');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var url = input.value.trim();
      if (!url) return;
      btn.disabled = true; btn.textContent = 'Checking…'; box.innerHTML = '';
      fetch('/api/probe?url=' + encodeURIComponent(url))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) { showError(box, d.message || 'That link could not be fetched.'); return; }
          showDone(box, d.filename, (d.kind === 'audio' ? 'Audio' : 'Video') + ' · ' +
            fmtSize(d.size) + ' · ' + (d.contentType || ''),
            '/api/fetch?url=' + encodeURIComponent(url), 'Download');
          input.value = ''; // auto-clear after success (Bos rule)
        })
        .catch(function () { showError(box, 'Network error. Check your connection and try again.'); })
        .finally(function () { btn.disabled = false; btn.textContent = 'Fetch media'; });
    });
  });

  // ---- converter forms ----
  document.querySelectorAll('[data-converter]').forEach(function (form) {
    var fileInput = form.querySelector('input[type="file"]');
    var dz = form.querySelector('.dropzone');
    var dzFile = form.querySelector('.dz-file');
    var btn = form.querySelector('button[type="submit"]');
    var box = form.querySelector('.status');
    var progress = form.querySelector('.progress');
    function onFile() {
      var f = fileInput.files[0];
      if (f) {
        dzFile.textContent = f.name + ' · ' + fmtSize(f.size);
        btn.disabled = f.size > 50 * 1024 * 1024;
        if (btn.disabled) showError(box, 'That file is larger than 50 MB. Please choose a smaller file.');
        else box.innerHTML = '';
      } else { dzFile.textContent = ''; btn.disabled = true; }
    }
    fileInput.addEventListener('change', onFile);
    ['dragover','dragenter'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('drag'); });
    });
    ['dragleave','drop'].forEach(function (ev) {
      dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('drag'); });
    });
    dz.addEventListener('drop', function (e) {
      if (e.dataTransfer.files.length) { fileInput.files = e.dataTransfer.files; onFile(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = fileInput.files[0];
      if (!f) return;
      var format = form.querySelector('[name="format"]').value;
      var bitrate = form.querySelector('[name="bitrate"]');
      var height = form.querySelector('[name="height"]');
      btn.disabled = true; btn.textContent = 'Converting…'; box.innerHTML = '';
      progress.hidden = false; progress.value = 0;
      var started = Date.now();
      var xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/convert');
      xhr.responseType = 'blob';
      xhr.setRequestHeader('X-Filename', f.name);
      xhr.setRequestHeader('X-Format', format);
      if (bitrate) xhr.setRequestHeader('X-Bitrate', bitrate.value);
      if (height) xhr.setRequestHeader('X-Height', height.value);
      xhr.upload.onprogress = function (ev) {
        if (ev.lengthComputable) progress.value = Math.round(ev.loaded / ev.total * 90);
      };
      xhr.onload = function () {
        progress.hidden = true;
        btn.textContent = 'Convert';
        if (xhr.status === 200) {
          var blob = xhr.response;
          var outName = f.name.replace(/\.[^.]+$/, '') + '.' + format;
          var href = URL.createObjectURL(blob);
          var secs = ((Date.now() - started) / 1000).toFixed(1);
          showDone(box, outName, fmtSize(blob.size) + ' · converted in ' + secs + 's', href, 'Download');
          fileInput.value = ''; dzFile.textContent = ''; btn.disabled = true; // auto-clear
        } else {
          btn.disabled = false;
          blobText(xhr.response, function (t) {
            var msg = 'Conversion failed. Please try another file.';
            try { msg = JSON.parse(t).error || msg; } catch (err) {}
            showError(box, msg);
          });
        }
      };
      xhr.onerror = function () {
        progress.hidden = true; btn.disabled = false; btn.textContent = 'Convert';
        showError(box, 'Network error during conversion. Please try again.');
      };
      xhr.send(f);
    });
    function blobText(blob, cb) {
      if (blob && blob.text) blob.text().then(cb); else cb('');
    }
  });
})();
