/** Quick checks in the browser. The server repeats them and has the last word. */
export { emailProblem } from "@/lib/validate-email";

export const PASSWORD_MIN = 10;

export const required = (message) => (value) => (value.trim() ? null : message);

export const newPasswordProblem = (value) =>
  value.length < PASSWORD_MIN ? `Use at least ${PASSWORD_MIN} characters.` : null;

export const currentPasswordProblem = (value) => (value ? null : "Enter your password.");

export const phoneProblem = (value) =>
  /^\+?[\d\s().-]{7,}$/.test(value.trim()) ? null : "Enter a full phone number.";
