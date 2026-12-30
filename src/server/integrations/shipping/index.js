import "server-only";
import { providers } from "./providers";

export { WebhookRefused } from "./refused";

/**
 * Couriers. NO COURIER IS CONNECTED YET: staff follow every parcel by hand ("manual"). To connect one,
 * write a file here that fulfils this contract and add it to providers.js. docs/SHIPPING.md explains it.
 *
 *   id, name              such as "example-courier" and "Example Courier"
 *   isReady()             are its credentials set on this server?
 *   fetchUpdates(parcel)  optional. Asks for news of { trackingNumber }. Returns updates; throws when
 *                         the courier cannot be asked, and is asked again later.
 *   readWebhook({ rawBody, headers })
 *                         optional. Checks the courier's signature over the exact bytes and throws a
 *                         WebhookRefused (refused.js) when it is not right. Returns updates.
 *
 * An update is { trackingNumber, eventKey, status, externalStatus, occurredAt, note }:
 *   eventKey   the courier's ID for this news, or something made from it that is the same every time
 *   status     one of our own (config/shipment-status.js), or null when it means nothing to us
 *   note       for staff; never shown to customers
 */
const usable = (provider) => (provider?.isReady() ? provider : null);
export const findProvider = (id) => usable(providers.find((provider) => provider.id === id));

/** For the "Followed by" field. Always has at least "manual". */
export const listProviders = () =>
  providers.filter((provider) => provider.isReady()).map(({ id, name }) => ({ id, name }));
