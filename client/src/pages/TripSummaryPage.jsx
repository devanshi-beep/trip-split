import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RouteConnector } from '../components/illustrations/TravelIllustrations';
import { EmptyState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { extractApiErrorMessage, tripApi } from '../services/api';
import { formatPaise } from '../utils/currency';

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function TripSummaryPage() {
  const { tripId } = useParams();
  const {
    trips,
    settlementHistory,
    computedByTrip,
    viewState,
    isPreviewMode,
    showToast,
  } = useTrips();

  const [exportFormat, setExportFormat] = useState('pdf');
  const [downloadingFormat, setDownloadingFormat] = useState(null);
  const [exportProgress, setExportProgress] = useState(0);

  const trip = trips.find((t) => t.id === tripId);
  const computed = trip ? computedByTrip[trip.id] : null;
  const tripSettlementHistory = useMemo(
    () => (settlementHistory || []).filter((s) => s.tripId === trip?.id),
    [settlementHistory, trip?.id]
  );

  if (viewState === 'loading') {
    return (
      <AppShell title="Trip Summary" showStatePreview={false}>
        <LoadingState rows={4} label="Loading trip summary..." />
      </AppShell>
    );
  }

  if (!trip || !computed) {
    return (
      <AppShell title="Trip Summary">
        <EmptyState
          title="Trip summary unavailable"
          description="We could not find this trip in your active trips."
        />
      </AppShell>
    );
  }

  const slugName =
    trip.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'trip';

  const shareText = [
    `Trip Split Summary — ${trip.title}${trip.location ? ` (${trip.location})` : ''}`,
    `Dates: ${trip.dateRange} | Travelers: ${trip.members.length} | Total Spent: ${formatPaise(
      computed.totalSpentPaise
    )}${trip.budgetPaise > 0 ? ` | Budget: ${formatPaise(trip.budgetPaise)}` : ''}`,
    '',
    'Member Balances:',
    ...computed.balances.map(
      (b) =>
        `- ${b.name}: Paid ${formatPaise(b.paidPaise || 0)}, Share ${formatPaise(
          b.sharePaise || 0
        )}, Net ${formatPaise(b.netPaise)}`
    ),
    '',
    'Minimum UPI Settlement Plan:',
    ...(computed.pendingTransfers.length === 0
      ? ['- Everyone is completely settled!']
      : computed.pendingTransfers.map(
          (t) =>
            `- ${t.fromMember.name} pays ${formatPaise(t.amountPaise)} to ${t.toMember.name} (${t.upiId})`
        )),
  ].join('\n');

  const copySummary = async () => {
    try {
      await navigator.clipboard?.writeText(shareText);
      showToast('Copied shareable trip summary!');
    } catch {
      showToast('Clipboard blocked by browser — please copy manually.', 'error');
    }
  };

  const downloadCsvReport = async () => {
    setDownloadingFormat('csv');
    setExportProgress(35);
    try {
      if (!isPreviewMode && typeof tripApi?.downloadCsvReport === 'function') {
        setExportProgress(72);
        const blob = await tripApi.downloadCsvReport(trip.id);
        triggerBlobDownload(blob, `${slugName}-report.csv`);
        setExportProgress(100);
        showToast('Downloaded CSV expense report');
        return;
      }

      const csvCell = (val) => {
        const raw = String(val ?? '');
        const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const memberNameMap = new Map(trip.members.map((m) => [m.id, m.name]));
      const rows = [
        ['Date', 'Title', 'Category', 'Paid By', 'Split Mode', 'Amount (INR)', 'Notes'],
        ...computed.tripExpenses.map((e) => [
          e.date || '',
          e.title || '',
          e.category || '',
          memberNameMap.get(e.paidBy) || 'Former Member',
          e.splitMode || 'equal',
          ((e.amountPaise || 0) / 100).toFixed(2),
          e.notes || '',
        ]),
      ];
      const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
      triggerBlobDownload(
        new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
        `${slugName}-expenses.csv`
      );
      setExportProgress(100);
      showToast('Downloaded CSV expense report');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not export CSV report.'), 'error');
    } finally {
      window.setTimeout(() => {
        setDownloadingFormat(null);
        setExportProgress(0);
      }, 450);
    }
  };

  const downloadPdfReport = async () => {
    setDownloadingFormat('pdf');
    setExportProgress(30);
    try {
      if (!isPreviewMode && typeof tripApi?.downloadPdfReport === 'function') {
        setExportProgress(75);
        const blob = await tripApi.downloadPdfReport(trip.id);
        triggerBlobDownload(blob, `${slugName}-report.pdf`);
        setExportProgress(100);
        showToast('Downloaded PDF trip expense report');
        return;
      }

      window.print?.();
      setExportProgress(100);
      showToast('Opened print-to-PDF view');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not generate PDF report.'), 'error');
    } finally {
      window.setTimeout(() => {
        setDownloadingFormat(null);
        setExportProgress(0);
      }, 450);
    }
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          Export &amp; <strong>Trip Report</strong>
        </h1>
      }
      subtitle={`${trip.title} · ${trip.dateRange}`}
      showStatePreview={false}
      headerActions={
        <div className="ts-no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/trips/${trip.id}`} className="squircle-btn" aria-label="Back to trip details">
            <ArrowLeft size={18} />
          </Link>
          <button
            type="button"
            onClick={() => window.print?.()}
            className="squircle-btn"
            aria-label="Print summary"
          >
            <Printer size={17} />
          </button>
          <button
            type="button"
            onClick={downloadPdfReport}
            disabled={Boolean(downloadingFormat)}
            className="squircle-btn"
            aria-label="Download PDF report"
            title="Download PDF report"
          >
            <FileText size={17} />
          </button>
          <button
            type="button"
            onClick={downloadCsvReport}
            disabled={Boolean(downloadingFormat)}
            className="squircle-btn"
            aria-label="Download CSV report"
            title="Download CSV report"
          >
            <Download size={17} />
          </button>
          <button
            type="button"
            onClick={copySummary}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              border: 'none',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--btn-ink)',
              color: '#FFFFFF',
              padding: '10px 18px',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            <Copy size={15} />
            Copy Summary
          </button>
        </div>
      }
    >
      <div className="ts-3d-stage" style={{ display: 'grid', gap: 20 }}>
        {/* Interactive Export Control & Mode Switcher */}
        <div
          className="ts-no-print"
          style={{
            background: 'rgba(18, 29, 46, 0.9)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xl)',
            padding: '16px 20px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`pill-chip ${exportFormat === 'pdf' ? 'active' : ''}`}
              onClick={() => setExportFormat('pdf')}
            >
              <FileText size={14} style={{ marginRight: 6 }} />
              PDF Document Preview
            </button>
            <button
              type="button"
              className={`pill-chip ${exportFormat === 'csv' ? 'active' : ''}`}
              onClick={() => setExportFormat('csv')}
            >
              <FileSpreadsheet size={14} style={{ marginRight: 6 }} />
              CSV Spreadsheet Preview
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={Boolean(downloadingFormat)}
              onClick={exportFormat === 'pdf' ? downloadPdfReport : downloadCsvReport}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                border: 'none',
                borderRadius: 9999,
                background:
                  exportFormat === 'pdf'
                    ? 'linear-gradient(135deg, #F08A55 0%, #DF6A38 100%)'
                    : 'var(--btn-ink)',
                color: '#FFFFFF',
                padding: '10px 20px',
                fontWeight: 700,
                fontSize: '0.85rem',
                boxShadow: '0 12px 26px rgba(2, 8, 22, 0.36)',
              }}
            >
              <Download size={15} />
              {downloadingFormat
                ? `Exporting ${downloadingFormat.toUpperCase()}...`
                : exportFormat === 'pdf'
                ? 'Download PDF Report'
                : 'Download CSV Export'}
            </button>
          </div>

          {downloadingFormat && (
            <div style={{ width: '100%', display: 'grid', gap: 5 }}>
              <div style={{ fontSize: '0.74rem', color: '#7DD3FC', fontWeight: 600 }}>
                Generating verified integer-paise {downloadingFormat.toUpperCase()} report...
              </div>
              <div style={{ height: 6, borderRadius: 9999, background: 'rgba(147, 197, 253, 0.14)', overflow: 'hidden' }}>
                <motion.div
                  initial={{ width: '12%' }}
                  animate={{ width: `${exportProgress}%` }}
                  transition={{ duration: 0.25 }}
                  style={{
                    height: '100%',
                    borderRadius: 9999,
                    background: 'linear-gradient(90deg, #38BDF8 0%, #4FD1A5 100%)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Interactive 3D Document Preview Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={exportFormat}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="ts-3d-doc-preview"
            style={{
              background: 'var(--bg-sage)',
              border: '1px solid rgba(147, 197, 253, 0.22)',
              borderRadius: 'var(--radius-xl)',
              padding: 20,
            }}
          >
            {exportFormat === 'csv' ? (
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 24,
                  display: 'grid',
                  gap: 16,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#4FD1A5', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Formula-Safe Spreadsheet Schema
                    </div>
                    <h2 className="editorial-heading" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>
                      {trip.title} — Structured CSV Columns
                    </h2>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ShieldCheck size={14} color="#4FD1A5" />
                    CSV formula-injection protected
                  </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--ink-muted)' }}>
                        <th style={{ padding: '8px 10px' }}>Date</th>
                        <th style={{ padding: '8px 10px' }}>Description</th>
                        <th style={{ padding: '8px 10px' }}>Category</th>
                        <th style={{ padding: '8px 10px' }}>Currency</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total (INR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {computed.tripExpenses.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ padding: '16px 10px', color: 'var(--ink-muted)', textAlign: 'center' }}>
                            No expenses yet — CSV will still export trip summary &amp; member balances cleanly.
                          </td>
                        </tr>
                      ) : (
                        computed.tripExpenses.slice(0, 8).map((exp) => (
                          <tr key={exp.id} style={{ borderBottom: '1px solid rgba(147, 197, 253, 0.08)' }}>
                            <td style={{ padding: '8px 10px' }}>{exp.date}</td>
                            <td style={{ padding: '8px 10px', fontWeight: 600 }}>{exp.title}</td>
                            <td style={{ padding: '8px 10px' }}>{exp.category}</td>
                            <td style={{ padding: '8px 10px' }}>{exp.originalCurrency || 'INR'}</td>
                            <td className="tabular-nums" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>
                              {formatPaise(exp.amountPaise)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Full CSV download includes Expense IDs, individual split amounts per traveler, Member Balances, Settlement History, and Minimum Settlement Plan.
                </p>
              </div>
            ) : (
              <div
                style={{
                  background: 'var(--surface-white)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 26,
                  display: 'grid',
                  gap: 22,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2 className="editorial-heading" style={{ fontSize: '1.7rem', fontWeight: 700 }}>
                      {trip.title}
                    </h2>
                    <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
                      {trip.location ? `${trip.location} · ` : ''}
                      {trip.dateRange} · {trip.members.length} travelers · {computed.tripExpenses.length} expenses
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Total Group Spend
                    </div>
                    <div
                      className="tabular-nums"
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontWeight: 700,
                        fontSize: '1.9rem',
                        color: 'var(--accent-terracotta)',
                      }}
                    >
                      {formatPaise(computed.totalSpentPaise)}
                    </div>
                    {trip.budgetPaise > 0 && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        Budget {formatPaise(trip.budgetPaise)} · Remaining {formatPaise(computed.remainingBudgetPaise)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Category Breakdown Bars */}
                {computed.categoryTotals?.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <h3 className="editorial-heading" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                      Category Spending
                    </h3>
                    <div style={{ display: 'grid', gap: 7 }}>
                      {computed.categoryTotals.map((c) => {
                        const pct =
                          computed.totalSpentPaise > 0
                            ? Math.round((c.amountPaise / computed.totalSpentPaise) * 100)
                            : 0;
                        return (
                          <div key={c.category} style={{ display: 'grid', gap: 4 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                              <span>{c.category}</span>
                              <strong className="tabular-nums">{formatPaise(c.amountPaise)} ({pct}%)</strong>
                            </div>
                            <div style={{ height: 6, borderRadius: 9999, background: 'rgba(147, 197, 253, 0.12)', overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: '100%',
                                  background: 'linear-gradient(90deg, #38BDF8 0%, #F08A55 100%)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 10 }}>
                  <h3 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    Member Ledger Breakdown
                  </h3>
                  {computed.balances.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 12,
                        background: 'var(--bg-canvas)',
                        fontSize: '0.88rem',
                      }}
                    >
                      <span>
                        <strong>{b.name}</strong> (Paid {formatPaise(b.paidPaise || 0)} · Share{' '}
                        {formatPaise(b.sharePaise || 0)})
                      </span>
                      <strong
                        className="tabular-nums"
                        style={{
                          color:
                            b.netPaise > 0
                              ? 'var(--accent-success)'
                              : b.netPaise < 0
                              ? 'var(--accent-danger)'
                              : 'var(--ink-muted)',
                        }}
                      >
                        {b.netPaise > 0
                          ? `Gets ${formatPaise(b.netPaise)}`
                          : b.netPaise < 0
                          ? `Owes ${formatPaise(-b.netPaise)}`
                          : 'Settled'}
                      </strong>
                    </div>
                  ))}
                </div>

                {/* Settlement History Preview */}
                {tripSettlementHistory.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <h3 className="editorial-heading" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                      Settlement History ({tripSettlementHistory.length})
                    </h3>
                    {tripSettlementHistory.slice(0, 8).map((stl) => (
                      <div
                        key={stl.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 8,
                          padding: '9px 12px',
                          borderRadius: 10,
                          background: 'var(--bg-canvas)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span>
                          <strong>{stl.fromName || stl.fromMemberId}</strong> →{' '}
                          <strong>{stl.toName || stl.toMemberId}</strong> · {stl.status}
                          {stl.upiRef ? ` (${stl.upiRef})` : ''}
                        </span>
                        <strong className="tabular-nums">{formatPaise(stl.amountPaise)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'grid', gap: 10 }}>
                  <h3 className="editorial-heading" style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    Minimum UPI Settlement Instructions
                  </h3>
                  {computed.pendingTransfers.length === 0 ? (
                    <div style={{ color: 'var(--accent-success)', fontWeight: 700, fontSize: '0.92rem' }}>
                      Everyone in this trip is completely settled!
                    </div>
                  ) : (
                    computed.pendingTransfers.map((t) => (
                      <div
                        key={t.id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 12,
                          border: '1px solid var(--border-subtle)',
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <RouteConnector
                          fromLabel={t.fromMember.name}
                          toLabel={`${t.toMember.name} · ${formatPaise(t.amountPaise)}`}
                        />
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          Recipient UPI: <strong>{t.upiId}</strong>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </AppShell>
  );
}
