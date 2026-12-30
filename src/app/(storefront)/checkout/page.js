import { Suspense } from "react";
import { deliveryCountries } from "@/config/delivery";
import { countries, countryName } from "@/lib/countries";
import { getSession } from "@/server/auth/session";
import { listAddresses } from "@/server/modules/addresses";
import { Checkout, CheckoutLoading } from "@/components/storefront/checkout/checkout";

export const metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="page-gutter py-8 md:py-16">
      <div className="mx-auto max-w-page">
        <Suspense fallback={<CheckoutLoading />}>
          <Prefilled />
        </Suspense>
      </div>
    </div>
  );
}

/** What an account already knows. A visitor starts with empty fields. */
async function Prefilled() {
  const session = await getSession();
  const addresses = session ? await listAddresses(session.actor) : [];
  const known = new Set([...deliveryCountries, ...addresses.map(({ country }) => country)]);
  const { firstName, lastName, email, phone } = session?.profile ?? {};
  return (
    <Checkout
      profile={session ? { firstName, lastName, email, phone: phone ?? "" } : null}
      addresses={addresses.map((address) => ({ ...address, countryName: countryName(address.country) }))}
      countries={countries
        .filter(({ code }) => known.has(code))
        .map(({ code, name }) => ({ value: code, label: name, delivers: deliveryCountries.includes(code) }))}
    />
  );
}
