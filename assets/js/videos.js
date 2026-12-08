/* ─────────────────────────────────────────────
   centtrois.ca: videos
   - Page opens on a tile grid of every video (newest first)
   - Tap a tile → full-screen player, plays straight away
   - When a video ends, the next one starts automatically
   - Swipe / scroll / arrow keys to skip, tap the video to pause
   - Right side: like, comments, share, YouTube. Bottom: title + full caption
   Pulls straight from YouTube on every load, so new uploads appear on refresh.
   Settings: config.js
   ───────────────────────────────────────────── */

(() => {
  const API = 'https://www.googleapis.com/youtube/v3';
  const cfg = SITE_CONFIG;
  const handle = cfg.youtubeHandle.startsWith('@') ? cfg.youtubeHandle : '@' + cfg.youtubeHandle;
  const channelUrl = `https://www.youtube.com/${handle}`;

  const $ = id => document.getElementById(id);
  const grid = $('video-grid');
  const gridMore = $('grid-more');
  const statusEl = $('video-status');
  const viewer = $('viewer');
  const feed = $('feed');
  const muteBtn = $('mute-btn');

  let uploadsPlaylist = null;
  let nextPageToken = null;
  let loading = false;
  let videos = [];
  let index = -1;          // video currently on screen
  let player = null;       // YouTube player for the current video
  let activateToken = 0;
  let soundOn = true;

  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M6 4l15 8-15 8z"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M14 4l7 7-7 7v-4c-5 0-8.5 1.5-11 5 1-5 4-10 11-11V4z"/></svg>',
    yt: '<svg viewBox="0 0 24 24"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M4 9h4l5-4v14l-5-4H4z"/></svg>',
    fsEnter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsExit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };

  const L = (en, fr) => (getLang() === 'fr' ? fr : en);

  // ── Formatting ──
  const fmtDate = iso => new Date(iso).toLocaleDateString(L('en-CA', 'fr-CA'), { year: 'numeric', month: 'short', day: 'numeric' });
  const fmtCount = n => (n == null ? '' : new Intl.NumberFormat(L('en-CA', 'fr-CA'), { notation: 'compact', maximumFractionDigits: 1 }).format(+n));
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const linkify = text => esc(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url;

  // ── YouTube Data API ──
  async function api(path, params) {
    const url = new URL(`${API}/${path}`);
    Object.entries({ ...params, key: cfg.youtubeApiKey }).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = await fetch(url);
    if (!res.ok) throw new Error(`YouTube API ${res.status}`);
    return res.json();
  }

  async function getUploadsPlaylist() {
    // A channel's uploads playlist is its channel ID with UC → UU
    if (cfg.youtubeChannelId?.startsWith('UC')) return 'UU' + cfg.youtubeChannelId.slice(2);
    const data = await api('channels', { part: 'contentDetails', forHandle: handle.slice(1) });
    if (!data.items?.length) throw new Error('Channel not found');
    return data.items[0].contentDetails.relatedPlaylists.uploads;
  }

  async function loadPage() {
    if (loading || (videos.length && !nextPageToken)) return;
    loading = true;
    try {
      const params = { part: 'snippet', playlistId: uploadsPlaylist, maxResults: cfg.videosPerPage };
      if (nextPageToken) params.pageToken = nextPageToken;
      const list = await api('playlistItems', params);
      nextPageToken = list.nextPageToken || null;

      const hidden = new Set(cfg.hiddenVideos || []);
      const ids = list.items.map(i => i.snippet.resourceId?.videoId).filter(id => id && !hidden.has(id));
      if (!ids.length) return;
      // Full caption + view/like/comment counts
      const details = await api('videos', { part: 'snippet,statistics', id: ids.join(',') });
      const byId = Object.fromEntries(details.items.map(v => [v.id, v]));

      ids.filter(id => byId[id]).forEach(id => {
        const v = byId[id];
        const video = {
          id,
          i: videos.length,
          title: v.snippet.title,
          desc: (v.snippet.description || '').trim(),
          date: v.snippet.publishedAt,
          thumb: bestThumb(v.snippet.thumbnails),
          views: v.statistics.viewCount,
          likes: v.statistics.likeCount,
          comments: v.statistics.commentCount, // undefined = comments turned off
        };
        videos.push(video);
        grid.append(renderTile(video));
        feed.append(renderSlide(video));
      });
    } finally {
      loading = false;
      gridMore.hidden = !nextPageToken;
    }
  }

  // ── Grid tile ──
  function renderTile(v) {
    const btn = document.createElement('button');
    btn.className = 'video-card';
    btn.innerHTML = `<div class="thumb"><img loading="lazy" alt=""><span class="tile-play">${ICON.play}</span></div><h4></h4><time></time>`;
    btn.querySelector('img').src = v.thumb;
    btn.querySelector('h4').textContent = v.title;
    btn.querySelector('time').textContent = fmtDate(v.date);
    btn.addEventListener('click', () => openViewer(v.i));
    return btn;
  }

  // ── Full-screen slide ──
  function renderSlide(v) {
    const el = document.createElement('article');
    el.className = 'slide';
    el.dataset.i = v.i;
    el.style.setProperty('--poster', `url("${v.thumb}")`);
    el.innerHTML = `
      <div class="slide-video"><div class="frame"></div></div>
      <div class="tap" aria-hidden="true"></div>
      <div class="paused-icon">${ICON.play}</div>
      <div class="skip-hint fwd" aria-hidden="true"><span class="chev"><i></i><i></i><i></i></span><b>15s</b></div>
      <div class="skip-hint back" aria-hidden="true"><span class="chev"><i></i><i></i><i></i></span><b>15s</b></div>
      <div class="slide-overlay">
        <div class="slide-info">
          <h2 class="slide-title"></h2>
          <p class="slide-sub"><span class="slide-date"></span> · <button class="more-toggle" aria-expanded="false"></button></p>
          <div class="more-panel" hidden>
            <p class="caption-text"></p>
            <p class="more-stats"></p>
            <div class="more-links">
              <a class="more-link comment" target="_blank" rel="noopener">${ICON.comment}<span class="lbl"></span></a>
              <button class="more-link share">${ICON.share}<span class="lbl"></span></button>
              <a class="more-link yt" target="_blank" rel="noopener">${ICON.yt}<span class="lbl"></span></a>
            </div>
          </div>
        </div>
      </div>
      <div class="progress" role="slider" aria-label="seek"><div class="track"><div class="bar"><span class="knob"></span></div></div><span class="scrub-time"></span></div>`;

    const watch = `https://www.youtube.com/watch?v=${v.id}`;
    el.querySelector('.slide-title').textContent = v.title;
    el.querySelector('.yt').href = watch;
    el.querySelector('.comment').href = watch;
    el.querySelector('.share').addEventListener('click', e => share(v, e.currentTarget));
    el.querySelector('.tap').addEventListener('click', e => onTap(e, el));
    setupScrub(el);

    const capText = el.querySelector('.caption-text');
    if (v.desc) capText.innerHTML = linkify(v.desc);
    else capText.hidden = true;
    if (v.comments == null) el.querySelector('.comment').hidden = true; // comments turned off on YouTube

    const panel = el.querySelector('.more-panel');
    const toggle = el.querySelector('.more-toggle');
    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      el.classList.toggle('more-open', !panel.hidden);
      updateSlideText(el, v);
    });
    updateSlideText(el, v);
    return el;
  }

  function updateSlideText(el, v) {
    el.querySelector('.slide-date').textContent = fmtDate(v.date);
    const stats = [`${fmtCount(v.views)} ${L('views', 'vues')}`];
    if (v.likes) stats.push(`${fmtCount(v.likes)} ${L('likes', 'j’aime')}`);
    el.querySelector('.more-stats').textContent = stats.join(' · ');
    el.querySelector('.comment .lbl').textContent = +v.comments
      ? `${L('comments', 'commentaires')} (${fmtCount(v.comments)})`
      : L('comments', 'commentaires');
    el.querySelector('.share .lbl').textContent = L('share', 'partager');
    el.querySelector('.yt .lbl').textContent = 'youtube';
    el.querySelector('.more-toggle').textContent = el.classList.contains('more-open') ? L('less', 'moins') : L('more', 'plus');
  }

  const slideAt = i => feed.querySelector(`.slide[data-i="${i}"]`);

  // ── YouTube player ──
  let ytApi;
  function ytReady() {
    if (window.YT?.Player) return Promise.resolve();
    if (!ytApi) {
      ytApi = new Promise(resolve => {
        window.onYouTubeIframeAPIReady = resolve;
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        document.head.append(s);
      });
    }
    return ytApi;
  }

  // ── "Scroll for more" hint ──
  // Shows for 3s when the player opens, with a little peek of the next video.
  // Disappears for good once someone moves to another video themselves.
  const HINT_KEY = 'centtrois-scrolled';
  const hint = $('scroll-hint');
  const hintText = hint.querySelector('.scroll-hint-text');
  const touch = matchMedia('(hover: none)').matches;
  if (touch) { hintText.dataset.en = 'swipe up for more'; hintText.dataset.fr = 'glissez vers le haut'; }
  let hintTimers = [];
  let autoAdvance = false;
  const learned = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch (_) { return false; } };
  function peek() {
    feed.classList.remove('peek');
    void feed.offsetWidth;
    feed.classList.add('peek');
  }
  function showHint() {
    hideHint();
    if (learned() || (videos.length < 2 && !nextPageToken)) return;
    hintText.textContent = hintText.dataset[getLang()] ?? hintText.dataset.en;
    hint.classList.add('show');
    // fades in at 0.6s, peeks at 1.6s, gone after 3s on screen
    hintTimers = [setTimeout(peek, 1600), setTimeout(() => hideHint(), 3600)];
  }
  function hideHint(remember) {
    hintTimers.forEach(clearTimeout);
    hint.classList.remove('show');
    feed.classList.remove('peek');
    if (remember) try { localStorage.setItem(HINT_KEY, '1'); } catch (_) {}
  }

  async function activate(i) {
    if (i === index && player) return;
    if (index !== -1 && i !== index) hideHint(!autoAdvance); // moved on: they get it now
    autoAdvance = false;
    const token = ++activateToken;
    destroyPlayer();
    index = i;
    history.replaceState(null, '', '#' + videos[i].id);
    feed.querySelectorAll('.slide').forEach(s => s.classList.toggle('active', +s.dataset.i === i));
    if (i >= videos.length - 3) loadPage().catch(console.error);

    await ytReady();
    if (token !== activateToken || viewer.hidden) return;

    const frame = slideAt(i).querySelector('.frame');
    const target = document.createElement('div');
    frame.append(target);
    const vars = { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 };
    if (location.protocol.startsWith('http')) vars.origin = location.origin;

    player = new YT.Player(target, {
      host: 'https://www.youtube-nocookie.com',
      videoId: videos[i].id,
      playerVars: vars,
      events: {
        onReady: e => {
          if (soundOn) e.target.unMute(); else e.target.mute();
          e.target.playVideo();
          // Some browsers block sound until you tap. If it didn't start, play muted.
          setTimeout(() => {
            if (token !== activateToken || !player?.getPlayerState) return;
            const st = player.getPlayerState();
            if (st !== YT.PlayerState.PLAYING && st !== YT.PlayerState.BUFFERING) {
              soundOn = false;
              player.mute();
              player.playVideo();
              updateMuteBtn();
            }
          }, 1800);
        },
        onStateChange: e => {
          const slide = slideAt(i);
          if (e.data === YT.PlayerState.ENDED) { autoAdvance = true; return next(); }
          slide?.classList.toggle('paused', e.data === YT.PlayerState.PAUSED);
          slide?.classList.toggle('playing', e.data === YT.PlayerState.PLAYING);
        },
        onError: e => console.warn('YouTube player error', e.data),
      },
    });
  }

  function destroyPlayer() {
    if (player) {
      try { player.destroy(); } catch (_) {}
      player = null;
    }
    feed.querySelectorAll('.frame').forEach(f => { f.innerHTML = ''; });
    feed.querySelectorAll('.slide').forEach(s => { s.classList.remove('paused', 'playing'); s.querySelector('.bar').style.width = '0'; });
  }

  function go(i) {
    const el = slideAt(i);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function next() {
    if (index < videos.length - 1) return go(index + 1);
    if (nextPageToken) { await loadPage(); go(index + 1); }
  }
  const prev = () => index > 0 && go(index - 1);

  // Tap: pause / play. Double-tap right: +15s. Double-tap left: -15s.
  // A single tap waits a beat to see if a second tap is coming.
  const SKIP = 15, DOUBLE_MS = 260;
  let tapTimer = null, lastTap = 0, lastSide = 0, skipTotal = 0, skipSide = 0, skipHideTimer = null;
  function onTap(e, slide) {
    const r = e.currentTarget.getBoundingClientRect();
    const side = e.clientX - r.left > r.width / 2 ? 1 : -1;
    const now = Date.now();
    if ((now - lastTap < DOUBLE_MS && side === lastSide) || (skipTotal && side === skipSide)) {
      clearTimeout(tapTimer);
      lastTap = 0;
      return skip(slide, side);
    }
    clearTimeout(tapTimer);
    lastTap = now; lastSide = side;
    tapTimer = setTimeout(() => { lastTap = 0; togglePlay(); }, DOUBLE_MS);
  }
  function skip(slide, side) {
    if (!player?.getCurrentTime) return;
    const dur = player.getDuration() || 0;
    const to = Math.min(Math.max(player.getCurrentTime() + side * SKIP, 0), Math.max(dur - 0.5, 0));
    player.seekTo(to, true);
    if (player.getPlayerState() === YT.PlayerState.PAUSED) player.playVideo();
    if (side !== skipSide) skipTotal = 0;
    skipSide = side;
    skipTotal += SKIP;
    slide.querySelectorAll('.skip-hint').forEach(h => h.classList.remove('show'));
    const hint = slide.querySelector(side > 0 ? '.skip-hint.fwd' : '.skip-hint.back');
    hint.querySelector('b').textContent = skipTotal + 's';
    void hint.offsetWidth; hint.classList.add('show');
    clearTimeout(skipHideTimer);
    skipHideTimer = setTimeout(() => { skipTotal = 0; skipSide = 0; hint.classList.remove('show'); }, 700);
  }

  function togglePlay() {
    if (!player?.getPlayerState) return;
    player.getPlayerState() === YT.PlayerState.PLAYING ? player.pauseVideo() : player.playVideo();
  }

  function updateMuteBtn() {
    muteBtn.innerHTML = soundOn ? ICON.soundOn : ICON.soundOff;
    muteBtn.setAttribute('aria-label', soundOn ? 'Mute' : 'Unmute');
    muteBtn.classList.toggle('is-muted', !soundOn);
  }
  muteBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    if (player?.mute) soundOn ? player.unMute() : player.mute();
    updateMuteBtn();
  });

  // Slider: drag (or tap) the bar at the bottom to move through the video
  const fmt = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  let scrubbing = false;
  function setupScrub(slide) {
    const bar = slide.querySelector('.progress');
    const fill = slide.querySelector('.bar');
    const label = slide.querySelector('.scrub-time');
    let frac = 0;
    const at = e => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
    const show = () => {
      fill.style.width = frac * 100 + '%';
      const d = player?.getDuration?.() || 0;
      label.textContent = d ? `${fmt(frac * d)} / ${fmt(d)}` : '';
      label.style.left = Math.min(90, Math.max(10, frac * 100)) + '%';
    };
    bar.addEventListener('pointerdown', e => {
      if (!player?.getDuration) return;
      e.preventDefault(); e.stopPropagation();
      bar.setPointerCapture(e.pointerId);
      scrubbing = true; slide.classList.add('scrubbing');
      frac = at(e); show();
    });
    bar.addEventListener('pointermove', e => { if (scrubbing) { frac = at(e); show(); } });
    const end = () => {
      if (!scrubbing) return;
      scrubbing = false; slide.classList.remove('scrubbing');
      player?.seekTo(frac * (player.getDuration() || 0), true);
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  // Progress bar
  setInterval(() => {
    if (!player?.getDuration || viewer.hidden || scrubbing) return;
    const d = player.getDuration();
    if (d) slideAt(index).querySelector('.bar').style.width = `${(player.getCurrentTime() / d) * 100}%`;
  }, 250);

  // Whichever slide fills the screen becomes the playing one
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !viewer.hidden) activate(+entry.target.dataset.i);
    });
  }, { root: feed, threshold: 0.6 });
  new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.classList?.contains('slide') && observer.observe(n))))
    .observe(feed, { childList: true });

  // ── Open / close full screen ──
  function openViewer(i) {
    viewer.hidden = false;
    document.body.classList.add('viewer-open');
    updateMuteBtn();
    index = -1;
    slideAt(i).scrollIntoView({ behavior: 'instant', block: 'start' });
    activate(i);
    showHint();
  }

  function closeViewer() {
    activateToken++;
    hideHint();
    destroyPlayer();
    index = -1;
    viewer.hidden = true;
    document.body.classList.remove('viewer-open');
    history.replaceState(null, '', location.pathname + location.search);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('viewer-close').addEventListener('click', closeViewer);
  $('viewer-prev').addEventListener('click', prev);
  $('viewer-next').addEventListener('click', next);

  // Full-screen button: opens as a full page, this makes it truly full screen.
  // Hidden where the browser doesn't allow it (iPhone Safari).
  const fsBtn = $('fs-btn');
  if (!document.fullscreenEnabled) fsBtn.hidden = true;
  function updateFsBtn() {
    const on = !!document.fullscreenElement;
    fsBtn.innerHTML = on ? ICON.fsExit : ICON.fsEnter;
    fsBtn.setAttribute('aria-label', on ? L('Exit full screen', 'Quitter le plein écran') : L('Full screen', 'Plein écran'));
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  fsBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFsBtn);
  updateFsBtn();

  document.addEventListener('keydown', e => {
    if (viewer.hidden) return;
    // Esc: leave full screen first (browser handles that), otherwise close the player
    if (e.key === 'Escape') return document.fullscreenElement ? null : closeViewer();
    const actions = { ArrowDown: next, j: next, ArrowUp: prev, k: prev, ' ': togglePlay, m: () => muteBtn.click(), f: toggleFullscreen };
    if (actions[e.key]) { e.preventDefault(); actions[e.key](); }
  });

  // ── Share ──
  // centtrois.ca/videos/#<id> opens the site straight onto that video
  function siteLink(v) {
    const base = location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://centtrois.ca/videos/';
    return `${base}#${v.id}`;
  }

  async function share(v, btn) {
    const url = siteLink(v);
    if (navigator.share) {
      try { await navigator.share({ title: v.title, url }); } catch (_) {}
      return;
    }
    await navigator.clipboard?.writeText(url);
    const lbl = btn.querySelector('.lbl');
    lbl.textContent = L('link copied', 'lien copié');
    setTimeout(() => (lbl.textContent = L('share', 'partager')), 1600);
  }

  // ── EN/FR ──
  document.addEventListener('langchange', () => {
    feed.querySelectorAll('.slide').forEach(el => updateSlideText(el, videos[+el.dataset.i]));
    grid.querySelectorAll('.video-card').forEach((c, i) => { c.querySelector('time').textContent = fmtDate(videos[i].date); });
  });

  gridMore.addEventListener('click', () => loadPage().catch(console.error));

  function showStatus(en, fr) {
    statusEl.hidden = false;
    statusEl.innerHTML = `<strong data-en="${esc(en[0])}" data-fr="${esc(fr[0])}"></strong>
      <span data-en="${esc(en[1])}" data-fr="${esc(fr[1])}"></span>
      <p style="margin-top:1.4rem"><a class="btn" href="${channelUrl}" target="_blank" rel="noopener" data-en="watch on youtube ↗" data-fr="voir sur youtube ↗"></a></p>`;
    applyLang(getLang());
  }

  async function init() {
    $('channel-link').href = channelUrl;
    if (!cfg.youtubeApiKey) {
      return showStatus(['Videos coming soon', 'The channel hasn’t been connected yet.'], ['Vidéos à venir', 'La chaîne n’est pas encore connectée.']);
    }
    try {
      uploadsPlaylist = await getUploadsPlaylist();
      await loadPage();
      const shared = location.hash.slice(1);
      if (shared) {
        // keep loading until we find it (older videos live on later pages)
        while (!videos.some(v => v.id === shared) && nextPageToken) await loadPage();
        const hit = videos.find(v => v.id === shared);
        if (hit) openViewer(hit.i);
      }
      if (!videos.length) showStatus(['No videos yet', 'Check back soon.'], ['Pas encore de vidéos', 'Revenez bientôt.']);
    } catch (err) {
      console.error(err);
      showStatus(['Couldn’t load videos', 'Try refreshing, or watch them on YouTube.'], ['Impossible de charger les vidéos', 'Rafraîchissez la page ou regardez-les sur YouTube.']);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
