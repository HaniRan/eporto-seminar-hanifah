/* =====================================================
   TIMER SEMINAR PPG (30 menit, sesuai juknis)
   0–4   Visi & hasil refleksi     (presentasi 3–4 menit)
   4–10  Desain inovasi            (presentasi 6–7 menit)
   10–18 Tanya jawab Dosen Penguji
   18–26 Tanya jawab Guru
   26–30 Kesimpulan & penutup (Dosen Pembimbing)
   Perangkat lain mengikuti lewat kode 5 angka atau tautan ?timer=<waktu mulai>.
   Jam disamakan dengan jam server situs (header Date) agar selisih ±1 detik.
   ===================================================== */
(function () {
  'use strict';
  var TOTAL = 30 * 60;
  var PHASES = [
    { a: 0,  b: 4,  t: 'Visi & Hasil Refleksi', s: 'Presentasi 1 · visi, perubahan cara pandang, RTL' },
    { a: 4,  b: 10, t: 'Desain Inovasi', s: 'Presentasi 2 · masalah, gagasan, kebaruan, implementasi, evaluasi' },
    { a: 10, b: 18, t: 'Tanya Jawab Dosen Penguji', s: 'Jawab singkat, tunjukkan bukti di portofolio' },
    { a: 18, b: 26, t: 'Tanya Jawab Guru', s: 'Keterpakaian di sekolah & rencana tindak lanjut' },
    { a: 26, b: 30, t: 'Kesimpulan & Penutup', s: 'Dosen Pembimbing memberi penguatan dan menutup' }
  ];
  var WITA = 8 * 3600 * 1000;
  var KEY = 'seminarTimer_v1';
  var offset = 0;            // jam server − jam perangkat (ms)
  var st = load();           // { start:ms|null, viewer:bool }
  var lastPhase = -2, warned = {}, audio = null, wake = null, tick = null;

  function now() { return Date.now() + offset; }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { start: null }; } catch (e) { return { start: null }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60); }
  function codeOf(start) { var s = Math.floor(((start + WITA) % 86400000) / 1000); return String(s).padStart(5, '0'); }
  function startOfCode(code) {
    var sec = parseInt(code, 10); if (!(sec >= 0 && sec < 86400)) return null;
    var n = now(), day = Math.floor((n + WITA) / 86400000) * 86400000 - WITA, s = day + sec * 1000;
    if (s > n + 60000) s -= 86400000;           // kode dari hari sebelumnya (lewat tengah malam)
    return s;
  }
  function link(start) { return location.origin + location.pathname + '?timer=' + start; }

  /* ---------- samakan jam dengan server ---------- */
  function syncClock() {
    var t0 = Date.now();
    return fetch(location.pathname + '?jam=' + t0, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      var d = Date.parse(r.headers.get('Date') || ''); if (!d) return;
      var t1 = Date.now(); offset = d + 500 - (t0 + t1) / 2;   // header Date dibulatkan ke detik
    }).catch(function () {});
  }

  /* ---------- tampilan ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '.tm-fab{position:fixed;right:78px;bottom:20px;z-index:2000;display:flex;align-items:center;gap:8px;padding:10px 14px;border:0;border-radius:999px;background:#3a2523;color:#fff;font:600 14px/1 "Nunito Sans",system-ui,sans-serif;box-shadow:0 10px 26px -10px rgba(58,37,35,.6);cursor:pointer}',
    '.tm-fab b{font-variant-numeric:tabular-nums;font-size:15px}.tm-fab small{opacity:.8;font-weight:500}',
    '.tm-fab.warn{background:#c2410c}.tm-fab.over{background:#b91c1c;animation:tmBlink 1s steps(2) infinite}',
    '@keyframes tmBlink{50%{opacity:.55}}',
    '.tm-panel{position:fixed;right:18px;bottom:76px;z-index:2001;width:min(380px,calc(100vw - 36px));max-height:calc(100vh - 100px);overflow:auto;background:#fffdfb;border:1px solid #f0ddd6;border-radius:20px;box-shadow:0 30px 60px -30px rgba(58,37,35,.55);padding:16px 16px 14px;font-family:"Nunito Sans",system-ui,sans-serif;color:#4a3532;display:none}',
    '.tm-panel.show{display:block}.tm-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.tm-head b{font-family:Fraunces,Georgia,serif;font-size:17px}',
    '.tm-x{border:0;background:#f6ece8;border-radius:50%;width:30px;height:30px;cursor:pointer;font-size:16px;color:#4a3532}',
    '.tm-big{text-align:center;margin:6px 0 2px}.tm-big .ph{font-weight:700;font-size:15px;color:#b0646d}.tm-big .sub{font-size:12px;color:#826963;min-height:16px}',
    '.tm-big .t{font:700 54px/1.05 "Nunito Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:1px;margin:4px 0}',
    '.tm-big .tot{font-size:13px;color:#826963}.tm-big.warn .t{color:#c2410c}.tm-big.over .t{color:#b91c1c}',
    '.tm-bar{display:flex;gap:3px;margin:10px 0 4px;position:relative}.tm-bar i{display:block;height:10px;border-radius:4px;background:#f1e4df;position:relative;overflow:hidden}',
    '.tm-bar i span{position:absolute;inset:0;width:0;background:#c97b84}.tm-bar i.done span{width:100%;background:#8fa47b}',
    '.tm-list{list-style:none;margin:8px 0 10px;padding:0;font-size:13px}.tm-list li{display:flex;justify-content:space-between;padding:5px 8px;border-radius:8px}',
    '.tm-list li.now{background:#fbeceb;font-weight:700;color:#8e3f4d}.tm-list li.past{color:#a99590;text-decoration:line-through}',
    '.tm-btns{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.tm-btns button{flex:1 1 auto;border:1px solid #e3c6bd;background:#fff;border-radius:999px;padding:8px 10px;font:600 13px "Nunito Sans",system-ui,sans-serif;color:#4a3532;cursor:pointer}',
    '.tm-btns button.pri{background:#b0646d;border-color:#b0646d;color:#fff}',
    '.tm-share{border-top:1px dashed #e8d3cc;margin-top:10px;padding-top:10px;font-size:13px}',
    '.tm-code{font:700 28px/1 "Nunito Sans",monospace;letter-spacing:6px;text-align:center;color:#3a2523;background:#f6ece8;border-radius:12px;padding:10px 0;margin:6px 0}',
    '.tm-join{display:flex;gap:6px;margin-top:6px}.tm-join input{flex:1;min-width:0;border:1px solid #e3c6bd;border-radius:999px;padding:8px 12px;font:600 16px "Nunito Sans",monospace;letter-spacing:3px;text-align:center}',
    '.tm-note{font-size:12px;color:#826963;margin:4px 0 0}',
    '.tm-full{position:fixed;inset:0;z-index:2002;background:#1f1514;color:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:"Nunito Sans",system-ui,sans-serif}',
    '.tm-full.show{display:flex}.tm-full .ph{font-size:clamp(18px,4.5vw,30px);font-weight:700;color:#f3b8bf}.tm-full .sub{font-size:clamp(13px,3vw,18px);opacity:.75;max-width:640px;margin-top:4px}',
    '.tm-full .t{font:800 clamp(80px,26vw,240px)/1 "Nunito Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;margin:14px 0 6px}',
    '.tm-full .tot{font-size:clamp(14px,3.4vw,20px);opacity:.85}.tm-full .nx{margin-top:10px;font-size:clamp(13px,3vw,17px);opacity:.7}',
    '.tm-full.warn{background:#7c2d12}.tm-full.over{background:#7f1d1d}',
    '.tm-full .tm-bar{width:min(720px,90vw);margin-top:18px}.tm-full .tm-bar i{height:14px;background:rgba(255,255,255,.18)}',
    '.tm-full .cls{position:absolute;top:14px;right:14px;border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:999px;padding:8px 14px;font:600 14px system-ui;cursor:pointer}',
    '@media print{.tm-fab,.tm-panel,.tm-full{display:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  var fab = el('button', 'tm-fab', '<i class="fa-solid fa-stopwatch"></i><span class="tm-fab-txt">Timer</span>');
  fab.type = 'button'; fab.setAttribute('aria-label', 'Timer seminar');
  var panel = el('div', 'tm-panel', '');
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Timer seminar');
  panel.innerHTML =
    '<div class="tm-head"><b>Timer Seminar · 30 menit</b><button class="tm-x" type="button" aria-label="Tutup">×</button></div>' +
    '<div class="tm-big"><div class="ph"></div><div class="t">30:00</div><div class="sub"></div><div class="tot"></div></div>' +
    '<div class="tm-bar">' + PHASES.map(function (p) { return '<i style="flex:' + (p.b - p.a) + '"><span></span></i>'; }).join('') + '</div>' +
    '<ol class="tm-list">' + PHASES.map(function (p) { return '<li><span>' + p.t + '</span><span>' + p.a + '–' + p.b + "'</span></li>"; }).join('') + '</ol>' +
    '<div class="tm-btns tm-host">' +
      '<button type="button" class="pri" data-tm="start">Mulai</button>' +
      '<button type="button" data-tm="minus">−30 dtk</button><button type="button" data-tm="plus">+30 dtk</button>' +
      '<button type="button" data-tm="full">Layar penuh</button><button type="button" data-tm="reset">Ulang</button>' +
    '</div>' +
    '<div class="tm-share">' +
      '<div class="tm-share-on"><b>Tampilkan di HP / perangkat lain</b>' +
        '<div class="tm-code">-----</div>' +
        '<p class="tm-note">Di HP: buka e-portofolio ini → tombol <b>Timer</b> → ketik kode di atas → <b>Ikuti</b>. Atau kirim tautannya:</p>' +
        '<div class="tm-btns"><button type="button" data-tm="copy">Salin tautan</button><button type="button" data-tm="wa">Kirim ke WhatsApp</button></div>' +
        '<p class="tm-note tm-adj" hidden>Waktu diubah: perangkat lain perlu memasukkan kode baru.</p>' +
      '</div>' +
      '<div class="tm-share-off"><b>Ikuti timer dari perangkat lain</b>' +
        '<div class="tm-join"><input inputmode="numeric" maxlength="5" placeholder="kode 5 angka" aria-label="Kode timer"><button type="button" data-tm="join" class="pri" style="border:0;border-radius:999px;padding:0 16px;background:#b0646d;color:#fff;font-weight:700">Ikuti</button></div>' +
      '</div>' +
    '</div>';
  var full = el('div', 'tm-full', '<button class="cls" type="button">Tutup</button><div class="ph"></div><div class="sub"></div><div class="t">30:00</div><div class="tot"></div><div class="tm-bar">' +
    PHASES.map(function (p) { return '<i style="flex:' + (p.b - p.a) + '"><span></span></i>'; }).join('') + '</div><div class="nx"></div>');
  document.body.appendChild(panel); document.body.appendChild(full); document.body.appendChild(fab);

  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; }
  function q(root, sel) { return root.querySelector(sel); }

  /* ---------- bunyi, getar, layar tetap menyala ---------- */
  function unlockAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {} }
  function beep(times) {
    if (navigator.vibrate) navigator.vibrate(times > 1 ? [300, 150, 300, 150, 300] : [250]);
    if (!audio) return;
    for (var i = 0; i < times; i++) {
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.35;
      o.frequency.value = times > 1 ? 660 : 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.start(t); o.stop(t + 0.3);
    }
  }
  function keepAwake(on) {
    if (on && 'wakeLock' in navigator && !wake && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {});
    if (!on && wake) { wake.release(); wake = null; }
  }
  document.addEventListener('visibilitychange', function () { if (st.start) keepAwake(true); });

  /* ---------- hitung & gambar ---------- */
  function render() {
    var el2 = st.start ? (now() - st.start) / 1000 : 0, i, cur = -1;
    for (i = 0; i < PHASES.length; i++) if (el2 >= PHASES[i].a * 60 && el2 < PHASES[i].b * 60) cur = i;
    var over = st.start && el2 >= TOTAL, p = cur >= 0 ? PHASES[cur] : null;
    var left = p ? p.b * 60 - el2 : 0, warn = p && left <= 60 && !over;
    var bigT = !st.start ? '30:00' : over ? '+' + mmss(el2 - TOTAL) : mmss(left);
    var ph = !st.start ? 'Belum dimulai' : over ? 'Waktu habis' : p.t;
    var sub = !st.start ? 'Tekan Mulai tepat saat penguji mempersilakan presentasi.' : over ? 'Ketua panel menutup ujian.' : p.s;
    var tot = st.start ? 'Menit ' + mmss(Math.min(el2, TOTAL)) + ' dari 30:00 · sisa total ' + mmss(TOTAL - el2) : 'Total 30 menit';
    var nx = p && cur < PHASES.length - 1 ? 'Berikutnya: ' + PHASES[cur + 1].t + ' (menit ' + PHASES[cur + 1].a + ')' : '';
    [panel, full].forEach(function (root) {
      q(root, '.ph').textContent = ph; q(root, '.sub').textContent = sub; q(root, '.t').textContent = bigT; q(root, '.tot').textContent = tot;
      var box = root === panel ? q(root, '.tm-big') : root; box.classList.toggle('warn', !!warn); box.classList.toggle('over', !!over);
      [].forEach.call(root.querySelectorAll('.tm-bar i'), function (b, k) {
        var a = PHASES[k].a * 60, z = PHASES[k].b * 60, f = !st.start ? 0 : Math.max(0, Math.min(1, (el2 - a) / (z - a)));
        b.classList.toggle('done', f >= 1); b.firstChild.style.width = (f * 100) + '%';
      });
    });
    q(full, '.nx').textContent = nx;
    [].forEach.call(panel.querySelectorAll('.tm-list li'), function (li, k) { li.classList.toggle('now', k === cur); li.classList.toggle('past', st.start && (el2 >= PHASES[k].b * 60)); });
    fab.classList.toggle('warn', !!warn); fab.classList.toggle('over', !!over);
    q(fab, '.tm-fab-txt').innerHTML = st.start ? '<b>' + bigT + '</b> <small>' + (over ? 'habis' : p.t.split(' ')[0] + (p.t.indexOf('Tanya') === 0 ? ' ' + p.t.split(' ').pop() : '')) + '</small>' : 'Timer';
    q(panel, '[data-tm=start]').textContent = st.start ? 'Sedang berjalan' : 'Mulai';
    q(panel, '[data-tm=start]').disabled = !!st.start;
    q(panel, '.tm-share-on').hidden = !st.start; q(panel, '.tm-share-off').hidden = !!st.start;
    if (st.start) q(panel, '.tm-code').textContent = codeOf(st.start);
    // bunyi saat ganti tahap & 1 menit sebelum tahap berakhir
    var key = over ? 99 : cur;
    if (st.start && lastPhase !== -2 && key !== lastPhase && key > lastPhase) beep(over ? 3 : 2);
    if (warn && !warned[cur]) { warned[cur] = 1; if (lastPhase !== -2) beep(1); }
    lastPhase = st.start ? key : -2;
  }
  function run() { clearInterval(tick); render(); if (st.start) { tick = setInterval(render, 250); keepAwake(true); } else keepAwake(false); }

  /* ---------- aksi ---------- */
  function setStart(s, viewer) { st = { start: s, viewer: !!viewer }; save(); warned = {}; lastPhase = -2; run(); }
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tm]'); if (!b) return; var a = b.getAttribute('data-tm'); unlockAudio();
    if (a === 'start') { syncClock().then(function () { setStart(now(), false); }); }
    else if (a === 'reset') { if (!st.start || confirm('Ulang timer dari 30:00?')) { setStart(null); q(panel, '.tm-adj').hidden = true; } }
    else if (a === 'minus' || a === 'plus') { if (!st.start) return; st.start += a === 'plus' ? -30000 : 30000; save(); q(panel, '.tm-adj').hidden = false; render(); }
    else if (a === 'full') { full.classList.add('show'); if (full.requestFullscreen) full.requestFullscreen().catch(function () {}); }
    else if (a === 'copy') { var l = link(st.start); (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(function () { b.textContent = 'Tersalin ✓'; }, function () { prompt('Salin tautan ini:', l); }); }
    else if (a === 'wa') { window.open('https://wa.me/?text=' + encodeURIComponent('Timer seminar (kode ' + codeOf(st.start) + '): ' + link(st.start)), '_blank', 'noopener'); }
    else if (a === 'join') {
      var v = (q(panel, '.tm-join input').value || '').replace(/\D/g, '');
      if (v.length !== 5) { q(panel, '.tm-join input').focus(); return; }
      syncClock().then(function () { var s = startOfCode(v); if (s === null) return; setStart(s, true); full.classList.add('show'); });
    }
  });
  q(panel, '.tm-join input').addEventListener('keydown', function (e) { if (e.key === 'Enter') q(panel, '[data-tm=join]').click(); });
  q(panel, '.tm-x').addEventListener('click', function () { panel.classList.remove('show'); });
  q(full, '.cls').addEventListener('click', function () { full.classList.remove('show'); if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); });
  fab.addEventListener('click', function () { unlockAudio(); panel.classList.toggle('show'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { panel.classList.remove('show'); full.classList.remove('show'); } });

  /* ---------- buka dari tautan ?timer=… (perangkat lain) ---------- */
  var qs = new URLSearchParams(location.search), ts = parseInt(qs.get('timer'), 10);
  syncClock().then(function () {
    if (ts > 0 && now() - ts < (TOTAL + 3600) * 1000) { setStart(ts, true); full.classList.add('show'); }
    else if (st.start && now() - st.start > (TOTAL + 3600) * 1000) setStart(null);   // timer lama (>1 jam lewat) dibersihkan
    else run();
  });
  render();
})();
