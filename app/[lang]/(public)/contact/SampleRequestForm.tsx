"use client";

import { useActionState, useEffect, useRef } from "react";
import type { Dictionary } from "@/src/i18n/dictionaries";
import { volumeValues, type SampleRequestState } from "@/lib/sampleRequest";
import { Button, Icon, SelectField, TextAreaField, TextField, buttonClass } from "@/src/components/ui";
import { submitSampleRequest } from "./actions";

interface Props {
  copy: Dictionary["contact"];
  email: string;
  coffees: { slug: string; name: string }[];
  preselected?: string;
}

const initial: SampleRequestState = { status: "idle" };

export function SampleRequestForm({ copy, email, coffees, preselected }: Props) {
  const [state, action, pending] = useActionState(submitSampleRequest, initial);
  const f = copy.form;
  const err = (field: keyof typeof copy.errors) =>
    state.errors?.[field] ? copy.errors[field] : undefined;
  const v = state.values;
  const chosen = v?.coffees ?? (preselected ? [preselected] : []);

  const formRef = useRef<HTMLFormElement>(null);

  // On a failed submit, move focus to the first invalid field.
  useEffect(() => {
    if (state.status !== "error") return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"] input, [aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.status === "unavailable") {
    // Carry what the buyer typed into the email so nothing has to be retyped.
    const picked = coffees.filter((c) => v?.coffees?.includes(c.slug)).map((c) => c.name);
    const volume = f.volumeOptions[volumeValues.indexOf(v?.volume as (typeof volumeValues)[number])] ?? "";
    const body = [
      `${f.name}: ${v?.name ?? ""}`,
      `${f.company}: ${v?.company ?? ""}`,
      `${f.email}: ${v?.email ?? ""}`,
      `${f.country}: ${v?.country ?? ""}`,
      `${f.coffees}: ${picked.join(", ")}`,
      `${f.volume}: ${volume}`,
      v?.message ? `\n${v.message}` : "",
    ].join("\n");
    const mailto = `mailto:${email}?subject=${encodeURIComponent(f.emailSubject)}&body=${encodeURIComponent(body)}`;
    return (
      <div role="status" className="rounded-card border border-honey/40 bg-honey-soft p-7 transition-[opacity,scale] duration-250 ease-out starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100">
        <p className="flex items-center gap-2 font-serif text-2xl text-ink">
          <Icon name="alert" className="h-6 w-6 text-roast" />
          {f.unavailableTitle}
        </p>
        <p className="mt-3 text-ink-soft">
          {f.unavailableBody}{" "}
          <a href={`mailto:${email}`} className="font-medium text-ink underline underline-offset-4">
            {email}
          </a>
          .
        </p>
        <a href={mailto} className={buttonClass({ className: "mt-6" })}>
          <Icon name="mail" />
          {f.emailButton}
        </a>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-5 sm:grid-cols-2">
      <p className="flex items-start gap-2 rounded-lg bg-honey-soft px-4 py-3 text-sm text-ink sm:col-span-2">
        <Icon name="alert" className="mt-0.5 text-roast" />
        {f.notice}
      </p>
      {state.status === "error" && (
        <p role="alert" className="rounded-lg bg-clay-soft px-4 py-3 text-sm text-cherry-deep transition-[opacity,scale] duration-200 ease-out starting:opacity-0 starting:scale-[0.97] motion-reduce:starting:scale-100 sm:col-span-2">
          {f.failure}
        </p>
      )}
      <TextField name="name" defaultValue={v?.name} label={f.name} autoComplete="name" required error={err("name")} />
      <TextField name="company" defaultValue={v?.company} label={f.company} autoComplete="organization" required error={err("company")} />
      <TextField name="email" defaultValue={v?.email} type="email" label={f.email} autoComplete="email" required error={err("email")} />
      <TextField name="country" defaultValue={v?.country} label={f.country} autoComplete="country-name" required error={err("country")} />

      <fieldset
        className="sm:col-span-2"
        aria-describedby="coffees-hint"
        aria-invalid={err("coffees") ? true : undefined}
      >
        <legend className="text-sm font-medium">{f.coffees}</legend>
        <p id="coffees-hint" className="mt-1 text-xs text-ink-muted">
          {f.coffeesHint}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {coffees.map((c) => (
            <label
              key={c.slug}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-line-strong bg-card px-3.5 py-2.5 text-sm has-checked:border-roast has-checked:bg-paper-deep"
            >
              <input
                type="checkbox"
                name="coffees"
                value={c.slug}
                defaultChecked={chosen.includes(c.slug)}
                className="h-4 w-4 accent-cherry"
              />
              {c.name}
            </label>
          ))}
        </div>
        {err("coffees") && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-cherry">
            {err("coffees")}
          </p>
        )}
      </fieldset>

      <SelectField
        name="volume"
        label={f.volume}
        defaultValue={v?.volume ?? ""}
        required
        error={err("volume")}
        options={[
          { value: "", label: "—" },
          ...volumeValues.map((v, i) => ({ value: v, label: f.volumeOptions[i] })),
        ]}
      />
      <div className="sm:col-span-2">
        <TextAreaField name="message" defaultValue={v?.message} label={f.message} maxLength={1000} error={err("message")} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? f.sending : f.submit}
        </Button>
      </div>
    </form>
  );
}
