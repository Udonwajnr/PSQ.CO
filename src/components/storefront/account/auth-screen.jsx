import { Photo } from "@/components/storefront/motion/photo";

/** The frame of every sign-in page: one photograph and one form. Phones go straight to the form. */
export function AuthScreen({ title, intro, photo, children }) {
  return (
    <div className="page-gutter py-10 md:py-6">
      <div className="mx-auto grid max-w-page gap-x-6 md:grid-cols-12">
        <Photo
          src={photo.src}
          alt={photo.alt}
          sizes="(min-width: 768px) 48vw, 1px"
          className="hidden md:col-span-6 md:block md:min-h-[70svh]"
          imageClassName={photo.className}
        />
        <div className="flex flex-col justify-between gap-10 md:col-span-5 md:col-start-8 md:py-4">
          <div>
            <h1 className="animate-focus-in type-title">{title}</h1>
            {intro ? <p className="mt-4 max-w-[40ch]">{intro}</p> : null}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Holds the form's place while its address is read, so nothing jumps. */
export function FormPlaceholder({ fields = 2 }) {
  return (
    <div role="status" className="flex flex-col gap-5">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="h-[4.75rem] border-b border-input" />
      ))}
      <div className="mt-3 h-13 bg-muted" />
    </div>
  );
}
