import { Suspense } from "react";
import { LoginForm } from "@/components/shared/login-form";
import { AuthScreen, FormPlaceholder } from "@/components/storefront/account/auth-screen";
import { TextLink } from "@/components/storefront/text-link";

export const metadata = { title: "Sign in" };

const photo = {
  src: "/images/products/sculptural-choker-portrait-mono.webp",
  alt: "Portrait of a person wearing a sculptural silver choker, in black and white",
};

export default function LoginPage() {
  return (
    <AuthScreen title="Sign in" photo={photo}>
      <Suspense fallback={<FormPlaceholder />}>
        <LoginForm home="/account">
          <div className="mt-6 border-t pt-4">
            <p>New here?</p>
            <TextLink href="/register">Create an account</TextLink>
          </div>
        </LoginForm>
      </Suspense>
    </AuthScreen>
  );
}
