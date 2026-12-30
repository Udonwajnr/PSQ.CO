import { Suspense } from "react";
import { AuthScreen, FormPlaceholder } from "@/components/storefront/account/auth-screen";
import { VerifyEmailForm } from "@/components/storefront/account/token-forms";

export const metadata = { title: "Confirm your email", robots: { index: false }, referrer: "no-referrer" };

const photo = {
  src: "/images/collections/wrapped-hand-rings-mono.webp",
  alt: "A hand wrapped in clear film, wearing silver rings, in black and white",
};

export default function VerifyEmailPage() {
  return (
    <AuthScreen
      title="Confirm your email"
      intro="Enter the password you chose when you registered. It shows that the account is yours, and signs you in."
      photo={photo}
    >
      <Suspense fallback={<FormPlaceholder fields={1} />}>
        <VerifyEmailForm />
      </Suspense>
    </AuthScreen>
  );
}
