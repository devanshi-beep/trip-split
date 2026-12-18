/**
 * Explicit multi-currency support with deterministic conversion to integer INR paise.
 * We NEVER store floating-point rupees or un-converted mixed currencies in balances.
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

export function convertToInrPaise({
  originalCurrency = 'INR',
  originalAmountMajor,
  exchangeRateToInr,
}) {
  const spec = SUPPORTED_CURRENCIES[originalCurrency];
  if (!spec) {
    throw new Error(`Unsupported currency: ${originalCurrency}`);
  }
  if (!Number.isFinite(originalAmountMajor) || originalAmountMajor <= 0) {
    throw new Error('Original amount must be a positive number');
  }

  const rate =
    originalCurrency === 'INR'
      ? 1
      : Number(exchangeRateToInr ?? spec.defaultRateToInr);

  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error('Exchange rate to INR must be a positive number');
  }

  const originalAmountMinor = Math.round(originalAmountMajor * spec.minorUnits);
  const amountPaise = Math.round(originalAmountMajor * rate * 100);

  return {
    originalCurrency,
    originalAmountMinor,
    exchangeRateToInr: rate,
    amountPaise,
  };
}
