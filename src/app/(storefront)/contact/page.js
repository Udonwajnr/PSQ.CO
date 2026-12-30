import { Breadcrumbs } from "@/components/storefront/breadcrumbs";
import { ContactForm } from "@/components/storefront/contact-form";
import { Photo } from "@/components/storefront/motion/photo";
import { siteConfig } from "@/config/site";

export const metadata = {
  title: "Contact",
  description: "Questions about a piece, a size or a repair.",
  alternates: { canonical: "/contact" },
};

const { email, phone, studio } = siteConfig.contact;
const details = [
  { label: "Email", value: email, href: email && `mailto:${email}` },
  { label: "Phone", value: phone, href: phone && `tel:${phone.replaceAll(" ", "")}` },
  { label: "Studio", value: studio },
].filter(({ value }) => value);

export default function ContactPage() {
  return (
    <div className="page-gutter">
      <div className="mx-auto max-w-page">
        <Breadcrumbs trail={[]} current="Contact" />
        <div className="mt-2 grid gap-x-6 gap-y-12 md:grid-cols-12">
          <Photo
            src="/images/about/blazer-window-mono.webp"
            alt="Woman in a black blazer and layered silver chains beside a tall window, in black and white"
            sizes="(min-width: 768px) 48vw, 100vw"
            preload
            className="aspect-square md:col-span-6 md:aspect-[4/5]"
          />
          <div className="flex flex-col justify-between gap-12 md:col-span-5 md:col-start-8">
            <div>
              <h1 className="animate-focus-in type-display">Say hello</h1>
              <p className="mt-6 max-w-[40ch] type-note">
                Ask about a piece, a size or something you want repaired.
              </p>
              <dl className="mt-8 grid grid-cols-[6rem_1fr] gap-y-1">
                {details.map(({ label, value, href }) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground lowercase">{label}</dt>
                    <dd>
                      {href ? (
                        <a href={href} className="underline underline-offset-4">
                          {value}
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  );
}
