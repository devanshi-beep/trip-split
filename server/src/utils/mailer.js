import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

let customMailSenderForTesting = null;
let customSmtpTransporterFactory = null;

export function setMailSenderForTesting(fn) {
  customMailSenderForTesting = typeof fn === 'function' ? fn : null;
}

export function setSmtpTransporterFactoryForTesting(fn) {
  customSmtpTransporterFactory = typeof fn === 'function' ? fn : null;
}

function readEnvStr(key, fallback = '') {
  if (process.env[key] !== undefined) {
    return String(process.env[key]).trim();
  }
  return String(env[key] ?? fallback).trim();
}

function normalizeSmtpPassword(host, rawPass) {
  const trimmed = String(rawPass || '').trim();
  // Gmail App Passwords are often copied as "xxxx xxxx xxxx xxxx" (16 letters + spaces)
  if (/gmail/i.test(host) && /^[a-z0-9]{4}(?:\s+[a-z0-9]{4}){3}$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  return trimmed;
}

export function resolveMailConfig() {
  const smtpHost = readEnvStr('SMTP_HOST');
  const rawPort = process.env.SMTP_PORT !== undefined ? process.env.SMTP_PORT : env.SMTP_PORT;
  const smtpPort = Number(rawPort) || 587;
  const smtpSecureRaw = readEnvStr('SMTP_SECURE').toLowerCase();
  const smtpSecure =
    smtpSecureRaw === 'true' ? true : smtpSecureRaw === 'false' ? false : smtpPort === 465;

  const smtpUser = readEnvStr('SMTP_USER');
  const smtpPass = normalizeSmtpPassword(smtpHost, readEnvStr('SMTP_PASS'));
  const smtpFrom = readEnvStr('SMTP_FROM');
  const emailFromName = readEnvStr('EMAIL_FROM_NAME', 'Trip Split') || 'Trip Split';

  const resendApiKey = readEnvStr('RESEND_API_KEY');
  const emailWebhookUrl = readEnvStr('EMAIL_WEBHOOK_URL');
  const emailWebhookSecret = readEnvStr('EMAIL_WEBHOOK_SECRET');
  const emailFrom = readEnvStr('EMAIL_FROM');

  return {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    emailFromName,
    resendApiKey,
    emailWebhookUrl,
    emailWebhookSecret,
    emailFrom,
  };
}

function isSmtpConfigured(cfg = resolveMailConfig()) {
  return Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPass);
}

function isDevServerTerminalFallbackAllowed() {
  return (process.env.NODE_ENV || env.NODE_ENV) === 'development';
}

export function isPasswordResetEmailConfigured() {
  const cfg = resolveMailConfig();
  return Boolean(
    customMailSenderForTesting ||
      isSmtpConfigured(cfg) ||
      cfg.resendApiKey ||
      cfg.emailWebhookUrl ||
      isDevServerTerminalFallbackAllowed()
  );
}

function formatFromAddress(cfg) {
  const rawAddress = cfg.smtpFrom || cfg.emailFrom || cfg.smtpUser;
  if (!rawAddress) return 'Trip Split <no-reply@tripsplit.app>';
  if (rawAddress.includes('<') && rawAddress.includes('>')) {
    return rawAddress;
  }
  const safeName = cfg.emailFromName.replace(/[<>"]/g, '').trim() || 'Trip Split';
  return `${safeName} <${rawAddress}>`;
}

function escapeHtml(raw = '') {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPasswordResetEmailContent({
  name,
  resetUrl,
  expiresMinutes = 30,
}) {
  const subject = 'Reset Your Trip Split Password';
  const greetingName = String(name || '').trim();
  const safeName = escapeHtml(greetingName || 'Traveler');
  const safeResetUrl = escapeHtml(resetUrl);

  const text = [
    `Hello${greetingName ? ` ${greetingName}` : ''},`,
    '',
    'We received a request to reset your Trip Split account password.',
    '',
    'Click the link below to create a new password:',
    resetUrl,
    '',
    `This link will expire in ${expiresMinutes} minutes.`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
    '',
    'Regards,',
    'Trip Split Team',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b1320;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f7fc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b1320;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#131f33;border:1px solid rgba(147,197,253,0.22);border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:26px 28px 18px;border-bottom:1px solid rgba(147,197,253,0.14);background-color:#0f192b;">
              <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">
                Trip Split
              </div>
              <div style="font-size:12px;color:#7c95b6;margin-top:3px;">
                Group Travel Expense &amp; UPI Settlement Ledger
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#ffffff;">
                Reset Your Password
              </h1>
              <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#d6e3f5;">
                Hello${greetingName ? ` ${safeName}` : ''},
              </p>
              <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#d6e3f5;">
                We received a request to reset your Trip Split account password. Click the button below to create a new password.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                <tr>
                  <td align="center" style="border-radius:9999px;background-color:#f08a55;">
                    <a href="${safeResetUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.03em;">
                      RESET PASSWORD
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#f4c16d;font-weight:600;">
                This link will expire in ${expiresMinutes} minutes and can only be used once.
              </p>
              <p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#9cb3d1;">
                If you did not request a password reset, you can safely ignore this email. Your existing password remains unchanged.
              </p>
              <p style="margin:18px 0 6px;font-size:12px;color:#7c95b6;">
                Or paste this link into your browser:
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;color:#7dd3fc;">
                <a href="${safeResetUrl}" target="_blank" rel="noopener noreferrer" style="color:#7dd3fc;text-decoration:underline;">${safeResetUrl}</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid rgba(147,197,253,0.12);background-color:#0f192b;font-size:13px;color:#9cb3d1;">
              Regards,<br />
              <strong style="color:#ffffff;">Trip Split Team</strong>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

function createSmtpTransport(cfg) {
  if (customSmtpTransporterFactory) {
    return customSmtpTransporterFactory(cfg);
  }
  return nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth: {
      user: cfg.smtpUser,
      pass: cfg.smtpPass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

export async function verifyEmailTransport() {
  const cfg = resolveMailConfig();
  if (cfg.emailWebhookUrl) {
    return {
      configured: true,
      transport: 'webhook',
    };
  }
  if (!isSmtpConfigured(cfg)) {
    return {
      configured: Boolean(cfg.resendApiKey),
      transport: cfg.resendApiKey ? 'resend' : 'none',
    };
  }
  const transporter = createSmtpTransport(cfg);
  await transporter.verify();
  return {
    configured: true,
    transport: 'smtp',
    host: cfg.smtpHost,
    port: cfg.smtpPort,
  };
}

async function sendViaWebhook(cfg, { to, subject, text, html, resetUrl }) {
  let resp;
  try {
    resp = await fetch(cfg.emailWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Google Apps Script Web Apps respond with a 302 redirect to script.googleusercontent.com
      redirect: 'follow',
      body: JSON.stringify({
        secret: cfg.emailWebhookSecret || undefined,
        to,
        fromName: cfg.emailFromName || 'Trip Split',
        subject,
        text,
        html,
        resetUrl,
      }),
    });
  } catch (err) {
    console.error('[MAIL] Email webhook network error:', err?.message || 'Unknown error');
    throw new ApiError(
      502,
      'Unable to deliver password reset email right now. Please try again later.',
      { code: 'EMAIL_DELIVERY_FAILED' }
    );
  }

  const rawBody = await resp.text().catch(() => '');
  const trimmedBody = rawBody.trim();

  if (!resp.ok) {
    console.error('[MAIL] Email webhook rejected email:', resp.status);
    throw new ApiError(
      502,
      'Unable to deliver password reset email right now. Please try again later.',
      { code: 'EMAIL_DELIVERY_FAILED' }
    );
  }

  if (/^<!doctype|^<html/i.test(trimmedBody)) {
    console.error(
      '[MAIL] Email webhook returned an HTML login/error page instead of JSON. If using Google Apps Script, deploy with "Who has access: Anyone" and copy the /exec URL.'
    );
    throw new ApiError(
      502,
      'Unable to deliver password reset email right now. Please try again later.',
      { code: 'EMAIL_DELIVERY_FAILED' }
    );
  }

  if (trimmedBody.startsWith('{')) {
    let parsed = null;
    try {
      parsed = JSON.parse(trimmedBody);
    } catch {
      parsed = null;
    }
    if (parsed && (parsed.ok === false || parsed.status === 'error')) {
      console.error('[MAIL] Email webhook reported failure:', parsed.message || 'Unknown error');
      throw new ApiError(
        502,
        'Unable to deliver password reset email right now. Please try again later.',
        { code: 'EMAIL_DELIVERY_FAILED' }
      );
    }
  }

  return true;
}

/**
 * Sends a transactional password-reset email via HTTPS webhook (e.g. free Google Apps Script),
 * SMTP, or Resend API. Never simulates email delivery in production or exposes secrets/tokens.
 */
export async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes = 30 }) {
  const cfg = resolveMailConfig();
  const { subject, text, html } = buildPasswordResetEmailContent({
    name,
    resetUrl,
    expiresMinutes,
  });

  if (customMailSenderForTesting) {
    await customMailSenderForTesting({ to, subject, text, html, resetUrl });
    return true;
  }

  // Prefer HTTPS webhook (Port 443) when set so Render Free Tier (blocked SMTP ports) works reliably
  if (cfg.emailWebhookUrl) {
    return sendViaWebhook(cfg, { to, subject, text, html, resetUrl });
  }

  if (isSmtpConfigured(cfg)) {
    try {
      const transporter = createSmtpTransport(cfg);
      const info = await transporter.sendMail({
        from: formatFromAddress(cfg),
        to,
        subject,
        text,
        html,
      });

      if (!Array.isArray(info?.accepted) || info.accepted.length === 0) {
        console.error('[MAIL] SMTP server did not accept recipient email', {
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          rejectedCount: info?.rejected?.length || 0,
        });
        throw new ApiError(
          502,
          'Unable to deliver password reset email right now. Please try again later.',
          { code: 'EMAIL_DELIVERY_FAILED' }
        );
      }
      return true;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      console.error('[MAIL] SMTP delivery failed:', {
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        code: err?.code || 'UNKNOWN',
        responseCode: err?.responseCode || null,
        command: err?.command || null,
      });
      throw new ApiError(
        502,
        'Unable to deliver password reset email right now. Please try again later.',
        { code: 'EMAIL_DELIVERY_FAILED' }
      );
    }
  }

  if (cfg.resendApiKey) {
    let resp;
    try {
      resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.emailFrom || formatFromAddress(cfg),
          to: [to],
          subject,
          text,
          html,
        }),
      });
    } catch (err) {
      console.error('[MAIL] Resend network error:', err?.message || 'Unknown error');
      throw new ApiError(
        502,
        'Unable to deliver password reset email right now. Please try again later.',
        { code: 'EMAIL_DELIVERY_FAILED' }
      );
    }

    if (!resp.ok) {
      const errBody = await resp.json().catch(() => null);
      console.error('[MAIL] Resend API rejected email:', resp.status, errBody?.message || '');
      if (resp.status === 403 && /onboarding@resend\.dev|verify a domain/i.test(errBody?.message || '')) {
        console.error(
          '[MAIL] Hint: Resend sandbox onboarding@resend.dev only delivers to the Resend account owner email. Configure SMTP_HOST/SMTP_USER/SMTP_PASS (e.g., Gmail App Password) to send reset links to all users.'
        );
      }
      throw new ApiError(
        502,
        'Unable to deliver password reset email right now. Please try again later.',
        { code: 'EMAIL_DELIVERY_FAILED' }
      );
    }
    return true;
  }

  if (isDevServerTerminalFallbackAllowed()) {
    console.info(
      `[DEV MAIL] Password reset link generated for ${to} (expires in ${expiresMinutes} minutes):\n${resetUrl}`
    );
    return true;
  }

  throw new Error('Password reset email delivery is not configured');
}
