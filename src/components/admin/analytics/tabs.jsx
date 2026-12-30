import { periodQuery } from "@/components/admin/analytics/period";
import { LinkTabs } from "@/components/admin/tabs";

/** The period is kept from one tab to the next. */
export function AnalyticsTabs({ current, query }) {
  const dates = periodQuery(query);
  return (
    <LinkTabs
      label="Analytics"
      tabs={[
        ["Sales and orders", "/admin/analytics"],
        ["Products", "/admin/analytics/products"],
        ["Customers", "/admin/analytics/customers"],
      ].map(([name, path]) => ({ name, href: `${path}${dates}`, current: path === current }))}
    />
  );
}
