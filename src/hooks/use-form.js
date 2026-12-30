"use client";

import { useRef, useState } from "react";
import { ApiError } from "@/lib/api";

/**
 * One form: checks the fields, sends them, and puts each problem beside its field.
 *
 * `checks` maps a field name to a function returning a message or null. `submit(values)` does the
 * work; the button stays busy until it finishes. The server checks everything again.
 */
export function useForm({ id, checks = {}, submit }) {
  const form = useRef(null);
  const [problems, setProblems] = useState({});
  const [failure, setFailure] = useState(null);
  const [pending, setPending] = useState(false);

  function show(found) {
    setProblems(found);
    const first = [...form.current.elements].find(({ name }) => name && found[name]);
    first?.focus();
    return Boolean(first);
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(new FormData(form.current));
    setFailure(null);
    const found = Object.entries(checks).map(([name, check]) => [name, check(values[name] ?? "", values)]);
    if (show(Object.fromEntries(found.filter(([, problem]) => problem)))) return;

    setPending(true);
    try {
      await submit(values);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      // Shown once: beside the field when there is one on screen, otherwise above the button.
      if (!show(error.fields)) setFailure(error);
    } finally {
      setPending(false);
    }
  }

  const field = (name) => ({
    id: `${id}-${name}`,
    name,
    problem: problems[name],
    onChange: () => {
      setFailure(null);
      setProblems((current) => ({ ...current, [name]: undefined }));
    },
  });

  return { formProps: { ref: form, noValidate: true, onSubmit }, field, failure, pending };
}
