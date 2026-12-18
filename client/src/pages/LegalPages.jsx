import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass, HelpCircle, Lock, Mail, ShieldCheck } from 'lucide-react';

function LegalShell({ badge, title, children }) {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);
  return (
    <div
      style={{
        minHeight: '100vh',
        background:
          'radial-gradient(circle at 12% 10%, rgba(49, 86, 138, 0.34) 0%, transparent 45%), var(--bg-canvas)',
        padding: '28px 20px 60px',
      }}
    >
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <Link to="/" className="squircle-btn" aria-label="Back to Trip Split home">
            <ArrowLeft size={18} />
          </Link>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontFamily: 'var(--font-serif)',
              fontWeight: 700,
              fontSize: '1.1rem',
            }}
          >
            <Compass size={18} />
            Trip Split
          </Link>
        </div>

        <article
          style={{
            background: 'var(--surface-white)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xl)',
            padding: '30px 28px',
            boxShadow: 'var(--shadow-card)',
            display: 'grid',
            gap: 18,
          }}
        >
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-terracotta)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {badge}
          </div>
          <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.7rem, 3vw, 2.2rem)', margin: 0 }}>
            {title}
          </h1>
          <div
            style={{
              background: 'var(--accent-gold-soft)',
              border: '1px solid rgba(244, 193, 109, 0.35)',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: '0.82rem',
              color: 'var(--ink-secondary)',
              lineHeight: 1.5,
            }}
          >
            <strong>Draft Notice:</strong> This document is provided as an operational overview for Trip Split users and should be reviewed by qualified legal counsel before formal commercial launch.
          </div>
          <div style={{ display: 'grid', gap: 14, color: 'var(--ink-secondary)', fontSize: '0.94rem', lineHeight: 1.65 }}>
            {children}
          </div>
          <div style={{ paddingTop: 14, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: '0.85rem', fontWeight: 600 }}>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
            <Link to="/support">Help &amp; Support</Link>
          </div>
        </article>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalShell badge="Privacy Policy · Draft" title="How Trip Split Handles Your Data">
      <p>
        Trip Split stores only the information required to run shared group expense ledgers: your name, email address, UPI handle (so friends know where to send repayments), trip memberships, expense records, and manual settlement confirmations.
      </p>
      <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: '6px 0 0' }}>
        <Lock size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        Authentication &amp; Receipt Processing
      </h2>
      <p>
        Passwords are hashed with bcrypt before storage and sessions use HTTP-only authentication cookies. Uploaded receipt images are processed in memory for text extraction and are not permanently stored on server disk by default.
      </p>
      <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: '6px 0 0' }}>
        <ShieldCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        Your Data Controls
      </h2>
      <p>
        You can update your profile, export a full JSON copy of your Trip Split data, or permanently delete your account from <strong>Profile &amp; Settings</strong> (provided you first close or settle any active shared trips you own).
      </p>
    </LegalShell>
  );
}

export function TermsOfServicePage() {
  return (
    <LegalShell badge="Terms of Service · Draft" title="Using Trip Split Responsibly">
      <p>
        Trip Split is an expense-splitting and group ledger calculator—not a bank, payment gateway, or regulated financial intermediary. Trip Split does not execute or verify real UPI transfers.
      </p>
      <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: '6px 0 0' }}>
        UPI Transfers &amp; Manual Confirmations
      </h2>
      <p>
        Opening a UPI link or copying a friend&apos;s UPI handle hands off payment to your chosen UPI app. Always verify your friend&apos;s UPI ID and confirm payment inside your banking/UPI app before marking a settlement completed.
      </p>
      <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: '6px 0 0' }}>
        Group Privacy &amp; Accuracy
      </h2>
      <p>
        Trip invitation links grant join access to anyone holding an active, unexpired link. Trip owners can rotate or disable invite links at any time from Trip Details.
      </p>
    </LegalShell>
  );
}

export function SupportPage() {
  return (
    <LegalShell badge="Help & Support" title="Trip Split Help Center">
      <p>
        <HelpCircle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        New to Trip Split? Create an account, start a trip, share the invite link with your group, record each bill in seconds, and open Settlements to pay back friends with the fewest transfers.
      </p>

      <section id="faq" style={{ display: 'grid', gap: 12, paddingTop: 6 }}>
        <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: 0 }}>
          Frequently Asked Questions
        </h2>
        <div style={{ display: 'grid', gap: 10 }}>
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>How does minimum settlement calculation work?</strong>
            <p style={{ margin: '4px 0 0' }}>
              Trip Split computes every traveler&apos;s balance in exact integer paise (zero-sum verified) and solves for the mathematically fewest repayments using opposite-pair cancellation plus Bitmask Dynamic Programming for groups up to 15 active debtors/creditors.
            </p>
          </div>
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>Does opening a UPI link complete the payment automatically?</strong>
            <p style={{ margin: '4px 0 0' }}>
              No. Trip Split hands off recipient details safely and provides copy fallbacks for recipient UPI ID and exact amount. Always confirm the transfer inside your UPI app before marking a settlement as paid.
            </p>
          </div>
          <div>
            <strong style={{ color: 'var(--ink-primary)' }}>Can we record bills in foreign currencies or split custom amounts?</strong>
            <p style={{ margin: '4px 0 0' }}>
              Yes. You can log expenses across 8 supported currencies with snapshot INR conversion rates and switch between deterministic equal splits or exact custom splits per traveler.
            </p>
          </div>
        </div>
      </section>

      <section id="contact" style={{ display: 'grid', gap: 10, paddingTop: 6 }}>
        <h2 className="editorial-heading" style={{ fontSize: '1.18rem', color: 'var(--ink-primary)', margin: 0 }}>
          <Mail size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Contact &amp; Account Assistance
        </h2>
        <p style={{ margin: 0 }}>
          For support requests, bug reports, or password assistance when email delivery is unavailable, contact the project maintainer via the <a href="https://github.com/devanshi-beep/trip-split/issues" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}>Trip Split GitHub Issues page</a>.
        </p>
        <p style={{ margin: 0 }}>
          You can also change your password, download your JSON data archive, or delete your account anytime inside <Link to="/profile" style={{ color: 'var(--accent-terracotta)', fontWeight: 700 }}>Profile &amp; Settings</Link>.
        </p>
      </section>
    </LegalShell>
  );
}
