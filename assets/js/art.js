/* ─────────────────────────────────────────────
   centtrois.ca: Art gallery
   Three sections: art, threads, odd creations.
   ADD A PIECE: copy a block inside the right section, change it, save.
   Photos go in /art/photos/ and you put the file name in  photo.
   ───────────────────────────────────────────── */

const ART = {
  art: [
    { title: 'Untitled 01', desc: { en: 'Placeholder piece.', fr: 'Œuvre exemple.' }, year: '', photo: '' },
    { title: 'Untitled 02', desc: { en: 'Placeholder piece.', fr: 'Œuvre exemple.' }, year: '', photo: '' },
    { title: 'Untitled 03', desc: { en: 'Placeholder piece.', fr: 'Œuvre exemple.' }, year: '', photo: '' },
  ],
  threads: [
    { title: 'Piece 01', desc: { en: 'Placeholder: sewn piece.', fr: 'Exemple : pièce cousue.' }, year: '', photo: '' },
    { title: 'Piece 02', desc: { en: 'Placeholder: sewn piece.', fr: 'Exemple : pièce cousue.' }, year: '', photo: '' },
  ],
  odd: [
    { title: 'Salt box', desc: { en: 'Placeholder: the story behind the salt box.', fr: 'Exemple : l’histoire de la boîte à sel.' }, year: '', photo: '' },
  ],
};

(() => {
  const lightbox = document.getElementById('lightbox');
  const lbImg = lightbox.querySelector('img');
  const lbCap = lightbox.querySelector('figcaption');

  function renderSection(key) {
    const wrap = document.querySelector(`[data-gallery="${key}"]`);
    wrap.innerHTML = '';
    ART[key].forEach(p => {
      const card = document.createElement('article');
      card.className = 'card';
      card.innerHTML = `
        <div class="media ${p.photo ? '' : 'placeholder'}">${p.photo ? '<img loading="lazy" alt="">' : ''}</div>
        <div class="body"><h3></h3><p class="desc"></p><p class="year"></p></div>`;
      card.querySelector('h3').textContent = p.title;
      card.querySelector('.desc').textContent = t(p.desc);
      card.querySelector('.year').textContent = p.year || '';
      if (p.photo) {
        const img = card.querySelector('img');
        img.src = 'photos/' + p.photo;
        img.alt = p.title;
        card.dataset.zoom = '';
        card.addEventListener('click', () => {
          lbImg.src = img.src;
          lbImg.alt = p.title;
          lbCap.textContent = p.title + (p.year ? ` · ${p.year}` : '');
          lightbox.classList.add('open');
        });
      }
      wrap.append(card);
    });
  }

  function renderAll() { Object.keys(ART).forEach(renderSection); }

  // Tabs
  function showTab(key) {
    document.querySelectorAll('.tab').forEach(tb => tb.setAttribute('aria-selected', tb.dataset.tab === key));
    document.querySelectorAll('.art-section').forEach(s => { s.hidden = s.id !== key; });
    history.replaceState(null, '', '#' + key);
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    document.querySelectorAll('.tab').forEach(tb => tb.addEventListener('click', () => showTab(tb.dataset.tab)));
    const start = location.hash.slice(1);
    showTab(ART[start] ? start : 'art');

    const close = () => lightbox.classList.remove('open');
    lightbox.addEventListener('click', e => { if (e.target === lightbox || e.target.closest('.close')) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  });
  document.addEventListener('langchange', renderAll);
})();
