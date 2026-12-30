"use client";

import { useState } from "react";
import { cn } from "cn";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { lineControl } from "@/components/storefront/line-control";

const lineField = cn(lineControl, "rounded-none bg-transparent md:text-base");

/** Label, control, hint and problem, tied together for screen readers. `line` is the storefront look. */
function Frame({ id, label, hint, problem, children }) {
  const described = problem ? `${id}-problem` : hint ? `${id}-hint` : undefined;
  return (
    <Field data-invalid={problem ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({ id, "aria-invalid": problem ? true : undefined, "aria-describedby": described })}
      {problem ? (
        <FieldError id={`${id}-problem`}>{problem}</FieldError>
      ) : hint ? (
        <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>
      ) : null}
    </Field>
  );
}

export function TextField({ id, label, hint, problem, line = true, className, ...input }) {
  return (
    <Frame {...{ id, label, hint, problem }}>
      {(aria) => <Input {...aria} {...input} className={cn(line ? lineField : "h-10", className)} />}
    </Frame>
  );
}

export function PasswordField({ id, label = "Password", hint, problem, line = true, ...input }) {
  const [visible, setVisible] = useState(false);
  return (
    <Frame {...{ id, label, hint, problem }}>
      {(aria) => (
        <div className="relative">
          <Input
            {...aria}
            {...input}
            type={visible ? "text" : "password"}
            autoCapitalize="none"
            spellCheck={false}
            className={cn(line ? lineField : "h-10", "pr-16")}
          />
          <button
            type="button"
            aria-pressed={visible}
            aria-label={`Show ${label.toLowerCase()}`}
            onClick={() => setVisible((current) => !current)}
            className={cn(
              "absolute inset-y-0 right-0 min-w-11 text-sm underline-offset-4 hover:underline",
              line ? "text-right lowercase" : "px-3",
            )}
          >
            {visible ? "Hide" : "Show"}
          </button>
        </div>
      )}
    </Frame>
  );
}

/** The platform's own select: it works best on phones and needs no script. */
export function SelectField({ id, label, hint, problem, options, line = true, className, ...select }) {
  return (
    <Frame {...{ id, label, hint, problem }}>
      {(aria) => (
        <select
          {...aria}
          {...select}
          className={cn(
            line
              ? cn(lineField, "border-input text-base")
              : "h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-3 focus-visible:ring-ring/50",
            "w-full outline-none",
            className,
          )}
        >
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Frame>
  );
}

/** A problem with the whole request. Announced when it appears. */
export function FormFailure({ failure, children }) {
  return (
    <div role="alert" className="text-sm">
      {failure ? (
        <div className="border-l-2 border-destructive pl-3">
          <p className="text-destructive">{failure.message}</p>
          {children}
        </div>
      ) : null}
    </div>
  );
}
