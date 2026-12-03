/* ─────────────────────────────────────────────
   centtrois.ca: reserve a mat  (airheads/reserve/?n=003)
   Sends name / phone / meeting spot to RESERVE_FORM (Formspree, mats.js).
   Troy gets an email: "Bob Smith wants #002".
   ───────────────────────────────────────────── */

(() => {
  const root = document.getElementById('reserve');
  const want = parseInt(new URLSearchParams(location.search).get('n'), 10);
  const m = MATS.find(x => x.n === want);
  const local = location.protocol === 'file:';
  const matHref = m ? (local ? '../mat/index.html' : '../mat/') + '?n=' + matId(m) : '';
  let sent = false;
  const saved = {}; // keep typed values when switching language

  function render() {
    const fr = getLang() === 'fr';
    const t = (en, frs) => (fr ? frs : en);

    if (!m) {
      root.innerHTML = `<div class="notice"><strong>${t('Mat not found', 'Tapis introuvable')}</strong>
        <a class="btn" href="${local ? '../index.html' : '../'}">${t('← all mats', '← tous les tapis')}</a></div>`;
      return;
    }
    document.title = `${t('reserve', 'réserver')} ${matTitle(m)} | airheads | centtrois`;
    const st = matStatus(m);
    const photo = m.photos[0] ? '../photos/' + m.photos[0] : '';

    const card = `
      <div class="reserve-mat">
        <div class="gallery-main ${photo ? '' : 'placeholder'}">
          ${st === 'available' ? '' : `<span class="badge ${st}">${matStatusLabel(m)}</span>`}
          ${photo ? `<img src="${photo}" alt="Airheads ${matTitle(m)}">` : `<span class="ph-label">${t('photos coming soon', 'photos à venir')}</span>`}
        </div>
        <div class="reserve-mat-meta">
          <h1>${matTitle(m)}</h1>
          <p>${matSize(m)}</p>
          <p class="mat-price">${matPrice(m)}</p>
        </div>
      </div>`;

    let side;
    if (sent) {
      side = `
        <div class="reserve-done">
          <p class="eyebrow">${t('reserved', 'réservé')}</p>
          <h2>${t('Got it, thank you!', 'C’est noté, merci!')}</h2>
          <p>${t(`Troy will text you to arrange a pickup time for ${matTitle(m)}.`, `Troy vous textera pour fixer un moment de cueillette pour ${matTitle(m)}.`)}</p>
          <p class="muted">${t('Pay at pickup by Interac e-Transfer or cash.', 'Paiement à la cueillette par virement Interac ou comptant.')}</p>
          <a class="back" href="${local ? '../index.html' : '../'}">← airheads</a>
        </div>`;
    } else if (st !== 'available') {
      side = `
        <div class="reserve-done">
          <h2>${t(`${matTitle(m)} is ${matStatusLabel(m).toLowerCase()}.`, `${matTitle(m)} est ${matStatusLabel(m).toLowerCase()}.`)}</h2>
          <p class="muted">${t('Check the other mats.', 'Voyez les autres tapis.')}</p>
          <a class="back" href="${local ? '../index.html' : '../'}">← airheads</a>
        </div>`;
    } else {
      const ready = !!(RESERVE_FORM && RESERVE_LOCK);
      side = `
        <form class="reserve-form" novalidate>
          <p class="eyebrow">${t('reserve this mat', 'réserver ce tapis')}</p>
          <h2>${t('Your info', 'Vos coordonnées')}</h2>
          <label>${t('Name', 'Nom')}<input name="name" autocomplete="name" required></label>
          <label>${t('Phone', 'Téléphone')}<input name="phone" type="tel" autocomplete="tel" required></label>
          <label>${t('Meeting spot', 'Point de rencontre')}<select name="spot" required>
            <option value="">${t('Pick a spot', 'Choisir un endroit')}</option>
            <option value="Vague à Guy">Vague à Guy</option>
            <option value="Habitat 67">Habitat 67</option>
          </select></label>
          <input type="text" name="_gotcha" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">

          <ul class="reserve-terms">
            <li>${t('Troy will text you to set a pickup time.', 'Troy vous textera pour fixer un moment de cueillette.')}</li>
            <li>${t('Pay at pickup: Interac e-Transfer or cash.', 'Paiement à la cueillette : virement Interac ou comptant.')}</li>
            <li>${t('Delivery or shipping only if you cover the cost.', 'Livraison ou envoi seulement à vos frais.')}</li>
            <li>${t('Held for 48 hours after Troy texts you, then it goes back up.', 'Réservé 48 heures après le texto de Troy, puis il est remis en vente.')}</li>
          </ul>

          <button class="btn buy is-live" type="submit" ${ready ? '' : 'disabled'}>${ready ? t(`Reserve ${matTitle(m)}`, `Réserver ${matTitle(m)}`) : t('Reservations open soon', 'Réservations bientôt ouvertes')}</button>
          <p class="form-msg" role="status"></p>
        </form>`;
    }

    root.innerHTML = `
      <a class="back" href="${matHref}">← ${matTitle(m)}</a>
      <div class="mat-layout reserve-layout">${card}<div class="mat-info">${side}</div></div>`;

    const form = root.querySelector('.reserve-form');
    if (!form) return;
    // restore anything typed before a language switch
    Object.entries(saved).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
    form.addEventListener('input', e => { if (e.target.name) saved[e.target.name] = e.target.value; });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      const btn = form.querySelector('button');
      const f = form.elements;
      const phoneOk = f.phone.value.replace(/\D/g, '').length >= 10;
      if (!f.name.value.trim() || !f.spot.value || !phoneOk) {
        msg.textContent = t('Please fill in your name, a valid phone number and pick a meeting spot.', 'Veuillez entrer votre nom, un numéro de téléphone valide et choisir un point de rencontre.');
        return;
      }
      if (f._gotcha.value) return; // bot

      btn.disabled = true;
      msg.textContent = t('Reserving…', 'Réservation…');
      btn.textContent = t('Reserving…', 'Réservation…');
      const name = f.name.value.trim();
      const data = new FormData();
      data.append('wants', matTitle(m));
      data.append('name', name);
      data.append('phone', f.phone.value.trim());
      data.append('meet at', f.spot.value);
      data.append('_subject', `${name} wants ${matTitle(m)}`);
      try {
        // 1. claim the mat (only the first person gets it)
        const claim = await fetch(RESERVE_LOCK, { method: 'POST', body: new URLSearchParams({ mat: matTitle(m), name }) }).then(r => r.json());
        if (!claim.ok && claim.reason === 'taken') {
          setMatsLive({ ...MATS_LIVE, [matTitle(m)]: 'reserved' });
          render();
          const note = root.querySelector('.reserve-done .muted');
          if (note) note.textContent = t('Someone just beat you to it. Check the other mats.', 'Quelqu’un vient de le réserver. Voyez les autres tapis.');
          return;
        }
        if (!claim.ok) throw new Error(claim.reason);
        // one-tap links for Troy's email
        if (claim.code) {
          data.append('✓ mark sold', `${RESERVE_LOCK}?do=sold&t=${claim.code}`);
          data.append('↺ put back up', `${RESERVE_LOCK}?do=release&t=${claim.code}`);
        }
        // 2. email Troy (sent in the background, no waiting)
        fetch(RESERVE_FORM, { method: 'POST', body: data, headers: { Accept: 'application/json' }, keepalive: true });
        sent = true;
        setMatsLive({ ...MATS_LIVE, [matTitle(m)]: 'reserved' });
        render();
      } catch {
        btn.disabled = false;
        msg.textContent = t('Something went wrong. Try again in a minute.', 'Une erreur s’est produite. Réessayez dans une minute.');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', render);
  document.addEventListener('langchange', render);
  document.addEventListener('matslive', () => { if (!sent) render(); });
})();
