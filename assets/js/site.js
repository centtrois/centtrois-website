/* ─────────────────────────────────────────────
   centtrois.ca: shared behaviour
   - EN/FR toggle (remembers your choice)
   - Fixes folder links when previewing from your Mac
   ───────────────────────────────────────────── */

const LANG_KEY = 'centtrois-lang';

// debug: add #still to the URL to skip intro animations (for checking the finished look)
if (location.hash === '#still') document.documentElement.classList.add('still');

function getLang() {
  return localStorage.getItem(LANG_KEY) || 'en';
}

// Any element with data-en / data-fr gets its text swapped.
// Use data-en-html / data-fr-html if the text needs links or <br>.
function applyLang(lang) {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-en]').forEach(el => {
    el.textContent = el.dataset[lang] ?? el.dataset.en;
  });
  document.querySelectorAll('[data-en-html]').forEach(el => {
    el.innerHTML = lang === 'fr' ? (el.dataset.frHtml ?? el.dataset.enHtml) : el.dataset.enHtml;
  });
  document.querySelectorAll('[data-en-title]').forEach(el => {
    document.title = lang === 'fr' ? el.dataset.frTitle : el.dataset.enTitle;
  });
  const btn = document.querySelector('.lang-toggle');
  if (btn) btn.textContent = lang === 'en' ? 'FR' : 'EN';
  document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
}

// Pick EN or FR from an object like { en: '...', fr: '...' } or a plain string
function t(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[getLang()] ?? value.en ?? '';
}

document.addEventListener('DOMContentLoaded', () => {
  // When opened straight from disk (file://), folder links like "videos/"
  // don't load index.html automatically, so add it.
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href');
      if (!/^[a-z]+:/i.test(href) && !href.startsWith('#') && href.endsWith('/')) {
        a.setAttribute('href', href + 'index.html');
      }
    });
  }

  const btn = document.querySelector('.lang-toggle');
  if (btn) {
    btn.addEventListener('click', () => {
      const next = getLang() === 'en' ? 'fr' : 'en';
      localStorage.setItem(LANG_KEY, next);
      applyLang(next);
    });
  }

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();

  applyLang(getLang());
});
