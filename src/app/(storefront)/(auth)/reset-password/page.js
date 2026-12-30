import { Suspense } from "react";
import { AuthScreen, FormPlaceholder } from "@/components/storefront/account/auth-screen";
import { ResetPasswordForm } from "@/components/storefront/account/token-forms";

export const metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

const photo = {
  src: "/images/collections/rings-on-workbench-mono.webp",
  alt: "Rings on a jeweller’s workbench, in black and white",
};

export default function ResetPasswordPage() {
  return (
    <AuthScreen
      title="Choose a new password"
      intro="Every device will be signed out once it is saved."
      photo={photo}
    >
      <Suspense fallback={<FormPlaceholder fields={2} />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthScreen>
  );
}
