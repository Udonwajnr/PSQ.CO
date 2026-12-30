import { AccountNav } from "@/components/storefront/account/account-nav";

export const metadata = { robots: { index: false } };

/** Holds no private data and does no access check: each page inside does its own. */
export default function AccountLayout({ children }) {
  return (
    <div className="page-gutter py-8 md:py-16">
      <div className="mx-auto grid max-w-page gap-x-6 gap-y-10 md:grid-cols-12">
        <div className="md:col-span-3">
          <AccountNav />
        </div>
        <div className="min-w-0 md:col-span-9 lg:col-span-7">{children}</div>
      </div>
    </div>
  );
}
