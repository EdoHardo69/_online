/* Some Cosmic Business — "The Producer": an endless runner at the bottom of the home page.
   Computer: Space / Up / left click = jump.  Down / S / right click = slide (once unlocked). Start screen and unlock cards show key / mouse icons.
   Phone: JUMP and SLIDE buttons, or tap = jump and swipe down = slide.  3 lives (€ symbols) in 4 slots, a 5th slot at 1M.
   No invulnerability power-ups: grants (lives) fall now and then; from 1M also the co-production rocket.
   The budget grows as you run; each level pauses the game, unlocks a perk and brings new trouble.
   All drawings are Edo's PNGs in assets/game/ (run-1, run-2, jump, slide, hit, rocket, satellite, boom, crane, grant, ride-item, ride).
   Background (from the vault edition of 20 Dec 2026): his world — buildings, pillars, cables — and his animated beasts
   (monster-N-1…n frames), prepared from his white drawings by _tools/world.py. Code placeholders stay for any piece that's missing.
   Sounds are made on the fly with Web Audio (no files): 8-bit jump / slide / hit, fanfare, and an 8-bit loop of Edo's hummed tune. M = sound on/off. */
(function () {
  var wrap = document.querySelector(".game");
  if (!wrap) return;
  // 30 Dec 2026: no game on phones (Edo: unplayable there). Same rule as the css that hides it.
  if (window.matchMedia && matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 500px)").matches) { wrap.parentNode.removeChild(wrap); return; }
  var canvas = wrap.querySelector("canvas"), ctx = canvas.getContext("2d");
  var scoreEl = wrap.querySelector(".game-score"), msgEl = wrap.querySelector(".game-msg"), titleEl = wrap.querySelector(".game-title");
  scoreEl.innerHTML = '<span class="lbl">Budget</span> <span class="money"></span>';
  var scoreLbl = scoreEl.querySelector(".lbl"), scoreAmt = scoreEl.querySelector(".money");
  var scoreFs = 0;
  function setScore(label, amount) {                     // centred at the top; the amount grows with the budget
    if (scoreLbl.textContent !== label) scoreLbl.textContent = label;
    var a = fmt(amount); if (scoreAmt.textContent !== a) scoreAmt.textContent = a;
    var small = (canvas.clientWidth || 1000) < 700, x = Math.log(1 + Math.max(0, amount) / 1000) / Math.LN10;
    var fs = Math.round(small ? Math.min(30, 15 + 5 * x) : Math.min(48, 18 + 7.5 * x));
    if (fs !== scoreFs) { scoreFs = fs; scoreAmt.style.fontSize = fs + "px"; }
  }
  var FG = "#ECEAE2", DIM = "#6F6D66", RED = "#E24B34", AMBER = "#FFB23E", GOLD = "#FFC857", INK = "#111110";
  var SLIDE_T = .55, SLIDE_COOL = .25;           // at the starting speed: slide 0.55 s, then 0.25 s before the next one; both shrink as the game speeds up
  var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  var LEVELS = [
    { at: 0,       name: "No budget",                     rate: 1 },
    { at: 10000,   name: "School movie",                  rate: 1.3, perk: "slide",  text: "New move: get under the props" },
    { at: 100000,  name: "Super-short",                   rate: 1.6, perk: "double", text: "New move: clear the boom guys" },
    { at: 200000,  name: "Debut feature hell production", rate: 2,   perk: "grant",  text: "Grants start coming" },
    { at: 500000,  name: "Can afford cameo by big name",  rate: 2.5, perk: "grant2", text: "Lives come back more often" },
    { at: 1000000, name: "European colossal production",  rate: 3,   perk: "ride",   life: true, text: "One more life slot, and a life to fill it" }
  ];
  var STORE = "scb-producer-scores";

  // ---------------------------------------------------------------- sound: cinema noises made on the fly, no files
  var SOUND_KEY = "scb-producer-sound", AC = null, master = null, noiseBuf = null, proj = null;
  var soundOn = (function () { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch (e) { return true; } })();
  function audio() {
    if (!soundOn) return null;
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      AC = new C(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === "suspended") AC.resume();
    return AC;
  }
  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); }
  function noise(t, dur, type, f0, f1, q, peak) {
    var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, .004, peak, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  function tone(t, type, f0, f1, dur, peak, a) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, a || .005, peak, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + (a || .005) + dur + .05);
  }
  function brass(t, f, dur, peak) {                 // two detuned saws through an opening filter: a studio-logo horn
    var g = AC.createGain(), lp = AC.createBiquadFilter();
    lp.type = "lowpass"; lp.Q.value = 2; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2600, t + .08);
    lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    env(g, t, .03, peak, dur); lp.connect(g); g.connect(master);
    [-6, 6].forEach(function (c) { var o = AC.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = c; o.connect(lp); o.start(t); o.stop(t + dur + .1); });
  }
  var SFX = {
    clap:   function (t) { noise(t, .06, "highpass", 1400, 0, .7, .9); tone(t, "sine", 220, 70, .09, .5); },                      // clapperboard
    jump:   function (t) { tone(t, "square", 330, 880, .12, .16); },                                                         // 8-bit boing up
    jump2:  function (t) { tone(t, "square", 560, 1400, .1, .14); },
    slide:  function (t) { tone(t, "square", 760, 170, .2, .12); noise(t, .16, "highpass", 2500, 600, .7, .18); },            // swoosh down
    hit:    function (t) { tone(t, "square", 420, 60, .34, .22); noise(t, .22, "lowpass", 1600, 150, .8, .45); },              // crunch
    smash:  function (t) { noise(t, .12, "bandpass", 1100, 300, 1, .4); },
    coin:   function (t) { tone(t, "square", 1976, 0, .07, .09); tone(t + .07, "square", 2637, 0, .38, .09); noise(t, .05, "highpass", 5000, 0, .7, .15); },
    star:   function (t) { [880, 1175, 1568, 2093, 2637].forEach(function (f, i) { tone(t + i * .055, "sine", f, 0, .28, .14); }); },
    ride:   function (t) { noise(t, 1, "lowpass", 220, 1400, .8, .55); tone(t, "sawtooth", 70, 150, .9, .07, .1); },
    fanfare:function (t) {
      [392, 523.25, 659.25].forEach(function (f) { brass(t, f, .26, .05); });
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f) { brass(t + .3, f, 1.1, .05); });
    },
    stop:   function (t) { tone(t, "sine", 95, 38, .5, .5); }
  };
  function sfx(name) { if (audio()) SFX[name](AC.currentTime + .005); }
  // ---------------------------------------------------------------- music: Edo's hummed tune (recording of 10 Dec 2026) as strict 8-bit
  // Everything on a 16th-note grid at 120 bpm, bars of 16 steps, 11 bars looping. Lead = 25% pulse, short and clipped;
  // no bass (removed 11 Dec); drums = kick, hat, snare, hat on the 8ths (K h S h K h S h). A bit faster at each level.
  var TUNE = { step: .125, loop: 176,
    lead: [[0,71,2],[2,68,6],[8,68,2],[10,71,4],[14,70,4],[18,71,4],[22,67,2],[24,68,2],[26,71,6],[32,71,2],[34,68,6],[40,68,2],[42,71,4],[46,70,4],[50,71,4],[54,67,2],[56,68,2],[58,71,6],[68,62,1],[69,65,1],[70,68,2],[72,66,2],[74,62,1],[75,61,1],[76,61,1],[77,61,1],[78,62,1],[79,63,1],[82,68,2],[84,66,2],[86,63,1],[87,62,1],[88,62,1],[89,61,1],[90,61,1],[91,61,1],[92,62,4],[100,66,2],[102,63,1],[103,63,1],[104,66,1],[105,66,1],[106,63,2],[108,62,1],[109,62,1],[110,61,1],[111,61,1],[112,62,1],[113,62,1],[114,63,2],[116,66,6],[122,65,1],[123,65,1],[124,64,1],[125,63,2],[127,63,1],[132,68,4],[136,71,2],[138,68,2],[140,66,2],[142,68,2],[144,68,6],[158,74,2],[160,73,2],[162,71,2],[164,68,8]],
  };
  var LEAD_AT = {}, PULSE = null, mus = null, musPos = 0;
  TUNE.lead.forEach(function (n) { LEAD_AT[n[0]] = n; });
  function pulseWave() {
    if (!PULSE) {                                        // 25% pulse wave, the classic 8-bit lead
      var N = 48, re = new Float32Array(N), im = new Float32Array(N);
      for (var n = 1; n < N; n++) { re[n] = Math.sin(2 * Math.PI * n * .25) / (n * Math.PI); im[n] = (1 - Math.cos(2 * Math.PI * n * .25)) / (n * Math.PI); }
      PULSE = AC.createPeriodicWave(re, im);
    }
    return PULSE;
  }
  function note(t, midi, dur, kind, peak, out) {          // square-edged envelope: on, hold, off (digital)
    var o = AC.createOscillator(), g = AC.createGain();
    if (kind === "pulse") o.setPeriodicWave(pulseWave()); else o.type = kind;
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .003);
    g.gain.setValueAtTime(peak, t + dur - .006); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .01);
  }
  function drum(t, kind, out) {
    var g = AC.createGain();
    if (kind === "k") {                                  // kick: fast pitch drop
      var o = AC.createOscillator(); o.type = "square"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + .09);
      g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .11); o.connect(g); o.start(t); o.stop(t + .12);
    } else {                                             // s = snare, h = hat: short noise bursts
      var s = AC.createBufferSource(), f = AC.createBiquadFilter(); s.buffer = noiseBuf;
      f.type = kind === "s" ? "bandpass" : "highpass"; f.frequency.value = kind === "s" ? 1900 : 7000; f.Q.value = .8;
      var len = kind === "s" ? .09 : .03;
      g.gain.setValueAtTime(kind === "s" ? .22 : .07, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + len + .01);
    }
    g.connect(out);
  }
  function music(on) {
    if (on) {
      if (mus || !audio()) return;
      var out = AC.createGain(); out.gain.value = 1; out.connect(master);
      mus = { t: AC.currentTime + .06, out: out, timer: 0 };
      var tick = function () {
        if (!mus) return;
        var st = TUNE.step / (1 + (level || 0) * .03);
        while (mus.t < AC.currentTime + .2) {
          var p = musPos, bar = Math.floor(p / 16), sp = p % 16, t = mus.t;
          var n = LEAD_AT[p];
          if (n) note(t, n[1], Math.min(n[2], 3) * st * .62, "pulse", .055, mus.out);      // clipped notes
          if (sp % 2 === 0) drum(t, sp % 8 === 4 ? "s" : "h", mus.out);   // no bass, no kick: lead, hi-hat and snare only
          musPos = (p + 1) % TUNE.loop; mus.t += st;
        }
      };
      tick(); mus.timer = setInterval(tick, 30);
    } else if (mus) {
      var m = mus, now = AC.currentTime; mus = null; clearInterval(m.timer);
      m.out.gain.setValueAtTime(1, now); m.out.gain.linearRampToValueAtTime(0, now + .1);
      setTimeout(function () { m.out.disconnect(); }, 400);
    }
  }
  function setSound(on) {
    soundOn = on; try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch (e) {}
    soundBtn.textContent = on ? "Sound on" : "Sound off"; soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    if (!on) music(false); else if (state === "run") music(true);
  }
  wrap.insertAdjacentHTML("beforeend", '<button class="kicker game-sound" type="button"></button>');
  var soundBtn = wrap.querySelector(".game-sound");
  soundBtn.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); setSound(!soundOn); soundBtn.blur(); });

  var SPR = {};
  // 30 Dec 2026 (Edo: the beasts were too white, distracting): their lines are taken down to the buildings' grey.
  // The files keep the old grey (level .30 in _tools/world.py); here every pixel moves toward the background by .17/.30.
  function dim(im) {
    try {
      var c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      var x = c.getContext("2d"); x.drawImage(im, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height), a = d.data, k = .17 / .30, bg = [12, 12, 11];
      for (var i = 0; i < a.length; i += 4) {
        if (a[i] > 150 && a[i + 1] < 110 && a[i + 2] < 110) continue;          // red touches stay as drawn
        a[i] = bg[0] + (a[i] - bg[0]) * k; a[i + 1] = bg[1] + (a[i + 1] - bg[1]) * k; a[i + 2] = bg[2] + (a[i + 2] - bg[2]) * k;
      }
      x.putImageData(d, 0, 0); return c;
    } catch (e) { return im; }                            // a page opened from disk can't read pixels: the beasts stay as they are
  }
  (wrap.dataset.sprites || "").split(",").filter(Boolean).forEach(function (n) {
    var im = new Image(); im.onload = function () { SPR[n] = /^monster-/.test(n) ? dim(im) : im; if (/^(building|pillar|cable)-/.test(n) && city && kitReady()) makeBg(); }; im.src = "assets/game/" + n + ".png";
  });

  var W, H, u, GROUND, DPR, PAD, JV, G, K;
  var state = "idle", p, obs, items, stars, dust, speed, budget, elapsed, spawnIn, itemIn, level, perks;
  var killer = "rocket";
  var coolMax = SLIDE_COOL, slideMax = SLIDE_T, maxLives = 4, lives, inv, starT, rideT, shake, slideT, coolT, waitUntil = 0, last = 0, lastDraw = 0, raf = 0, onScreen = false;

  function scores() { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } }
  function saveScores(list) { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) {} }
  function best() { var s = scores(); return s.length ? s[0].s : 0; }
  function fmt(n) { return "€ " + Math.floor(n).toLocaleString("en-US"); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // ---------------------------------------------------------------- control icons for the start screen and the unlock cards
  function key(t) { return "<kbd>" + t + "</kbd>"; }
  function mouse(side) {                                       // a mouse with the button to press in yellow
    var btn = side === "l" ? "M7 1A6 6 0 0 0 1 7V8H7Z" : "M7 1A6 6 0 0 1 13 7V8H7Z";
    return '<svg class="ico mouse" viewBox="0 0 14 20" aria-hidden="true"><path d="' + btn + '" fill="var(--pop,#FFC857)"/>' +
           '<rect x="1" y="1" width="12" height="18" rx="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 1V8M1 8H13" stroke="currentColor" stroke-width="1.4"/></svg>';
  }
  // Edo's sprites as icons, cropped to the drawing: [left, top, right, bottom] of the ink inside the 176×160 PNG (update if a drawing moves)
  var TRIM = { grant: [43, 44, 123, 118], "ride-item": [43, 34, 161, 155] };
  function pic(n) {
    var t = TRIM[n] || [0, 0, 176, 160], k = 2 / (t[3] - t[1]);    // the drawing comes out 2em tall
    function em(v) { return (v * k).toFixed(3) + "em"; }
    return '<img class="ico pic" src="assets/game/' + n + '.png" alt="" style="height:' + em(160) + ";margin:" +
           em(-t[1]) + " " + em(t[2] - 176) + " " + em(t[3] - 160) + " " + em(-t[0]) + '">';
  }
  var LIVES = '<b class="money">€ € €</b>';
  var CTRL = {
    jump:   touch ? key("Jump") + " or tap <b>to jump</b>" : key("Space") + " or " + mouse("l") + " click <b>to jump</b>",
    slide:  touch ? key("Slide") + " or swipe down <b>to slide</b>" : key("↓") + " or " + mouse("r") + " right click <b>to slide</b>",
    double: touch ? key("Jump") + " again in the air <b>= double jump</b>" : key("Space") + " or " + mouse("l") + " again in the air <b>= double jump</b>",
    grant:  pic("grant") + " <b>catch a grant</b> = one more life",
    grant2: pic("grant") + " " + pic("grant") + " <b>more grants</b>",
    ride:   pic("ride-item") + " <b>catch a co-production</b> and ride it over everything"
  };
  function keys(perk) { return CTRL[perk] ? '<div class="keys">' + CTRL[perk] + "</div>" : ""; }

  function show(html, cls) { msgEl.innerHTML = html; msgEl.className = "game-msg" + (cls ? " " + cls : ""); }
  var cont = touch ? "Tap to continue" : "Space or click to continue";
  var again = touch ? "Tap to find new funding" : "Space or click to find new funding";

  function size() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);          // 1.5 is sharp enough and much lighter than 2
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    u = H / 240; GROUND = H - 34 * u; PAD = Math.max(20, Math.min(56, W * .04));
    JV = Math.sqrt(2 * 2700 * u * 100 * u); G = 2700 * u;
    K = Math.max(.55, Math.min(1, W / (H * 4.2)));             // narrow screens (phones) run slower: same reaction time
    stars = []; for (var i = 0; i < Math.round(W / 16); i++) stars.push({ x: Math.random() * W, y: Math.random() * (GROUND - 40 * u), r: Math.random() * 1.3 + .4, ph: Math.random() * 6 });
    dust = []; for (var j = 0; j < Math.round(W / 26); j++) dust.push({ x: Math.random() * W, y: GROUND + (4 + Math.random() * 22) * u, w: (1 + Math.random() * 5) * u });
    if (p) p.x = Math.max(44 * u, W * .08);
    makeBg();
    draw(performance.now());
  }


  // ---------------------------------------------------------------- background: an overgrown megastructure, beasts roaming behind it
  // Claude's placeholders (Edo asked for an interpretation): white outlines on the dark strip.
  // Edo's monster-1…5.png (or frames monster-N-1…n) replace the beasts one by one: drawn facing LEFT (they flip to walk right), canvas = box × 8 px (see BEASTS).
  // Poses step at 10 fps and the lines "boil" on 3 frames, like his hand-drawn animation.
  var LINE = "236,234,226", EYE = "#E24B34", BG_FILL = "#0c0c0b", bj = 0;
  function jit(i) { var s = Math.sin(i * 12.9898 + bj * 78.233) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }
  function P(x, y, s) { return [(x + jit(s) * .6) * u, (y + jit(s + 1) * .6) * u]; }
  function lin(pts, s, close, fill) {                   // straight strokes through [x, y, x, y…] in game units
    ctx.beginPath();
    for (var i = 0; i < pts.length; i += 2) { var q = P(pts[i], pts[i + 1], s + i); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    if (close) ctx.closePath();
    if (fill) { ctx.fillStyle = BG_FILL; ctx.fill(); }
    ctx.stroke();
  }
  function crv(pts, s) {                                // a soft line through the points
    ctx.beginPath(); var a = P(pts[0], pts[1], s); ctx.moveTo(a[0], a[1]);
    for (var i = 2; i < pts.length - 2; i += 2) {
      var c = P(pts[i], pts[i + 1], s + i), n = P(pts[i + 2], pts[i + 3], s + i + 2);
      ctx.quadraticCurveTo(c[0], c[1], (c[0] + n[0]) / 2, (c[1] + n[1]) / 2);
    }
    var l = P(pts[pts.length - 2], pts[pts.length - 1], s + pts.length); ctx.lineTo(l[0], l[1]); ctx.stroke();
  }
  function eye(x, y) { ctx.fillStyle = EYE; ctx.fillRect((x - .9) * u, (y - .9) * u, 1.8 * u, 1.8 * u); }
  var S = Math.sin, C = Math.cos, PI = Math.PI;
  var BEASTS = [
    { w: 70, h: 140, v: [5, 9], frames: { n: 8, fps: 10 }, draw: function (t, h) {            // monster-1: the strider, a small pod on four endless legs
        for (var i = 0; i < 4; i++) {
          var a = t + i * PI / 2, hx = 24 + i * 7, out = i < 2 ? -1 : 1, fx = hx + out * 10 + S(a) * 9, lift = Math.max(0, C(a)) * 5;
          lin([hx, 26, (hx + fx) / 2 + out * 15, 72 - lift * 2, fx, h - lift], 10 + i * 10);
        }
        crv([36, 28, 35 + S(t) * 2, 40, 37, 52, 36 + S(t + 1) * 3, 64], 90);
        crv([46, 28, 47 + S(t + 2) * 2, 37, 45, 46], 96);
        lin([16, 16, 24, 8, 42, 6, 58, 10, 62, 18, 54, 27, 30, 29, 18, 25], 60, true, true);
        lin([16, 16, 6, 17, 2, 22, 12, 25, 18, 25], 80, true, true); eye(8, 20);
      } },
    { w: 150, h: 96, v: [4, 7], frames: { n: 10, fps: 8 }, draw: function (t, h) {   // monster-2: the grazer (Edo's drawing: 10 walk frames at 8 fps)
        var b = S(t * 2) * .8;
        [[54, 0], [68, PI], [112, PI / 2], [128, PI * 1.5]].forEach(function (L, i) {
          var a = t + L[1], sw = S(a) * 6, lift = Math.max(0, C(a)) * 3, x = L[0];
          lin([x - 4, 62, x - 4 + sw * .5, 79, x - 3 + sw, h - lift, x + 5 + sw, h - lift, x + 4 + sw * .5, 79, x + 4, 62], 200 + i * 12, false, true);
        });
        lin([42, 52 + b, 56, 30 + b, 82, 18 + b, 110, 22 + b, 134, 32 + b, 146, 50 + b, 140, 64 + b, 112, 68 + b, 70, 68 + b, 48, 64 + b], 240, true, true);
        lin([86, 20 + b, 86, 4 + b, 92, 1 + b, 98, 4 + b, 98, 21 + b], 262, false, true);        // the ruin on its back
        lin([88, 9 + b, 96, 9 + b], 270);
        crv([104, 22 + b, 106, 32 + b, 103, 42 + b, 105, 50 + b], 280);                       // vines falling off its back
        crv([120, 26 + b, 123, 36 + b, 121, 44 + b], 286);
        lin([50, 46 + b, 32, 52 + b, 18, 64 + b, 10, 70 + b], 300);                          // the neck, down to the head
        lin([54, 58 + b, 36, 62 + b, 22, 72 + b, 14, 76 + b], 306);
        lin([12, 68 + b, 2, 72 + b, 4, 79 + b, 14, 79 + b, 16, 72 + b], 312, true, true); eye(8, 73 + b);
        lin([12, 68 + b, 8, 58 + b, 15, 64 + b], 320);
      } },
    { w: 170, h: 34, aw: 176, sc: 1.7, v: [6, 10], frames: { n: 5, fps: 10 }, draw: function (t, h) {             // monster-3: the crawler, a long armoured centipede
        var i, cx, top;
        for (i = 0; i < 10; i++) {
          cx = 22 + i * 14;
          lin([cx - 3, 22, cx - 6 + S(t * 3 + i * .8) * 3, 28, cx - 8 + S(t * 3 + i * .8) * 4, h], 400 + i * 8);
          lin([cx + 3, 22, cx + 5 + S(t * 3 + i * .8 + PI) * 3, 28, cx + 6 + S(t * 3 + i * .8 + PI) * 4, h], 404 + i * 8);
        }
        for (i = 9; i >= 0; i--) {
          cx = 22 + i * 14; top = 8 + S(t * 2 + i * .7) * 1.2;
          lin([cx - 8, 24, cx - 7, top + 3, cx, top, cx + 7, top + 3, cx + 8, 24], 500 + i * 12, true, true);
        }
        lin([15, 24, 7, 19, 2, 23, 6, 28, 15, 26], 640, true, true); eye(7, 22);
        lin([3, 26, -2, 30], 650); crv([8, 19, 3, 9, -4, 4], 656);
      } },
    { w: 72, h: 46, sc: 1.8, v: [14, 20], frames: { n: 7, fps: 10 }, draw: function (t, h) {            // monster-4: the hound, a skull on legs
        var g = t * 2;
        [[18, 0], [24, PI * .3], [52, PI], [58, PI * 1.3]].forEach(function (L, i) {
          var a = g + L[1], sw = S(a) * 8, lift = Math.max(0, C(a)) * 4;
          lin([L[0], 26, L[0] + sw * .4 + (i > 1 ? 3 : -3), 36, L[0] + sw, h - lift], 700 + i * 9);
        });
        lin([14, 20, 30, 14, 50, 16, 62, 20, 60, 28, 46, 31, 24, 31, 14, 28], 740, true, true);
        crv([30, 17, 32, 23, 30, 29], 760); crv([37, 16, 39, 23, 37, 30], 764); crv([44, 16, 46, 23, 44, 30], 768);
        crv([62, 21, 68, 15 + S(g) * 2, 71, 8], 772);
        lin([16, 20, 8, 15, 0, 19, 2, 24, 10, 26, 16, 27], 780, true, true); eye(6, 19);
        lin([2, 24, 4, 28, 12, 28], 790);
      } },
    { w: 160, h: 60, v: [3, 5], fly: 82, frames: { n: 8, fps: 10 }, draw: function (t, h) {   // monster-5: the sky whale, tendrils hanging
        for (var i = 0; i < 4; i++) { var x = 52 + i * 18; crv([x, 32, x + S(t + i) * 3, 42, x - 2, 50, x + S(t * 1.3 + i) * 4, h - 2], 800 + i * 10); }
        lin([0, 22, 20, 12, 60, 6, 110, 8, 140, 14, 160, 8, 152, 21, 160, 32, 138, 27, 100, 33, 50, 33, 16, 30], 860, true, true);
        lin([60, 14, 80, 14 - 10 * S(t), 100, 12], 900);
        lin([70, 31, 86, 37 + 6 * S(t), 98, 31], 906); eye(12, 20);
      } }
  ];
  var mons = [], city = null, cityX = 0, lastBg = 0;
  function newMonster(m, side) {
    var used = mons.map(function (o) { return o.k; }), k;
    do { k = Math.floor(Math.random() * BEASTS.length); } while (used.indexOf(k) >= 0 && used.length < BEASTS.length);
    var M = BEASTS[k], w = M.w * (M.sc || 1) * u;
    m.k = k; m.dir = Math.random() < .5 ? -1 : 1; m.v = M.v[0] + Math.random() * (M.v[1] - M.v[0]); m.ph = Math.random() * 6;
    m.x = side > 0 ? W + 30 * u + Math.random() * W * .5 : side < 0 ? -w - 30 * u - Math.random() * W * .4 : m.x;
    return m;
  }
  // Edo's city kit: building-1…8, pillar-1/2, cable-3 (files at 4 px per game unit, already grey, insides filled)
  var BODY = [20, 34, 52, 40, 64, 28, 72, 46];          // height of each building's main body, where cables hang from
  function kitReady() { for (var i = 1; i <= 8; i++) if (!SPR["building-" + i]) return false; return true; }
  function makeKitCity(g, wu, gu, R) {
    function put(img, x, yTop, flip) {                   // flip: mirrored left to right, for variety
      var w = img.width / 4 * u, h = img.height / 4 * u;
      if (!flip) return g.drawImage(img, x * u, yTop * u, w, h);
      g.save(); g.translate(x * u + w, 0); g.scale(-1, 1); g.drawImage(img, 0, yTop * u, w, h); g.restore();
    }
    var pills = [SPR["pillar-1"], SPR["pillar-2"]].filter(Boolean), i;
    for (i = 0; i < (wu > 500 ? 2 : 1) && pills.length; i++) {           // far: pillars going up out of the frame
      var P = pills[(i + (R() < .5 ? 0 : 1)) % pills.length]; put(P, 20 + R() * Math.max(1, wu - P.width / 4 - 40), gu - P.height / 4);
    }
    var x = R() * 6, last = -1, placed = [];
    for (;;) {                                           // near: buildings side by side, never cut by the tile's edge
      var fits = []; for (i = 0; i < 8; i++) if (i !== last && x + SPR["building-" + (i + 1)].width / 4 <= wu) fits.push(i);
      if (!fits.length) break;
      var k = fits[Math.floor(R() * fits.length)], B = SPR["building-" + (k + 1)], bw = B.width / 4;
      placed.push({ x: x, w: bw, body: BODY[k] }); put(B, x, gu - B.height / 4, R() < .5); last = k;
      x += bw + (R() < .5 ? 8 + R() * 18 : 0);         // small gaps here and there: the monsters show through
    }
    var cab = SPR["cable-3"] || SPR["cable-2"] || SPR["cable-1"];
    if (cab) for (i = 0; i + 1 < placed.length; i++) {   // cables between the taller buildings
      var A = placed[i], C = placed[i + 1];
      if (A.body < 30 || C.body < 30 || R() > .5) continue;
      var x0 = A.x + A.w - 2, y0 = gu - A.body + 2, x1 = C.x + 2, y1 = gu - C.body + 2;
      if (x1 - x0 < 8) { x0 = A.x + A.w * .55; x1 = C.x + C.w * .45; }
      var dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy), span = cab.width / 4 - 4, sy = Math.max(.5, Math.min(1.2, d / span));
      g.save(); g.translate(x0 * u, y0 * u); g.rotate(Math.atan2(dy, dx)); g.scale(d / span, sy);
      g.drawImage(cab, -2 * u, -3 * u, cab.width / 4 * u, cab.height / 4 * u); g.restore();
    }
  }
  // the megastructure: one tile as wide as the screen, drawn once, scrolling slowly
  function makeBg() {
    var c = document.createElement("canvas"), g, wu = W / u, gu = GROUND / u, R = Math.random, i;
    c.width = Math.max(1, Math.ceil(W * DPR)); c.height = Math.max(1, Math.ceil(GROUND * DPR));
    g = c.getContext("2d"); g.scale(DPR, DPR); g.lineJoin = "round"; g.lineCap = "round";
    function X(v) { return v * u; }
    if (kitReady()) { makeKitCity(g, wu, gu, R); city = c; cityX = 0; mons = []; mons.push(newMonster({ x: W * (.15 + Math.random() * .2) }, 0)); mons.push(newMonster({ x: W * (.6 + Math.random() * .25) }, 0)); return; }
    function stroke(a, wdt) { g.strokeStyle = "rgba(" + LINE + "," + a + ")"; g.lineWidth = wdt * u; g.stroke(); }
    function box(x, y, w, h, a) { g.beginPath(); g.rect(X(x), X(y), X(w), X(h)); g.fillStyle = BG_FILL; g.fill(); stroke(a, 1.1); }
    function wavy(x, y0, len, a) {                      // a vine: a wobbly line with small leaves
      g.beginPath(); g.moveTo(X(x), X(y0));
      for (var yy = 0; yy <= len; yy += 3) g.lineTo(X(x + S(yy * .5 + x) * 1.4), X(y0 + yy));
      stroke(a, .9);
      for (var k = 4; k < len; k += 6) { var lx = x + S(k * .5 + x) * 1.4, sd = (k / 6) % 2 ? 1 : -1;
        g.beginPath(); g.moveTo(X(lx), X(y0 + k)); g.lineTo(X(lx + sd * 2.6), X(y0 + k - 1.6)); stroke(a, .9); }
    }
    // far: one or two colossal pillars going up out of the frame
    for (i = 0; i < (wu > 500 ? 2 : 1); i++) {
      var pw = 24 + R() * 30, px = 20 + R() * (wu - pw - 40);
      box(px, -4, pw, gu + 4, .09);
      for (var by = 14 + R() * 10; by < gu - 30; by += 16 + R() * 10) {
        g.beginPath(); g.moveTo(X(px), X(by)); g.lineTo(X(px + pw), X(by)); stroke(.07, 1);
        if (R() < .4) { g.beginPath(); g.moveTo(X(px + pw * .3), X(by + 3)); g.lineTo(X(px + pw * .7), X(by + 3)); stroke(.06, 1); }
      }
      box(px + pw * .3, gu - 26, pw * .4, 26, .08);
    }
    // near: slabs, some stepped, with openings, floors, antennas
    var x = 0, slabs = [];
    while (x < wu - 10) {
      var bw = Math.min(wu - x, 16 + R() * 54), bh = 10 + R() * 62;
      slabs.push({ x: x, w: bw, h: bh }); x += bw + (R() < .35 ? 4 + R() * 12 : 0);
    }
    slabs.forEach(function (b) {
      var top = gu - b.h;
      box(b.x, top, b.w, b.h, .17);
      if (b.w > 26 && R() < .45) { var sw2 = b.w * (.35 + R() * .3), sh = 6 + R() * 16; box(b.x + (b.w - sw2) * R(), top - sh, sw2, sh, .15); }
      for (var fy = top + 7; fy < gu - 3; fy += 7 + R() * 4) {
        var fx0 = b.x + 2 + R() * b.w * .3, fx1 = b.x + b.w - 2 - R() * b.w * .3;
        g.beginPath(); g.moveTo(X(fx0), X(fy)); g.lineTo(X(fx1), X(fy)); stroke(.06, .9);
      }
      for (var o = 0; o < b.w / 14; o++) if (R() < .5) {
        var ow = 3 + R() * 6, oh = 4 + R() * 8, ox = b.x + 2 + R() * Math.max(1, b.w - ow - 4), oy = top + 3 + R() * Math.max(1, b.h - oh - 6);
        g.beginPath(); g.rect(X(ox), X(oy), X(ow), X(oh)); stroke(.12, .9);
      }
      if (R() < .25) { var ax = b.x + b.w * R(); g.beginPath(); g.moveTo(X(ax), X(top)); g.lineTo(X(ax), X(top - 8 - R() * 12)); stroke(.15, 1); }
      if (R() < .45) { var vx = b.x + 3 + R() * (b.w - 6); wavy(vx, top, b.h * (.25 + R() * .45), .16); }
    });
    // cables sagging between the taller slabs
    for (i = 0; i + 1 < slabs.length; i++) {
      var A = slabs[i], B = slabs[i + 1];
      if (A.h > 30 && B.h > 30 && R() < .7) {
        var x0 = A.x + A.w, y0 = gu - A.h + 3, x1 = B.x, y1 = gu - B.h + 3, sag = 8 + R() * 10;
        if (x1 - x0 < 2) { x0 = A.x + A.w * .6; x1 = B.x + B.w * .4; }
        g.beginPath(); g.moveTo(X(x0), X(y0)); g.quadraticCurveTo(X((x0 + x1) / 2), X(Math.max(y0, y1) + sag), X(x1), X(y1)); stroke(.13, .9);
      }
    }
    city = c; cityX = 0;
    mons = [];
    mons.push(newMonster({ x: W * (.15 + Math.random() * .2) }, 0));
    mons.push(newMonster({ x: W * (.6 + Math.random() * .25) }, 0));
  }
  function drawBg(now) {
    var dt = lastBg ? Math.min(.1, (now - lastBg) / 1000) : 0; lastBg = now;
    var scroll = state === "run" ? speed : 0, step = Math.floor(now / 100);
    bj = step % 3;
    mons.forEach(function (m) {
      var M = BEASTS[m.k], name = "monster-" + (m.k + 1), art = SPR[name];
      if (M.frames) { var f = Math.floor(now * M.frames.fps / 1000 + m.ph * 3) % M.frames.n; art = SPR[name + "-" + (f + 1)] || SPR[name + "-1"] || art; }
      var sc = M.sc || 1, w = ((art && M.aw) || M.w) * u * sc, h = M.h * u * sc;   // sc: drawn bigger (hound, centipede)
      m.x += (m.dir * m.v * u - scroll * .06) * dt;
      if (m.x + w < -40 * u) newMonster(m, 1); else if (m.x > W + 40 * u) newMonster(m, -1);
      var y = GROUND - h - (M.fly || 0) * u, t = m.ph + step * .1 * m.v / 6;
      ctx.save(); ctx.translate(m.x + (m.dir > 0 ? w : 0), y); ctx.scale(m.dir > 0 ? -1 : 1, 1);
      if (art) ctx.drawImage(art, 0, 0, w, h);          // Edo's frames, at their own speed; already grey and filled (prepared from his white drawings)
      else {
        ctx.strokeStyle = "rgba(" + LINE + ",.3)"; ctx.lineWidth = 1.3 * u; ctx.lineJoin = "round"; ctx.lineCap = "round";
        if (sc !== 1) ctx.scale(sc, sc);
        M.draw(t, M.h);
      }
      ctx.restore();
    });
    if (city) {
      cityX = (cityX + scroll * .1 * dt) % W;
      ctx.drawImage(city, -cityX, 0, W, GROUND);
      ctx.drawImage(city, -cityX + W - 1, 0, W, GROUND);
    }
  }

  function reset() {
    p = { x: Math.max(44 * u, W * .08), y: 0, vy: 0, w: 30 * u, h: 58 * u, frame: 0, air: false, jumps: 0 };
    obs = []; items = []; speed = 330 * u * K; budget = 0; elapsed = 0; spawnIn = 1.1; itemIn = 8;
    level = 0; perks = {}; lives = 3; maxLives = 4; inv = 0; starT = 0; rideT = 0; shake = 0; slideT = 0; coolT = 0;
  }

  function setRunning(on) {
    wrap.classList.toggle("playing", on);
    if (window.SCB && SCB.videos) SCB.videos(!on);             // pause the film loops while playing
  }

  wrap.insertAdjacentHTML("beforeend", '<div class="game-hint" aria-hidden="true"></div>');
  var hintEl = wrap.querySelector(".game-hint"), hintTimer = 0;
  function hint() {                                      // 30 Dec 2026: the jump controls show for the first seconds of each run, then fade out
    hintEl.innerHTML = keys("jump"); hintEl.classList.remove("off"); hintEl.classList.add("on");
    clearTimeout(hintTimer); hintTimer = setTimeout(function () { hintEl.classList.add("off"); }, 3200);
  }
  function start(clapped) {
    reset(); state = "run"; show(""); last = 0; titleEl.textContent = LEVELS[0].name; hint();
    wrap.classList.add("started"); wrap.classList.remove("unlock", "ended");   // the money counter shows up from the first Play on
    setRunning(true); kick(); if (!clapped) sfx("clap"); musPos = 0; music(true); dieT = -1;
  }
  // camera: on the start screen we're close on the producer; Play pulls back to the normal view, then the run starts
  var camP = 0, camT = 0, CAM_T = .9;
  var dieT = -1, dieFx = 0, dieFy = 0;                  // game over: the camera moves in on the accident the same way
  function camZoom() { return W < 700 ? 1.35 : 2.4; }       // phones: a gentler close-up, clear of the title
  function intro() {
    if (state !== "idle") return start();
    state = "zoom"; show(""); camT = 0; last = 0; setRunning(true); sfx("clap"); kick();
  }
  function pause(html) { state = "pause"; waitUntil = performance.now() + 450; show(html, "level"); setRunning(false); music(false); }
  function resume() { state = "run"; show(""); last = 0; wrap.classList.remove("unlock"); setRunning(true); kick(); music(true); }

  // ---------------------------------------------------------------- controls
  function jump() {
    var now = performance.now();
    if (now < waitUntil) return;
    if (state === "idle") return intro();
    if (state === "board") return start();
    if (state === "pause") return resume();
    if (state !== "run" || rideT > 0) return;
    if (!p.air) { p.vy = -JV; p.air = true; p.jumps = 1; slideT = 0; sfx("jump"); }
    else if (perks.double && p.jumps < 2) { p.vy = -JV * .88; p.jumps = 2; sfx("jump2"); }
  }
  function slide() {
    if (state !== "run" || !perks.slide || rideT > 0) return;
    if (p.air) { p.vy = Math.max(p.vy, JV * .9); return; }       // in the air: drop fast
    if (slideT > 0 || coolT > 0) return;
    slideT = slideMax = slideDur(); sfx("slide");
  }
  function sliding() { return slideT > 0 && !p.air && rideT <= 0; }
  // the faster the run, the shorter the slide and its cooldown (three flower pots in a row stay passable)
  function paceK() { return Math.max(.3, Math.min(1, 330 * u * K / speed)); }
  function slideDur() { return SLIDE_T * Math.max(.55, paceK()); }
  function slideCool() { return SLIDE_COOL * paceK(); }

  // ---------------------------------------------------------------- what comes at you
  function spawn() {
    var pool = [["rocket", 5]];
    if (elapsed > 8) pool.push(["satellite", 2]);
    if (perks.slide) pool.push(["boom", 2.2]);
    if (perks.double) pool.push(["crane", 1.6]);
    var total = pool.reduce(function (a, b) { return a + b[1]; }, 0), r = Math.random() * total, kind = "rocket";
    for (var i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) { kind = pool[i][0]; break; } }
    var o = { kind: kind, x: W + 20 * u, t: Math.random() * 6 };
    if (kind === "rocket") {
      var tall = Math.random() < .35 ? 1.35 : 1, pair = Math.random() < .3;
      o.w = (pair ? 42 : 20) * u; o.h = 44 * u * tall; o.y = GROUND - o.h; o.pair = pair;
    } else if (kind === "satellite") {
      var high = Math.random() < .5; o.w = 52 * u; o.h = 24 * u;
      o.y = high ? GROUND - 74 * u - o.h : GROUND - 30 * u - o.h;
    } else if (kind === "boom") { o.w = 46 * u; o.y = 0; o.h = GROUND - 36 * u; }
    else { o.w = 30 * u; o.h = 130 * u; o.y = GROUND - o.h; }
    obs.push(o);
    // gaps shrink slowly the longer you last
    var squeeze = Math.max(.55, 1 - level * .05 - elapsed / 900);
    var gap = (.6 + Math.random() * .8) * squeeze;
    if (kind === "crane" || kind === "boom") gap += .35;
    spawnIn = gap * (330 * u * K / speed) + 280 * u * K / speed + .25;
  }

  function spawnItem() {
    if (!perks.grant) { itemIn = 5; return; }             // grants (lives); from 1M also the co-production rocket. No star.
    var kind = "grant";
    if (perks.ride && Math.random() < (lives >= maxLives ? .5 : .25)) kind = "ride";
    var x = W + 20 * u, hi = Math.random() < .5;
    for (var i = 0; i < obs.length; i++) {
      var gapX = x - (obs[i].x + obs[i].w);
      // the boom guy ("crane", the tall one): you're still up in the air after the double jump, so no grant on him or just behind him; try again a moment later
      if (obs[i].kind === "crane" && gapX < speed * .75) { itemIn = .3; return; }
      // the hanging prop ("boom", the flower pot): you come out from under it sliding, so a grant just behind it stays low
      if (obs[i].kind === "boom" && gapX < speed * .5 + p.w) hi = false;
    }
    items.push({ kind: kind, x: x, y: GROUND - (hi ? 92 : 46) * u, w: 26 * u, h: 22 * u, t: 0 });
    itemIn = perks.grant2 ? 5 + Math.random() * 4 : 8 + Math.random() * 7;
  }

  function overlap(a, b, i) {
    i = i || 0;
    return a.x + i < b.x + b.w - i && a.x + a.w - i > b.x + i && a.y + i < b.y + b.h - i && a.y + a.h - i > b.y + i;
  }

  function levelUp() {
    if (level + 1 < LEVELS.length && budget >= LEVELS[level + 1].at) {
      level++;
      var L = LEVELS[level]; perks[L.perk] = true; titleEl.textContent = L.name;
      if (L.life) { maxLives++; lives = Math.min(maxLives, lives + 1); }
      pause('<strong>' + fmt(L.at) + '</strong><em class="sub">' + esc(L.name) + "</em>" + keys(L.perk) + "<span>" + esc(L.text) + '</span><span class="go">' + cont + "</span>");
      wrap.classList.add("unlock");                      // the card shows the money: hide the counter behind it
      sfx("fanfare");
      return true;
    }
    return false;
  }

  function update(dt) {
    elapsed += dt;
    // slow but sure: a little faster every second, for the whole run
    speed = Math.min(1500 * u, (330 * u + elapsed * 6 * u + level * 20 * u)) * K;
    budget += speed / u / K * dt * 3.1 * LEVELS[level].rate * (rideT > 0 ? 2 : 1);
    if (levelUp()) return;
    inv = Math.max(0, inv - dt); starT = Math.max(0, starT - dt); shake = Math.max(0, shake - dt);
    if (slideT > 0) { slideT -= dt; if (slideT <= 0) { slideT = 0; coolT = coolMax = slideCool(); } } else coolT = Math.max(0, coolT - dt);

    if (rideT > 0) {
      rideT -= dt; p.air = true; p.vy = 0; p.y += (-80 * u - p.y) * Math.min(1, dt * 6);
      if (rideT <= 0) { p.jumps = 2; inv = Math.max(inv, .8); }
    } else if (p.air) {
      p.vy += G * dt; p.y += p.vy * dt;
      if (p.y >= 0) { p.y = 0; p.vy = 0; p.air = false; p.jumps = 0; }
    }
    p.frame += dt * speed / (42 * u);
    var sl = sliding();
    var box = sl ? { x: p.x - 6 * u, y: GROUND - 30 * u, w: 44 * u, h: 30 * u } : { x: p.x, y: GROUND - p.h + p.y, w: p.w, h: p.h };

    spawnIn -= dt; if (spawnIn <= 0) spawn();
    for (var k = obs.length - 1; k >= 0; k--) {
      var o = obs[k]; o.x -= speed * dt; o.t += dt;
      if (o.x + o.w < -20 * u) { obs.splice(k, 1); continue; }
      if (o.gone) continue;
      if (overlap(box, o, 5 * u)) {
        if (rideT > 0) { o.gone = true; budget += 2500 * LEVELS[level].rate; sfx("smash"); continue; }   // the co-production rocket smashes through
        if (inv > 0) continue;
        lives--; inv = .3; shake = .35; o.gone = true; killer = o.kind; if (lives > 0) sfx("hit");
        if (lives <= 0) return over();
      }
    }
    itemIn -= dt; if (itemIn <= 0) spawnItem();
    for (var m = items.length - 1; m >= 0; m--) {
      var it = items[m]; it.x -= speed * dt; it.t += dt;
      if (it.x + it.w < -20 * u) { items.splice(m, 1); continue; }
      if (overlap(box, it, -4 * u)) {
        if (it.kind === "grant") { if (lives < maxLives) lives++; else budget += 10000; sfx("coin"); }
        if (it.kind === "star") { starT = 5; sfx("star"); }
        if (it.kind === "ride") { rideT = 6; slideT = 0; sfx("ride"); }
        items.splice(m, 1);
      }
    }
    stars.forEach(function (s) { s.x -= speed * .04 * dt; if (s.x < 0) s.x += W; });
    dust.forEach(function (d) { d.x -= speed * dt; if (d.x + d.w < 0) d.x += W + d.w; });
    setScore("Budget", budget);
  }

  // ---------------------------------------------------------------- game over, name, credits
  function restartButton() { return '<button class="btn ghost restart" type="button">Restart</button>'; }

  function over() {
    state = "over"; waitUntil = performance.now() + 500; setRunning(false); music(false); musPos = 0; sfx("stop");
    dieT = 0; dieFx = p.x + p.w / 2; dieFy = GROUND + p.y - p.h * .55; kick();
    var list = scores(), qualifies = budget > 0 && (list.length < 10 || budget > list[list.length - 1].s);
    setScore("Budget", budget);
    wrap.classList.add("ended");
    var CAUSE = { rocket: "your own ambition", satellite: "streaming services", boom: "a prop", crane: "the boom guy" };
    var head = '<strong>Production failed</strong><div class="end"><div class="end-money"><b class="money big">' + fmt(budget) + "</b><span>" +
      esc(LEVELS[level].name) + '</span></div><div class="cause"><i></i><p>Your production failed because of <b>' + esc(CAUSE[killer] || CAUSE.rocket) + "</b></p></div></div>";
    if (qualifies) {
      show(head + '<form class="game-form"><input class="game-name" maxlength="14" placeholder="Your name for the credits" autocomplete="off" spellcheck="false" enterkeyhint="done">' +
           '<button class="btn" type="submit">Save</button>' + restartButton() + "</form>", "over");
      var f = msgEl.querySelector("form"), inp = msgEl.querySelector("input");
      if (!touch) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 60);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = (inp.value || "Anonymous producer").trim().slice(0, 14).toUpperCase();
        var l = scores(); l.push({ n: name, s: Math.floor(budget), l: LEVELS[level].name, d: Date.now() });
        l.sort(function (a, b) { return b.s - a.s; }); saveScores(l.slice(0, 10));
        credits(name);
      });
    } else {
      show(head + '<div class="game-form">' + restartButton() + "</div>", "over");
      state = "board";
    }
    causePic(msgEl.querySelector(".cause i"), killer);
    hookRestart();
  }

  // a sprite drawn into a canvas (Edo's PNG, or the placeholder drawn in code). keep = share of the height kept, from the bottom
  function spritePic(kind, H, keep) {
    var c = document.createElement("canvas"), x = c.getContext("2d");
    function paint(img, w, h) {
      var sy = Math.round(h * (1 - (keep || 1))), sh = h - sy;
      c.height = H; c.width = Math.max(1, Math.round(w * H / sh));
      x.drawImage(img, 0, sy, w, sh, 0, 0, c.width, c.height);
    }
    if (SPR[kind]) paint(SPR[kind], SPR[kind].naturalWidth, SPR[kind].naturalHeight);
    else { var src = new Image(); src.onload = function () { paint(src, src.width, src.height); }; src.src = exportSprites(8)[kind]; }
    return c;
  }
  // what killed you, next to the money
  function causePic(slot, kind) {
    if (slot) slot.appendChild(spritePic(kind, 220, kind === "boom" ? .4 : 1));     // the flower pot, not its long string
  }

  function credits(mine) {
    state = "board"; waitUntil = performance.now() + 500;
    var rows = scores().map(function (r, i) {
      return "<li" + (mine && r.n === mine && Math.floor(budget) === r.s ? ' class="me"' : "") + "><b>" + (i + 1) + "</b><em>" + esc(r.n) +
             "</em><i>" + esc(r.l || "") + '</i><span class="money">' + fmt(r.s) + "</span></li>";
    }).join("");
    show('<strong>Credits</strong><ol class="board">' + rows + '</ol><div class="game-form">' + restartButton() + '</div><span class="go">' + again + "</span>", "credits");
    titleEl.textContent = ""; setScore("Best", best());
    hookRestart();
  }

  function hookRestart() {
    var r = msgEl.querySelector(".restart");
    if (r) r.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); waitUntil = 0; start(); });
  }

  // ---------------------------------------------------------------- drawing
  // Each drawing lives in a box measured in game units (the strip is 240 units tall).
  // Edo's PNG for a sprite is drawn into the same box, so a replacement just needs the same canvas proportions.
  var BOX = {
    producer: { x: -15, y: -64, w: 58, h: 67 },   // from the producer's left edge and his feet
    slide:    { x: -46, y: -38.25, w: 76, h: 51.75 },   // Edo's slide goes past the original box (briefcase below): cut wider, see sprite-sheet.json
    rocket:   { x: -16, y: -50, w: 32, h: 56 },   // from the rocket's centre and the ground
    satellite:{ x: -30, y: -22, w: 60, h: 40 },   // from its centre
    boom:     { x: -28, y: 0,   w: 56, h: 174 },  // from the pole's top
    crane:    { x: -26, y: -2,  w: 86, h: 133 },  // from the crane's top-left
    item:     { x: -22, y: -20, w: 44, h: 40 },   // grant, star, ride-item: from their centre
    ride:     { x: -48, y: -18, w: 94, h: 36 }    // the rocket you ride: from its centre
  };
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function put(name, box, ax, ay, k) { k = k || 1; ctx.drawImage(SPR[name], ax + box.x * u * k, ay + box.y * u * k, box.w * u * k, box.h * u * k); }
  function glow(x, y, r) { ctx.globalAlpha = .18; ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }

  function drawRocketShape(x, y, w, h, now) {
    var f = 3 + Math.sin(now / 45 + x) * 2;
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h, w * .45, f * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.moveTo(x + 2 * u, y + h - 14 * u); ctx.lineTo(x - 5 * u, y + h); ctx.lineTo(x + 3 * u, y + h); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w - 2 * u, y + h - 14 * u); ctx.lineTo(x + w + 5 * u, y + h); ctx.lineTo(x + w - 3 * u, y + h); ctx.fill();
    ctx.fillStyle = FG; rr(x + 2 * u, y + 9 * u, w - 4 * u, h - 9 * u, 3 * u); ctx.fill();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(x + 2 * u, y + 11 * u); ctx.quadraticCurveTo(x + w / 2, y - 4 * u, x + w - 2 * u, y + 11 * u); ctx.fill();
    ctx.fillStyle = "#1E2A3A"; ctx.beginPath(); ctx.arc(x + w / 2, y + 20 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
  }

  // the producer, placeholder: name = run-1 | run-2 | jump | slide | hit; frame moves the legs
  function drawFigure(name, x, base, frame) {
    var w = 30 * u, mid = x + w * .5, run = name.indexOf("run") === 0, sl = name === "slide", air = name === "jump" || sl;
    var leg = run ? Math.sin(frame * Math.PI) : 0, sw = run ? Math.sin(frame * Math.PI + 1) * 5 * u : 0;
    ctx.save();
    if (name === "hit") { ctx.translate(mid, base); ctx.rotate(-.35); ctx.translate(-mid, -base); }
    if (sl) { ctx.translate(mid, base); ctx.rotate(-1.05); ctx.translate(-mid, -base); }
    ctx.lineCap = "round"; ctx.strokeStyle = FG; ctx.fillStyle = starT > 0 ? GOLD : FG; ctx.lineWidth = 5.5 * u;
    var hip = base - 24 * u;
    ctx.beginPath();
    if (air) { ctx.moveTo(mid, hip); ctx.lineTo(mid - 8 * u, base - 10 * u); ctx.moveTo(mid, hip); ctx.lineTo(mid + 9 * u, base - 8 * u); }
    else { ctx.moveTo(mid, hip); ctx.lineTo(mid + 10 * u * leg, base - u); ctx.moveTo(mid, hip); ctx.lineTo(mid - 10 * u * leg, base - u); }
    ctx.stroke();
    rr(x + 3 * u, base - 46 * u, w - 6 * u, 25 * u, 4 * u); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(mid - 4 * u, base - 46 * u); ctx.lineTo(mid + 4 * u, base - 46 * u); ctx.lineTo(mid, base - 38 * u); ctx.fill();
    ctx.fillStyle = RED; ctx.fillRect(mid - 1.4 * u, base - 43 * u, 2.8 * u, 13 * u);
    ctx.fillStyle = starT > 0 ? GOLD : FG; ctx.beginPath(); ctx.arc(mid, base - 52 * u, 6.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.moveTo(mid + 6 * u, base - 42 * u); ctx.lineTo(mid + 10 * u + (sl ? 0 : sw), base - 27 * u); ctx.stroke();
    ctx.fillStyle = DIM; rr(mid + 5 * u + (sl ? 0 : sw), base - 27 * u, 14 * u, 10 * u, 1.5 * u); ctx.fill();
    ctx.restore();
  }

  function drawProducer(now) {
    var x = p.x, base = GROUND + p.y, mid = x + p.w * .5, sl = state !== "idle" && sliding();
    if (rideT > 0) {
      if (SPR.ride) put("ride", BOX.ride, mid, base + 6 * u);
      else { ctx.save(); ctx.translate(mid, base + 6 * u); ctx.rotate(Math.PI / 2); drawRocketShape(-12 * u, -40 * u, 24 * u, 80 * u, now); ctx.restore(); }
    }
    var name = state === "over" || state === "board" ? "hit" : sl ? "slide" : p.air ? "jump" : (Math.floor(p.frame) % 2 ? "run-2" : "run-1");
    if (state === "idle") name = "run-1";
    if (starT > 0) glow(mid, base - 30 * u, 42 * u);
    if (SPR[name]) put(name, name === "slide" ? BOX.slide : BOX.producer, x, base);
    else drawFigure(name, x, base, state === "run" && !p.air ? p.frame : 0);
  }

  function drawSatelliteShape(w, h) {
    ctx.fillStyle = DIM; ctx.fillRect(-w / 2, -5 * u, w * .34, 10 * u); ctx.fillRect(w / 2 - w * .34, -5 * u, w * .34, 10 * u);
    ctx.fillStyle = FG; rr(-8 * u, -h / 2, 16 * u, h, 2 * u); ctx.fill();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(4 * u, -h / 2 - 6 * u); ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(4 * u, -h / 2 - 7 * u, 2 * u, 0, Math.PI * 2); ctx.fill();
  }
  function drawBoomShape(cx, bottom, w, sway) {
    ctx.strokeStyle = DIM; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx + sway, bottom - 16 * u); ctx.stroke();
    ctx.fillStyle = FG; ctx.beginPath(); ctx.ellipse(cx + sway, bottom - 8 * u, w / 2, 8 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = FG; ctx.lineWidth = 1.4 * u; ctx.beginPath();
    for (var q = 0; q < 12; q++) { var a = q / 12 * Math.PI * 2; ctx.moveTo(cx + sway + Math.cos(a) * w / 2, bottom - 8 * u + Math.sin(a) * 8 * u); ctx.lineTo(cx + sway + Math.cos(a) * (w / 2 + 4 * u), bottom - 8 * u + Math.sin(a) * 11 * u); }
    ctx.stroke();
  }
  function drawCraneShape(x, y, w, h) {
    ctx.fillStyle = DIM; rr(x - 4 * u, y + h - 10 * u, w + 8 * u, 10 * u, 2 * u); ctx.fill();
    ctx.fillStyle = FG; ctx.fillRect(x + w / 2 - 3 * u, y + 14 * u, 6 * u, h - 24 * u);
    ctx.strokeStyle = FG; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(x - 18 * u, y + 16 * u); ctx.lineTo(x + w + 10 * u, y + 10 * u); ctx.stroke();
    rr(x + w + 4 * u, y, 20 * u, 13 * u, 2 * u); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + w + 24 * u, y + 6.5 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = DIM; ctx.fillRect(x - 24 * u, y + 12 * u, 10 * u, 10 * u);
  }
  function drawItemShape(kind, cx, cy, now) {
    var w = 26 * u, h = 22 * u, x = cx - 13 * u, y = cy - 11 * u;
    if (kind === "grant") {
      ctx.fillStyle = FG; rr(x, y, w, h * .8, 2 * u); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y + h * .45); ctx.lineTo(x + w, y); ctx.stroke();
      ctx.fillStyle = RED; ctx.font = "700 " + Math.round(11 * u) + "px Jost, sans-serif"; ctx.textAlign = "center"; ctx.fillText("€", x + w / 2, y + h * .78);
    } else if (kind === "star") {
      ctx.fillStyle = GOLD; ctx.beginPath();
      for (var s = 0; s < 10; s++) { var r = s % 2 ? 6 * u : 13 * u, a = -Math.PI / 2 + s * Math.PI / 5; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.8); drawRocketShape(-7 * u, -16 * u, 14 * u, 30 * u, now); ctx.restore();
    }
  }

  function drawObstacle(o, now) {
    if (o.gone) ctx.globalAlpha = .25;
    if (o.kind === "rocket") {
      var k = o.h / (44 * u), n = o.pair ? 2 : 1;
      for (var i = 0; i < n; i++) {
        var rx = o.x + i * 22 * u;
        if (SPR.rocket) put("rocket", BOX.rocket, rx + 10 * u, GROUND, k);
        else drawRocketShape(rx, o.y, 20 * u, o.h, now);
      }
    } else if (o.kind === "satellite") {
      ctx.save(); ctx.translate(o.x + o.w / 2, o.y + o.h / 2); ctx.rotate(Math.sin(now / 600 + o.t) * .12);
      if (SPR.satellite) put("satellite", BOX.satellite, 0, 0); else drawSatelliteShape(o.w, o.h);
      ctx.restore();
    } else if (o.kind === "boom") {
      var cx = o.x + o.w / 2, sway = Math.sin(now / 380 + o.t) * 3 * u;
      if (SPR.boom) { ctx.save(); ctx.translate(cx, 0); ctx.rotate(-sway / (170 * u)); put("boom", BOX.boom, 0, 0); ctx.restore(); }
      else drawBoomShape(cx, o.y + o.h, o.w, sway);
    } else if (o.kind === "crane") {
      if (SPR.crane) put("crane", BOX.crane, o.x, o.y); else drawCraneShape(o.x, o.y, o.w, o.h);
    }
    ctx.globalAlpha = 1;
  }

  function drawItem(it, now) {
    var cx = it.x + 13 * u, cy = it.y + 11 * u + Math.sin(now / 250 + it.x / 50) * 4 * u, name = it.kind === "ride" ? "ride-item" : it.kind;
    glow(cx, cy, 20 * u);
    if (SPR[name]) put(name, BOX.item, cx, cy); else drawItemShape(it.kind, cx, cy, now);
  }

  // Placeholder drawings as transparent PNGs, one per sprite, S pixels per game unit (used to make Edo's references)
  function exportSprites(S) {
    var keep = { ctx: ctx, u: u, starT: starT }, out = {};
    function shot(name, box, fn) {
      var c = document.createElement("canvas"); c.width = Math.round(box.w * S); c.height = Math.round(box.h * S);
      ctx = c.getContext("2d"); u = S; starT = 0; fn(-box.x * S, -box.y * S); out[name] = c.toDataURL("image/png");
    }
    shot("run-1", BOX.producer, function (x, y) { drawFigure("run-1", x, y, .5); });
    shot("run-2", BOX.producer, function (x, y) { drawFigure("run-2", x, y, 1); });
    shot("jump", BOX.producer, function (x, y) { drawFigure("jump", x, y, 0); });
    shot("hit", BOX.producer, function (x, y) { drawFigure("hit", x, y, 0); });
    shot("slide", BOX.slide, function (x, y) { drawFigure("slide", x, y, 0); });
    shot("rocket", BOX.rocket, function (x, y) { drawRocketShape(x - 10 * u, y - 44 * u, 20 * u, 44 * u, 0); });
    shot("satellite", BOX.satellite, function (x, y) { ctx.translate(x, y); drawSatelliteShape(52 * u, 24 * u); });
    shot("boom", BOX.boom, function (x, y) { drawBoomShape(x, 170 * u, 46 * u, 0); });
    shot("crane", BOX.crane, function (x, y) { drawCraneShape(x, y, 30 * u, 130 * u); });
    shot("grant", BOX.item, function (x, y) { drawItemShape("grant", x, y, 0); });
    shot("star", BOX.item, function (x, y) { drawItemShape("star", x, y, 0); });
    shot("ride-item", BOX.item, function (x, y) { drawItemShape("ride", x, y, 0); });
    shot("ride", BOX.ride, function (x, y) { ctx.translate(x, y); ctx.rotate(Math.PI / 2); drawRocketShape(-12 * u, -40 * u, 24 * u, 80 * u, 0); });
    BEASTS.forEach(function (M, k) {                    // the beasts facing left, as Edo draws them
      shot("monster-" + (k + 1), { x: 0, y: 0, w: M.w, h: M.h }, function () {
        ctx.strokeStyle = "rgba(" + LINE + ",.9)"; ctx.lineWidth = 1.3 * u; ctx.lineJoin = "round"; ctx.lineCap = "round"; M.draw(0, M.h);
      });
    });
    ctx = keep.ctx; u = keep.u; starT = keep.starT;
    return out;
  }

  function drawHud() {

    ctx.font = "700 " + Math.round(17 * u) + "px Jost, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    for (var i = 0; i < maxLives; i++) {                 // lives as € symbols: yellow = a life, dark = an empty slot
      ctx.fillStyle = i < lives ? GOLD : "#2E2E2B";
      ctx.fillText("€", PAD + i * 16 * u, 60 * u);
    }
    var bx = PAD + maxLives * 16 * u + 10 * u;
    if (perks.slide && (slideT > 0 || coolT > 0)) {           // slide timer, then cooldown
      ctx.fillStyle = slideT > 0 ? FG : "#3A3A36";
      ctx.fillRect(bx, 55 * u, 60 * u * (slideT > 0 ? slideT / slideMax : 1 - coolT / coolMax), 2 * u);
    }
  }

  function draw(now) {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - .5) * 8 * u * shake, (Math.random() - .5) * 8 * u * shake);
    if (camP < 1 && p) {                                 // close on the producer (start screen), easing out to the normal view
      var e = camP * camP * (3 - 2 * camP), z = camZoom() + (1 - camZoom()) * e;
      var px = p.x + p.w / 2, py = GROUND - p.h * .55, tx = W * (W < 700 ? .11 : .2), ty = H * (W < 700 ? .6 : .5);
      ctx.translate(tx + (px - tx) * e, ty + (py - ty) * e); ctx.scale(z, z); ctx.translate(-px, -py);
    } else if (dieT > 0) {                               // moving in on the accident, behind the dimmed end screen
      var d = Math.min(1, dieT / CAM_T), e2 = d * d * (3 - 2 * d), z2 = 1 + (camZoom() - 1) * e2;
      var fx = W * (W < 700 ? .11 : .2), fy = H * (W < 700 ? .6 : .5);
      ctx.translate(dieFx + (fx - dieFx) * e2, dieFy + (fy - dieFy) * e2); ctx.scale(z2, z2); ctx.translate(-dieFx, -dieFy);
    }
    ctx.fillStyle = FG;
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; ctx.globalAlpha = .4 + .3 * Math.sin(now / 900 + s.ph); ctx.fillRect(s.x, s.y, s.r * u, s.r * u); }
    ctx.globalAlpha = 1;
    drawBg(now);
    // the white ground line: hidden on the start screen and while paused, fading in as the camera pulls back after Play
    var groundA = state === "idle" || state === "pause" ? 0 : state === "zoom" ? camP : 1;
    if (groundA > 0) { ctx.globalAlpha = groundA; ctx.fillStyle = FG; ctx.fillRect(0, GROUND, W, 1.6 * u); ctx.globalAlpha = 1; }
    ctx.fillStyle = DIM; for (var j = 0; j < dust.length; j++) ctx.fillRect(dust[j].x, dust[j].y, dust[j].w, 1.2 * u);
    if (!p) reset();
    obs.forEach(function (o) { drawObstacle(o, now); });
    items.forEach(function (it) { drawItem(it, now); });
    drawProducer(now);
    ctx.restore();
    if (state === "run" || state === "pause") drawHud();
  }

  // 60 frames a second while running (also on 120 Hz screens), 10 a second otherwise
  function kick() { if (!raf && onScreen) { last = 0; raf = requestAnimationFrame(loop); } }
  function loop(now) {
    raf = 0;
    if (!onScreen || document.hidden) return;
    var minGap = state === "run" || state === "zoom" || (dieT >= 0 && dieT < CAM_T) ? 15.5 : 95;
    if (now - lastDraw >= minGap) {
      var dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; lastDraw = now;
      if (state === "run") update(dt);
      else if (state === "zoom") { camT += dt; camP = Math.min(1, camT / CAM_T); if (camP >= 1) start(true); }
      else if (dieT >= 0 && dieT < CAM_T) { dieT = Math.min(CAM_T, dieT + dt); shake = Math.max(0, shake - dt); }
      else if (state === "over" || state === "board") shake = 0;
      draw(now);
    }
    raf = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- input: only while the game is on screen
  function typing(e) { return e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA"); }
  document.addEventListener("keydown", function (e) {
    if (!onScreen || typing(e)) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); if (!e.repeat) jump(); }
    else if ((e.code === "ArrowDown" || e.code === "KeyS") && state === "run") { e.preventDefault(); if (!e.repeat) slide(); }
    else if (e.code === "KeyM" && !e.repeat) setSound(!soundOn);
  });
  wrap.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  var down = null;
  wrap.addEventListener("pointerdown", function (e) {
    if (e.target.closest("form, .game-form, .restart, .play, .game-sound")) return;
    var pad = e.target.closest("[data-pad]");
    if (pad) { e.preventDefault(); pad.dataset.pad === "slide" ? slide() : jump(); return; }
    if (e.pointerType === "mouse") { e.preventDefault(); e.button === 2 ? slide() : e.button === 0 && jump(); return; }
    down = { y: e.clientY };
  });
  wrap.addEventListener("pointerup", function (e) {
    if (!down || e.target.closest("form, .game-form, .restart, .play, .game-sound, [data-pad]")) { down = null; return; }
    var dy = e.clientY - down.y; down = null;
    if (dy > 28 && state === "run") slide(); else jump();
  });

  new IntersectionObserver(function (en) {
    onScreen = en[0].intersectionRatio >= .5;
    if (onScreen) kick();
    else if (state === "run") pause('<strong>Paused</strong><span class="go">' + cont + "</span>");
  }, { threshold: [0, .5, 1] }).observe(wrap);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "run") pause('<strong>Paused</strong><span class="go">' + cont + "</span>");
    else kick();
  });


  if (touch) wrap.insertAdjacentHTML("beforeend", '<div class="pads"><button type="button" data-pad="slide">Slide</button><button type="button" data-pad="jump">Jump</button></div>');
  window.addEventListener("resize", size);
  setSound(soundOn);
  size(); reset(); draw(performance.now());
  if (best()) setScore("Best", best()); else setScore("Budget", 0);
  show('<strong>The Producer</strong><button class="play" type="button"><i></i>Play</button>', "start");   // 30 Dec 2026: just the title and Play
  msgEl.querySelector(".play").addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); waitUntil = 0; intro(); });
})();
