/**
 * Monetary utilities — ALL money is stored and computed in integer paise.
 * 1 Rupee = 100 Paise. Never perform floating-point arithmetic on balances.
 */

export const SUPPORTED_CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', minorUnits: 100, defaultRateToInr: 1 },
  USD: { code: 'USD', symbol: '$', minorUnits: 100, defaultRateToInr: 84.5 },
  EUR: { code: 'EUR', symbol: '€', minorUnits: 100, defaultRateToInr: 91.2 },
  GBP: { code: 'GBP', symbol: '£', minorUnits: 100, defaultRateToInr: 107.4 },
  THB: { code: 'THB', symbol: '฿', minorUnits: 100, defaultRateToInr: 2.45 },
  AED: { code: 'AED', symbol: 'AED ', minorUnits: 100, defaultRateToInr: 23.0 },
  SGD: { code: 'SGD', symbol: 'S$', minorUnits: 100, defaultRateToInr: 63.2 },
  JPY: { code: 'JPY', symbol: '¥', minorUnits: 1, defaultRateToInr: 0.56 },
};

export function convertForeignAmountToPaise({
  currency = 'INR',
  amountInput,
  exchangeRateToInr,
}) {
  const spec = SUPPORTED_CURRENCIES[currency] || SUPPORTED_CURRENCIES.INR;
  const cleaned = String(amountInput ?? '').replace(/[₹$€£,\s]/g, '').trim();
  const major = Number(cleaned);
  if (!Number.isFinite(major) || major <= 0) {
    return { amountPaise: 0, originalAmountMinor: 0, exchangeRateToInr: 1 };
  }

  const rate = currency === 'INR' ? 1 : Number(exchangeRateToInr || spec.defaultRateToInr);
  if (!Number.isFinite(rate) || rate <= 0) {
    return { amountPaise: 0, originalAmountMinor: 0, exchangeRateToInr: rate };
  }

  return {
    originalAmountMinor: Math.round(major * spec.minorUnits),
    exchangeRateToInr: rate,
    amountPaise: Math.round(major * rate * 100),
  };
}

export function formatOriginalCurrency(originalCurrency, originalAmountMinor) {
  const spec = SUPPORTED_CURRENCIES[originalCurrency];
  if (!spec || !Number.isInteger(originalAmountMinor)) return '';
  const major = originalAmountMinor / spec.minorUnits;
  return `${spec.code} ${spec.minorUnits === 1 ? major : major.toFixed(2)}`;
}

export function rupeesToPaise(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return 0;
    return Math.round(value * 100);
  }
  const cleaned = String(value ?? '').replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function paiseToRupeesString(paise) {
  const safe = Number.isInteger(paise) ? paise : Math.round(paise || 0);
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
}

export function formatPaise(paise, { showSign = false, compact = false } = {}) {
  const safe = Number.isInteger(paise) ? paise : Math.round(paise || 0);
  const sign = safe < 0 ? '-' : showSign && safe > 0 ? '+' : '';
  const abs = Math.abs(safe);

  if (compact && abs >= 100000) {
    const kVal = abs / 100000;
    const formattedK = Number.isInteger(kVal) ? `${kVal}k` : `${kVal.toFixed(1)}k`;
    return `${sign}₹${formattedK}`;
  }

  const wholeRupees = Math.floor(abs / 100);
  const remPaise = abs % 100;
  const formattedWhole = wholeRupees.toLocaleString('en-IN');

  if (remPaise === 0) {
    return `${sign}₹${formattedWhole}`;
  }
  return `${sign}₹${formattedWhole}.${String(remPaise).padStart(2, '0')}`;
}

export function calculateEqualSplit(totalPaise, memberIds) {
  if (!Array.isArray(memberIds) || memberIds.length === 0 || totalPaise <= 0) {
    return [];
  }
  const count = memberIds.length;
  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return memberIds.map((memberId, index) => ({
    memberId,
    amountPaise: base + (index < remainder ? 1 : 0),
  }));
}

export function validateCustomSplits(totalPaise, splits) {
  if (!Number.isInteger(totalPaise) || totalPaise <= 0) {
    return { valid: false, diffPaise: totalPaise, message: 'Total amount must be greater than ₹0.' };
  }
  if (!Array.isArray(splits) || splits.length === 0) {
    return { valid: false, diffPaise: totalPaise, message: 'Select at least one member.' };
  }

  let sum = 0;
  for (const item of splits) {
    if (!Number.isInteger(item.amountPaise) || item.amountPaise < 0) {
      return { valid: false, diffPaise: totalPaise, message: 'Split amounts must be valid non-negative numbers.' };
    }
    sum += item.amountPaise;
  }

  const diffPaise = totalPaise - sum;
  if (diffPaise !== 0) {
    const absFmt = formatPaise(Math.abs(diffPaise));
    return {
      valid: false,
      diffPaise,
      message:
        diffPaise > 0
          ? `${absFmt} left to assign so splits match the total.`
          : `Splits exceed the total by ${absFmt}.`,
    };
  }

  return { valid: true, diffPaise: 0, message: 'Splits match exact expense total.' };
}
