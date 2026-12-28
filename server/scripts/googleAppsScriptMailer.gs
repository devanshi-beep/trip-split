/**
 * Trip Split — 100% Free Password-Reset Email Relay (Google Apps Script)
 *
 * Host this inside https://script.google.com under your free Gmail account.
 * Works on Render Free Tier (HTTPS port 443) and delivers real HTML emails to ANY
 * registered user without needing a paid plan, credit card, or custom domain.
 *
 * Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 */

// Change this string to a random secret and set the EXACT SAME value as EMAIL_WEBHOOK_SECRET on Render
var WEBHOOK_SECRET = 'REPLACE_WITH_YOUR_RANDOM_SECRET';

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    if (WEBHOOK_SECRET && WEBHOOK_SECRET !== 'REPLACE_WITH_YOUR_RANDOM_SECRET') {
      if (data.secret !== WEBHOOK_SECRET) {
        return jsonResponse({ status: 'error', ok: false, message: 'Unauthorized webhook secret' });
      }
    }

    if (!data.to || !data.subject || (!data.html && !data.text)) {
      return jsonResponse({ status: 'error', ok: false, message: 'Missing email payload fields' });
    }

    MailApp.sendEmail({
      to: String(data.to).trim(),
      subject: String(data.subject),
      body: String(data.text || ''),
      htmlBody: String(data.html || ''),
      name: String(data.fromName || 'Trip Split'),
    });

    return jsonResponse({ status: 'success', ok: true });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      ok: false,
      message: err && err.message ? err.message : String(err),
    });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
