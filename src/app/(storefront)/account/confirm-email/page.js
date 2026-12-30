import { Suspense } from "react";
import { requireCustomerPage } from "@/server/auth/session";
import { ConfirmEmail } from "@/components/storefront/account/confirm-email";
import { AccountPlaceholder, AccountTitle } from "@/components/storefront/account/section";

export const metadata = { title: "Confirm your new email", referrer: "no-referrer" };

export default function ConfirmEmailPage({ searchParams }) {
  return (
    <>
      <AccountTitle>New email address</AccountTitle>
      <Suspense fallback={<AccountPlaceholder />}>
        <Confirm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Opening the link changes nothing: mail scanners open links too. The button does. */
async function Confirm({ searchParams }) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[\w-]{43}$/.test(token);
  await requireCustomerPage(`/account/confirm-email${valid ? `?token=${token}` : ""}`);
  return <ConfirmEmail token={valid ? token : null} />;
}
