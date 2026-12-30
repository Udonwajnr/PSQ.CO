"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

const control =
  "h-9 rounded-md border border-input bg-background px-2.5 text-sm max-sm:h-11 max-sm:text-base";

/**
 * One row of filters above a list. They live in the address, so a filtered list can be bookmarked or
 * sent to a colleague. A choice applies at once; typed text applies with Enter or the button.
 */
export function Filters({ fields, values = {}, keep = {}, problem }) {
  // Rebuilt when the address changes, so Back shows the right choices.
  return <Bar key={JSON.stringify(values)} {...{ fields, values, keep, problem }} />;
}

/** `base` is the value a field has when the address says nothing. A field with `when: { name, is }` shows only while that other field has that value. */
function Bar({ fields, values, keep, problem }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [chosen, setChosen] = useState(values);
  const shown = (choices) => fields.filter(({ when }) => !when || choices[when.name] === when.is);

  function apply(form) {
    const typed = Object.fromEntries(new FormData(form));
    const used = shown(typed).flatMap(({ name, base }) =>
      typed[name] && typed[name] !== base ? [[name, typed[name]]] : [],
    );
    const query = new URLSearchParams({ ...keep, ...Object.fromEntries(used) });
    startTransition(() => router.push(query.size > 0 ? `${pathname}?${query}` : pathname, { scroll: false }));
  }
  const used = fields.some(({ name, base = "" }) => (values[name] ?? "") !== base);

  return (
    <form
      role="search"
      data-pending={pending ? "" : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        apply(event.currentTarget);
      }}
      className="flex flex-wrap items-end gap-2 [&~*]:transition-opacity data-pending:[&~*]:opacity-60"
    >
      {shown(chosen).map(({ name, label, type, options, placeholder }) => (
        <label
          key={name}
          className={cn("grid gap-1 text-xs text-muted-foreground", type === "search" && "w-full sm:w-72")}
        >
          {label}
          {type === "select" ? (
            <select
              name={name}
              defaultValue={values[name] ?? ""}
              onChange={({ currentTarget: { value, form } }) => {
                // Choosing "Custom" first asks for the dates.
                if (fields.some(({ when }) => when?.name === name && when.is === value)) {
                  setChosen({ ...chosen, [name]: value });
                } else apply(form);
              }}
              className={cn(control, "text-foreground")}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <Input
              name={name}
              type={type}
              placeholder={placeholder}
              defaultValue={values[name] ?? ""}
              className={cn(control, "text-foreground")}
            />
          )}
        </label>
      ))}
      <Button type="submit" variant="outline" className="h-9 max-sm:h-11">
        {pending ? <Spinner aria-hidden="true" role="presentation" /> : null}
        Apply
      </Button>
      {used ? (
        <Button
          type="button"
          variant="ghost"
          className="h-9 max-sm:h-11"
          onClick={() =>
            startTransition(() =>
              router.push(`${pathname}${Object.keys(keep).length ? `?${new URLSearchParams(keep)}` : ""}`),
            )
          }
        >
          Clear
        </Button>
      ) : null}
      {problem ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {problem}
        </p>
      ) : null}
    </form>
  );
}
