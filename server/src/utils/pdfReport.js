/**
 * Pure Node zero-dependency PDF 1.4 report builder for Trip Split.
 * Renders crisp multi-page A4 reports with flat readable typography & tables.
 */

function toPdfAscii(text) {
  return String(text ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/→/g, '->')
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteral(text) {
  return toPdfAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatMoneyRs(paise) {
  const num = Number.isInteger(paise) ? paise : Math.round(Number(paise || 0));
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  const whole = Math.floor(abs / 100).toLocaleString('en-IN');
  const rem = String(abs % 100).padStart(2, '0');
  return `${sign}Rs.${whole}.${rem}`;
}

function wrapText(text, maxChars) {
  const clean = toPdfAscii(text).trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxChars) {
        lines.push(word.slice(i, i + maxChars));
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PdfDocCursor {
  constructor() {
    this.pageWidth = 595;
    this.pageHeight = 842;
    this.marginX = 44;
    this.topY = 796;
    this.bottomY = 56;
    this.pages = [];
    this.newPage();
  }

  newPage() {
    this.currentOps = [];
    this.pages.push(this.currentOps);
    this.y = this.topY;
  }

  ensureSpace(neededHeight) {
    if (this.y - neededHeight < this.bottomY) {
      this.newPage();
      return true;
    }
    return false;
  }

  drawText(x, y, text, { font = 'F1', size = 10, color = '0.1 0.14 0.2' } = {}) {
    this.currentOps.push(
      `BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfLiteral(
        text
      )}) Tj ET`
    );
  }

  drawLine(x1, y1, x2, y2, { width = 0.6, color = '0.82 0.86 0.91' } = {}) {
    this.currentOps.push(
      `${width} w ${color} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(
        2
      )} l S`
    );
  }

  drawRect(x, y, w, h, { fillColor = '0.95 0.97 0.99' } = {}) {
    this.currentOps.push(
      `${fillColor} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`
    );
  }

  addSectionTitle(title) {
    this.ensureSpace(34);
    this.y -= 8;
    this.drawText(this.marginX, this.y, title, {
      font: 'F2',
      size: 12.5,
      color: '0.07 0.14 0.27',
    });
    this.y -= 6;
    this.drawLine(this.marginX, this.y, this.pageWidth - this.marginX, this.y, {
      width: 1,
      color: '0.18 0.34 0.58',
    });
    this.y -= 14;
  }

  addParagraph(text, { size = 9.5, color = '0.24 0.29 0.37', maxChars = 92 } = {}) {
    const lines = wrapText(text, maxChars);
    for (const line of lines) {
      this.ensureSpace(14);
      this.drawText(this.marginX, this.y, line, { font: 'F1', size, color });
      this.y -= 13;
    }
  }

  addTable(columns, rows, emptyMessage = 'No records found.') {
    if (!rows || rows.length === 0) {
      this.addParagraph(emptyMessage, { size: 9, color: '0.45 0.5 0.58' });
      this.y -= 4;
      return;
    }

    const drawHeader = () => {
      this.ensureSpace(24);
      this.drawRect(this.marginX, this.y - 5, this.pageWidth - this.marginX * 2, 18, {
        fillColor: '0.92 0.95 0.98',
      });
      for (const col of columns) {
        this.drawText(col.x, this.y, col.label, {
          font: 'F2',
          size: 8.5,
          color: '0.09 0.16 0.29',
        });
      }
      this.y -= 20;
    };

    drawHeader();

    for (const row of rows) {
      const wrappedCols = columns.map((col, idx) =>
        wrapText(row[idx] ?? '', col.maxChars || 20)
      );
      const maxLines = Math.max(1, ...wrappedCols.map((w) => w.length));
      const rowHeight = maxLines * 11.5 + 6;

      if (this.y - rowHeight < this.bottomY) {
        this.newPage();
        drawHeader();
      }

      for (let lineIdx = 0; lineIdx < maxLines; lineIdx += 1) {
        const lineY = this.y - lineIdx * 11.5;
        for (let colIdx = 0; colIdx < columns.length; colIdx += 1) {
          const textLine = wrappedCols[colIdx][lineIdx];
          if (textLine) {
            this.drawText(columns[colIdx].x, lineY, textLine, {
              font: columns[colIdx].bold ? 'F2' : 'F1',
              size: 8.5,
              color: '0.16 0.21 0.28',
            });
          }
        }
      }

      this.y -= rowHeight;
      this.drawLine(this.marginX, this.y + 4, this.pageWidth - this.marginX, this.y + 4, {
        width: 0.4,
        color: '0.90 0.92 0.95',
      });
    }
    this.y -= 6;
  }

  finalizePdf() {
    const totalPages = this.pages.length;
    for (let i = 0; i < totalPages; i += 1) {
      this.pages[i].push(
        `0.5 w 0.85 0.88 0.92 RG 44 38 m 551 38 l S`,
        `BT /F1 8 Tf 0.45 0.5 0.56 rg 1 0 0 1 44 25 Tm (Trip Split Verified Paise Ledger Report - Page ${
          i + 1
        } of ${totalPages}) Tj ET`
      );
    }

    // Object ID layout:
    // 1: Catalog, 2: Pages, 3: Helvetica (/F1), 4: Helvetica-Bold (/F2),
    // then for each page i: contentObjId = 5 + i*2, pageObjId = 6 + i*2
    const objects = [];
    const pageObjIds = [];

    objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
    objects[3] =
      '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n';
    objects[4] =
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n';

    for (let i = 0; i < totalPages; i += 1) {
      const contentId = 5 + i * 2;
      const pageId = 6 + i * 2;
      pageObjIds.push(pageId);

      const stream = this.pages[i].join('\n');
      const len = Buffer.byteLength(stream, 'latin1');
      objects[contentId] =
        `${contentId} 0 obj\n<< /Length ${len} >>\nstream\n${stream}\nendstream\nendobj\n`;
      objects[pageId] =
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageWidth} ${this.pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`;
    }

    objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj\n`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let id = 1; id < objects.length; id += 1) {
      offsets[id] = Buffer.byteLength(pdf, 'latin1');
      pdf += objects[id];
    }

    const xrefStart = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id += 1) {
      pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

    return Buffer.from(pdf, 'latin1');
  }
}

export function buildTripReportPdfBuffer(report) {
  const {
    trip,
    generatedAt,
    members = [],
    expenses = [],
    categoryBreakdown = [],
    balances = [],
    settlementHistory = [],
    settlementPlan = { transfers: [] },
    totalSpentPaise = 0,
  } = report;

  const doc = new PdfDocCursor();
  const memberNameMap = new Map(members.map((m) => [String(m.userId), m.name]));

  // Header Banner
  doc.drawRect(44, doc.y - 46, 507, 64, { fillColor: '0.07 0.14 0.27' });
  doc.drawText(58, doc.y - 6, 'TRIP SPLIT - GROUP EXPENSE & SETTLEMENT REPORT', {
    font: 'F2',
    size: 9,
    color: '0.94 0.54 0.33',
  });
  doc.drawText(58, doc.y - 26, trip.title || 'Trip Report', {
    font: 'F2',
    size: 16,
    color: '1 1 1',
  });
  const metaLine = `${trip.location ? `${trip.location} | ` : ''}${
    trip.dateRange || 'Dates not set'
  } | Generated ${new Date(generatedAt).toISOString().slice(0, 10)}`;
  doc.drawText(58, doc.y - 40, metaLine, {
    font: 'F1',
    size: 8.5,
    color: '0.82 0.88 0.96',
  });
  doc.y -= 66;

  // Financial Overview
  doc.addSectionTitle('1. Trip Overview & Budget');
  const budgetStr =
    trip.budgetPaise > 0 ? formatMoneyRs(trip.budgetPaise) : 'No fixed group budget';
  const remainingStr =
    trip.budgetPaise > 0
      ? formatMoneyRs(trip.budgetPaise - totalSpentPaise)
      : 'N/A';
  doc.addParagraph(
    `Total Trip Expenditure: ${formatMoneyRs(totalSpentPaise)}  |  Group Budget: ${budgetStr}  |  Remaining Budget: ${remainingStr}`
  );
  doc.addParagraph(
    `Group Members (${members.length}): ${
      members.map((m) => m.name).join(', ') || 'None'
    }`
  );
  doc.y -= 4;

  // Category Breakdown
  doc.addSectionTitle('2. Category-Wise Spending');
  doc.addTable(
    [
      { label: 'Category', x: 48, maxChars: 24, bold: true },
      { label: 'Bills', x: 240, maxChars: 8 },
      { label: 'Share', x: 320, maxChars: 10 },
      { label: 'Total (INR)', x: 430, maxChars: 18, bold: true },
    ],
    categoryBreakdown.map((c) => [
      c.category,
      String(c.count ?? '-'),
      totalSpentPaise > 0
        ? `${Math.round((c.amountPaise / totalSpentPaise) * 100)}%`
        : '0%',
      formatMoneyRs(c.amountPaise),
    ]),
    'No expenses recorded for category breakdown.'
  );

  // Member Contributions & Balances
  doc.addSectionTitle('3. Member Contributions & Balances');
  doc.addTable(
    [
      { label: 'Member', x: 48, maxChars: 22, bold: true },
      { label: 'Paid', x: 190, maxChars: 16 },
      { label: 'Fair Share', x: 295, maxChars: 16 },
      { label: 'Net Balance', x: 405, maxChars: 16, bold: true },
      { label: 'Status', x: 500, maxChars: 10 },
    ],
    balances.map((b) => [
      b.name || 'Former Member',
      formatMoneyRs(b.paidPaise || 0),
      formatMoneyRs(b.sharePaise || 0),
      formatMoneyRs(b.netPaise || 0),
      b.netPaise > 0 ? 'Gets' : b.netPaise < 0 ? 'Owes' : 'Settled',
    ]),
    'No member balance records available.'
  );

  // Expense Breakdown
  doc.addSectionTitle(`4. Expense Breakdown (${expenses.length})`);
  doc.addTable(
    [
      { label: 'Date', x: 48, maxChars: 11 },
      { label: 'Description', x: 115, maxChars: 28, bold: true },
      { label: 'Category', x: 265, maxChars: 13 },
      { label: 'Paid By', x: 345, maxChars: 16 },
      { label: 'Mode', x: 435, maxChars: 8 },
      { label: 'Amount', x: 482, maxChars: 15, bold: true },
    ],
    expenses.map((e) => [
      e.expenseDate ? new Date(e.expenseDate).toISOString().slice(0, 10) : '',
      e.title || '',
      e.category || '',
      e.paidBy?.name || memberNameMap.get(String(e.paidBy?._id || e.paidBy)) || 'Former Member',
      e.splitMode || 'equal',
      formatMoneyRs(e.amountPaise || 0),
    ]),
    'No expenses logged on this trip yet.'
  );

  // Settlement History
  doc.addSectionTitle(`5. Settlement History (${settlementHistory.length})`);
  doc.addTable(
    [
      { label: 'From -> To', x: 48, maxChars: 30, bold: true },
      { label: 'Amount', x: 225, maxChars: 15, bold: true },
      { label: 'UPI / Ref', x: 318, maxChars: 20 },
      { label: 'Status', x: 435, maxChars: 13 },
      { label: 'Date', x: 500, maxChars: 11 },
    ],
    settlementHistory.map((s) => {
      const fromName = s.fromUserId?.name || memberNameMap.get(String(s.fromUserId)) || 'Member';
      const toName = s.toUserId?.name || memberNameMap.get(String(s.toUserId)) || 'Member';
      const dt = s.completedAt || s.updatedAt || s.createdAt;
      return [
        `${fromName} -> ${toName}`,
        formatMoneyRs(s.amountPaise || 0),
        s.upiRef || s.upiId || '-',
        s.status || 'completed',
        dt ? new Date(dt).toISOString().slice(0, 10) : '',
      ];
    }),
    'No settlement transactions recorded yet.'
  );

  // Outstanding Balances / Minimum Settlement Plan
  doc.addSectionTitle('6. Outstanding Minimum Settlement Plan');
  doc.addTable(
    [
      { label: 'Payer', x: 48, maxChars: 24, bold: true },
      { label: 'Recipient', x: 190, maxChars: 24, bold: true },
      { label: 'Recipient UPI ID', x: 335, maxChars: 24 },
      { label: 'Amount Due', x: 472, maxChars: 16, bold: true },
    ],
    (settlementPlan.transfers || []).map((t) => [
      t.fromUser?.name || '',
      t.toUser?.name || '',
      t.upiId || '',
      formatMoneyRs(t.amountPaise || 0),
    ]),
    'All members are completely settled (zero pending transfers).'
  );

  return doc.finalizePdf();
}
