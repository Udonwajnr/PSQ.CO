/**
 * Money is always an integer in the currency's minor unit (kobo for NGN), the
 * same unit Paystack uses. Decimals exist only in formatted output.
 */
export function assertMinorUnits(amount) {
  if (!Number.isSafeInteger(amount)) {
    throw new TypeError("Money must be a whole number of minor units.");
  }
  return amount;
}

export function formatMoney(amount, { currency, locale }) {
  assertMinorUnits(amount);
  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    trailingZeroDisplay: "stripIfInteger",
  });
  const digits = formatter.resolvedOptions().maximumFractionDigits;
  return formatter.format(amount / 10 ** digits);
}
