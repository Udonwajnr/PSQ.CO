"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "@/hooks/use-form";
import { sendJson } from "@/lib/api";
import { required } from "@/lib/form-checks";
import { announce } from "@/components/admin/notice";
import { FormFailure, SelectField, TextField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

/** "12500.50" naira to kobo, without ever multiplying a fraction. NaN when it is not an amount. */
export function toKobo(text) {
  const parts = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.replace(/[,\s₦]/g, ""));
  return parts ? Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0")) : NaN;
}

const READ = {
  whole: (text) => (text === "" ? null : Number(text)),
  money: (text) => (text === "" ? null : toKobo(text)),
  date: (text) => text || null,
  optional: (text) => text.trim() || null,
  flag: (text) => text === "true",
};
const checkFor = ({ required: message, type }) => {
  if (type === "whole")
    return (value) => (/^\d+$/.test(value) || (!message && !value) ? null : "Enter a whole number.");
  if (type === "money")
    return (value) => (!value || !Number.isNaN(toKobo(value)) ? null : "Enter an amount, such as 2500.");
  return message ? required(message) : () => null;
};

/**
 * A button that asks before it does something, with the fields it needs. `fields` are plain objects,
 * so a page on the server can describe one: { name, label, type, required, options, value, hint }.
 * `body` is sent along unchanged. The server decides whether any of it is allowed.
 */
export function ActionDialog({
  label,
  title = label,
  description,
  path,
  method = "POST",
  body,
  fields = [],
  confirm = label,
  done = "Saved.",
  variant = "outline",
  size = "sm",
  danger = false,
  className,
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={variant} size={size} className={className} />}>
        {label}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <ActionForm
          {...{ path, method, body, fields, confirm, done, danger }}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ActionForm({ path, method, body, fields, confirm, done, danger, onDone }) {
  const router = useRouter();
  const { formProps, field, failure, pending } = useForm({
    id: "action",
    checks: Object.fromEntries(fields.map((entry) => [entry.name, checkFor(entry)])),
    submit: async (values) => {
      const read = fields.map(({ name, type }) => [name, (READ[type] ?? String)(values[name] ?? "")]);
      await sendJson(path, { method, body: { ...body, ...Object.fromEntries(read) } });
      onDone();
      announce(done);
      router.refresh();
    },
  });
  return (
    <form {...formProps}>
      <FieldGroup>
        {fields.map((entry) => (
          <ActionField key={entry.name} entry={entry} props={field(entry.name)} />
        ))}
        <FormFailure failure={failure} />
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="outline" size="lg" />}>Close</DialogClose>
          <SubmitButton pending={pending} size="lg" variant={danger ? "destructive" : "default"}>
            {confirm}
          </SubmitButton>
        </div>
      </FieldGroup>
    </form>
  );
}

function ActionField({ entry, props }) {
  const { type = "text", label, value = "", hint, options, suggestions, max } = entry;
  if (type === "select" || type === "flag" || options) {
    return (
      <SelectField {...props} label={label} hint={hint} options={options} defaultValue={value} line={false} />
    );
  }
  if (type === "lines") {
    const { problem, id, ...rest } = props;
    return (
      <Field data-invalid={problem ? true : undefined}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Textarea
          id={id}
          {...rest}
          defaultValue={value}
          maxLength={max}
          rows={4}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
        />
        {problem ? <FieldError id={`${id}-problem`}>{problem}</FieldError> : null}
      </Field>
    );
  }
  return (
    <>
      <TextField
        {...props}
        label={label}
        hint={hint}
        line={false}
        autoComplete="off"
        type={type === "date" ? "date" : type === "url" ? "url" : "text"}
        inputMode={{ whole: "numeric", money: "decimal" }[type]}
        defaultValue={value}
        maxLength={max}
        list={suggestions ? `${props.id}-list` : undefined}
      />
      {suggestions ? (
        <datalist id={`${props.id}-list`}>
          {suggestions.map((text) => (
            <option key={text} value={text} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}

/** For a step that is easy to see and harmless to press: no question first. */
export function ActionButton({ path, method = "POST", body, done = "Saved.", children, ...button }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState(null);
  async function run() {
    if (pending) return;
    setPending(true);
    setProblem(null);
    try {
      await sendJson(path, { method, body });
      announce(done);
      router.refresh();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <SubmitButton type="button" size="sm" {...button} pending={pending} onClick={run}>
        {children}
      </SubmitButton>
      <span role="alert" className="max-w-xs text-sm text-destructive empty:hidden">
        {problem}
      </span>
    </span>
  );
}
