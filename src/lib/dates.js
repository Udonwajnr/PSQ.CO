import { siteConfig } from "@/config/site";

/** Formatted on the server, in the store's time zone, so server and browser never disagree. */
const day = new Intl.DateTimeFormat(siteConfig.locale, { dateStyle: "long", timeZone: "Africa/Lagos" });

export const formatDate = (value) => day.format(new Date(value));

const moment = new Intl.DateTimeFormat(siteConfig.locale, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});
export const formatDateTime = (value) => moment.format(new Date(value));

/** Lagos is one hour ahead of UTC all year, so a day there is easy to place. */
const DAY = 24 * 60 * 60 * 1000;
export const startOfDay = (day) => new Date(`${day}T00:00:00+01:00`);
/** The first moment after that day. */
export const endOfDay = (day) => new Date(startOfDay(day).getTime() + DAY);
/** "2026-12-30": the date in Lagos at that moment. */
export const dayOf = (moment) =>
  new Date(new Date(moment).getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
export const addDays = (day, count) => dayOf(startOfDay(day).getTime() + count * DAY);
