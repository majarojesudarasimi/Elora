const { validatePayload, escapeHtml } = require('./_lib/validate');

// Best-effort in-memory rate limit (per serverless instance). Not a substitute
// for a shared store, but adds friction for basic abuse on a small site.
const hits = new Map();
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_HITS = 5;

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, start: now };
  if (now - entry.start > WINDOW_MS) {
    hits.set(ip, { count: 1, start: now });
    return false;
  }
  entry.count += 1;
  hits.set(ip, entry);
  // opportunistic cleanup
  if (hits.size > 500) {
    for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  }
  return entry.count > MAX_HITS;
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function sendEmail({ to, from, replyTo, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: 'missing_api_key' };
  if (!from) return { ok: false, reason: 'missing_from' };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to: [to], reply_to: replyTo, subject, text, html })
  });

  if (!res.ok) {
    let detail = '';
    try { detail = (await res.text()).slice(0, 300); } catch (_) {}
    return { ok: false, reason: 'provider_error', status: res.status, detail };
  }
  return { ok: true };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('application/json')) {
    return json(res, 415, { ok: false, error: 'Unsupported content type.' });
  }

  // Basic origin check (best-effort; same-origin requests may omit Origin)
  const origin = String(req.headers.origin || '');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (origin && host) {
    try {
      const o = new URL(origin);
      if (o.host !== host) return json(res, 403, { ok: false, error: 'Invalid request origin.' });
    } catch (_) {
      return json(res, 403, { ok: false, error: 'Invalid request origin.' });
    }
  }

  const ip = String((req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown');
  if (rateLimited(ip)) {
    return json(res, 429, { ok: false, error: 'Too many enquiries were sent from this connection. Please wait a little while and try again, or email us directly.' });
  }

  let body = req.body;
  // Vercel may parse JSON automatically; handle string/buffer defensively.
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (_) { return json(res, 400, { ok: false, error: 'Invalid request body.' }); }
  }
  if (!body || typeof body !== 'object') {
    return json(res, 400, { ok: false, error: 'Invalid request body.' });
  }

  const { data, errors, ok } = validatePayload(body);
  if (!ok) return json(res, 400, { ok: false, error: 'Please check the highlighted fields.', errors });

  // Honeypot: if filled, silently accept to avoid tipping off bots.
  if (data.website) return json(res, 200, { ok: true, spam: true });

  // Time-trap: submissions faster than 3s are likely automated.
  const elapsed = Date.now() - data.formStartedAt;
  if (data.formStartedAt && elapsed >= 0 && elapsed < 3000) {
    return json(res, 200, { ok: true, spam: true });
  }

  const to = process.env.CONTACT_TO_EMAIL || 'elora.hq25@gmail.com';
  const from = process.env.CONTACT_FROM_EMAIL || '';
  const submittedAt = new Date().toISOString().replace('T', ' ').replace('Z', ' UTC');

  const subject = `[ELORA enquiry] ${data.subject}`;
  const text = [
    'New enquiry received via the ELORA website.',
    '',
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Company/Organisation: ${data.company || '(not provided)'}`,
    `Enquiry type: ${data.enquiryType}`,
    `Subject: ${data.subject}`,
    `Submitted: ${submittedAt}`,
    '',
    'Message:',
    data.message
  ].join('\n');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.6;color:#2a0c10;max-width:680px">
      <h2 style="margin:0 0 12px;font-size:20px">New ELORA website enquiry</h2>
      <p style="margin:0 0 16px;color:#5a3a3d">A new enquiry was submitted through the ELORA website contact form.</p>
      <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;margin:0 0 18px">
        ${[
          ['Name', data.name],
          ['Email', data.email],
          ['Company/Organisation', data.company || '(not provided)'],
          ['Enquiry type', data.enquiryType],
          ['Subject', data.subject],
          ['Submitted', submittedAt]
        ].map(([k, v]) => `<tr><td style="padding:8px 10px;border:1px solid #eadfd3;font-weight:700;width:180px;vertical-align:top">${escapeHtml(k)}</td><td style="padding:8px 10px;border:1px solid #eadfd3;vertical-align:top">${escapeHtml(v)}</td></tr>`).join('')}
      </table>
      <h3 style="margin:0 0 8px;font-size:16px">Message</h3>
      <div style="padding:14px 16px;border:1px solid #eadfd3;background:#fbf7f1;white-space:pre-wrap">${escapeHtml(data.message)}</div>
      <p style="margin:16px 0 0;font-size:12px;color:#6a4a4d">Reply directly to this email to respond to ${escapeHtml(data.name)}.</p>
    </div>`;

  const result = await sendEmail({
    to,
    from,
    replyTo: data.email,
    subject,
    text,
    html
  });

  if (!result.ok) {
    console.error('Contact form delivery failed', { reason: result.reason, status: result.status, detail: result.detail });
    const msg = (result.reason === 'missing_api_key' || result.reason === 'missing_from')
      ? 'The enquiry service is not configured yet. Please email us directly at elora.hq25@gmail.com while we finish setup.'
      : 'Your enquiry could not be sent right now. Please try again in a moment or email us directly at elora.hq25@gmail.com.';
    return json(res, 503, { ok: false, error: msg });
  }

  return json(res, 200, { ok: true });
};
