import { useId } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-lg border border-line-strong bg-card px-3.5 py-2.5 text-ink placeholder:text-ink-muted focus:border-roast focus:outline-none focus:ring-2 focus:ring-roast/20 aria-invalid:border-cherry";

type Common = { label: string; error?: string; hint?: string };

function useFieldIds(hint?: string, error?: string) {
  const id = useId();
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return { id, hintId, errorId, describedBy: hintId ?? errorId };
}

function Shell({
  id,
  label,
  hint,
  hintId,
  error,
  errorId,
  children,
}: Common & { id: string; hintId?: string; errorId?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hintId && (
        <p id={hintId} className="text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {errorId && (
        <p id={errorId} role="alert" className="text-xs font-medium text-cherry transition-[opacity,translate] duration-150 ease-out starting:-translate-y-0.5 starting:opacity-0 motion-reduce:starting:translate-y-0">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  error,
  hint,
  className,
  ...props
}: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  const ids = useFieldIds(hint, error);
  return (
    <Shell label={label} hint={hint} error={error} {...ids}>
      <input
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(control, className)}
        {...props}
      />
    </Shell>
  );
}

export function TextAreaField({
  label,
  error,
  hint,
  className,
  ...props
}: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ids = useFieldIds(hint, error);
  return (
    <Shell label={label} hint={hint} error={error} {...ids}>
      <textarea
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(control, "min-h-28", className)}
        {...props}
      />
    </Shell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  options,
  className,
  ...props
}: Common & {
  options: { value: string; label: string }[];
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const ids = useFieldIds(hint, error);
  return (
    <Shell label={label} hint={hint} error={error} {...ids}>
      <select
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(control, className)}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Shell>
  );
}
