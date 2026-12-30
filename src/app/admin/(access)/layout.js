import { siteConfig } from "@/config/site";

/** Signing in, before anyone is known to be staff. */
export default function AdminAccessLayout({ children }) {
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center bg-muted p-4 outline-none">
      <div className="w-full max-w-sm rounded-lg border bg-background p-6 sm:p-8">
        <p className="mb-6 text-sm text-muted-foreground">
          <span translate="no">{siteConfig.name}</span> admin
        </p>
        {children}
      </div>
    </main>
  );
}
