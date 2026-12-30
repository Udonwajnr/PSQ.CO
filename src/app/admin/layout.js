import "../globals.css";
import { siteConfig } from "@/config/site";
import { fontVariables } from "@/lib/fonts";
import { SkipLink } from "@/components/shared/skip-link";

export const metadata = {
  title: { default: "Admin", template: `%s | ${siteConfig.name} admin` },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }) {
  return (
    <html lang="en" data-surface="admin" className={fontVariables}>
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
