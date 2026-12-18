/**
 * Neutralizes spreadsheet formula injection (CSV CWE-1236) and formats RFC 4180 cells.
 */
export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\s]+/, '');
  const dangerousPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = dangerousPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function paiseToDecimalString(paise) {
  const num = Number.isInteger(paise) ? paise : Math.round(Number(paise || 0));
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}${(abs / 100).toFixed(2)}`;
}

export function buildTripReportCsv(report) {
  const {
    trip,
    generatedAt,
    members = [],
    expenses = [],
    balances = [],
    settlementHistory = [],
    settlementPlan = { transfers: [] },
    totalSpentPaise = 0,
  } = report;

  const memberNameMap = new Map(members.map((m) => [String(m.userId), m.name]));
  const rows = [];

  rows.push(['TRIP SPLIT EXPENSE & SETTLEMENT REPORT']);
  rows.push(['Trip Title', trip.title || 'Trip']);
  if (trip.location) rows.push(['Destination Label', trip.location]);
  rows.push(['Dates', trip.dateRange || 'N/A']);
  rows.push(['Base Ledger Currency', 'INR (with original currency snapshot where applicable)']);
  rows.push(['Trip Budget (INR)', trip.budgetPaise > 0 ? paiseToDecimalString(trip.budgetPaise) : 'No budget cap']);
  rows.push(['Total Expenditure (INR)', paiseToDecimalString(totalSpentPaise)]);
  if (trip.budgetPaise > 0) {
    rows.push(['Remaining Budget (INR)', paiseToDecimalString(trip.budgetPaise - totalSpentPaise)]);
  }
  rows.push(['Generated At', generatedAt]);
  rows.push([]);

  rows.push(['EXPENSES']);
  rows.push([
    'Expense ID',
    'Description',
    'Category',
    'Date',
    'Paid By',
    'Participants',
    'Total Amount (INR)',
    'Original Currency',
    'Original Amount',
    'Split Mode',
    'Individual Split Amounts (INR)',
    'Notes',
  ]);

  if (expenses.length === 0) {
    rows.push(['-', 'No expenses logged yet', '-', '-', '-', '-', '0.00', trip.currency || 'INR', '0.00', '-', '-', '-']);
  } else {
    for (const exp of expenses) {
      const payerName =
        exp.paidBy?.name || memberNameMap.get(String(exp.paidBy?._id || exp.paidBy)) || 'Former Member';
      const splitDetails = (exp.splits || []).map((s) => {
        const uid = String(s.userId?._id || s.userId);
        const sName = s.userId?.name || memberNameMap.get(uid) || 'Former Member';
        return { name: sName, amount: paiseToDecimalString(s.amountPaise || 0) };
      });
      const participantsStr = splitDetails.map((d) => d.name).join(' | ');
      const splitsStr = splitDetails.map((d) => `${d.name}: ${d.amount}`).join(' | ');
      const origMinor = exp.originalAmountMinor ?? exp.amountPaise;

      rows.push([
        String(exp._id || ''),
        exp.title || '',
        exp.category || '',
        exp.expenseDate ? new Date(exp.expenseDate).toISOString().slice(0, 10) : '',
        payerName,
        participantsStr,
        paiseToDecimalString(exp.amountPaise || 0),
        exp.originalCurrency || 'INR',
        exp.originalCurrency === 'JPY' ? String(origMinor) : paiseToDecimalString(origMinor),
        exp.splitMode || 'equal',
        splitsStr,
        exp.notes || '',
      ]);
    }
  }

  rows.push([]);
  rows.push(['MEMBER BALANCES']);
  rows.push(['Member Name', 'UPI ID', 'Total Paid (INR)', 'Fair Share (INR)', 'Net Balance (INR)', 'Status']);
  for (const b of balances) {
    const statusLabel =
      b.netPaise > 0 ? 'Receives' : b.netPaise < 0 ? 'Owes' : 'Settled';
    rows.push([
      b.name || 'Former Member',
      b.upiId || '',
      paiseToDecimalString(b.paidPaise || 0),
      paiseToDecimalString(b.sharePaise || 0),
      paiseToDecimalString(b.netPaise || 0),
      statusLabel,
    ]);
  }

  rows.push([]);
  rows.push(['SETTLEMENT HISTORY']);
  rows.push([
    'Settlement ID',
    'From Member',
    'To Member',
    'Amount (INR)',
    'Recipient UPI ID',
    'Method',
    'Status',
    'Reference / UTR',
    'Date / Updated At',
    'Notes / Dispute Reason',
  ]);

  if (settlementHistory.length === 0) {
    rows.push(['-', 'No settlement records recorded yet', '-', '0.00', '-', '-', '-', '-', '-', '-']);
  } else {
    for (const s of settlementHistory) {
      const fromName = s.fromUserId?.name || memberNameMap.get(String(s.fromUserId)) || 'Former Member';
      const toName = s.toUserId?.name || memberNameMap.get(String(s.toUserId)) || 'Former Member';
      const timestamp = s.completedAt || s.updatedAt || s.createdAt;
      rows.push([
        String(s._id || ''),
        fromName,
        toName,
        paiseToDecimalString(s.amountPaise || 0),
        s.upiId || '',
        s.paymentMethod || 'upi',
        s.status || 'completed',
        s.upiRef || '',
        timestamp ? new Date(timestamp).toISOString() : '',
        s.disputeReason ? `Dispute: ${s.disputeReason}` : s.note || '',
      ]);
    }
  }

  rows.push([]);
  rows.push(['OUTSTANDING MINIMUM SETTLEMENT PLAN']);
  rows.push(['From Member', 'To Member', 'Amount Due (INR)', 'Recipient UPI ID']);
  if ((settlementPlan.transfers || []).length === 0) {
    rows.push(['All settled', '-', '0.00', '-']);
  } else {
    for (const t of settlementPlan.transfers) {
      rows.push([
        t.fromUser?.name || '',
        t.toUser?.name || '',
        paiseToDecimalString(t.amountPaise || 0),
        t.upiId || '',
      ]);
    }
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
