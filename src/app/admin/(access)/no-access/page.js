import { SignOutButton } from "@/components/shared/sign-out-button";
import { LinkButton } from "@/components/shared/link-button";

export const metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">You can’t open this page</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your account doesn’t have permission for it. Ask the store’s owner if you need it, or sign in with a
        different account.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <LinkButton size="lg" href="/">
          Go to the store
        </LinkButton>
        <SignOutButton home="/admin/login" className="min-h-9 text-sm underline underline-offset-4" />
      </div>
    </>
  );
}
