import { Suspense } from "react";
import { countryName } from "@/lib/countries";
import { requireCustomerPage } from "@/server/auth/session";
import { listAddresses } from "@/server/modules/addresses";
import { listOwnOrders } from "@/server/modules/orders";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { AccountPlaceholder, AccountSection, AccountTitle } from "@/components/storefront/account/section";
import { OrderRow } from "@/components/storefront/orders/order-row";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <>
      <AccountTitle>Your account</AccountTitle>
      <Suspense fallback={<AccountPlaceholder />}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  const { actor, profile } = await requireCustomerPage("/account");
  const [[address], orders] = await Promise.all([listAddresses(actor), listOwnOrders(actor)]);
  return (
    <>
      <AccountSection title="Your details">
        <p>
          {profile.firstName} {profile.lastName}
        </p>
        <p className="break-all">{profile.email}</p>
        {profile.phone ? <p>{profile.phone}</p> : null}
        <TextLink href="/account/profile" className="mt-2">
          Edit your details
        </TextLink>
      </AccountSection>
      <AccountSection title="Default address">
        {address ? (
          <AddressLines address={{ ...address, country: countryName(address.country) }} />
        ) : (
          <p>You haven’t saved an address yet.</p>
        )}
        <TextLink href="/account/addresses" className="mt-2">
          {address ? "Manage addresses" : "Add an address"}
        </TextLink>
      </AccountSection>
      <AccountSection title="Orders">
        {orders.items.length > 0 ? (
          <ul className="border-t">
            {orders.items.slice(0, 3).map((order) => (
              <OrderRow key={order.number} order={order} />
            ))}
          </ul>
        ) : (
          <p>You have no orders yet.</p>
        )}
        <TextLink href={orders.items.length > 0 ? "/account/orders" : "/shop"} className="mt-2">
          {orders.items.length > 0 ? "All orders" : "Shop all pieces"}
        </TextLink>
      </AccountSection>
    </>
  );
}
