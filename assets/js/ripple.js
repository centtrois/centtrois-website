/* ─────────────────────────────────────────────
   centtrois.ca: "103" in water (home page)
   The text is drawn on the graphics chip (WebGL). Drops land on the
   "water" and rings of waves spread out; the letters bend as each ring
   passes, with light catching the crests. On load, a drop lands in the
   middle and the 103 settles out of the ripple.
   Falls back to plain text if WebGL isn't available.
   ───────────────────────────────────────────── */

(async () => {
  const canvas = document.querySelector('canvas.tag');
  if (!canvas) return;

  // ── Settings ──
  const TEXT = '103';
  const FONT_WEIGHT = 400;
  const FONT = "'Permanent Marker', 'Space Grotesk', sans-serif";
  const STYLE = 'fatcap';          // 'fatcap' = Astro fat cap spray look, 'clean' = plain letters
  const DROP_EVERY = [2.6, 5.0];   // seconds between drops (random in this range)
  const STRENGTH = 1.4;            // how much the rings bend the letters
  // Your own handstyle: put a white-on-transparent PNG here and it's used instead of TEXT.
  // e.g. 'assets/img/tag-103.png'. Leave '' to use the font.
  const TAG_IMAGE = window.TAG_IMAGE_DATA || '';   // set by tag-image.js (Troy's real tags)
  // Where every drop lands, as a fraction of the tag image (centre of the 0 in Troy's 103)
  const DROP_POINT = [0.505, 0.55];
  const MAX_DROPS = 6;
  const SLOWNESS = 0.35;           // overall speed: 1 = original, lower = slower (0.35 ≈ 3× slower)

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = document.documentElement.classList.contains('still');

  try { await document.fonts.load(`${FONT_WEIGHT} 200px ${FONT}`); } catch (_) {}

  // ── Size the canvas to its CSS box (capped resolution keeps phones fast) ──
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  function size() {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(2, Math.round(r.width * dpr));
    canvas.height = Math.max(2, Math.round(r.height * dpr));
  }
  size();

  // Load the handstyle image if there is one
  let tagImg = null;
  if (TAG_IMAGE) {
    tagImg = await new Promise(res => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);   // missing file: fall back to the font
      img.src = TAG_IMAGE;
    });
  }

  let dropUV = [0.5, 0.5];
  // ── Draw the tag (image or text) on a hidden 2D canvas → becomes the texture ──
  const src = document.createElement('canvas');
  function drawText() {
    src.width = canvas.width;
    src.height = canvas.height;
    const c = src.getContext('2d');
    c.clearRect(0, 0, src.width, src.height);
    if (tagImg) {
      // fit the image inside the canvas with a margin, keeping its shape
      const k = Math.min(src.width * 0.82 / tagImg.width, src.height * 0.82 / tagImg.height);
      const w = tagImg.width * k, h = tagImg.height * k;
      const left = (src.width - w) / 2, top = (src.height - h) / 2;
      c.drawImage(tagImg, left, top, w, h);
      // drop point in canvas terms (0-1)
      dropUV = [(left + DROP_POINT[0] * w) / src.width, (top + DROP_POINT[1] * h) / src.height];
      return;
    }
    let fs = src.height * 0.62;
    c.font = `${FONT_WEIGHT} ${fs}px ${FONT}`;
    const w = c.measureText(TEXT).width;
    if (w > src.width * 0.8) { fs *= (src.width * 0.8) / w; c.font = `${FONT_WEIGHT} ${fs}px ${FONT}`; }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const cx = src.width / 2, cy = src.height / 2 + fs * 0.04;
    if (STYLE !== 'fatcap') {
      c.fillStyle = '#fff';
      c.fillText(TEXT, cx, cy);
      return;
    }
    fatCap(c, fs, cx, cy);
  }

  // ── Astro fat cap: wide soft strokes, overspray haze, speckle ──
  function fatCap(c, fs, cx, cy) {
    const W = src.width, H = src.height;
    const letters = (blur, widen, alpha) => {
      c.save();
      c.filter = blur ? `blur(${blur}px)` : 'none';
      c.globalAlpha = alpha;
      c.fillStyle = c.strokeStyle = '#fff';
      c.lineJoin = 'round';
      c.lineWidth = widen;
      if (widen) c.strokeText(TEXT, cx, cy);
      c.fillText(TEXT, cx, cy);
      c.restore();
    };
    // wide faint overspray, then closer haze
    letters(fs * 0.1, fs * 0.05, 0.2);
    letters(fs * 0.04, fs * 0.04, 0.42);

    // speckle: tiny dots landing in the band around the strokes
    const m = document.createElement('canvas');
    m.width = W; m.height = H;
    const mc = m.getContext('2d');
    mc.font = c.font; mc.textAlign = 'center'; mc.textBaseline = 'middle';
    mc.filter = `blur(${fs * 0.07}px)`;
    mc.lineWidth = fs * 0.07; mc.lineJoin = 'round';
    mc.fillStyle = mc.strokeStyle = '#fff';
    mc.strokeText(TEXT, cx, cy); mc.fillText(TEXT, cx, cy);
    const data = mc.getImageData(0, 0, W, H).data;
    const dots = Math.round(W * H / 55);
    c.fillStyle = '#fff';
    for (let i = 0; i < dots; i++) {
      const x = Math.random() * W, y = Math.random() * H;
      const a = data[((y | 0) * W + (x | 0)) * 4 + 3];
      if (a < 8 || a > 235) continue;
      if (Math.random() > a / 255 * 1.4) continue;      // denser closer to the stroke
      c.globalAlpha = 0.25 + Math.random() * 0.6;
      c.beginPath();
      c.arc(x, y, 0.4 + Math.random() * 1.3 * dpr, 0, Math.PI * 2);
      c.fill();
    }

    // solid core: fat stroke with a slightly soft edge
    letters(Math.max(1, fs * 0.006), fs * 0.028, 1);
  }
  drawText();

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) {
    // No WebGL: just show the text, no ripples
    const c = canvas.getContext('2d');
    c && c.drawImage(src, 0, 0);
    canvas.classList.add('ready');
    return;
  }

  // ── Shaders ──
  const VERT = `
    attribute vec2 p;
    varying vec2 uv;
    void main() { uv = p * 0.5 + 0.5; uv.y = 1.0 - uv.y; gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D tex;
    uniform float time;
    uniform float aspect;          // width / height
    uniform float strength;
    uniform vec3 drops[${MAX_DROPS}]; // x, y (0-1), start time
    uniform vec2 center;           // centre of the 0 (0-1)

    void main() {
      vec2 p = vec2(uv.x * aspect, uv.y);
      vec2 disp = vec2(0.0);
      float shine = 0.0;

      for (int i = 0; i < ${MAX_DROPS}; i++) {
        vec3 d = drops[i];
        float age = time - d.z;
        if (d.z < 0.0 || age < 0.0 || age > 30.0) continue;
        vec2 c = vec2(d.x * aspect, d.y);
        vec2 dir = p - c;
        float r = length(dir);
        float front = age * 0.07;                         // ring speed (slow, close to the constant rings)
        float x = r - front;
        float env = exp(-x * x * 55.0);                   // energy sits around the moving ring
        float fade = exp(-age * 0.13) * smoothstep(0.0, 0.8, age);
        float wave = sin(x * 75.0) * env * fade;          // the ripples themselves
        vec2 n = r > 0.0001 ? dir / r : vec2(0.0);
        disp += n * wave * 0.022 * strength;
        shine += cos(x * 75.0) * env * fade;              // light on the crests
      }

      // constant rings flowing out of the 0, forever
      vec2 cdir = p - vec2(center.x * aspect, center.y);
      float cr = length(cdir);
      float phase = cr * 95.0 - time * 4.2;                // more rings, same slow outward speed
      float reach = exp(-cr * 2.2) * smoothstep(0.0, 0.04, cr) * smoothstep(0.0, 3.0, time);
      vec2 cn = cr > 0.0001 ? cdir / cr : vec2(0.0);
      disp += cn * sin(phase) * reach * 0.011 * strength;
      shine += cos(phase) * reach * 0.6;

      // slow ambient swell so the surface is never dead flat
      disp += vec2(sin(p.y * 9.0 + time * 0.7), cos(p.x * 6.0 + time * 0.55)) * 0.0022 * strength;

      vec4 col = texture2D(tex, uv + vec2(disp.x / aspect, disp.y));
      // crests brighten the letters a touch, troughs dim them
      col.rgb *= 1.0 + shine * 0.35;
      gl_FragColor = col;
    }`;

  function compile(type, code) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn('ripple: falling back to plain text', err);
    canvas.replaceWith(src);
    src.className = canvas.className + ' ready';
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const upload = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  upload();

  const U = name => gl.getUniformLocation(prog, name);
  const uTime = U('time'), uAspect = U('aspect'), uStrength = U('strength'), uDrops = U('drops'), uCenter = U('center');
  gl.uniform1i(U('tex'), 0);
  gl.uniform1f(uStrength, STRENGTH);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // ── Drops ──
  const drops = new Float32Array(MAX_DROPS * 3).fill(-1);
  let next = 0;
  function addDrop(x, y, t) {
    drops.set([x, y, t], next * 3);
    next = (next + 1) % MAX_DROPS;
  }
  const rand = (a, b) => a + Math.random() * (b - a);

  const t0 = performance.now();
  let nextDrop = 0;
  addDrop(dropUV[0], dropUV[1], 0.0);   // the opening drop: 103 settles out of it
  nextDrop = rand(...DROP_EVERY) + 1.5;

  function render(t) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uAspect, canvas.width / canvas.height);
    gl.uniform3fv(uDrops, drops);
    gl.uniform2f(uCenter, dropUV[0], dropUV[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  canvas.classList.add('ready');

  if (reduceMotion || still) {     // one calm frame, no animation
    render(30);
    return;
  }

  let visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

  (function frame(now) {
    const t = (now - t0) / 1000 * SLOWNESS;
    // (extra drops off: the constant rings from the 0 take over after the opening drop)
    if (visible) render(t);
    requestAnimationFrame(frame);
  })(t0);

  addEventListener('resize', () => { size(); drawText(); upload(); });
})();
