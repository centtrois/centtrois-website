/* ─────────────────────────────────────────────
   centtrois.ca: AIRHEADS MATS (the one list you edit)

   ADD A NEW MAT: copy a block, give it the next number, put it anywhere.
   The site sorts newest (highest number) first automatically.

   STATUS:  'available'  → "reserve this mat" button
            'reserved'   → someone's holding it, button turns off
            'sold'       → SOLD badge, button turns off (stays on the site)

   PHOTOS: put them in  airheads/photos/  and list the file names.
           The first photo is the cover.
   ───────────────────────────────────────────── */

const MATS = [
  {
    n: 3,
    size: 'regular',          // 'regular' (42" × 20") or 'xl' (45" × 22")
    price: 224,               // CAD
    status: 'sold',      // 'available' | 'reserved' | 'sold'
    photos: [],               // e.g. ['003-1.jpg', '003-2.jpg']
    desc: { en: '', fr: '' }, // optional: a line about this one's art
  },
  {
    n: 2,
    size: 'regular',
    price: 224,
    status: 'sold',
    photos: [],
    desc: { en: '', fr: '' },
  },
  {
    n: 1,
    size: 'regular',
    price: 224,
    status: 'sold',
    photos: [],
    desc: { en: '', fr: '' },
  },
];

/* RESERVATIONS: your Formspree form link (looks like https://formspree.io/f/abcdwxyz).
   Each reservation lands in your email: "Bob Smith wants #002".
   Until it's filled in, the reserve form shows but can't be sent. */
const RESERVE_FORM = 'https://formspree.io/f/xvkaeyej';

/* LOCK: the Google Sheet script link (tools/airheads-lock.gs) that blocks a mat
   the moment someone reserves it. Looks like https://script.google.com/macros/s/XXXX/exec */
const RESERVE_LOCK = 'https://script.google.com/macros/s/AKfycbywgdVxKc7GmZ8TRl_l6S7r-xOWiC3dg3IdF_hLLVgDQVQGPlG-_DGiwYJzXWsRJQJpZQ/exec';

/* ── Helpers (no need to edit below) ── */
const MAT_SIZES = {
  regular: { en: 'Regular · 42" × 20"', fr: 'Régulier · 42 po × 20 po' },
  xl:      { en: 'XL · 45" × 22"',      fr: 'XL · 45 po × 22 po' },
};
const MAT_STATUS = {
  available: { en: 'Available', fr: 'Disponible' },
  reserved:  { en: 'Reserved',  fr: 'Réservé' },
  sold:      { en: 'Sold',      fr: 'Vendu' },
};
const matsNewestFirst = () => [...MATS].sort((a, b) => b.n - a.n);
const matTitle = m => '#' + String(m.n).padStart(3, '0');
const matId = m => String(m.n).padStart(3, '0');
// live status from the lock sheet (reserved / sold) wins over 'available' here
const MATS_LIVE = {};
const matStatus = m => {
  if (m.status === 'sold') return 'sold';
  const live = MATS_LIVE[matTitle(m)];
  if (live === 'sold' || live === 'reserved') return live;
  return MAT_STATUS[m.status] ? m.status : 'available';
};
// remember the last answer in this browser so pages show it instantly next time
const MATS_LIVE_KEY = 'centtrois-mats-live';
function setMatsLive(statuses) {
  Object.keys(MATS_LIVE).forEach(k => delete MATS_LIVE[k]);
  Object.assign(MATS_LIVE, statuses || {});
  try { localStorage.setItem(MATS_LIVE_KEY, JSON.stringify(MATS_LIVE)); } catch (e) {}
  document.dispatchEvent(new CustomEvent('matslive'));
}
try { Object.assign(MATS_LIVE, JSON.parse(localStorage.getItem(MATS_LIVE_KEY)) || {}); } catch (e) {}
async function loadMatsLive() {
  if (!RESERVE_LOCK) return;
  try {
    const res = await fetch(RESERVE_LOCK, { cache: 'no-store' });
    const data = await res.json();
    setMatsLive(data.statuses);
  } catch (e) { /* offline: fall back to last known / mats.js */ }
}
loadMatsLive();
const matStatusLabel = m => MAT_STATUS[matStatus(m)][getLang() === 'fr' ? 'fr' : 'en'];
const matSize = m => (MAT_SIZES[m.size] || MAT_SIZES.regular)[getLang() === 'fr' ? 'fr' : 'en'];
function matPrice(m) {
  const fr = getLang() === 'fr';
  const num = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(m.price);
  return num + ' CAD';
}
