/* perf.js — dimuat di <head>, ringan & sinkron.
   1) Mode LITE otomatis untuk HP/PC spek rendah (kurangi animasi, shadow, fps)
   2) Lazy-load Chart.js
   3) Label aksesibilitas otomatis (aria-label) untuk tombol ikon & input
   4) Registrasi Service Worker (cache aset biar buka berikutnya ngebut)
   Override manual: setLiteMode(true|false|null) di console / tombol pengaturan. */
(function () {
  var d = document.documentElement;

  /* ── 1. LITE MODE ── */
  function detectLite() {
    var ls = null;
    try { ls = localStorage.getItem("liteMode"); } catch (e) {}
    if (ls === "1") return true;
    if (ls === "0") return false;
    var mem   = navigator.deviceMemory;            // GB (dibulatkan), hanya Chrome/Android
    var cores = navigator.hardwareConcurrency;
    var conn  = navigator.connection || {};
    if (conn.saveData) return true;
    if (/(^|-)2g$|3g/.test(conn.effectiveType || "")) return true;
    if (mem && mem <= 2) return true;
    if (mem && mem <= 4 && cores && cores <= 4) return true;
    if (!mem && cores && cores <= 2) return true;
    return false;
  }
  window.__lite = detectLite();
  if (window.__lite) d.classList.add("lite");
  window.setLiteMode = function (v) {
    try {
      if (v === null || v === undefined) localStorage.removeItem("liteMode");
      else localStorage.setItem("liteMode", v ? "1" : "0");
    } catch (e) {}
    window.__lite = v === null || v === undefined ? detectLite() : !!v;
    d.classList.toggle("lite", window.__lite);
  };

  /* ── 2. CHART.JS LAZY ── */
  var chartPromise = null;
  window.loadChartJs = function () {
    if (window.Chart) return Promise.resolve();
    if (chartPromise) return chartPromise;
    chartPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js";
      s.onload = function () { resolve(); };
      s.onerror = function () { chartPromise = null; reject(new Error("Chart.js gagal dimuat")); };
      document.head.appendChild(s);
    });
    return chartPromise;
  };

  /* ── 3. AKSESIBILITAS ── */
  var ICON_LABELS = [
    [/fa-(xmark|times|circle-xmark)\b/, "Tutup"],
    [/fa-(plus|circle-plus)\b/, "Tambah"],
    [/fa-(trash|trash-can|trash-alt)\b/, "Hapus"],
    [/fa-(pen|pen-to-square|edit|pencil)\b/, "Edit"],
    [/fa-(magnifying-glass|search)\b/, "Cari"],
    [/fa-(rotate|rotate-right|arrows-rotate|sync|sync-alt|redo)\b/, "Muat ulang"],
    [/fa-(arrow-left|chevron-left|angle-left|arrow-left-long)\b/, "Kembali"],
    [/fa-(chevron-right|angle-right)\b/, "Berikutnya"],
    [/fa-(chevron-down|angle-down|caret-down)\b/, "Buka"],
    [/fa-(chevron-up|angle-up|caret-up)\b/, "Tutup"],
    [/fa-(download|file-export|file-arrow-down)\b/, "Unduh"],
    [/fa-print\b/, "Cetak"],
    [/fa-(filter|sliders)\b/, "Filter"],
    [/fa-bell\b/, "Notifikasi"],
    [/fa-(ellipsis|ellipsis-vertical|ellipsis-h)\b/, "Menu lainnya"],
    [/fa-check\b/, "Konfirmasi"],
    [/fa-eye-slash\b/, "Sembunyikan"],
    [/fa-eye\b/, "Lihat"],
    [/fa-(calendar|calendar-days)\b/, "Pilih tanggal"],
    [/fa-bars\b/, "Menu"],
    [/fa-(gear|cog)\b/, "Pengaturan"],
    [/fa-(circle-info|info-circle)\b/, "Info"],
    [/fa-(moon|sun)\b/, "Ganti tema"],
    [/fa-(camera|image)\b/, "Foto"],
    [/fa-(share|share-nodes)\b/, "Bagikan"],
    [/fa-(copy|clone)\b/, "Salin"],
    [/fa-(location-dot|map-pin)\b/, "Lokasi"],
    [/fa-(right-from-bracket|sign-out-alt)\b/, "Keluar"]
  ];
  var ID_LABELS = {
    hamburger: "Menu", topbarPurchase: "Purchase", topbarTabel: "Tabel", lapTopbarTabel: "Tabel",
    topbarRumus: "Rumus", topbarMap: "Peta", lapTabelExportCsv: "Ekspor CSV",
    custRollingMapBtn: "Rolling customer di peta", dsmAnalisaBtn: "Analisa", petaLocateBtn: "Lokasi saya"
  };
  function labelFor(btn) {
    if (btn.id && ID_LABELS[btn.id]) return ID_LABELS[btn.id];
    var t = btn.getAttribute("title");
    if (t) return t;
    var ic = btn.querySelector("i[class*='fa-']");
    if (!ic) return "";
    var cls = ic.className;
    for (var i = 0; i < ICON_LABELS.length; i++) if (ICON_LABELS[i][0].test(cls)) return ICON_LABELS[i][1];
    return "";
  }
  function applyA11y() {
    var btns = document.querySelectorAll("button:not([aria-label]), [role='button']:not([aria-label])");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.textContent && b.textContent.trim()) continue;   // sudah ada teks
      var l = labelFor(b);
      if (l) b.setAttribute("aria-label", l);
    }
    var ins = document.querySelectorAll("input:not([aria-label]):not([type=hidden]), textarea:not([aria-label]), select:not([aria-label])");
    for (var j = 0; j < ins.length; j++) {
      var el = ins[j];
      if (el.id && document.querySelector("label[for='" + el.id + "']")) continue;
      if (el.closest && el.closest("label")) continue;
      var p = el.getAttribute("placeholder") || el.getAttribute("title");
      if (p) el.setAttribute("aria-label", p);
    }
    var imgs = document.querySelectorAll("img:not([alt])");
    for (var k = 0; k < imgs.length; k++) imgs[k].setAttribute("alt", "");
  }
  var a11yTimer = null;
  function scheduleA11y() {
    clearTimeout(a11yTimer);
    a11yTimer = setTimeout(applyA11y, 350);
  }
  var prevViewHook = window.onViewChanged;
  window.onViewChanged = function (v) { if (prevViewHook) prevViewHook(v); scheduleA11y(); };
  document.addEventListener("DOMContentLoaded", function () {
    applyA11y();
    // Observer hanya di perangkat normal; di mode lite cukup per pindah halaman
    if (!window.__lite && window.MutationObserver) {
      new MutationObserver(scheduleA11y).observe(document.body, { childList: true, subtree: true });
    }
  });

  /* ── 4. SERVICE WORKER ── */
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/service-worker.js").catch(function () {});
    });
  }
})();
