import { Suspense } from "react";
import { countries, countryName } from "@/lib/countries";
import { requireCustomerPage } from "@/server/auth/session";
import { listAddresses } from "@/server/modules/addresses";
import { AddressBook } from "@/components/storefront/account/address-book";
import { AccountPlaceholder, AccountTitle } from "@/components/storefront/account/section";

export const metadata = { title: "Addresses" };

export default function AddressesPage() {
  return (
    <>
      <AccountTitle>Addresses</AccountTitle>
      <Suspense fallback={<AccountPlaceholder />}>
        <Addresses />
      </Suspense>
    </>
  );
}

async function Addresses() {
  const { actor } = await requireCustomerPage("/account/addresses");
  const addresses = (await listAddresses(actor)).map((address) => ({
    ...address,
    countryName: countryName(address.country),
  }));
  // Named here, not in the browser: the two can hold different versions of the country names.
  return (
    <AddressBook
      addresses={addresses}
      countries={countries.map(({ code, name }) => ({ value: code, label: name }))}
    />
  );
}
