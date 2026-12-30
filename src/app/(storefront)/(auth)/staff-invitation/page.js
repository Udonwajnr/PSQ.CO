import { Suspense } from "react";
import { connection } from "next/server";
import { siteConfig } from "@/config/site";
import { describeInvitation, tokenSchema } from "@/server/modules/identity";
import { AuthScreen, FormPlaceholder } from "@/components/storefront/account/auth-screen";
import { InvitationForm } from "@/components/storefront/account/token-forms";

export const metadata = { title: "Join the team", robots: { index: false }, referrer: "no-referrer" };

const photo = {
  src: "/images/about/stacked-rings-glasses-mono-wide.webp",
  alt: "Woman adjusting round glasses, with rings on every finger, in black and white",
};

export default function StaffInvitationPage({ searchParams }) {
  return (
    <AuthScreen title="Join the team" photo={photo}>
      <Suspense fallback={<FormPlaceholder fields={3} />}>
        <Invitation searchParams={searchParams} />
      </Suspense>
    </AuthScreen>
  );
}

async function Invitation({ searchParams }) {
  await connection();
  const { data: token } = tokenSchema.safeParse((await searchParams).token);
  const invitation = token ? await describeInvitation(token) : null;
  if (!invitation) {
    return (
      <p className="max-w-prose border-t pt-6">
        This invitation has expired, was cancelled or was already used. Ask the person who invited you to send
        a new one.
      </p>
    );
  }
  const { email, role, hasAccount } = invitation;
  return (
    <div>
      <p className="mb-8 max-w-prose">
        You’re joining {siteConfig.name} as {role.toLowerCase()} with{" "}
        <strong className="break-all">{email}</strong>.{" "}
        {hasAccount ? "You already have a store account, so you’ll use the same one." : null}
      </p>
      <InvitationForm token={token} hasAccount={hasAccount} />
    </div>
  );
}
