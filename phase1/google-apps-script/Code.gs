/**
 * Sourcing HUB Lead Capture API — Google Apps Script
 * Deploy as Web App: Execute as Me; access Anyone.
 * Creates/uses a sheet named Leads. Never store secrets in this project.
 */
const CONFIG = {
  SHEET_NAME: 'Leads',
  HEADERS: ['Lead ID','Submitted At','Name','Company','Email','Phone','Country','Service Category','Product / Requirement','Quantity','Target Date','Details','Source','Status','Priority','Owner Notes']
};

function doGet() {
  return json_({ ok: true, service: 'Sourcing HUB Lead API', version: '1.0', message: 'POST a lead payload to submit.' });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const p = JSON.parse(raw);
    // Basic honeypot. Website should send an empty "website" field.
    if (String(p.website || '').trim()) return json_({ ok: true });
    const name = clean_(p.name, 100);
    const email = clean_(p.email, 160);
    const phone = clean_(p.phone, 40);
    const company = clean_(p.company, 160);
    const details = clean_(p.details, 4000);
    if (!name || (!email && !phone)) return json_({ ok: false, error: 'Name and either email or phone are required.' });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json_({ ok: false, error: 'Please provide a valid email address.' });
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getSheet_();
      const id = 'SH-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Math.floor(1000 + Math.random()*9000);
      const row = [
        id, new Date(), name, company, email, phone,
        clean_(p.country, 80), clean_(p.category, 120), clean_(p.product, 250),
        clean_(p.quantity, 80), clean_(p.targetDate, 40), details,
        clean_(p.source || 'Website', 80), 'New', 'Unreviewed', ''
      ];
      sheet.appendRow(row);
      return json_({ ok: true, leadId: id, message: 'Your inquiry has been received.' });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: 'Unable to process this inquiry. Please try again later.' });
  }
}

function getSheet_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SPREADSHEET_ID');
  let ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create('Sourcing HUB — Lead Database');
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(CONFIG.HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,CONFIG.HEADERS.length).setFontWeight('bold');
  }
  return sh;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
