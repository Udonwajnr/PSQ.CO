import { AuthScreen } from "@/components/storefront/account/auth-screen";
import { RegisterForm } from "@/components/storefront/account/register-form";

export const metadata = { title: "Create an account" };

const photo = {
  src: "/images/products/drop-earring-portrait-mono.webp",
  alt: "Close portrait of a person wearing a long drop earring, in black and white",
};

export default function RegisterPage() {
  return (
    <AuthScreen
      title="Create an account"
      intro="Keep your addresses in one place, ready for your first order."
      photo={photo}
    >
      <RegisterForm />
    </AuthScreen>
  );
}
