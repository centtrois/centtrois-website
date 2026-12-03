/* ─────────────────────────────────────────────
   centtrois.ca: Airheads grid
   Mats come from mats.js (edit them there). Newest first.
   Each card links to that mat's own page.
   ───────────────────────────────────────────── */

(() => {
  const grid = document.getElementById('mat-grid');

  function render() {
    grid.innerHTML = '';
    matsNewestFirst().forEach(m => {
      const card = document.createElement('a');
      const st = matStatus(m);
      card.className = 'card mat-card is-' + st;
      card.href = 'mat/?n=' + matId(m);
      const cover = m.photos[0];
      card.innerHTML = `
        <div class="media ${cover ? '' : 'placeholder'}">
          ${st === 'available' ? '' : `<span class="badge ${st}">${matStatusLabel(m)}</span>`}
          ${cover ? '<img loading="lazy" alt="">' : ''}
        </div>
        <div class="body">
          <h3></h3>
          <div class="meta"><span class="size"></span><span class="price"></span></div>
        </div>`;
      if (cover) {
        const img = card.querySelector('img');
        img.src = 'photos/' + cover;
        img.alt = 'Airheads ' + matTitle(m);
      }
      card.querySelector('h3').textContent = matTitle(m);
      card.querySelector('.size').textContent = matSize(m);
      const pr = card.querySelector('.price');
      pr.textContent = matPrice(m);
      pr.classList.toggle('is-sold', st === 'sold');
      grid.append(card);
    });
  }

  // file:// preview: folder links need index.html
  function fixLinks() {
    if (location.protocol !== 'file:') return;
    grid.querySelectorAll('a.mat-card').forEach(a => { a.href = a.getAttribute('href').replace('mat/?', 'mat/index.html?'); });
  }

  document.addEventListener('DOMContentLoaded', () => { render(); fixLinks(); });
  document.addEventListener('langchange', () => { render(); fixLinks(); });
  document.addEventListener('matslive', () => { render(); fixLinks(); });
})();
