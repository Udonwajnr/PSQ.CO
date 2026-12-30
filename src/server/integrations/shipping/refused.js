import "server-only";

/** Thrown by a courier's readWebhook() when the signature is missing or wrong. */
export class WebhookRefused extends Error {}
