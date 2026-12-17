/**
 * ============================================================================
 * Slovo (Слово) — Transactional Verification Mailer
 * Supports Zoho Mail REST API (OAuth 2.0 — Forever Free compatible)
 * AND Zoho ZeptoMail REST API (zero external dependencies, native fetch).
 * Sends from alert@sarojparajuli.com.np
 * ============================================================================
 */

const DEFAULT_FROM_EMAIL = 'alert@sarojparajuli.com.np';
const DEFAULT_FROM_NAME = 'Slovo Serbian · Saroj Parajuli';
const VALID_ZOHO_REGIONS = new Set([
  'com',
  'in',
  'eu',
  'com.au',
  'jp',
  'ca',
  'sa',
  'uk',
]);

let cachedZohoToken = {
  accessToken: null,
  expiresAt: 0,
};
let cachedZohoAccountId = null;

function getZohoRegion() {
  const raw = String(process.env.ZOHO_REGION || 'com')
    .trim()
    .toLowerCase();
  return VALID_ZOHO_REGIONS.has(raw) ? raw : 'com';
}

export function getFromEmail() {
  return String(process.env.ZOHO_FROM_EMAIL || DEFAULT_FROM_EMAIL).trim();
}

function getFromName() {
  return String(process.env.ZOHO_FROM_NAME || DEFAULT_FROM_NAME).trim();
}

export function getActiveMailProvider() {
  if (
    process.env.ZEPTOMAIL_API_KEY &&
    process.env.ZEPTOMAIL_API_KEY.trim().length > 10
  ) {
    return 'zeptomail';
  }
  if (
    process.env.ZOHO_CLIENT_ID &&
    process.env.ZOHO_CLIENT_SECRET &&
    process.env.ZOHO_REFRESH_TOKEN
  ) {
    return 'zoho_rest';
  }
  if (
    process.env.VERCEL_ENV !== 'production' &&
    process.env.NODE_ENV !== 'production' &&
    process.env.SLOVO_DEV_EMAIL_LOG === '1'
  ) {
    return 'dev_console';
  }
  return null;
}

export function isMailerConfigured() {
  return getActiveMailProvider() !== null;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildVerificationEmail({
  displayName,
  code,
  purpose,
  expiresMinutes = 10,
}) {
  const safeName = escapeHtml(displayName || 'Learner');
  const safeCode = escapeHtml(code);
  const isReset = purpose === 'reset';

  const subject = isReset
    ? `${code} is your Slovo Serbian password reset code`
    : `${code} is your Slovo Serbian verification code`;

  const heading = isReset
    ? 'Reset your Slovo Serbian password'
    : 'Verify your email for Slovo Serbian';

  const intro = isReset
    ? `Hi ${safeName}, use the 6-digit code below to set a new password for your Slovo Serbian account on serbian.sarojparajuli.com.np.`
    : `Hi ${safeName}, welcome to Slovo (Слово) Serbian A0–C1 on serbian.sarojparajuli.com.np! Enter the 6-digit code below to verify your email and sync your Serbian progress across devices.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f5f5f5;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;margin:0 auto;background-color:#0d0d0d;border:1px solid #1f1f1f;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #1f1f1f;background-color:#050505;">
        <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#10b981;font-weight:700;">SLOVO SERBIAN &middot; SERBIAN.SAROJPARAJULI.COM.NP</div>
        <h1 style="margin:8px 0 0;font-size:20px;line-height:1.3;color:#ffffff;font-weight:700;">${heading}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#d4d4d4;">${intro}</p>
        <div style="margin:20px 0;padding:18px 20px;background-color:#000000;border:1px solid #10b981;border-radius:12px;text-align:center;">
          <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8a8a;margin-bottom:6px;">Verification Code</div>
          <div style="font-family:'JetBrains Mono',Consolas,Monaco,monospace;font-size:32px;letter-spacing:0.28em;font-weight:700;color:#10b981;padding-left:0.28em;">${safeCode}</div>
        </div>
        <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8a8a8a;">
          This code expires in <strong style="color:#f5f5f5;">${expiresMinutes} minutes</strong> and can only be used once. If you did not request this code, you can safely ignore this email.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;border-top:1px solid #1f1f1f;background-color:#050505;font-size:11px;color:#737373;">
        Sent from ${escapeHtml(getFromEmail())} &middot; Listen. Speak. Type in both scripts.
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${heading}\n\n${isReset ? 'Use' : 'Enter'} this 6-digit verification code: ${code}\n\nExpires in ${expiresMinutes} minutes. If you did not request this, ignore this email.\n— Slovo Serbian (serbian.sarojparajuli.com.np)`;

  return { subject, html, text };
}

async function getZohoAccessToken(region) {
  const now = Date.now();
  if (
    cachedZohoToken.accessToken &&
    cachedZohoToken.expiresAt > now + 60_000
  ) {
    return cachedZohoToken.accessToken;
  }

  const params = new URLSearchParams({
    refresh_token: process.env.ZOHO_REFRESH_TOKEN.trim(),
    client_id: process.env.ZOHO_CLIENT_ID.trim(),
    client_secret: process.env.ZOHO_CLIENT_SECRET.trim(),
    grant_type: 'refresh_token',
  });

  const resp = await fetch(`https://accounts.zoho.${region}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok || !payload.access_token) {
    throw new Error(
      `Zoho OAuth token refresh failed (${resp.status}): ${payload.error || 'unknown error'}`
    );
  }

  const expiresInSec = Number(payload.expires_in || 3600);
  cachedZohoToken = {
    accessToken: payload.access_token,
    expiresAt: now + Math.max(300, expiresInSec - 300) * 1000,
  };
  return cachedZohoToken.accessToken;
}

async function resolveZohoAccountId(region, accessToken, fromEmail) {
  if (process.env.ZOHO_ACCOUNT_ID && process.env.ZOHO_ACCOUNT_ID.trim()) {
    return process.env.ZOHO_ACCOUNT_ID.trim();
  }
  if (cachedZohoAccountId) {
    return cachedZohoAccountId;
  }

  const resp = await fetch(`https://mail.zoho.${region}/api/accounts`, {
    method: 'GET',
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      Accept: 'application/json',
    },
  });

  const payload = await resp.json().catch(() => ({}));
  const accounts = Array.isArray(payload.data) ? payload.data : [];
  if (!resp.ok || accounts.length === 0) {
    throw new Error(
      `Unable to resolve Zoho Mail accountId (${resp.status}). Set ZOHO_ACCOUNT_ID explicitly.`
    );
  }

  const lowerFrom = fromEmail.toLowerCase();
  const matched =
    accounts.find((acc) => {
      if (String(acc.primaryEmailAddress || '').toLowerCase() === lowerFrom)
        return true;
      if (String(acc.mailboxAddress || '').toLowerCase() === lowerFrom)
        return true;
      const sendDetails = Array.isArray(acc.sendMailDetails)
        ? acc.sendMailDetails
        : [];
      return sendDetails.some(
        (d) => String(d.fromAddress || '').toLowerCase() === lowerFrom
      );
    }) || accounts[0];

  cachedZohoAccountId = String(matched.accountId);
  return cachedZohoAccountId;
}

async function sendViaZohoRest({ toEmail, subject, html }) {
  const region = getZohoRegion();
  const fromEmail = getFromEmail();
  const accessToken = await getZohoAccessToken(region);
  const accountId = await resolveZohoAccountId(region, accessToken, fromEmail);

  const resp = await fetch(
    `https://mail.zoho.${region}/api/accounts/${encodeURIComponent(accountId)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        fromAddress: fromEmail,
        toAddress: toEmail,
        subject,
        content: html,
        mailFormat: 'html',
      }),
    }
  );

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok || (payload.status && Number(payload.status.code) >= 400)) {
    const errMsg =
      (payload.data && payload.data.moreInfo) ||
      (payload.status && payload.status.description) ||
      `HTTP ${resp.status}`;
    if (resp.status === 401 || resp.status === 403) {
      cachedZohoToken = { accessToken: null, expiresAt: 0 };
    }
    throw new Error(`Zoho Mail API send error: ${errMsg}`);
  }

  return { provider: 'zoho_rest', from: fromEmail };
}

async function sendViaZeptoMail({ toEmail, displayName, subject, html, text }) {
  const region = getZohoRegion();
  const fromEmail = getFromEmail();
  const fromName = getFromName();
  const rawKey = process.env.ZEPTOMAIL_API_KEY.trim();
  const authHeader = rawKey.toLowerCase().startsWith('zoho-enczapikey ')
    ? rawKey
    : `Zoho-enczapikey ${rawKey}`;

  const resp = await fetch(`https://api.zeptomail.${region}/v1.1/email`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      from: { address: fromEmail, name: fromName },
      to: [
        { email_address: { address: toEmail, name: displayName || 'Learner' } },
      ],
      subject,
      htmlbody: html,
      textbody: text,
    }),
  });

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg =
      (payload.error && payload.error.message) ||
      payload.message ||
      `HTTP ${resp.status}`;
    throw new Error(`ZeptoMail send error: ${errMsg}`);
  }

  return { provider: 'zeptomail', from: fromEmail };
}

export async function sendVerificationCodeEmail({
  toEmail,
  displayName,
  code,
  purpose = 'signup',
  expiresMinutes = 10,
}) {
  const provider = getActiveMailProvider();
  if (!provider) {
    const err = new Error('Email verification service is not configured yet.');
    err.code = 'MAILER_NOT_CONFIGURED';
    throw err;
  }

  const emailContent = buildVerificationEmail({
    displayName,
    code,
    purpose,
    expiresMinutes,
  });

  if (provider === 'dev_console') {
    console.log(
      `[Slovo DEV EMAIL] from=${getFromEmail()} to=${toEmail} purpose=${purpose} code=${code}`
    );
    return { provider: 'dev_console', from: getFromEmail() };
  }

  if (provider === 'zeptomail') {
    return sendViaZeptoMail({
      toEmail,
      displayName,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });
  }

  return sendViaZohoRest({
    toEmail,
    subject: emailContent.subject,
    html: emailContent.html,
  });
}
