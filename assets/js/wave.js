/* ─────────────────────────────────────────────
   centtrois.ca: wave background (every page)
   - Very first page of a visit: starts frozen, slowly ramps up to 18% speed
   - Each loop: long crossfade so the end melts into the start
   - Moving between pages: picks up exactly where it left off.
     Before leaving, we save the current frame + time; the next page shows
     that frame instantly (tiny inline script right after .wave) and resumes.
   Tweak the numbers below.
   ───────────────────────────────────────────── */

(() => {
  const SPEED = 0.18;        // playback speed (0.18 = 18%)
  const RAMP_SECONDS = 8;    // first play only: frozen → full speed
  const FADE_SECONDS = 6;    // loop crossfade length (real seconds)
  const MIN_RATE = 0.0625;   // slowest speed browsers allow
  const KEY = 'centtrois-wave';

  const wrap = document.querySelector('.wave');
  if (!wrap) return;
  const [a, b] = wrap.querySelectorAll('video');
  wrap.style.setProperty('--fade', FADE_SECONDS + 's');

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // keep the still frame

  let active = a, idle = b;
  let ramping = false;
  let fading = false;
  let started = false;

  const setRate = (v, r) => { try { v.playbackRate = r; } catch (_) {} };
  const fadeVideoTime = () => FADE_SECONDS * SPEED;

  function read() {
    try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (_) { return null; }
  }

  // ── Save where we are, right before leaving the page ──
  const canvas = document.createElement('canvas');
  canvas.width = 192; canvas.height = 144;   // clip's native size: frame is ~10 KB
  function save() {
    if (!started) return;
    const state = { t: frameMode ? vt : active.currentTime, at: Date.now() };
    try {
      const g = canvas.getContext('2d');
      if (frameMode) {
        if (!sheetImg) throw 0;
        const i = Math.min(frameCount - 1, Math.floor(vt * FPS));
        g.drawImage(sheetImg, (i % COLS) * FW, Math.floor(i / COLS) * FH, FW, FH, 0, 0, canvas.width, canvas.height);
      } else g.drawImage(active, 0, 0, canvas.width, canvas.height);
      const f = canvas.toDataURL('image/jpeg', 0.8);
      if (f.length > 4000) state.frame = f;
    } catch (_) { /* opened as a file on disk: browsers block this, time is still saved */ }
    try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  }
  addEventListener('pagehide', save);
  // also save on click, so the frame is captured before the browser starts unloading
  document.addEventListener('click', e => { if (e.target.closest('a[href]')) save(); }, true);

  // Where the clip should be now: saved time + however long the page change took
  function resumeTime(state, duration) {
    const elapsed = (Date.now() - state.at) / 1000;
    return (state.t + elapsed * SPEED) % duration;
  }

  function showNow(v) {
    v.classList.add('instant', 'on');
    v.style.zIndex = 1;
    requestAnimationFrame(() => requestAnimationFrame(() => v.classList.remove('instant')));
  }

  // ── Very first page: ramp up from frozen ──
  function firstPlay() {
    ramping = true;
    showNow(a);                     // same frame as the embedded still: no flash
    setRate(a, MIN_RATE);
    a.play().catch(blocked);
    const t0 = performance.now();
    (function ramp(now) {
      const p = Math.min(1, (now - t0) / (RAMP_SECONDS * 1000));
      const eased = p * p * (3 - 2 * p);
      setRate(a, MIN_RATE + (SPEED - MIN_RATE) * eased);
      if (p < 1) requestAnimationFrame(ramp);
      else ramping = false;
    })(t0);
  }

  // ── Any later page: carry on from the saved spot ──
  function resume(state) {
    a.currentTime = resumeTime(state, a.duration);
    setRate(a, SPEED);
    a.addEventListener('seeked', () => {
      a.play().then(() => showNow(a)).catch(e => { showNow(a); blocked(e); });
    }, { once: true });
  }

  // ── Loop crossfade ──
  function watch() {
    if (frameMode) return;
    const d = active.duration;
    if (d && !fading && !ramping && active.currentTime >= d - fadeVideoTime()) crossfade();
    requestAnimationFrame(watch);
  }
  function crossfade() {
    fading = true;
    idle.currentTime = 0;
    setRate(idle, SPEED);
    idle.play().catch(() => {});
    idle.style.zIndex = 2;
    active.style.zIndex = 1;
    idle.classList.add('on');
    const old = active;
    setTimeout(() => {
      old.classList.add('instant');
      old.classList.remove('on');
      old.pause();
      old.style.zIndex = 0;
      requestAnimationFrame(() => old.classList.remove('instant'));
      fading = false;
    }, FADE_SECONDS * 1000);
    [active, idle] = [idle, active];
  }

  // ── Fallback: the browser blocked the video or plays it wrong (Brave, Low Power Mode).
  // Plays the same frames from one image by sliding a plain CSS background:
  // no <video>, no <canvas>, so privacy blockers leave it alone.
  const FPS = 15, COLS = 10, ROWS = 7, FW = 192, FH = 144;
  let frameMode = false, fcnv = null, vt = 0, sheetImg = null, frameCount = 61;
  const blocked = e => { if (e && e.name === 'NotAllowedError') useFrames(); };
  function useFrames() {
    if (frameMode) return;
    frameMode = true; started = true;
    const src = (a.querySelector('source')?.getAttribute('src') || '').split('?')[0].replace(/wave\.mp4$/, 'wave-frames.webp');
    const sheet = new Image();
    sheet.onload = () => {
      sheetImg = sheet;
      frameCount = Math.round((a.duration || 4.0667) * FPS) || 61;
      const D = frameCount / FPS, F = fadeVideoTime();
      const box = document.createElement('div');
      box.className = 'wave-frames';
      // each layer = a window showing one frame of the sheet (a real <img>, which
      // night-mode features leave alone, unlike CSS backgrounds)
      const mk = () => {
        const d = document.createElement('div');
        const im = document.createElement('img');
        im.src = src; im.alt = ''; im.decoding = 'async';
        d.append(im); box.append(d); return d;
      };
      const L1 = mk(), L2 = mk();
      fcnv = box;
      const show = (el, t) => {
        const i = Math.min(frameCount - 1, Math.max(0, Math.floor(t * FPS)));
        el.firstChild.style.transform = `translate(${-(i % COLS) * (100 / COLS)}%, ${-Math.floor(i / COLS) * (100 / ROWS)}%)`;
      };
      const state = read();
      let ramp = !(state && isFinite(state.t));
      vt = ramp ? 0 : resumeTime(state, D);
      show(L1, vt); L2.style.opacity = 0;
      wrap.append(box);
      [a, b].forEach(v => { v.pause(); v.style.display = 'none'; });
      let last = performance.now(); const t0 = last;
      // the wave only changes frame ~3x a second, so a light 20/s timer is plenty
      setInterval(() => {
        const now = performance.now();
        const dt = Math.min(0.25, (now - last) / 1000); last = now;
        let rate = SPEED;
        if (ramp) {
          const p = Math.min(1, (now - t0) / (RAMP_SECONDS * 1000));
          rate = MIN_RATE + (SPEED - MIN_RATE) * p * p * (3 - 2 * p);
          if (p >= 1) ramp = false;
        }
        vt += dt * rate;
        if (vt >= D) vt -= D - F;               // loop: the fade below makes it seamless
        show(L1, vt);
        if (vt > D - F) { show(L2, vt - (D - F)); L2.style.opacity = (vt - (D - F)) / F; }
        else L2.style.opacity = 0;
      }, 50);
    };
    sheet.src = src;
  }

  // debug: open the site with #wavedebug to see what the background is doing
  if (location.hash === '#wavedebug') {
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;background:rgba(0,0,0,.8);color:#0f0;font:11px/1.4 monospace;padding:8px;margin:0;max-width:95vw;white-space:pre-wrap;pointer-events:none';
    document.addEventListener('DOMContentLoaded', () => document.body.append(box));
    const log = [];
    ['play', 'playing', 'pause', 'waiting', 'stalled', 'suspend', 'error', 'loadedmetadata', 'canplay'].forEach(ev => a.addEventListener(ev, () => log.push(ev)));
    setInterval(() => {
      const bg = getComputedStyle(wrap).backgroundImage;
      box.textContent = `paused:${a.paused} ready:${a.readyState} t:${a.currentTime.toFixed(2)} net:${a.networkState} err:${a.error && a.error.code}\n` +
        `started:${started} frameMode:${frameMode} canvas:${!!fcnv} vt:${vt.toFixed(2)}\n` +
        `video display:${a.style.display || '-'} opacity:${getComputedStyle(a).opacity}\n` +
        `bg:${bg.slice(0, 40)}… len:${bg.length}\nevents:${log.slice(-8).join(',')}\n${navigator.userAgent.slice(-60)}`;
    }, 500);
  }

  function start() {
    if (started) return;
    started = true;
    const state = read();
    if (state && isFinite(state.t)) resume(state); else firstPlay();
    requestAnimationFrame(watch);
  }
  // iPhones won't even load the video until something asks it to play, so nudge it
  [a, b].forEach(v => { v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.playsInline = true; });
  if (a.readyState >= 1) start();
  else {
    a.addEventListener('loadedmetadata', start, { once: true });
    setRate(a, MIN_RATE);
    a.play().catch(blocked);
  }
  // Safety net: if nothing is playing after a moment, switch to the frames
  setTimeout(() => { if (!frameMode && active.paused) useFrames(); }, 2500);

  // Some browsers (Brave on iPhone) play the video but ignore the slow speed,
  // so it races to the end and goes black. Brave → frames straight away;
  // anyone else whose video runs too fast → frames too.
  if (navigator.brave || /Brave/i.test(navigator.userAgent)) useFrames();
  else {
    let t1 = null;
    setTimeout(() => { t1 = active.currentTime; }, 1000);
    setTimeout(() => {
      if (frameMode || t1 === null || active.paused) return;
      if (active.currentTime - t1 > 0.6) useFrames();   // 18% speed should move ~0.36s in 2s
    }, 3000);
  }

  // If the phone blocked autoplay (Low Power Mode, Brave, data saver),
  // start the wave on the first touch / scroll / key instead
  function unlock() {
    if (frameMode) return;
    if (!started && a.readyState >= 1) start();
    if (active.paused) active.play().catch(() => {});
    if (!active.paused) ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(ev => removeEventListener(ev, unlock, true));
  }
  ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));

  // Coming back with the browser's back button can restore a frozen page: resync it
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    const state = read();
    if (!state || !active.duration) return;
    active.currentTime = resumeTime(state, active.duration);
    setRate(active, SPEED);
    active.play().catch(() => {});
  });
})();
