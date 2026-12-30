import { Suspense } from "react";
import { LoginForm } from "@/components/shared/login-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Sign in" };

export default function AdminLoginPage() {
  return (
    <>
      <h1 className="mb-6 text-xl font-semibold tracking-tight">Staff sign-in</h1>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <LoginForm home="/admin" line={false} />
      </Suspense>
    </>
  );
}
