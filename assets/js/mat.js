/* ─────────────────────────────────────────────
   centtrois.ca: single Airheads mat page  (airheads/mat/?n=003)
   Everything comes from mats.js.
   ───────────────────────────────────────────── */

(() => {
  const root = document.getElementById('mat');
  const params = new URLSearchParams(location.search);
  const want = parseInt(params.get('n'), 10);
  const list = matsNewestFirst();
  const idx = list.findIndex(m => m.n === want);
  const local = location.protocol === 'file:';
  const link = n => (local ? 'index.html' : './') + '?n=' + String(n).padStart(3, '0');

  function render() {
    const fr = getLang() === 'fr';
    const t = (en, frs) => (fr ? frs : en);

    if (idx === -1) {
      root.innerHTML = `<div class="notice"><strong>${t('Mat not found', 'Tapis introuvable')}</strong>
        <a class="btn" href="${local ? '../index.html' : '../'}">${t('← all mats', '← tous les tapis')}</a></div>`;
      return;
    }
    const m = list[idx];
    document.title = `${matTitle(m)} | airheads | centtrois`;
    const photos = m.photos.map(p => '../photos/' + p);
    const size = matSize(m);
    const desc = m.desc && (fr ? m.desc.fr : m.desc.en);

    // reserve button: available → reserve page; reserved / sold → off
    const st = matStatus(m);
    let buy;
    if (st === 'available') {
      const href = (local ? '../reserve/index.html' : '../reserve/') + '?n=' + matId(m);
      buy = `<a class="btn buy is-live" href="${href}">${t('Reserve this mat', 'Réserver ce tapis')}</a>
        <p class="pay-note">${t('e-Transfer or cash', 'Virement Interac ou comptant')}</p>`;
    } else {
      buy = `<button class="btn buy" disabled>${matStatusLabel(m)}</button>`;
    }

    const newer = list[idx - 1], older = list[idx + 1];

    root.innerHTML = `
      <a class="back" href="${local ? '../index.html' : '../'}">← airheads</a>
      <div class="mat-layout">
        <div class="gallery">
          <div class="gallery-main ${photos.length ? '' : 'placeholder'}">
            ${st === 'available' ? '' : `<span class="badge ${st}">${matStatusLabel(m)}</span>`}
            ${photos.length ? `<img src="${photos[0]}" alt="Airheads ${matTitle(m)}">` : `<span class="ph-label">${t('photos coming soon', 'photos à venir')}</span>`}
          </div>
          ${photos.length > 1 ? `<div class="thumbs">${photos.map((p, i) => `<button class="thumb${i ? '' : ' on'}" data-src="${p}"><img src="${p}" alt=""></button>`).join('')}</div>` : ''}
        </div>

        <div class="mat-info">
          <p class="eyebrow">airheads</p>
          <h1>${matTitle(m)}</h1>
          <p class="mat-price${st === 'sold' ? ' is-sold' : ''}">${matPrice(m)}</p>
          ${desc ? `<p class="mat-desc"></p>` : ''}
          ${buy}
          <ul class="specs">
            <li><span>${t('Size', 'Taille')}</span>${size} · ~5" ${t('thick inflated', 'd’épaisseur gonflé')}</li>
            <li><span>${t('Build', 'Fabrication')}</span>${t('Hand-made, heat-welded TPU-coated nylon ripstop. No sewing.', 'Fait main, nylon ripstop enduit de TPU soudé à chaud. Aucune couture.')}</li>
            <li><span>${t('Inside', 'Intérieur')}</span>${t('Welded I-beam chambers', 'Chambres en I soudées')}</li>
            <li><span>${t('Valve', 'Valve')}</span>${t('Mini-Boston: screw to inflate, twist to bleed, remove to deflate', 'Mini-Boston : visser pour gonfler, tourner pour purger, retirer pour dégonfler')}</li>
            <li><span>${t('Art', 'Art')}</span>${t('Hand-painted, 1-of-1. You get what you get.', 'Peint à la main, pièce unique. Vous prenez ce qu’il y a.')}</li>
          </ul>
          <p class="mat-note">${t('Salt, sun and surfing will wear the art over time. That’s the point: it tells its own story.', 'Le sel, le soleil et le surf useront l’art avec le temps. C’est voulu : il raconte sa propre histoire.')}</p>
        </div>
      </div>

      <nav class="mat-nav">
        ${newer ? `<a href="${link(newer.n)}">← ${matTitle(newer)} <span>${t('newer', 'plus récent')}</span></a>` : '<span></span>'}
        ${older ? `<a href="${link(older.n)}"><span>${t('older', 'plus ancien')}</span> ${matTitle(older)} →</a>` : '<span></span>'}
      </nav>`;

    if (desc) root.querySelector('.mat-desc').textContent = desc;

    // thumbnails swap the big photo
    root.querySelectorAll('.thumb').forEach(b => b.addEventListener('click', () => {
      root.querySelector('.gallery-main img').src = b.dataset.src;
      root.querySelectorAll('.thumb').forEach(x => x.classList.toggle('on', x === b));
    }));
  }

  document.addEventListener('DOMContentLoaded', render);
  document.addEventListener('langchange', render);
  document.addEventListener('matslive', render);
})();
