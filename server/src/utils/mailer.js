import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

let customMailSenderForTesting = null;

export function setMailSenderForTesting(fn) {
  customMailSenderForTesting = typeof fn === 'function' ? fn : null;
}

function isDevServerTerminalFallbackAllowed() {
  return (process.env.NODE_ENV || env.NODE_ENV) === 'development';
}

export function isPasswordResetEmailConfigured() {
  return Boolean(
    customMailSenderForTesting ||
      env.RESEND_API_KEY ||
      env.EMAIL_WEBHOOK_URL ||
      isDevServerTerminalFallbackAllowed()
  );
}

/**
 * Sends a transactional password-reset email via Resend API or configured webhook.
 * Never simulates email delivery when unconfigured.
 */
export async function sendPasswordResetEmail({ to, name, resetUrl, expiresMinutes = 15 }) {
  const subject = 'Trip Split — Reset your password';
  const text = `Hi ${name || 'Traveler'},\n\nWe received a request to reset your Trip Split password.\nOpen this single-use link within ${expiresMinutes} minutes:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
  const html = `<p>Hi ${String(name || 'Traveler').replace(/[<>&]/g, '')},</p><p>We received a request to reset your Trip Split password. This single-use link expires in ${expiresMinutes} minutes:</p><p><a href="${resetUrl}">Reset Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`;

  if (customMailSenderForTesting) {
    await customMailSenderForTesting({ to, subject, text, html, resetUrl });
    return true;
  }

  if (env.RESEND_API_KEY) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || 'Trip Split <onboarding@resend.dev>',
        to: [to],
        subject,
        text,
        html,
      }),
    });
    if (!resp.ok) {
      const errBody = await resp.json().catch(() => null);
      console.error('[MAIL] Resend API rejected email:', resp.status, errBody?.message || '');
      throw new ApiError(
        502,
        'Unable to deliver password reset email right now. Please try again later.',
        { code: 'EMAIL_DELIVERY_FAILED' }
      );
    }
    return true;
  }

  if (env.EMAIL_WEBHOOK_URL) {
    const resp = await fetch(env.EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, text, html, resetUrl }),
    });
    if (!resp.ok) {
      console.error('[MAIL] Email webhook rejected email:', resp.status);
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
      `\n[DEV MAIL] Password reset link for ${to} (expires in ${expiresMinutes} minutes):\n${resetUrl}\n`
    );
    return true;
  }

  throw new Error('Password reset email delivery is not configured');
}
