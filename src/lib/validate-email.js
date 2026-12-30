/** Catches typing slips only. The server validates again when it sends anything. */
export function emailProblem(value) {
  const email = value.trim();
  if (!email) return "Enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "Enter a full address, such as name@example.com.";
  return null;
}
