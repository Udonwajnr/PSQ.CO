import { AuthScreen } from "@/components/storefront/account/auth-screen";
import { ForgotPasswordForm } from "@/components/storefront/account/forgot-password-form";

export const metadata = { title: "Forgot your password" };

const photo = {
  src: "/images/hero/two-bands-on-bark-mono.webp",
  alt: "Two silver bands resting on tree bark, in black and white",
};

export default function ForgotPasswordPage() {
  return (
    <AuthScreen
      title="Forgot your password?"
      intro="Enter the address you registered with and we’ll send a link to choose a new one."
      photo={photo}
    >
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
