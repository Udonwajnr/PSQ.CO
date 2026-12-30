/**
 * Money columns are BigInt, which JSON and arithmetic with ordinary numbers do not accept. This
 * turns them into numbers, at any depth. Amounts beyond 90 trillion naira would not fit, and throw.
 */
export function plain(value) {
  if (typeof value === "bigint") {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) throw new RangeError("An amount is too large.");
    return number;
  }
  if (Array.isArray(value)) return value.map(plain);
  if (value === null || typeof value !== "object" || value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]));
}
