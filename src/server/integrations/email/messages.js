import "server-only";
import { siteConfig } from "@/config/site";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text) => text.replace(/[&<>"]/g, (character) => ESCAPES[character]);

const link = (page, token) => new URL(`${page}?token=${token}`, siteConfig.url).href;

const block = (style, content) => `<p style="margin:0 0 16px;${style}">${content}</p>`;
const anchor = ({ label, url }, style) => `<a href="${escape(url)}" style="${style}">${escape(label)}</a>`;

const table = (rows) =>
  `<table role="presentation" width="100%" style="margin:8px 0 24px;border-collapse:collapse;border-top:1px solid #090909">${rows
    .map(
      ([name, value]) =>
        `<tr><td style="padding:10px 16px 10px 0;border-bottom:1px solid #bdbdbd;color:#747474">${escape(name)}</td><td style="padding:10px 0;border-bottom:1px solid #bdbdbd;text-align:right;word-break:break-word">${escape(value)}</td></tr>`,
    )
    .join("")}</table>`;

/**
 * The one layout of every email. `rows` is a list of [name, value], `action` the button and `link` a
 * second, quieter link.
 *
 * Messages about accounts never repeat a name typed at registration: anyone can type anyone's address,
 * and the name field would let them put their own words in a message sent by the store.
 */
export function compose({
  kind,
  to,
  subject,
  title,
  paragraphs,
  rows = [],
  action,
  link: extra,
  messageId,
  replyTo,
}) {
  const text = [
    ...(title ? [title] : []),
    ...paragraphs,
    ...(rows.length > 0 ? [rows.map(([name, value]) => `${name}: ${value}`).join("\n")] : []),
    ...[action, extra].filter(Boolean).map(({ label, url }) => `${label}:\n${url}`),
    siteConfig.name,
  ];
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(subject)}</title></head><body style="margin:0;padding:32px 20px;background:#ffffff;color:#090909;font:16px/1.5 Helvetica,Arial,sans-serif"><div style="max-width:480px;margin:0 auto">${[
    block("margin-bottom:32px;font-weight:800;font-family:Menlo,Consolas,monospace", escape(siteConfig.name)),
    title
      ? `<h1 style="margin:0 0 20px;font-size:28px;line-height:1.1;letter-spacing:-0.03em">${escape(title)}</h1>`
      : "",
    ...paragraphs.map((line) => block("", escape(line))),
    rows.length > 0 ? table(rows) : "",
    action
      ? block(
          "margin-top:24px",
          anchor(
            action,
            "display:inline-block;padding:14px 28px;background:#090909;color:#ffffff;text-decoration:none",
          ),
        )
      : "",
    extra ? block("", anchor(extra, "color:#090909")) : "",
    action ? block("color:#747474;font-size:13px;word-break:break-all", escape(action.url)) : "",
  ].join("")}</div></body></html>`;
  return { kind, to, subject, text: text.join("\n\n"), html, messageId, replyTo };
}

const IGNORE = "If this wasn’t you, you can ignore this email.";

export const verificationMessage = (to, token) =>
  compose({
    kind: "verification",
    to,
    subject: "Confirm your email address",
    paragraphs: ["Confirm this address to open your account. The link works once, for 24 hours.", IGNORE],
    action: { label: "Confirm email", url: link("/verify-email", token) },
  });

export const alreadyRegisteredMessage = (to) =>
  compose({
    kind: "already-registered",
    to,
    subject: "You already have an account",
    paragraphs: [
      "Someone tried to open an account with this address, but you already have one. Sign in instead, or reset your password if you have forgotten it.",
      IGNORE,
    ],
    action: { label: "Sign in", url: new URL("/login", siteConfig.url).href },
  });

export const passwordResetMessage = (to, token) =>
  compose({
    kind: "password-reset",
    to,
    subject: "Choose a new password",
    paragraphs: ["Use this link to choose a new password. It works once, for one hour.", IGNORE],
    action: { label: "Choose a new password", url: link("/reset-password", token) },
  });

export const passwordChangedMessage = (to) =>
  compose({
    kind: "password-changed",
    to,
    subject: "Your password was changed",
    paragraphs: [
      "The password for your account was just changed, and every device was signed out.",
      "If this wasn’t you, reset your password now.",
    ],
    action: { label: "Reset password", url: new URL("/forgot-password", siteConfig.url).href },
  });

export const changeEmailMessage = (to, token) =>
  compose({
    kind: "change-email",
    to,
    subject: "Confirm your new email address",
    paragraphs: [
      "Confirm this address to use it for your account. Open the link while you are signed in. It works once, for 24 hours.",
      IGNORE,
    ],
    action: { label: "Confirm new address", url: link("/account/confirm-email", token) },
  });

export const emailChangedMessage = (to) =>
  compose({
    kind: "email-changed",
    to,
    subject: "Your email address was changed",
    paragraphs: [
      "Your account now uses a different email address, and this one no longer signs in.",
      "If this wasn’t you, reply to this email straight away.",
    ],
  });

export const accountDeletedMessage = (to) =>
  compose({
    kind: "account-deleted",
    to,
    subject: "Your account is deleted",
    paragraphs: [
      "Your account, saved addresses and photo are erased. Records of past orders are kept, as the law requires of a shop.",
      "If this wasn’t you, reply to this email straight away.",
    ],
  });

export const orderLinkMessage = (to, number, url) =>
  compose({
    kind: "order-link",
    to,
    subject: `Your order ${number}`,
    paragraphs: [
      `This private link opens order ${number}. Anyone who has it can see the order, so keep it to yourself.`,
      IGNORE,
    ],
    action: { label: "Open the order", url },
  });

export const staffInvitationMessage = (to, token) =>
  compose({
    kind: "staff-invitation",
    to,
    subject: `You’re invited to help run ${siteConfig.name}`,
    paragraphs: [
      `You have been invited to join the ${siteConfig.name} team. The link works once, for 72 hours.`,
      "If you weren’t expecting this, you can ignore this email.",
    ],
    action: { label: "Accept the invitation", url: link("/staff-invitation", token) },
  });

/** To the store itself. Answering it writes to the visitor, whose words are shown as plain text. */
export const contactMessage = (to, { name, email, message }) =>
  compose({
    kind: "contact",
    to,
    replyTo: email,
    subject: "New message from the website",
    paragraphs: message.split(/\r?\n/).filter((line) => line.trim()),
    rows: [
      ["From", name],
      ["Email", email],
    ],
    action: { label: "Open the inbox", url: new URL("/admin/inbox", siteConfig.url).href },
  });
