import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  QrCode,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import { formatPaise, paiseToRupeesString } from '../../utils/currency';
import {
  buildSettlementCopyText,
  validateUpiPaymentPayload,
} from '../../utils/settlements';

export function UpiQrModal({ isOpen, transfer, onClose, onCopyText }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const payment = useMemo(() => {
    if (!transfer) return null;
    const tripTitle = transfer.tripTitle ? ` - ${transfer.tripTitle}` : '';
    return validateUpiPaymentPayload({
      payeeUpiId: transfer.upiId || transfer.toMember?.upiId,
      payeeName: transfer.toMember?.name,
      amountPaise: transfer.amountPaise,
      expectedAmountPaise: transfer.amountPaise,
      note: `TRIP_SETTLEMENT${tripTitle}`,
      upiVerified: transfer.upiVerified ?? transfer.toMember?.upiVerified,
    });
  }, [transfer]);

  const amountRupees = transfer ? paiseToRupeesString(transfer.amountPaise) : '0';
  const copySummary = transfer
    ? buildSettlementCopyText({
        payeeName: transfer.toMember?.name || 'Member',
        payeeUpiId: payment?.payeeUpiId || transfer.upiId || '',
        amountRupees,
        tripTitle: transfer.tripTitle,
      })
    : '';

  return (
    <AnimatePresence>
      {isOpen && transfer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 85,
            background: 'rgba(10, 18, 32, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upi-qr-modal-heading"
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 460,
              maxHeight: '92vh',
              overflowY: 'auto',
              background: 'var(--surface-soft)',
              borderRadius: 'var(--radius-xl)',
              padding: 24,
              border: '1px solid var(--border-medium)',
              boxShadow: 'var(--shadow-float)',
              display: 'grid',
              gap: 16,
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <QrCode size={20} />
                </span>
                <div>
                  <h2
                    id="upi-qr-modal-heading"
                    className="editorial-heading"
                    style={{ fontSize: '1.35rem', margin: 0 }}
                  >
                    Pay{' '}
                    <span className="tabular-nums" style={{ color: 'var(--accent-terracotta)' }}>
                      {formatPaise(transfer.amountPaise)}
                    </span>{' '}
                    to {payment?.payeeName || transfer.toMember?.name}
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {transfer.tripTitle || 'Trip Split'} · Currency: INR
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="squircle-btn"
                onClick={onClose}
                aria-label="Close UPI QR modal"
              >
                <X size={18} />
              </button>
            </div>

            {!payment?.valid ? (
              <div
                role="alert"
                style={{
                  background: 'var(--accent-danger-soft)',
                  border: '1px solid rgba(251, 113, 133, 0.35)',
                  color: 'var(--accent-danger)',
                  borderRadius: 14,
                  padding: 14,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <AlertTriangle size={16} />
                  <span>Cannot generate UPI QR code</span>
                </div>
                <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>{payment?.reason}</span>
              </div>
            ) : (
              <>
                {payment.unverifiedWarning ? (
                  <div
                    role="note"
                    style={{
                      background: 'var(--accent-gold-soft)',
                      border: '1px solid rgba(244, 193, 109, 0.4)',
                      color: 'var(--accent-gold)',
                      borderRadius: 12,
                      padding: '9px 12px',
                      fontSize: '0.78rem',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      lineHeight: 1.45,
                    }}
                  >
                    <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{payment.unverifiedWarning}</span>
                  </div>
                ) : (
                  <div
                    style={{
                      background: 'var(--accent-success-soft)',
                      border: '1px solid rgba(52, 211, 153, 0.3)',
                      color: 'var(--accent-success)',
                      borderRadius: 12,
                      padding: '8px 12px',
                      fontSize: '0.77rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 600,
                    }}
                  >
                    <CheckCircle2 size={15} />
                    <span>UPI handle marked verified · Verify recipient name inside your UPI app before paying.</span>
                  </div>
                )}

                {/* Dynamic High-Contrast QR Code Frame */}
                <div
                  style={{
                    justifySelf: 'center',
                    background: '#FFFFFF',
                    padding: 16,
                    borderRadius: 20,
                    boxShadow: 'var(--shadow-card)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <QRCodeSVG
                    value={payment.upiUri}
                    size={216}
                    level="M"
                    includeMargin={false}
                    aria-label={`UPI QR code to pay ₹${amountRupees} to ${payment.payeeName} (${payment.payeeUpiId})`}
                  />
                </div>

                {/* Settlement Metadata */}
                <div
                  style={{
                    background: 'var(--surface-white)',
                    borderRadius: 14,
                    padding: '12px 14px',
                    border: '1px solid var(--border-subtle)',
                    display: 'grid',
                    gap: 6,
                    fontSize: '0.82rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>Recipient</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{payment.payeeName}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>UPI ID</span>
                    <strong style={{ color: 'var(--ink-primary)' }}>{payment.payeeUpiId}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>Amount (INR)</span>
                    <strong className="tabular-nums" style={{ color: 'var(--accent-terracotta)' }}>
                      {formatPaise(payment.amountPaise)}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>Reference</span>
                    <span style={{ color: 'var(--ink-secondary)', textAlign: 'right' }}>{payment.note}</span>
                  </div>
                </div>

                {/* Scan Instructions & Honest Confirmation Notice */}
                <div style={{ display: 'grid', gap: 6, fontSize: '0.79rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                    <Smartphone size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--accent-slate-deep)' }} />
                    <span>
                      Scan this QR code using <strong>Google Pay, PhonePe, Paytm, BHIM</strong>, or another compatible UPI application.
                    </span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    Scanning does not automatically mark this settlement paid. After transferring, close this window and click <strong>Mark Paid</strong> on the card.
                  </div>
                </div>
              </>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {payment?.payeeUpiId && (
                <button
                  type="button"
                  onClick={() =>
                    onCopyText?.(payment.payeeUpiId, `Copied UPI ID: ${payment.payeeUpiId}`)
                  }
                  style={{
                    flex: '1 1 120px',
                    border: '1px solid var(--border-medium)',
                    background: 'var(--surface-white)',
                    color: 'var(--ink-primary)',
                    borderRadius: 9999,
                    padding: '9px 12px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                  }}
                >
                  <Copy size={13} />
                  Copy UPI ID
                </button>
              )}
              {transfer?.amountPaise > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onCopyText?.(amountRupees, `Copied exact amount: ₹${amountRupees}`)
                  }
                  style={{
                    flex: '1 1 120px',
                    border: '1px solid var(--border-medium)',
                    background: 'var(--surface-white)',
                    color: 'var(--ink-primary)',
                    borderRadius: 9999,
                    padding: '9px 12px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  Copy Amount (₹{amountRupees})
                </button>
              )}
              {payment?.valid && (
                <button
                  type="button"
                  onClick={() => onCopyText?.(copySummary, 'Copied full payment details')}
                  style={{
                    flex: '1 1 160px',
                    border: '1px solid var(--border-medium)',
                    background: 'var(--surface-white)',
                    color: 'var(--ink-primary)',
                    borderRadius: 9999,
                    padding: '9px 12px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  Copy Payment Details
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: '1 1 100px',
                  border: 'none',
                  background: 'var(--btn-ink)',
                  color: '#FFFFFF',
                  borderRadius: 9999,
                  padding: '9px 16px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                }}
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
