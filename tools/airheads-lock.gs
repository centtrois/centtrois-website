/* ─────────────────────────────────────────────
   AIRHEADS LOCK  (Google Apps Script attached to a private Google Sheet)
   The site's memory for which mats are taken. Emails still come from Formspree.

   - GET  → { statuses: { "#002": "reserved", ... } }  (site checks this on load)
   - POST mat=#002&name=…  → claims the mat. Only the first person gets it,
                             and gets back a private code for that reservation
   - GET ?do=sold&t=CODE   → marks that mat sold      (link in Troy's email)
   - GET ?do=release&t=CODE → puts that mat back up   (link in Troy's email)

   By hand: change a row's status cell to "released" or "sold".
   ───────────────────────────────────────────── */

const TAB = 'mats';

function tab_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TAB);
  if (!sh) {
    sh = ss.insertSheet(TAB);
    sh.appendRow(['when', 'mat', 'status', 'name', 'code']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// newest row per mat wins: reserved / sold block it, released frees it
function statuses_() {
  const out = {};
  tab_().getDataRange().getValues().slice(1).forEach(r => {
    const mat = String(r[1]).trim();
    const st = String(r[2]).trim().toLowerCase();
    if (!/^#\d{3}$/.test(mat)) return;
    if (st === 'reserved' || st === 'sold') out[mat] = st;
    else delete out[mat];
  });
  return out;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function page_(msg) {
  return HtmlService.createHtmlOutput(
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<div style="font:20px/1.5 -apple-system,sans-serif;text-align:center;padding:4rem 1rem;background:#0d0a09;color:#f0e6d8;min-height:100vh">' +
    msg + '</div>');
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.do && p.t) {
    const action = p.do === 'sold' ? 'sold' : p.do === 'release' ? 'released' : '';
    if (!action) return page_('unknown action');
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sh = tab_();
      const rows = sh.getDataRange().getValues();
      for (let i = rows.length - 1; i >= 1; i--) {
        if (String(rows[i][4]) === String(p.t)) {
          sh.getRange(i + 1, 3).setValue(action);
          const mat = rows[i][1];
          return page_(action === 'sold' ? `${mat} marked <b>sold</b> ✓` : `${mat} is <b>back up</b> for sale ✓`);
        }
      }
      return page_('reservation not found');
    } finally {
      lock.releaseLock();
    }
  }
  return json_({ ok: true, statuses: statuses_() });
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const mat = String(p.mat || '').trim();
  const name = String(p.name || '').trim().slice(0, 80);
  if (p._gotcha || !/^#\d{3}$/.test(mat) || !name) return json_({ ok: false, reason: 'invalid' });

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (statuses_()[mat]) return json_({ ok: false, reason: 'taken' });
    const code = Utilities.getUuid();
    tab_().appendRow([new Date(), mat, 'reserved', name, code]);
    return json_({ ok: true, code: code });
  } finally {
    lock.releaseLock();
  }
}
