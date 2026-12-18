import { createWorker } from 'tesseract.js';

const CATEGORY_KEYWORDS = [
  { category: 'Stay', pattern: /\b(hotel|resort|hostel|zostel|homestay|chalet|villa|inn|room|stay|lodge)\b/i },
  { category: 'Transport', pattern: /\b(uber|ola|taxi|cab|bus|train|flight|indigo|air|petrol|diesel|fuel|toll|parking)\b/i },
  { category: 'Activities', pattern: /\b(ticket|safari|museum|entry|rafting|paragliding|kayak|park|tour|trek)\b/i },
  { category: 'Shopping', pattern: /\b(mart|store|bazaar|shop|mall|souvenir|pharmacy|chemist)\b/i },
  { category: 'Food', pattern: /\b(cafe|coffee|restaurant|bistro|kitchen|dhaba|bakery|dinner|lunch|breakfast|chai|pizza|bar)\b/i },
];

export function inferCategoryFromText(text = '') {
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return 'Food';
}

export function detectCurrencyFromText(text = '') {
  if (/\bUSD\b|\$/i.test(text) && !/₹|INR|Rs\.?/i.test(text)) return 'USD';
  if (/\bEUR\b|€/i.test(text)) return 'EUR';
  if (/\bGBP\b|£/i.test(text)) return 'GBP';
  return 'INR';
}

export function parseReceiptDate(text = '') {
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dmyMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

/**
 * Extracts merchant title, total amount (in minor units / paise), currency,
 * date, and suggested category from raw OCR receipt text.
 */
export function parseReceiptText(rawText = '') {
  const lines = String(rawText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // First meaningful header line without pure numbers/dates becomes merchant title
  const titleLine =
    lines.find(
      (l) =>
        l.length >= 3 &&
        !/^(tax|gst|invoice|receipt|bill|date|time|tel|ph)/i.test(l) &&
        /[a-zA-Z]{2,}/.test(l)
    ) || 'Scanned Receipt Expense';

  const detectedCurrency = detectCurrencyFromText(rawText);
  const detectedDate = parseReceiptDate(rawText);
  const detectedCategory = inferCategoryFromText(rawText);

  let extractedAmountMajor = null;

  // Priority 1: Look for explicit TOTAL / GRAND TOTAL / AMOUNT DUE lines
  for (const line of lines) {
    if (/(grand\s*total|net\s*total|total\s*payable|amount\s*due|total\b)/i.test(line)) {
      const nums = line.match(/(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g);
      if (nums && nums.length > 0) {
        const lastNum = Number(nums[nums.length - 1].replace(/,/g, ''));
        if (Number.isFinite(lastNum) && lastNum > 0) {
          extractedAmountMajor = lastNum;
        }
      }
    }
  }

  // Priority 2: Fallback to highest monetary number on the receipt
  if (extractedAmountMajor === null) {
    const allMoneyMatches = rawText.match(/(?:₹|Rs\.?|INR|\$|€|£)?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{1,2}))/gi) || [];
    let maxVal = 0;
    for (const m of allMoneyMatches) {
      const num = Number(m.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(num) && num > maxVal) {
        maxVal = num;
      }
    }
    if (maxVal > 0) extractedAmountMajor = maxVal;
  }

  const extractedAmountMinor =
    extractedAmountMajor !== null ? Math.round(extractedAmountMajor * 100) : null;

  return {
    extractedTitle: titleLine.slice(0, 80),
    extractedAmountMajor,
    extractedAmountPaise: detectedCurrency === 'INR' ? extractedAmountMinor : null,
    extractedAmountMinor,
    detectedCurrency,
    extractedDate: detectedDate,
    detectedCategory,
    rawText: rawText.trim(),
  };
}

export async function extractReceiptWithOcr(imageBuffer, { timeoutMs = 20000 } = {}) {
  const worker = await createWorker('eng');
  let timerId = null;
  try {
    const recognitionPromise = worker.recognize(imageBuffer);
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => {
        reject(new Error('Receipt OCR timed out. Please enter the amount manually.'));
      }, timeoutMs);
    });

    const result = await Promise.race([recognitionPromise, timeoutPromise]);
    const text = result?.data?.text || '';
    const confidence = Math.round(result?.data?.confidence || 0);
    const parsed = parseReceiptText(text);
    return {
      ...parsed,
      confidence,
    };
  } finally {
    if (timerId) clearTimeout(timerId);
    await worker.terminate().catch(() => {});
  }
}
