/* Some Cosmic Business — site behaviour.
   Kept light on purpose: every effect pauses when it is off screen or when the game is running. */
(function () {
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.SCB = window.SCB || {};

  // ---- stills that cross-fade while scrolling (test on Les Faits Divers, like phcfilms.com)
  var fades = document.querySelectorAll(".row.fades");
  if (fades.length) {
    var queued = false;
    var update = function () {
      queued = false;
      var vh = window.innerHeight;
      fades.forEach(function (row) {
        var r = row.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        var imgs = row.querySelectorAll("img"), n = imgs.length;
        var p = (vh - r.top) / (vh + r.height), w = 70 / (vh + r.height);
        for (var k = 1; k < n; k++) {
          var o = (p - k / n) / w + 0.5;
          imgs[k].style.opacity = o < 0 ? 0 : o > 1 ? 1 : o;
        }
      });
    };
    window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  // ---- opening reel placeholder: random stills from all the films, cross-fading.
  //      The films take turns, so one film never shows twice in a row.
  //      Also on a film page with nothing to play yet: that film's stills behind "Trailer coming soon" (data-root = path back to the site root).
  [].forEach.call(document.querySelectorAll(".reel-stills"), function (rs) {
    var byFilm = {};
    rs.dataset.stills.split(",").forEach(function (n) { var k = n.split("-still-")[0]; (byFilm[k] = byFilm[k] || []).push(n); });
    var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var r = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[r]; a[r] = t; } return a; };
    var lists = shuffle(Object.keys(byFilm)).map(function (k) { return shuffle(byFilm[k].slice()); });
    var order = [];
    for (var i = 0; lists.some(function (l) { return l.length; }); i++) { var l = lists[i % lists.length]; if (l.length) order.push(l.shift()); }
    var layers = rs.querySelectorAll(".fade"), cur = 0, at = 0, timer = null, visible = true, HOLD = 4800;
    var root = rs.dataset.root || "", src = function (n) { return root + "assets/stills/" + n; };
    function showOn(el) { el.classList.remove("zoom"); void el.offsetWidth; el.classList.add("on", "zoom"); }
    function next() {
      timer = null;
      if (!visible || document.hidden) return;
      at = (at + 1) % order.length;
      var el = layers[1 - cur], img = new Image();
      img.src = src(order[at]);
      var go = function () {
        el.src = img.src; showOn(el); layers[cur].classList.remove("on"); cur = 1 - cur;
        timer = setTimeout(next, HOLD);
      };
      (img.decode ? img.decode() : Promise.resolve()).then(go, go);
    }
    layers[0].src = src(order[0]); showOn(layers[0]);
    new Image().src = src(order[1 % order.length]);
    timer = setTimeout(next, HOLD);
    var wake = function () { if (!timer && visible && !document.hidden) timer = setTimeout(next, 1200); };
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }).observe(rs);
    document.addEventListener("visibilitychange", wake);
  });

  // ---- olive branches: waves of light roll over all the awards together, heading 45° down-right (fronts where x + y is constant).
  //      A continuous train of waves, a new one every 0.7 s, moving slowly; each award shows its slice of the waves and glows (the words never move).
  //      Plain background-position (repeating band), so it works in every browser. ~30 updates a second, visible awards only.
  var golds = [].slice.call(document.querySelectorAll(".wins b"));
  if (golds.length && !reduceMotion) (function () {
    var PERIOD = 5, SPEED = 0, SPACING = 220, t0 = 0, last = 0;   // 31 Dec 2026: one wave every 5 s (was 0.7 s)
    function setup() {
      SPEED = .3 * (window.innerWidth + 1040) / 2.4;      // 0.3 x the previous speed
      SPACING = SPEED * PERIOD;                            // distance between two waves
      golds.forEach(function (b) { b.style.backgroundSize = SPACING.toFixed(1) + "px 100%,100% 100%"; });
    }
    function frame(now) {
      requestAnimationFrame(frame);
      if (now - last < 32) return;
      last = now; if (!t0) t0 = now;
      var S = SPEED * (now - t0) / 1000, H = window.innerHeight;
      golds.forEach(function (b) {
        var r = b.getBoundingClientRect();
        if (r.bottom < -40 || r.top > H + 40) return;
        var y = r.top + r.height / 2, front = S - y + Math.sin(y / 130) * 22;   // band centre x at this height
        var off = ((front - r.left - SPACING / 2) % SPACING + SPACING) % SPACING;
        b.style.backgroundPosition = off.toFixed(1) + "px 0,0 0";
        var d = ((r.left + r.width / 2 - front) % SPACING + SPACING) % SPACING; d = Math.min(d, SPACING - d);
        var k = Math.max(0, 1 - d / 140); k = k * k * (3 - 2 * k);
        b.style.filter = "drop-shadow(0 0 " + (4 + 3 * k).toFixed(1) + "px rgba(255,200,80," + (.12 + .16 * k).toFixed(2) + "))";
      });
    }
    setup();
    window.addEventListener("resize", setup);
    requestAnimationFrame(frame);
  })();

  // ---- contact form: send without leaving the page (Web3Forms)
  var form = document.querySelector("form[data-ajax]");
  if (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var status = form.querySelector(".status"), btn = form.querySelector("button");
      btn.disabled = true; status.textContent = "Sending…";
      fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.success) { form.reset(); status.textContent = "Sent. We'll write back."; }
          else { status.textContent = "It didn't go through. Write to us directly below."; }
        })
        .catch(function () { status.textContent = "It didn't go through. Write to us directly below."; })
        .then(function () { btn.disabled = false; });
    });
  }

  // ---- loops: play only while on screen; all paused while the game is running
  var vids = document.querySelectorAll("video[data-src]");
  var allowed = true, seen = new Set();
  window.SCB.videos = function (on) { allowed = on; document.body.classList.toggle("gaming", !on); };   // replaced below once the loops are set up
  if (!vids.length) return;
  var big = window.innerWidth * (window.devicePixelRatio || 1) > 2000;   // retina / wide screens get 2560
  // preview only: ?b=<film slug> plays that film's second loop (-loop-b); ?girls=b still works for Girls
  var q = new URLSearchParams(location.search), altFor = (q.get("b") || "").split(",");
  if (q.get("girls") === "b") altFor.push("girls-sequoia-adventures");
  vids.forEach(function (v) {
    var base = v.dataset.src, slug = (base.match(/([^\/]+)-loop$/) || [])[1];
    if (v.dataset.alt && altFor.indexOf(slug) >= 0) { base = v.dataset.alt; if (v.dataset.altPoster) v.poster = v.dataset.altPoster; }
    v.dataset.file = base + (big ? "-2560.mp4" : "-1920.mp4");
  });
  if (reduceMotion) return;
  function load(v, how) {                                    // give the video its file; "auto" also buffers it ahead
    if (!v.getAttribute("src")) { v.preload = how; v.src = v.dataset.file; }
    else if (how === "auto" && v.preload !== "auto") v.preload = "auto";
  }
  function play(v) {
    if (!allowed) return;
    load(v, "auto");
    var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  // 27 Dec 2026: the reel plays whenever it's on screen; the film loops play ONE AT A TIME:
  // the strip across the middle of the screen; on a computer, moving the mouse onto another strip switches to it
  // (until the next scroll, which hands it back to the middle). The others hold still.
  // (Before: every loop played while a fifth of it was on screen. Saved in _tools/unused/bak-1227/before-one-at-a-time.)
  var reelVids = [].filter.call(vids, function (v) { return !v.closest(".row"); });
  var rowVids = [].filter.call(vids, function (v) { return v.closest(".row"); });
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var current = null, hovered = null;
  function focusRow() {
    if (hovered) return hovered;
    var mid = window.innerHeight / 2, best = null, gap = 48;      // the strip that crosses the middle line (or is within 48 px of it)
    rowVids.forEach(function (v) {
      var r = v.closest(".row").getBoundingClientRect(), d = mid < r.top ? r.top - mid : mid > r.bottom ? mid - r.bottom : 0;
      if (d <= gap) { gap = d; best = v; }
    });
    return best;
  }
  function update() {
    var f = allowed && !document.hidden ? focusRow() : null;
    if (f !== current) { if (current) current.pause(); current = f; }
    if (current) play(current);
  }
  var tick = 0; function soon() { if (!tick) tick = requestAnimationFrame(function () { tick = 0; update(); }); }
  window.addEventListener("scroll", function () { hovered = null; soon(); }, { passive: true });
  window.addEventListener("resize", soon);
  document.addEventListener("visibilitychange", soon);
  if (fine) rowVids.forEach(function (v) {
    var row = v.closest(".row");
    row.addEventListener("mousemove", function () { if (hovered !== v) { hovered = v; soon(); } });
    row.addEventListener("mouseleave", function () { if (hovered === v) { hovered = null; soon(); } });
  });
  window.SCB.videos = function (on) {                        // the game pauses everything while it runs
    allowed = on;
    reelVids.forEach(function (v) { on && seen.has(v) ? play(v) : v.pause(); });
    if (!on && current) { current.pause(); current = null; }
    update();
    document.body.classList.toggle("gaming", !on);
  };
  if (!("IntersectionObserver" in window)) { reelVids.forEach(play); update(); return; }
  var reelIo = new IntersectionObserver(function (entries) {   // the reel: plays while on screen
    entries.forEach(function (e) {
      if (e.isIntersecting) { seen.add(e.target); play(e.target); } else { seen.delete(e.target); e.target.pause(); }
    });
  }, { threshold: 0.2 });
  reelVids.forEach(function (v) { reelIo.observe(v); });
  // strips getting close to the screen start loading, so they play at once when their turn comes:
  // computers buffer them; phones only fetch the start of the file (saves mobile data)
  var nearIo = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) load(e.target, fine ? "auto" : "metadata"); });
  }, { rootMargin: "60% 0px" });
  rowVids.forEach(function (v) { nearIo.observe(v); });
  update();
})();

/* home film rows: big titles have more space before their first letter than the small line above them;
   shift that line by the difference so both start on the same vertical */
(function () {
  var rows = document.querySelectorAll(".row .label");
  if (!rows.length) return;
  var cv = document.createElement("canvas"), c = cv.getContext("2d", { willReadFrequently: true }), S = 3;
  function ink(el) {                                             // where the first letter's ink starts, right of the text box
    var cs = getComputedStyle(el), t = el.textContent.trim();    // (drawn and scanned, so every browser gives the same answer)
    if (cs.textTransform === "uppercase") t = t.toUpperCase();
    var size = parseFloat(cs.fontSize) * S, w = Math.ceil(size * 1.6), h = Math.ceil(size * 1.6), ox = Math.round(size * .3);
    cv.width = w; cv.height = h;
    c.font = cs.fontStyle + " " + cs.fontWeight + " " + size + "px " + cs.fontFamily;
    c.textBaseline = "middle"; c.fillStyle = "#000";
    c.fillText(t.charAt(0), ox, h / 2);
    var d = c.getImageData(0, 0, w, h).data;
    for (var x = 0; x < w; x++) for (var y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 110) return (x - ox) / S;
    return 0;
  }
  function align() {
    rows.forEach(function (l) {
      var k = l.querySelector(".kicker"), h = l.querySelector("h2");
      if (k && h) k.style.paddingLeft = Math.max(0, ink(h) - ink(k)).toFixed(2) + "px";
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(align); else align();
  var tm; window.addEventListener("resize", function () { clearTimeout(tm); tm = setTimeout(align, 150); });
})();

/* film pages: the poster grows until the "Poster art by" line sits level with the last credits line ("Produced by…") on the left.
   Its column is set from the text's height; the text then rewraps, so it settles in a few passes. Phones keep the poster under the text. */
(function () {
  var heads = [].slice.call(document.querySelectorAll(".film-head.with-poster"));
  if (!heads.length) return;
  function fit() {
    heads.forEach(function (head) {
      var img = head.querySelector(".film-poster"), cred = head.querySelector(".poster-credit"), credits = head.querySelector(".credits");
      if (!img || !credits || window.innerWidth <= 900) { head.style.gridTemplateColumns = ""; return; }
      var r = (img.naturalWidth || img.width) / (img.naturalHeight || img.height) || 2 / 3, W = head.clientWidth, w = 0;
      for (var pass = 0; pass < 6; pass++) {
        var top = head.getBoundingClientRect().top, cb = credits.getBoundingClientRect().bottom;
        var lh = parseFloat(getComputedStyle(credits).lineHeight) || 24;
        var ch = cred ? cred.getBoundingClientRect().height : 0, mt = cred ? parseFloat(getComputedStyle(cred).marginTop) || 0 : 0;
        var h = (cb - lh / 2) - top - mt - ch / 2;            // poster height that puts the credit line's middle on the last line's middle
        var nw = Math.round(Math.max(240, Math.min(W * .42, h * r)));
        if (Math.abs(nw - w) < 2) break;
        w = nw; head.style.gridTemplateColumns = "minmax(0,1fr) " + w + "px";
      }
    });
  }
  var t = 0; function later() { clearTimeout(t); t = setTimeout(fit, 120); }
  fit();
  window.addEventListener("load", fit); window.addEventListener("resize", later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  heads.forEach(function (h) { var i = h.querySelector(".film-poster"); if (i && !i.complete) i.addEventListener("load", fit); });
})();
